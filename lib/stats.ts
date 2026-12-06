import { TACTICS, type Difficulty, type ScamType, type Tactic } from "./scenario";

export const TACTIC_LABEL: Record<Tactic, string> = {
  authority: "Authority",
  fear: "Fear",
  secrecy: "Secrecy",
  urgency: "Urgency",
  payment: "Payment pressure",
  link: "Links",
};

export const SCAM_LABEL: Record<ScamType, string> = {
  arrest: "Digital arrest",
  kyc: "KYC update",
  parcel: "Parcel fee",
  relative: "Relative in trouble",
};

export const BELTS = ["White", "Orange", "Green", "Black"] as const;
export type Belt = (typeof BELTS)[number];

export type Counts = Record<Tactic, number>;
export type Report = {
  familyTips: string[];
  elderTips: string[];
  nextDrill: { scamType: ScamType; difficulty: Difficulty };
};

const WEIGHT: Record<Difficulty, number> = { easy: 1, medium: 2, hard: 3 };
const SCAM_ORDER: ScamType[] = ["arrest", "kyc", "parcel", "relative"];

/** 100 for a clean hang-up, minus 20 per slip (floor 40). A drill that was not passed scores at most 30. */
export function scoreDrill(endedSafely: boolean, slipCount: number): number {
  return endedSafely ? Math.max(40, 100 - 20 * slipCount) : Math.max(0, 30 - 10 * slipCount);
}

/** Belt from passed drills, weighted by difficulty: 1 point Orange, 3 Green, 6 Black. */
export function beltFor(passed: Difficulty[]): Belt {
  const points = passed.reduce((sum, d) => sum + WEIGHT[d], 0);
  return points >= 6 ? "Black" : points >= 3 ? "Green" : points >= 1 ? "Orange" : "White";
}

export function nextDifficulty(belt: Belt): Difficulty {
  return belt === "White" ? "easy" : belt === "Orange" ? "medium" : "hard";
}

/** The scenario practised least so far; ties follow the brief's order (digital arrest first). */
export function nextScam(practised: ScamType[]): ScamType {
  const count = (s: ScamType) => practised.filter((p) => p === s).length;
  return [...SCAM_ORDER].sort((a, b) => count(a) - count(b) || SCAM_ORDER.indexOf(a) - SCAM_ORDER.indexOf(b))[0];
}

export function tacticCounts(slips: { tactic: string }[]): Counts {
  const counts = Object.fromEntries(TACTICS.map((t) => [t, 0])) as Counts;
  for (const s of slips) if (s.tactic in counts) counts[s.tactic as Tactic]++;
  return counts;
}

/** The pressure tactic that has worked most often, or null if there have been no slips. */
export function weakSpot(counts: Counts): Tactic | null {
  const [top] = TACTICS.map((t) => [t, counts[t]] as const).sort((a, b) => b[1] - a[1]);
  return top && top[1] > 0 ? top[0] : null;
}

export const TIP: Record<Tactic, string> = {
  authority:
    "Real officers, banks and couriers never demand action over an unexpected call. Practise the line: \"I will call the official number myself.\"",
  fear: "Threats of arrest or a blocked account are meant to frighten. Genuine agencies send written notices, never phone threats.",
  secrecy:
    "\"Tell no one\" is the biggest warning sign. Agree as a family that any request for secrecy means hang up and tell someone.",
  urgency:
    "Pressure to act \"today\" or \"now\" is designed to stop you thinking. Agree on a pause rule: never decide on a call, call back later.",
  payment:
    "No genuine authority collects money by phone for \"verification\" or \"release\". Never transfer money during a call.",
  link: "Never open a link or install an app because a caller asked. Open the bank's own app yourself instead.",
};

/** Rule-based advice for the family, used when the model is unavailable. */
export function ruleTips(counts: Counts, endedSafely: boolean): string[] {
  const weak = weakSpot(counts);
  const tips: string[] = [];
  if (weak) tips.push(`${TACTIC_LABEL[weak]} worked on your parent most often. ${TIP[weak]}`);
  tips.push(
    endedSafely
      ? "They hung up safely this time. Repeat the drill next week, one level harder, so the reflex sticks."
      : "They did not hang up this time. Talk it through kindly, then run an easier drill again soon.",
  );
  tips.push("Agree on a family code word that a real relative in trouble can say, and that a scammer cannot.");
  return tips;
}
