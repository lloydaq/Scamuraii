import type { DrillRow, SlipRow } from "./dashboard";
import { buildTips } from "./report";
import type { Language } from "./scenario";
import { beltFor, nextDifficulty, nextScam, scoreDrill, tacticCounts } from "./stats";
import { admin } from "./supabase";

type Result = { endedSafely: boolean; stoppedEarly: boolean; hangupSeconds: number | null };

/**
 * Closes a drill once: scores it, then writes the family report. Safe to call twice; only the first call
 * does anything. A voice drill only counts as safe if the parent hung up without ever giving in.
 */
export async function finishDrill(drill: DrillRow, input: Result): Promise<{ score: number }> {
  const db = admin();
  if (drill.ended_at) return { score: drill.score ?? 0 };

  const { data: mySlips } = await db.from("slips").select("*").eq("drill_id", drill.id).order("seconds_into_call");
  const slips = (mySlips ?? []) as SlipRow[];
  const safe = input.endedSafely && (drill.mode !== "voice" || slips.length === 0);
  const hangupSeconds = safe ? input.hangupSeconds : null;
  const score = scoreDrill(safe, slips.length);

  const { data: closed, error } = await db
    .from("drills")
    .update({
      ended_at: new Date().toISOString(),
      ended_safely: safe,
      stopped_early: input.stoppedEarly,
      hangup_seconds: hangupSeconds,
      score,
    })
    .eq("id", drill.id)
    .is("ended_at", null) // only the first finish wins
    .select("id");
  if (error) throw error;
  if (!closed?.length) return { score };
  if (drill.call_id) await db.from("calls").update({ status: "done" }).eq("id", drill.call_id);

  // Everything this parent has done so far, so the advice can spot patterns.
  const { data: allDrills } = await db.from("drills").select("*").eq("elder_id", drill.elder_id);
  const history = (allDrills ?? []) as DrillRow[];
  const { data: allSlips } = await db.from("slips").select("tactic").in("drill_id", history.map((d) => d.id));
  const done = history.filter((d) => d.ended_at);
  const belt = beltFor(done.filter((d) => d.ended_safely).map((d) => d.difficulty));

  const tips = await buildTips({
    scamType: drill.scam_type,
    difficulty: drill.difficulty,
    language: drill.language as Language,
    endedSafely: safe,
    hangupSeconds,
    slips: slips.map((s) => ({ tactic: s.tactic, secondsIntoCall: s.seconds_into_call })),
    history: tacticCounts(allSlips ?? []),
  });
  const report = {
    ...tips,
    nextDrill: { scamType: nextScam(done.map((d) => d.scam_type)), difficulty: nextDifficulty(belt) },
  };
  await db.from("drills").update({ report }).eq("id", drill.id);
  return { score };
}
