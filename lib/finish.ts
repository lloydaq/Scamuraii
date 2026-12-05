import { after } from "next/server";
import type { DrillRow, SlipRow } from "./dashboard";
import { buildTips } from "./report";
import type { Language } from "./scenario";
import { beltFor, nextDifficulty, nextScam, scoreDrill, tacticCounts } from "./stats";
import { admin } from "./supabase";

type Result = { endedSafely: boolean; stoppedEarly: boolean; hangupSeconds: number | null };

/**
 * Closes a drill once and scores it straight away, so the child's page and the parent's end screen update
 * at once. The AI report is written in the background afterwards. Safe to call twice; only the first call
 * does anything. A voice drill only counts as safe if the parent hung up without ever giving in.
 * Must be called while handling a request (it schedules the report with `after`).
 */
export async function finishDrill(drill: DrillRow, input: Result): Promise<{ score: number; endedSafely: boolean }> {
  const db = admin();
  if (drill.ended_at) return { score: drill.score ?? 0, endedSafely: Boolean(drill.ended_safely) };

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
  if (!closed?.length) return { score, endedSafely: safe };
  if (drill.call_id) await db.from("calls").update({ status: "done" }).eq("id", drill.call_id);

  // The report takes a few seconds of AI time; never make the caller (or the voice agent's tool call) wait for it.
  after(() =>
    writeReport(drill, safe, hangupSeconds, slips).catch((e) =>
      console.error("Report failed:", e instanceof Error ? e.message : e),
    ),
  );
  return { score, endedSafely: safe };
}

async function writeReport(drill: DrillRow, safe: boolean, hangupSeconds: number | null, slips: SlipRow[]) {
  const db = admin();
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
}
