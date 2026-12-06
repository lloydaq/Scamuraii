import { appUrl } from "@/lib/app-url";
import { createWebCall } from "@/lib/heykoala";
import { rateLimit } from "@/lib/rate-limit";
import { attachDrill, resolveCall, waitForScript } from "@/lib/calls";
import { generateScenario, type Language } from "@/lib/scenario";
import { admin } from "@/lib/supabase";
import { signDrill } from "@/lib/voice";

const bad = (message: string, status = 400) => Response.json({ error: message }, { status });

// Starts a live voice drill for a parent: writes the script, creates the drill, opens the Hey Koala call.
export async function POST(request: Request) {
  const limited = rateLimit(request, "voice", 15); // every call costs real money
  if (limited) return limited;

  // The live call needs Hey Koala to reach our webhook. Without that, fall back at once instead of
  // making the parent wait for a call that can never connect.
  const unavailable = (error: string) => Response.json({ error, fallback: true }, { status: 503 });
  if (!process.env.TOOL_SECRET) return unavailable("Live calls are not set up yet.");
  if (/^https?:\/\/(localhost|127\.\d+\.\d+\.\d+|\[::1\])(:|\/|$)/i.test(appUrl(request))) {
    return unavailable("Live calls only work on the public site.");
  }

  const b = (await request.json().catch(() => null)) ?? {};
  if (typeof b.invite !== "string" || !/^[a-f0-9]{32}$/.test(b.invite)) return bad("Invalid invitation");

  const db = admin();
  const { data: elder } = await db
    .from("elders")
    .select("id, alias, language, call_name")
    .eq("invite_token", b.invite)
    .maybeSingle();
  if (!elder) return bad("Invitation not found", 404);

  try {
    // The caller's storyline and the coaching points are written now, so the config webhook is fast.
    // A call sent by the child fixes the scam type and level; otherwise the browser's choice is used.
    const call = await resolveCall(elder.id, b);
    if (!call) return bad("This practice call is no longer available.", 409);
    // Use the script prepared when the child sent the call; only write one now if it is not ready yet.
    // The child may have picked a language for this call; otherwise use the parent's usual one.
    const language = (call.language ?? elder.language) as Language;
    const t0 = Date.now();
    const scenario =
      call.script ??
      (call.callId ? await waitForScript(call.callId) : null) ??
      (await generateScenario(call.scamType, language, call.difficulty, elder.call_name, { voice: true }));
    const { data: drill, error } = await db
      .from("drills")
      .insert({
        elder_id: elder.id,
        scam_type: call.scamType,
        call_id: call.callId,
        language,
        difficulty: call.difficulty,
        mode: "voice",
        script: scenario,
      })
      .select("id")
      .single();
    if (error) throw error;
    await attachDrill(call.callId, drill.id);

    try {
      const tCall = Date.now();
      const call = await createWebCall({
        name: elder.alias,
        identity: `drill-${drill.id}`,
        webhookUrl: `${appUrl(request)}/api/voice/config`,
        metadata: { drillId: drill.id, sig: signDrill(drill.id) },
      });
      // Timing of our part of starting a live call (script ready, Hey Koala room created).
      console.log(`voice start ${drill.id}: script ${tCall - t0} ms, webCall ${Date.now() - tCall} ms`);
      return Response.json({ drillId: drill.id, token: call.token, language });
    } catch (e) {
      await db.from("drills").delete().eq("id", drill.id); // do not leave a drill that never started
      throw e;
    }
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return bad("The voice call could not be started. Please try again.", 502);
  }
}
