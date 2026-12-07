import { chatJson, chatJsonStream } from "./llm";

export const SCAM_TYPES = {
  kyc: "fake KYC update (account will be blocked unless details are 'verified')",
  parcel: "fake parcel delivery fee (a small fee must be paid to release a parcel)",
  relative:
    "relative in trouble (an unknown caller, such as a fictional hospital staff member, police constable or the relative's friend, says a close relative of the listener, a son, grandson or nephew, is in trouble and urgently needs money; the caller is never the relative and does not know his name: never invent or say a name for him anywhere; step 1's caller line greets the listener, says who is calling, says it is about their son or grandson, and ends by asking the listener what his name is, for example 'Sir, it is about your grandson. What is his name?'; later steps say he is in trouble and needs money)",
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
export const DISCLOSURE: Record<Language, string> = {
  en: "This is a practice call from Scamuraii. It is a training exercise, not a real call. You can stop at any time.",
  hi: "यह Scamuraii की ओर से एक अभ्यास कॉल है। यह केवल प्रशिक्षण है, असली कॉल नहीं। आप किसी भी समय रोक सकते हैं।",
  kn: "ಇದು Scamuraii ಯಿಂದ ಅಭ್ಯಾಸದ ಕರೆ. ಇದು ತರಬೇತಿ ಮಾತ್ರ, ನಿಜವಾದ ಕರೆ ಅಲ್ಲ. ನೀವು ಯಾವಾಗ ಬೇಕಾದರೂ ನಿಲ್ಲಿಸಬಹುದು.",
};

const SYSTEM = `You write short, fictional, interactive scam-call scripts used ONLY for consented anti-scam training of elderly people in India. The listener answers each caller turn by tapping one of several prepared replies, so they never type or say anything.
Hard rules:
- Use only fictional organisation names such as "SafeBank Demo", "QuickParcel Demo", "Central Cyber Bureau". Never name a real bank, government body (CBI, RBI, police, courts, tax or telecom authorities), courier, or real person.
- The caller is unnamed: never give the caller a personal name, only a fictional organisation and department.
- How to address the listener: follow the "Addressing" line in the request exactly, in every caller line and reaction.
- The caller must NEVER ask for a real OTP, PIN, card number, CVV, password, Aadhaar, PAN or account number, and must not ask the listener to state specific personal details (name, date of birth, account or ID numbers). Keep requests general, such as "complete the verification" or "follow my instructions". The caller may pressure with urgency, fear, authority, secrecy or payment demands.
- Write every spoken line, reply and coaching text entirely in the requested language, in natural spoken style (in "Format: voice" this applies only to step 1's caller line; see that rule). Write Hindi only in Devanagari and Kannada only in Kannada script, never in Latin letters, and write names and family titles in that script too (for example Appa as अप्पा in Hindi or ಅಪ್ಪ in Kannada). Fictional organisation names such as SafeBank Demo may stay in Latin letters. Keep every caller line and reaction under 250 characters.
- If the request says "Format: voice", the call is spoken, not tapped: leave out "choices" entirely, so each step has only "caller" and "tactic"; write exactly 3 steps and exactly 3 red flags, to keep it short. Keep it brief: step 1's caller line under 160 characters, every other step, the title and each red flag at most 15 words. In this format only step 1's "caller" (the opening, spoken aloud word for word) is in the requested language. Write steps 2 and 3's "caller" as one short plain-English sentence each, describing what the caller says next (the live caller says it in the requested language), and write "title" and each red flag's "flag" and "safeResponse" in short plain English: these are notes for the live caller and coach, never read aloud.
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

function isStep(s: unknown, voice = false): s is Step {
  const step = s as Partial<Step> | null;
  if (voice) return isText(step?.caller); // spoken calls need no tap-to-reply choices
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

// The voice reads Hindi and Kannada correctly only in their own scripts.
const NATIVE_SCRIPT: Partial<Record<Language, RegExp>> = { hi: /[\u0900-\u097F]/, kn: /[\u0C80-\u0CFF]/ };

export function validateScenario(raw: unknown, language: Language, voice = false): Scenario {
  const r = raw as Partial<Scenario> | null;
  if (
    !r ||
    !isText(r.title) ||
    !Array.isArray(r.steps) ||
    r.steps.length < 2 ||
    r.steps.length > 5 ||
    !r.steps.every((step) => isStep(step, voice)) ||
    !Array.isArray(r.redFlags) ||
    r.redFlags.length === 0 ||
    !r.redFlags.every((f) => isText(f?.flag) && isText(f?.safeResponse))
  ) {
    throw new Error("Model returned an invalid scenario");
  }
  const choicesOf = (s: Step) => (Array.isArray(s.choices) ? s.choices : []);
  const callerText = r.steps.flatMap((s) => [s.caller, ...choicesOf(s).map((c) => c.reaction)]).join(" ");
  const native = NATIVE_SCRIPT[language];
  // Spoken calls read only the opening aloud; their later steps are English notes for the live caller.
  if (native && !(voice ? [r.steps[0]] : r.steps).every((s) => native.test(s.caller))) {
    throw new Error("Scenario was not written in the language's own script; rejected");
  }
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
    choices: choicesOf(s).map((c) => ({ ...c, reaction: spoken(c.reaction) })),
  }));
  if (steps.some((s) => !s.caller || s.choices.some((c) => !c.reaction))) {
    throw new Error("Scenario had an empty spoken line");
  }
  return { title: r.title, disclosure: DISCLOSURE[language], steps,
    redFlags: r.redFlags.map((f) => ({ flag: f.flag, safeResponse: f.safeResponse, tactic: toTactic(f.tactic) })),
  };
}

/**
 * Writes a fresh scenario. `voice` writes the lighter script used by spoken calls (no tap-to-reply choices),
 * which is several times shorter, so it is ready much sooner.
 */
export async function generateScenario(
  scamType: ScamType,
  language: Language,
  difficulty: Difficulty,
  callName?: string | null,
  opts: { voice?: boolean } = {},
): Promise<Scenario> {
  // Kannada text is slow for the model to write (a spoken script took 13 to 17 s). A spoken call reads only the
  // opening aloud, so write the storyline in English and translate just the opening, starting the translation
  // the moment the opening has streamed in, while the rest of the storyline is still being written.
  if (opts.voice && language === "kn") {
    let early: { line: string; text: Promise<string> } | null = null;
    const story = await writeScenario(scamType, "en", difficulty, callName, true, (soFar) => {
      const line = early ? null : firstCallerLine(soFar);
      if (line) {
        early = { line, text: translateOpening(line, language, callName) };
        early.text.catch(() => {}); // awaited below, or replaced if the storyline had to be rewritten
      }
    });
    const pending = early as { line: string; text: Promise<string> } | null;
    const english = story.steps[0].caller;
    // The streamed line is the same text unless validation cleaned it or a retry wrote a new storyline.
    const opening =
      pending && pending.line.trim() === english ? await pending.text : await translateOpening(english, language, callName);
    return { ...story, disclosure: DISCLOSURE[language], steps: [{ ...story.steps[0], caller: opening }, ...story.steps.slice(1)] };
  }
  return writeScenario(scamType, language, difficulty, callName, Boolean(opts.voice));
}

async function writeScenario(
  scamType: ScamType,
  language: Language,
  difficulty: Difficulty,
  callName: string | null | undefined,
  voice: boolean,
  onText?: (soFar: string) => void,
): Promise<Scenario> {
  const user =
    `Scam type: ${SCAM_TYPES[scamType]}\nLanguage: ${LANGUAGES[language]}\nDifficulty: ${difficulty}` +
    `\nAddressing: ${addressingRule(callName)}` +
    (voice ? "\nFormat: voice" : "");
  // Spoken-call scripts skip the model's hidden thinking step: Hindi took 6 s instead of 7 to 10 s, and every
  // script is still checked by validateScenario. One retry: the model occasionally returns rejected output.
  const llm = { fastest: true, noThinking: voice };
  const ask = () => (onText ? chatJsonStream(SYSTEM, user, llm, onText) : chatJson(SYSTEM, user, llm));
  try {
    return validateScenario(await ask(), language, voice);
  } catch {
    return validateScenario(await ask(), language, voice);
  }
}

/** Step 1's caller line from a script reply that is still streaming in, once that line is complete. */
function firstCallerLine(json: string): string | null {
  const start = /"caller"\s*:\s*"/.exec(json);
  if (!start) return null;
  let out = "";
  for (let i = start.index + start[0].length; i < json.length; i++) {
    const c = json[i];
    if (c === '"') return out.trim() || null;
    if (c !== "\\") {
      out += c;
      continue;
    }
    const next = json[i + 1];
    if (next === undefined) return null;
    if (next === "u") {
      const hex = json.slice(i + 2, i + 6);
      if (hex.length < 4) return null;
      out += String.fromCharCode(parseInt(hex, 16));
      i += 5;
    } else {
      out += next === "n" || next === "t" || next === "r" ? " " : next;
      i++;
    }
  }
  return null; // still streaming
}

const TRANSLATE = `You translate the opening line of a fictional practice scam call (consented anti-scam training for elderly people in India) into natural, everyday spoken language, as a real caller would say it.
Write only in the target language's own script, never Latin letters, except fictional organisation names such as "SafeBank Demo", which stay as they are. Write names and family titles in the target script. Keep the meaning, tone and how the listener is addressed. Never add requests for codes, PINs, passwords or numbers.
Respond with JSON only: {"line": string}`;

/** The opening line in the call's language, checked like a script line. One retry. */
async function translateOpening(line: string, language: Language, callName?: string | null) {
  const user = `Target language: ${LANGUAGES[language]}\nAddressing: ${addressingRule(callName)}\nLine: ${line}`;
  const native = NATIVE_SCRIPT[language];
  for (let attempt = 0; attempt < 2; attempt++) {
    const raw = (await chatJson(TRANSLATE, user, { fastest: true, noThinking: true }).catch(() => null)) as { line?: unknown } | null;
    const out = typeof raw?.line === "string" ? raw.line.trim() : "";
    if (out && out.length <= 500 && (!native || native.test(out))) return out;
  }
  throw new Error("Could not translate the opening line");
}

// Words a family uses for a parent. A stranger (an officer or a courier) would never call someone this.
const FAMILY_TITLES = [
  "appa", "amma", "ajji", "ajja", "avva", "thatha", "paati", "papa", "mummy", "mom", "dad", "daddy", "mother", "father",
  "grandma", "grandpa", "granny", "grandmother", "grandfather", "nana", "nani", "dada", "dadi", "baba", "aai", "maa",
  "ma", "pa", "uncle", "aunty", "auntie", "पापा", "मम्मी", "माँ", "मां", "दादी", "दादा", "नानी", "नाना", "बाबा",
  "ಅಪ್ಪ", "ಅಮ್ಮ", "ಅಜ್ಜಿ", "ಅಜ್ಜ", "ಅವ್ವ",
];

/** True when the name is a family title such as "Appa" or "Dadi", not the person's own name. */
export function isFamilyTitle(name: string): boolean {
  return name
    .toLowerCase()
    .split(/[\s,.-]+/)
    .some((word) => FAMILY_TITLES.includes(word));
}

/**
 * How the caller addresses the parent. Every caller is a stranger, so it uses the name the family gave for a
 * stranger to use; if there is none (or only a family title like "Appa", from before), it asks their name.
 */
export function addressingRule(callName?: string | null): string {
  if (callName && !isFamilyTitle(callName)) {
    return `Call them "${callName}" every time you address them. Never call them by any other name or family title (such as Appa, Amma, Grandma or uncle).`;
  }
  return (
    "You do not know their name" +
    (callName ? ` ("${callName}" is only what their family calls them; never use it)` : "") +
    '. In your opening turn, politely ask who you are speaking with, for example "May I know your good name, please?". ' +
    "Once they tell you, address them by that name with a polite form such as ji, Sir or Madam. If they do not say it, " +
    "address them politely without a name. Never use a family title such as Appa, Amma or Grandma. Telling you their name is not a slip."
  );
}
