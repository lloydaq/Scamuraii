import { appUrl } from "@/lib/app-url";
import { createWebCall } from "@/lib/heykoala";
import { rateLimit } from "@/lib/rate-limit";
import { attachDrill, resolveCall } from "@/lib/calls";
import { generateScenario, type Language } from "@/lib/scenario";
import { admin } from "@/lib/supabase";
import { signDrill } from "@/lib/voice";

const bad = (message: string, status = 400) => Response.json({ error: message }, { status });

// Starts a live voice drill for a parent: writes the script, creates the drill, opens the Hey Koala call.
export async function POST(request: Request) {
  const limited = rateLimit(request, "voice", 15); // every call costs real money
  if (limited) return limited;

  if (!process.env.TOOL_SECRET) return bad("Voice calls are not set up yet.", 503);

  const b = (await request.json().catch(() => null)) ?? {};
  if (typeof b.invite !== "string" || !/^[a-f0-9]{32}$/.test(b.invite)) return bad("Invalid invitation");

  const db = admin();
  const { data: elder } = await db
    .from("elders")
    .select("id, alias, language")
    .eq("invite_token", b.invite)
    .maybeSingle();
  if (!elder) return bad("Invitation not found", 404);

  try {
    // The caller's storyline and the coaching points are written now, so the config webhook is fast.
    // A call sent by the child fixes the scam type and level; otherwise the browser's choice is used.
    const call = await resolveCall(elder.id, b);
    if (!call) return bad("This practice call is no longer available.", 409);
    const scenario = await generateScenario(call.scamType, elder.language as Language, call.difficulty);
    const { data: drill, error } = await db
      .from("drills")
      .insert({
        elder_id: elder.id,
        scam_type: call.scamType,
        call_id: call.callId,
        language: elder.language,
        difficulty: call.difficulty,
        mode: "voice",
        script: scenario,
      })
      .select("id")
      .single();
    if (error) throw error;
    await attachDrill(call.callId, drill.id);

    try {
      const call = await createWebCall({
        name: elder.alias,
        identity: `drill-${drill.id}`,
        webhookUrl: `${appUrl(request)}/api/voice/config`,
        metadata: { drillId: drill.id, sig: signDrill(drill.id) },
      });
      return Response.json({ drillId: drill.id, token: call.token });
    } catch (e) {
      await db.from("drills").delete().eq("id", drill.id); // do not leave a drill that never started
      throw e;
    }
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return bad("The voice call could not be started. Please try again.", 502);
  }
}
