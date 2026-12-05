import type { DrillRow } from "@/lib/dashboard";
import { finishDrill } from "@/lib/finish";
import { toTactic } from "@/lib/scenario";
import { admin } from "@/lib/supabase";
import { parseToolToken } from "@/lib/voice";

const MAX_SLIPS = 10;

const secondsIntoCall = (drill: DrillRow) =>
  Math.max(0, Math.round((Date.now() - new Date(drill.connected_at ?? drill.started_at).getTime()) / 1000));

// The two tools the voice agent can call mid-call. The Authorization header carries a per-drill signed
// token, so a request can only ever touch the drill it was issued for. The JSON we return goes back to
// the agent, so it also tells the model what to do next.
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
    if (drill.ended_at) return Response.json({ ok: true, instruction: "The drill is already over. Say goodbye." });

    if (tool === "log-red-flag") {
      const { count } = await db.from("slips").select("id", { count: "exact", head: true }).eq("drill_id", drill.id);
      if ((count ?? 0) < MAX_SLIPS) {
        const quote = String(arg("quote") ?? "").trim().slice(0, 300);
        const { error } = await db.from("slips").insert({
          drill_id: drill.id,
          step_index: count ?? 0,
          tactic: toTactic(arg("tactic")),
          seconds_into_call: secondsIntoCall(drill),
          reply_text: quote || "(gave in)",
        });
        if (error) throw error;
      }
      return Response.json({
        ok: true,
        instruction: "Slip recorded. Drop the caller role now and coach the person kindly, as instructed.",
      });
    }

    if (tool === "end-drill") {
      const hungUp = arg("outcome") === "hung_up";
      await finishDrill(drill, {
        endedSafely: hungUp,
        stoppedEarly: false,
        hangupSeconds: hungUp ? secondsIntoCall(drill) : null,
      });
      return Response.json({ ok: true, instruction: "Drill saved. Say a short warm goodbye and end the call." });
    }

    return Response.json({ error: "Unknown tool" }, { status: 404 });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return Response.json({ error: "Could not record that" }, { status: 502 });
  }
}
