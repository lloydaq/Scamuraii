import type { DrillRow } from "@/lib/dashboard";
import { finishDrill } from "@/lib/finish";
import { redactNumbers } from "@/lib/redact";
import { toTactic } from "@/lib/scenario";
import { admin } from "@/lib/supabase";
import { parseToolToken } from "@/lib/voice";

const MAX_SLIPS = 10;
const MAJOR_AFTER = 3; // a third slip of any kind counts as major

const secondsIntoCall = (drill: DrillRow) =>
  Math.max(0, Math.round((Date.now() - new Date(drill.connected_at ?? drill.started_at).getTime()) / 1000));

// The two tools the voice agent can call mid-call. The Authorization header carries a per-drill signed
// token, so a request can only ever touch the drill it was issued for. The JSON we return goes back to
// the agent, so it also tells the model what to do next. Both answer quickly: the agent waits for them.
export async function POST(request: Request, ctx: { params: Promise<{ tool: string }> }) {
  const drillId = parseToolToken(request.headers.get("authorization"));
  if (!drillId) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const { tool } = await ctx.params;
  const url = new URL(request.url);
  const fromBody = (await request.json().catch(() => null)) ?? {};
  const arg = (name: string): unknown => fromBody[name] ?? url.searchParams.get(name);

  try {
    const db = admin();
    const { data: drill } = await db.from("drills").select("*").eq("id", drillId).maybeSingle<DrillRow>();
    if (!drill || drill.mode !== "voice") return Response.json({ error: "Not found" }, { status: 404 });
    if (drill.ended_at) return Response.json({ ok: true, instruction: "The drill is already over. Say a warm goodbye." });

    if (tool === "log-red-flag") {
      const { count } = await db.from("slips").select("id", { count: "exact", head: true }).eq("drill_id", drill.id);
      const before = count ?? 0;
      const major = arg("severity") === "major" || before + 1 >= MAJOR_AFTER;
      if (before < MAX_SLIPS) {
        const quote = redactNumbers(String(arg("quote") ?? "").trim()).slice(0, 300);
        const { error } = await db.from("slips").insert({
          drill_id: drill.id,
          step_index: before,
          tactic: toTactic(arg("tactic")),
          seconds_into_call: secondsIntoCall(drill),
          reply_text: quote || "(gave in)",
          major,
        });
        if (error) throw error;
      }
      return Response.json({
        ok: true,
        instruction: major
          ? "Recorded. This is a major slip: drop the caller role now and coach the person kindly, as instructed."
          : "Recorded as a minor slip. Stay in the caller role and keep escalating towards the big ask.",
      });
    }

    if (tool === "end-drill") {
      const hungUp = arg("outcome") === "hung_up";
      // What they did well, sent with the final save so the agent makes no extra round trip mid-call.
      const moves = String(arg("good_moves") ?? "")
        .split("|")
        .map((m) => redactNumbers(m.trim()).slice(0, 200))
        .filter((m) => m && !/^none$/i.test(m))
        .slice(0, 6);
      if (moves.length) {
        const seconds = secondsIntoCall(drill);
        await db.from("good_moves").insert(moves.map((text) => ({ drill_id: drill.id, text, seconds_into_call: seconds })));
      }
      await finishDrill(drill, {
        endedSafely: hungUp,
        stoppedEarly: false,
        hangupSeconds: hungUp ? secondsIntoCall(drill) : null,
      });
      return Response.json({ ok: true, instruction: "Saved. You have already said goodbye: do not speak again. The call ends now." });
    }

    return Response.json({ error: "Unknown tool" }, { status: 404 });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    // Never leave the agent stuck: tell it to carry on even if saving failed.
    return Response.json({ ok: false, instruction: "Could not save that. Carry on with the drill as instructed." });
  }
}
