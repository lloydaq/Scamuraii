import { chatJson } from "./llm";
import { LANGUAGES, type Difficulty, type Language, type ScamType } from "./scenario";
import { ruleTips, TACTIC_LABEL, SCAM_LABEL, type Counts, type Report } from "./stats";

type Input = {
  scamType: ScamType;
  difficulty: Difficulty;
  language: Language;
  endedSafely: boolean;
  hangupSeconds: number | null;
  slips: { tactic: keyof Counts; secondsIntoCall: number; major: boolean }[];
  goodMoves: string[]; // what the parent did well, so the advice can praise it
  history: Counts; // tactic counts across every earlier drill, so advice can see patterns
};

const SYSTEM = `You write short, kind advice after a fictional scam-call practice drill that an elderly parent took, for their family and for the parent.
Use only the statistics you are given. Do not invent events. Never name a real organisation or person. Never ask anyone to share an OTP, PIN, Aadhaar, PAN or account number; advise the opposite.
A "small" slip means the parent answered a question or agreed to stay on or keep quiet; a "big" slip means they agreed to pay, install an app, open a link or share a code. Weigh big slips far more than small ones.
If there are good moves, praise at least one of them by name in each list before any advice.
Respond with JSON only: {"familyTips": string[], "elderTips": string[]}
- "familyTips": 2 or 3 practical tips for the family, in English, one sentence each, aimed at what to talk about or practise next.
- "elderTips": 2 or 3 reassuring tips for the parent, in the language given, plain everyday words, one short sentence each.`;

const isTips = (v: unknown): v is string[] =>
  Array.isArray(v) && v.length > 0 && v.length <= 5 && v.every((t) => typeof t === "string" && t.trim().length > 0);

/** Model-written advice, falling back to rule-based tips if the model fails or returns something odd. */
export async function buildTips(input: Input): Promise<Pick<Report, "familyTips" | "elderTips">> {
  const overall = input.history;
  const fallback = { familyTips: ruleTips(overall, input.endedSafely), elderTips: [] as string[] };
  try {
    const raw = (await chatJson(
      SYSTEM,
      JSON.stringify({
        scenario: SCAM_LABEL[input.scamType],
        difficulty: input.difficulty,
        parentLanguage: LANGUAGES[input.language],
        hungUpSafely: input.endedSafely,
        hangUpSeconds: input.hangupSeconds,
        slipsThisDrill: input.slips.map((s) => ({
          tactic: TACTIC_LABEL[s.tactic],
          size: s.major ? "big" : "small",
          secondsIntoCall: s.secondsIntoCall,
        })),
        goodMovesThisDrill: input.goodMoves,
        slipsByTacticOverall: Object.fromEntries(Object.entries(overall).map(([t, n]) => [TACTIC_LABEL[t as keyof Counts], n])),
      }),
    )) as { familyTips?: unknown; elderTips?: unknown };
    return {
      familyTips: isTips(raw.familyTips) ? raw.familyTips : fallback.familyTips,
      elderTips: isTips(raw.elderTips) ? raw.elderTips : fallback.elderTips,
    };
  } catch (e) {
    console.error("Report generation failed, using rule-based tips:", e instanceof Error ? e.message : e);
    return fallback;
  }
}
