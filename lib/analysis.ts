import type { ScamType, Tactic } from "./scenario";
import { SCAM_LABEL, TACTIC_LABEL, TIP, type Belt, type Counts } from "./stats";

export type HistoryPoint = {
  startedAt: string;
  scamType: ScamType;
  score: number | null;
  endedSafely: boolean | null;
  hangupSeconds: number | null;
};

type Summary = {
  completed: number;
  passes: number;
  firstHangupSeconds: number | null;
  lastHangupSeconds: number | null;
  tacticCounts: Counts;
  weakSpot: Tactic | null;
  belt: Belt;
  next: { scamType: ScamType; difficulty: string };
};

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Average score of finished drills, or null when there are none. */
export function averageScore(history: HistoryPoint[]): number | null {
  const scores = history.map((h) => h.score).filter((s): s is number => s !== null);
  return scores.length ? Math.round(mean(scores)) : null;
}

/**
 * A plain-language reading of a parent's practice so far, for the family. Built from their own numbers
 * (no AI call), so it is instant and always matches what the page shows.
 */
export function describeParent(alias: string, s: Summary, history: HistoryPoint[]): string[] {
  if (!s.completed) {
    return [`${alias} has not finished a practice call yet. Send one to see how they react under pressure.`];
  }
  const out: string[] = [];
  const rate = Math.round((s.passes / s.completed) * 100);
  out.push(
    `${alias} has finished ${s.completed} practice ${s.completed === 1 ? "call" : "calls"} and hung up safely in ${s.passes} (${rate}%).`,
  );

  // Recent calls against early ones.
  const scores = history.map((h) => h.score).filter((x): x is number => x !== null);
  if (scores.length >= 4) {
    const early = mean(scores.slice(0, 2));
    const late = mean(scores.slice(-2));
    out.push(
      late - early >= 10
        ? `Their scores are improving: the last two calls averaged ${Math.round(late)}, up from ${Math.round(early)} at the start.`
        : early - late >= 10
          ? `Their last two calls scored lower (${Math.round(late)}) than their first two (${Math.round(early)}). The calls also get harder as they level up, so keep practising.`
          : `Their scores are steady, around ${Math.round(mean(scores))}.`,
    );
  }

  if (s.firstHangupSeconds !== null && s.lastHangupSeconds !== null && s.passes > 1) {
    out.push(
      s.lastHangupSeconds < s.firstHangupSeconds
        ? `They hang up faster now: ${mmss(s.firstHangupSeconds)} on their first safe call, ${mmss(s.lastHangupSeconds)} on the latest.`
        : `Their hang-up time went from ${mmss(s.firstHangupSeconds)} to ${mmss(s.lastHangupSeconds)}. The aim is to hang up sooner each time.`,
    );
  }

  const totalSlips = Object.values(s.tacticCounts).reduce((a, b) => a + b, 0);
  if (s.weakSpot) {
    out.push(
      `The pressure that works most on ${alias} is ${TACTIC_LABEL[s.weakSpot].toLowerCase()} (${s.tacticCounts[s.weakSpot]} of ${totalSlips} slips). ${TIP[s.weakSpot]}`,
    );
  } else {
    out.push(`${alias} has not given in to any pressure tactic so far.`);
  }

  // The kind of scam they find hardest, among the kinds they have tried.
  const byType = new Map<ScamType, { tries: number; passes: number }>();
  for (const h of history) {
    const t = byType.get(h.scamType) ?? { tries: 0, passes: 0 };
    t.tries++;
    if (h.endedSafely) t.passes++;
    byType.set(h.scamType, t);
  }
  const hardest = [...byType.entries()]
    .filter(([, t]) => t.passes < t.tries)
    .sort((a, b) => a[1].passes / a[1].tries - b[1].passes / b[1].tries)[0];
  if (hardest) {
    out.push(`${SCAM_LABEL[hardest[0]]} calls were the hardest for them (${hardest[1].passes} of ${hardest[1].tries} passed).`);
  }

  out.push(`They are at ${s.belt} belt. Suggested next: ${SCAM_LABEL[s.next.scamType]}, ${s.next.difficulty} level.`);
  return out;
}
