import type { Difficulty, ScamType } from "./scenario";
import {
  beltFor,
  nextDifficulty,
  nextScam,
  tacticCounts,
  weakSpot,
  type Belt,
  type Counts,
  type Report,
} from "./stats";
import type { Tactic } from "./scenario";

export type DrillRow = {
  id: string;
  elder_id: string;
  started_at: string;
  ended_at: string | null;
  scam_type: ScamType;
  language: string;
  difficulty: Difficulty;
  ended_safely: boolean | null;
  stopped_early: boolean | null;
  hangup_seconds: number | null;
  score: number | null;
  report: Report | null;
  mode: "tap" | "voice";
  script: unknown;
  connected_at: string | null;
  call_id: string | null;
};
export type SlipRow = {
  id: string;
  drill_id: string;
  step_index: number;
  tactic: Tactic;
  seconds_into_call: number;
  reply_text: string;
  /** A big slip (agreed to pay, install, open a link, share a code). Older rows and tap drills are false. */
  major?: boolean;
};

export type ElderSummary = {
  completed: number;
  passes: number;
  avgHangupSeconds: number | null;
  firstHangupSeconds: number | null;
  lastHangupSeconds: number | null;
  tacticCounts: Counts;
  weakSpot: Tactic | null;
  belt: Belt;
  next: { scamType: ScamType; difficulty: Difficulty };
};

/** Progress for one parent from their drills (any order) and slips. */
export function summarize(drills: DrillRow[], slips: SlipRow[]): ElderSummary {
  const done = drills.filter((d) => d.ended_at);
  const passed = done.filter((d) => d.ended_safely);
  // Hang-up times oldest first, so first and last show the trend.
  const times = [...passed]
    .sort((a, b) => a.started_at.localeCompare(b.started_at))
    .map((d) => d.hangup_seconds)
    .filter((t): t is number => t !== null);
  const counts = tacticCounts(slips);
  const belt = beltFor(passed.map((d) => d.difficulty));
  return {
    completed: done.length,
    passes: passed.length,
    avgHangupSeconds: times.length ? Math.round(times.reduce((a, b) => a + b, 0) / times.length) : null,
    firstHangupSeconds: times[0] ?? null,
    lastHangupSeconds: times.length ? times[times.length - 1] : null,
    tacticCounts: counts,
    weakSpot: weakSpot(counts),
    belt,
    next: { scamType: nextScam(done.map((d) => d.scam_type)), difficulty: nextDifficulty(belt) },
  };
}
