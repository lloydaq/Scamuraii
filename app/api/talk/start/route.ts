import { rateLimit } from "@/lib/rate-limit";
import { attachDrill, resolveCall, waitForScript } from "@/lib/calls";
import { generateScenario, type Language } from "@/lib/scenario";
import { admin } from "@/lib/supabase";

const bad = (message: string, status = 400) => Response.json({ error: message }, { status });

// Starts a browser talk drill: writes the script, creates the drill, and returns the opening lines.
export async function POST(request: Request) {
  const limited = rateLimit(request, "talk-start", 15);
  if (limited) return limited;

  const b = (await request.json().catch(() => null)) ?? {};
  if (typeof b.invite !== "string" || !/^[a-f0-9]{32}$/.test(b.invite)) return bad("Invalid invitation");

  try {
    const db = admin();
    const { data: elder } = await db
      .from("elders")
      .select("id, language, call_name")
      .eq("invite_token", b.invite)
      .maybeSingle();
    if (!elder) return bad("Invitation not found", 404);

    // A call sent by the child fixes the scam type and level; otherwise the browser's choice is used.
    const call = await resolveCall(elder.id, b);
    if (!call) return bad("This practice call is no longer available.", 409);
    // Use the script prepared when the child sent the call; only write one now if it is not ready yet.
    // The child may have picked a language for this call; otherwise use the parent's usual one.
    const language = (call.language ?? elder.language) as Language;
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
        mode: "voice", // a talk drill only counts as passed if the parent hangs up without a slip
        script: scenario,
        connected_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (error) throw error;
    await attachDrill(call.callId, drill.id);

    // The practice-call notice always comes first, then the caller's opening line.
    return Response.json({
      drillId: drill.id,
      language,
      disclosure: scenario.disclosure,
      opening: scenario.steps[0].caller,
    });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return bad("The call could not be started. Please try again.", 502);
  }
}
