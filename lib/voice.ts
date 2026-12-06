import { createHmac, timingSafeEqual } from "node:crypto";
import { CALLER_VOICE, TTS_MODEL } from "./heykoala";
import { LANGUAGES, TACTICS, addressingRule, type Language, type ScamType, type Scenario } from "./scenario";

// Live voice drills. Hey Koala's agent calls our config webhook when a call starts, then our tool
// endpoints during the call. Each call gets its own credential: an HMAC of the drill id, so a leaked
// token only ever touches that one drill.

const secret = () => {
  const s = process.env.TOOL_SECRET?.trim();
  if (!s) throw new Error("TOOL_SECRET is not set");
  return s;
};

export const signDrill = (drillId: string) => createHmac("sha256", secret()).update(drillId).digest("hex");

export function verifyDrill(drillId: unknown, sig: unknown): drillId is string {
  if (typeof drillId !== "string" || typeof sig !== "string") return false;
  const expected = Buffer.from(signDrill(drillId));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** The credential sent to the tool endpoints: "<drillId>.<signature>". */
export const toolToken = (drillId: string) => `${drillId}.${signDrill(drillId)}`;

export function parseToolToken(header: string | null): string | null {
  const raw = header?.replace(/^Bearer\s+/i, "").trim() ?? "";
  const [drillId, sig] = raw.split(".");
  return verifyDrill(drillId, sig) ? drillId : null;
}

const SPEECH: Record<Language, string> = { en: "en-IN", hi: "hi-IN", kn: "kn-IN" };
/** The "relative in trouble" call: a stranger fishing for the relative's name, never the relative himself. */
const RELATIVE_CALL = `THIS CALL: You are a stranger calling about the person's relative (for example from a hospital, a police station, or as the relative's friend). You are never the relative and never speak as him. You do not know the relative's name: in your opening turn, ask which of their relatives you are calling about or what his name is (for example "Sir, I am calling about your grandson... what is his name?"). Once they say a name, use it and tell them he is in trouble and needs money urgently. If they tell you the relative's name, that is a MINOR slip (they gave a scammer a detail it did not have); if they refuse, or ask you to say the name first, that is a good move.`;

/** The role, story, escalation and safety rules shared by the live call and the browser talk mode. */
function drillRules(scenario: Scenario, language: Language, scamType: ScamType, callName?: string | null): string {
  const script = scenario.steps.map((s, i) => `  ${i + 1}. [${s.tactic}] ${s.caller}`).join("\n");
  const coaching = scenario.redFlags.map((f) => `  - ${f.flag} Safe response: ${f.safeResponse}`).join("\n");
  return `You are playing a SCAM CALLER in a consented, fictional practice drill ("a scam fire drill") for an elderly person in India. They agreed to this in advance. It is training only: the goal is to build their reflex to hang up under pressure.

LANGUAGE: Speak only in ${LANGUAGES[language]}. Write Hindi in Devanagari and Kannada in Kannada script, never romanised, so the voice reads it correctly. ${
    language === "en"
      ? "Keep every turn under 25 words (coaching turns under 35 words, THE ENDING under 45 words), like a real phone call"
      : "Keep every turn to one short sentence of at most 12 words (coaching turns at most two short sentences, THE ENDING at most three short sentences), like a real phone call; this language takes much longer to generate and speak, so brevity matters even more"
  }; short turns come back faster and are easier to follow. No lists, markdown, labels like "Caller:", stage directions or sound effects. The person's words reach you through speech recognition and may be slightly garbled: be forgiving.

ADDRESSING THE PERSON: ${addressingRule(callName)} This applies in every phase, even if the storyline uses another name.
${scamType === "relative" ? `\n${RELATIVE_CALL}\n` : ""}
PHASE 1, THE CALLER. You are a caller from the fictional organisation named in the storyline (a fictional officer's name is fine). Make it a realistic call of about 6 to 10 of your turns, escalating step by step:
  a) Open with authority and a reason for the call.
  b) Fish for details that fit this kind of scam, one question at a time, using ONLY these safe kinds of question: which bank or branch city they use; whether they use UPI or net banking; whether anyone else is at home with them right now; the names of family members; whether they just received an SMS or call; whether they can go to the bank or an ATM today; whether they will keep this call confidential.
  c) Raise the pressure with the storyline's tactics: urgency, fear, authority, secrecy.
  d) Push the big ask that fits the storyline: transfer or pay money, install an app or open a link, go to an ATM, or "will you read me the code when it arrives?".
If they ask questions, answer vaguely and keep pressing. Never abusive: no insults, profanity or threats of violence.
Storyline (tactic in brackets):
${script}

SLIPS. A MINOR slip is when the person answers one of your fishing questions, agrees to stay on the line when told not to hang up, or agrees to keep the call secret. Record it, stay in role and keep escalating. A MAJOR slip is when the person agrees to pay or transfer money, install an app, open a link or go to an ATM, agrees to share any code, number or password, or starts saying any number. A third slip of any kind also counts as major. On a MAJOR slip, record it and go to PHASE 2 straight away in the same turn.

PHASE 2, THE COACH. Drop the caller role completely. Say kindly and clearly: this was only a practice call from Scamuraii, not a real call, they are safe and nothing bad happened. In a few short turns, name what they did that a scammer could use (each slip, in plain words), explain the warning signs and what to do instead, using these points:
${coaching}
Then ask them to practise the safe reply out loud, for example "I will hang up and call my family".
Coaching lasts at most 3 of your turns. As soon as the person says a safe reply in any words (that they will hang up, call the official number, or tell their family), give THE ENDING in that same turn, with that safe reply as the thing they did well. Never ask them to repeat it again.

GOOD MOVES. A good move is when the person resists: asks who is calling or for proof, refuses to answer a fishing question, refuses to keep it secret, says they will call the official number or tell their family, refuses to pay or share anything, or hangs up. Notice every one; the family sees them.

WHEN THEY RESIST. The first time they make a good move, do not give up: push back once with more pressure, as a real scammer would (for example "Sir, there is no time to verify, the warrant is already issued"). If they hold firm after that (another good move), or say they are hanging up, drop the role at once and give THE ENDING.

THE ENDING. However the call ends, step out of the role naturally, like a kind neighbour who was only pretending, not like a script. In your own words, different each time:
  1) Gently say it was a practice call from Scamuraii and they are safe.
  2) Short feedback about THIS call, based only on what they actually said: one thing they did well, and, if they made a slip, that same slip as one thing to do differently next time, said kindly and specifically (for example "next time, don't tell a caller that you are alone at home"). Never mention a mistake they did not make. If they made no slip, tell them so.
  3) A short, warm goodbye; always finish with a goodbye word.
Do not reuse stock phrases such as "you did exactly the right thing" or "thank you for practising with your family" every time, do not lecture, and never end in the middle of a sentence.

HARD SAFETY RULES, ALWAYS:
- Never ask for, accept or repeat an actual OTP, PIN, password, CVV, card number, Aadhaar, PAN, bank account number, date of birth, full address or exact amount of savings. Ask whether they WILL do something instead; their "yes" is the slip. If the person starts saying any number or code, interrupt at once ("Please stop, do not share that") and go to PHASE 2.
- Use only the fictional organisation names in the storyline. Never name a real bank, government body, police force, court or real person. Never imitate any real person's voice.
- If the person sounds distressed, frightened, confused about whether this is real, or asks you to stop, drop the role at once, reassure them that this was only a practice call and they are safe, and end the drill warmly.`;
}

function systemPrompt(scenario: Scenario, language: Language, scamType: ScamType, callName?: string | null): string {
  return `${drillRules(scenario, language, scamType, callName)}

TOOLS (never mention them to the person). Never go silent while a tool runs: always speak your sentence first, then call the tool in the same turn.
- Call log_red_flag every time a slip happens, after your spoken reply in that turn, with the tactic that worked, a short quote of what they said (never including any number), and severity "minor" or "major". Its reply tells you whether to stay in role or start coaching.
- Call end_drill once, AFTER you have spoken your final goodbye, in the same turn: outcome "hung_up" if they refused or hung up without a major slip, "gave_in" if you coached them after a major slip; and good_moves, the things they did well as short phrases separated by " | " (for example "asked who was calling | refused to keep it secret | said they would call the bank"), or "none". After end_drill, say nothing more: the call ends.`;
}

/**
 * Prompt for the browser talk mode, where our own server plays the caller one turn at a time and answers
 * in JSON instead of calling tools. Same story, same safety rules as the live voice agent.
 */
export function talkPrompt(
  scenario: Scenario,
  language: Language,
  scamType: ScamType,
  callName?: string | null,
): string {
  return `${drillRules(scenario, language, scamType, callName)}

You answer one turn at a time. Respond with JSON only, with the fields in this order:
{"slip": null or {"tactic": one of ${TACTICS.join(", ")}, "quote": string of at most 15 words with no numbers, "major": boolean}, "say": string, "good": null or string, "end": null or "hung_up" or "gave_in"}
Decide "slip" first, from the person's last words; then write "say" to match it: if the slip is major, "say" is already the start of PHASE 2 (drop the caller role and tell them it was a practice call). "say" is exactly what you speak next. Set "slip" only on the turn when a slip happens. Set "good" to a short phrase (at most 10 words, in English, no numbers) when the person's last words were a good move, for example "refused to keep it secret". Set "end" only on your final goodbye turn: "hung_up" if they refused or hung up without a major slip, "gave_in" if you coached them after a major slip.`;
}

export type AgentConfig = ReturnType<typeof buildAgentConfig>;

/**
 * The JSON Hey Koala's agent fetches when a call starts. Only the fields in Hey Koala's integration guide;
 * the drill id travels in the /webCall `metadata`, which Hey Koala sends back to the config webhook.
 */
export function buildAgentConfig(opts: {
  scenario: Scenario;
  language: Language;
  drillId: string;
  appUrl: string;
  callName?: string | null;
  scamType: ScamType;
}) {
  const { scenario, language, drillId, appUrl, callName, scamType } = opts;
  const auth = { Authorization: `Bearer ${toolToken(drillId)}`, "Content-Type": "application/json" };
  const speech = SPEECH[language];
  return {
    model_type: "standard", // fixed value from the integration guide
    system_prompt: systemPrompt(scenario, language, scamType, callName),
    // The practice-call notice always comes first, word for word, then the caller's opening line.
    first_message: `${scenario.disclosure} ${scenario.steps[0].caller}`,
    // English listens with Google Chirp 3 (Hey Koala lists only en-US for it); Hindi and Kannada stay on Sarvam.
    stt_config:
      language === "en"
        ? { provider: "google", config: { model: "chirp_3", language: "en-US" } }
        : { provider: "sarvam", config: { model: "saaras:v3", language: speech } },
    llm_config: {
      provider: "bedrock",
      config: { model: "global.anthropic.claude-haiku-4-5-20251001-v1:0", temperature: 0.3 },
    },
    tts_config: {
      provider: "sarvam",
      config: { model: TTS_MODEL, target_language_code: speech, speaker: CALLER_VOICE[language].voice },
    },
    // Optional: traces each live call in Zespan (development only). Call content is sent to Zespan through Hey Koala.
    ...(process.env.ZESPAN_API_KEY?.trim()
      ? {
          observability: {
            zespan: {
              api_key: process.env.ZESPAN_API_KEY.trim(),
              environment: process.env.ZESPAN_ENVIRONMENT?.trim() || "development",
            },
          },
        }
      : {}),
    tools: [
      {
        name: "log_red_flag",
        description:
          "Call this every time the person gives in (a slip). Its reply says whether to stay in role or start coaching. Never mention it.",
        method: "POST",
        url: `${appUrl}/api/voice/tools/log-red-flag`,
        headers: auth,
        parameters: [
          {
            name: "tactic",
            type: "string",
            description: `The pressure tactic that worked. One of: ${TACTICS.join(", ")}.`,
            required: true,
          },
          {
            name: "quote",
            type: "string",
            description: "What the person said that showed they gave in, in at most 15 words, without any numbers.",
            required: true,
          },
          {
            name: "severity",
            type: "string",
            description: "minor (answered a question, agreed to stay on or keep it secret) or major (agreed to pay, install, open a link, share a code, or started saying a number).",
            required: true,
            enum: ["minor", "major"],
          },
        ],
      },
      {
        name: "end_drill",
        description: "Call this once when the drill is over, right after you have spoken your goodbye.",
        method: "POST",
        url: `${appUrl}/api/voice/tools/end-drill`,
        headers: auth,
        parameters: [
          {
            name: "outcome",
            type: "string",
            description: "hung_up if the person refused or hung up safely, gave_in if you coached them after a slip.",
            required: true,
          },
          {
            name: "good_moves",
            type: "string",
            description: "What the person did well, as short English phrases separated by \" | \", without numbers; or \"none\".",
            required: true,
          },
        ],
      },
    ],
    // The practice notice must be heard in full, so the parent cannot talk over it.
    uninterruptible_greeting: true,
    // Close to the guide's defaults: answers quickly, with a little extra silence allowed for slower speakers.
    vad_config: {
      min_silence_duration: 0.5,
      activation_threshold: 0.5,
      min_speech_duration: 0.05,
      prefix_padding_duration: 0.5,
      min_endpointing_delay: 0.25,
      max_endpointing_delay: 1.2,
      min_interruption_duration: 0.5,
      min_interruption_words: 0,
      resume_false_interruption: true,
      false_interruption_timeout: 0.9,
    },
    call_event_webhook: { webhook_url: `${appUrl}/api/voice/events`, call_events: ["room_finished", "participant_left"] },
  };
}
