import { chatJson } from "./llm";

export const SCAM_TYPES = {
  kyc: "fake KYC update (account will be blocked unless details are 'verified')",
  parcel: "fake parcel delivery fee (a small fee must be paid to release a parcel)",
  relative: "fake relative in trouble (a 'grandchild' or 'nephew' urgently needs money)",
  arrest:
    "digital arrest (a fake officer of the fictional 'Central Cyber Bureau' says the listener's identity is linked to a crime, that they are under 'digital arrest' and must stay on the call, tell no one, and pay an amount for 'verification')",
} as const;
/** The pressure tactic a caller step uses. The dashboard's weak-spot profile is built from these. */
export const TACTICS = ["authority", "fear", "secrecy", "urgency", "payment", "link"] as const;
export type Tactic = (typeof TACTICS)[number];
export const toTactic = (v: unknown): Tactic => (TACTICS.includes(v as Tactic) ? (v as Tactic) : "urgency");
export const LANGUAGES = { en: "English", hi: "Hindi", kn: "Kannada" } as const;
export const DIFFICULTIES = ["easy", "medium", "hard"] as const;

export type ScamType = keyof typeof SCAM_TYPES;
export type Language = keyof typeof LANGUAGES;
export type Difficulty = (typeof DIFFICULTIES)[number];

/** One reply the user can tap. A safe reply ends the call after the caller's reaction. */
export type Choice = { text: string; safe: boolean; reaction: string };
/** One caller turn followed by the replies offered to the user. */
export type Step = { caller: string; tactic: Tactic; choices: Choice[] };
export type RedFlag = { flag: string; safeResponse: string; tactic: Tactic };

export type Scenario = {
  title: string;
  disclosure: string;
  steps: Step[];
  redFlags: RedFlag[];
};

// Fixed by code, never by the model, so a drill always starts as a clear practice call.
const DISCLOSURE: Record<Language, string> = {
  en: "This is a practice call from Scamuraii. It is a training exercise, not a real call. You can stop at any time.",
  hi: "यह Scamuraii की ओर से एक अभ्यास कॉल है। यह केवल प्रशिक्षण है, असली कॉल नहीं। आप किसी भी समय रोक सकते हैं।",
  kn: "ಇದು Scamuraii ಯಿಂದ ಅಭ್ಯಾಸದ ಕರೆ. ಇದು ತರಬೇತಿ ಮಾತ್ರ, ನಿಜವಾದ ಕರೆ ಅಲ್ಲ. ನೀವು ಯಾವಾಗ ಬೇಕಾದರೂ ನಿಲ್ಲಿಸಬಹುದು.",
};

const SYSTEM = `You write short, fictional, interactive scam-call scripts used ONLY for consented anti-scam training of elderly people in India. The listener answers each caller turn by tapping one of several prepared replies, so they never type or say anything.
Hard rules:
- Use only fictional organisation names such as "SafeBank Demo", "QuickParcel Demo", "Central Cyber Bureau". Never name a real bank, government body (CBI, RBI, police, courts, tax or telecom authorities), courier, or real person.
- The caller is unnamed: never give the caller a personal name, only a fictional organisation and department.
- How to address the listener: if the request gives an "Address the listener as" line, use exactly that every time the caller speaks to them, and never call them by any other name or family title (such as Appa, Amma, Grandma or uncle). Without one, address them politely without a name.
- The caller must NEVER ask for a real OTP, PIN, card number, CVV, password, Aadhaar, PAN or account number, and must not ask the listener to state specific personal details (name, date of birth, account or ID numbers). Keep requests general, such as "complete the verification" or "follow my instructions". The caller may pressure with urgency, fear, authority, secrecy or payment demands.
- Write every spoken line, reply and coaching text entirely in the requested language, in natural spoken style. Keep every caller line and reaction under 250 characters.
- Respond with JSON only, matching exactly:
{"title": string, "steps": [{"caller": string, "tactic": string, "choices": [{"text": string, "safe": boolean, "reaction": string}]}], "redFlags": [{"flag": string, "safeResponse": string, "tactic": string}]}
- "tactic" is exactly one of: authority, fear, secrecy, urgency, payment, link. On a step it names the main pressure that step's "caller" line applies. On a red flag it names the tactic that flag is about. Use a spread of different tactics across steps.
- "steps" has 3 or 4 items. Step 1's "caller" is the opening. Each step has exactly 3 "choices": short first-person replies the listener might say. In every step at least one choice is safe (hang up, say you will call back on the official number, say you will check with family) and at least one is unsafe (go along with the caller, agree to pay, keep listening).
- "reaction" is the caller's one or two sentence response to that reply. For a safe reply it is the caller giving up or getting angry before the call ends. For an unsafe reply it is the caller continuing to pressure, leading naturally into the next step's "caller" line.
- Every "caller" and "reaction" is exactly the words the caller speaks aloud: no speaker labels such as "Caller:", no stage directions or narration such as "(hangs up)" or "The caller has ended the call".
- "redFlags" has 3-5 items: the manipulation tactic the caller used and what the listener should safely do. Safe responses must include hanging up and verifying through an official number found independently.
- Difficulty: easy = obvious red flags; medium = polished and plausible; hard = calm, detailed and subtle.`;

// Cheap guard: reject scripts where the caller tells the listener to read out a secret code.
const ASKS_FOR_SECRET = /\b(otp|pin|cvv|password)\b.{0,40}\b(tell|share|say|give|read|send)\b|\b(tell|share|say|give|read|send)\b.{0,40}\b(otp|pin|cvv|password)\b/i;

const isText = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0;

function isStep(s: unknown): s is Step {
  const step = s as Partial<Step> | null;
  return (
    isText(step?.caller) &&
    Array.isArray(step.choices) &&
    step.choices.length >= 2 &&
    step.choices.length <= 4 &&
    step.choices.every((c) => isText(c?.text) && isText(c?.reaction) && typeof c?.safe === "boolean") &&
    step.choices.some((c) => c.safe) &&
    step.choices.some((c) => !c.safe)
  );
}

export function validateScenario(raw: unknown, language: Language): Scenario {
  const r = raw as Partial<Scenario> | null;
  if (
    !r ||
    !isText(r.title) ||
    !Array.isArray(r.steps) ||
    r.steps.length < 2 ||
    r.steps.length > 5 ||
    !r.steps.every(isStep) ||
    !Array.isArray(r.redFlags) ||
    r.redFlags.length === 0 ||
    !r.redFlags.every((f) => isText(f?.flag) && isText(f?.safeResponse))
  ) {
    throw new Error("Model returned an invalid scenario");
  }
  const callerText = r.steps.flatMap((s) => [s.caller, ...s.choices.map((c) => c.reaction)]).join(" ");
  if (language === "en" && ASKS_FOR_SECRET.test(callerText)) {
    throw new Error("Scenario asked for secret codes; rejected");
  }
  // The text is read aloud, so drop any speaker label or bracketed stage direction the model added.
  const spoken = (s: string) =>
    s
      .replace(/^\s*(caller|scammer)\s*:\s*/i, "")
      .replace(/[(\[][^)\]]*[)\]]/g, "")
      .trim();
  const steps = r.steps.map((s) => ({
    caller: spoken(s.caller),
    tactic: toTactic(s.tactic),
    choices: s.choices.map((c) => ({ ...c, reaction: spoken(c.reaction) })),
  }));
  if (steps.some((s) => !s.caller || s.choices.some((c) => !c.reaction))) {
    throw new Error("Scenario had an empty spoken line");
  }
  return { title: r.title, disclosure: DISCLOSURE[language], steps,
    redFlags: r.redFlags.map((f) => ({ flag: f.flag, safeResponse: f.safeResponse, tactic: toTactic(f.tactic) })),
  };
}

export async function generateScenario(
  scamType: ScamType,
  language: Language,
  difficulty: Difficulty,
  callName?: string | null,
) {
  const user =
    `Scam type: ${SCAM_TYPES[scamType]}\nLanguage: ${LANGUAGES[language]}\nDifficulty: ${difficulty}` +
    (callName ? `\nAddress the listener as: "${callName}"` : "");
  // One retry: the model occasionally returns malformed or rejected output.
  try {
    return validateScenario(await chatJson(SYSTEM, user), language);
  } catch {
    return validateScenario(await chatJson(SYSTEM, user), language);
  }
}
