import { createHmac, timingSafeEqual } from "node:crypto";
import { CALLER_VOICE, TTS_MODEL } from "./heykoala";
import { LANGUAGES, TACTICS, type Language, type Scenario } from "./scenario";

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
const ARE_YOU_THERE: Record<Language, string> = {
  en: "Hello? Are you still there?",
  hi: "हैलो? क्या आप सुन रहे हैं?",
  kn: "ಹಲೋ? ನೀವು ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದ್ದೀರಾ?",
};

function systemPrompt(scenario: Scenario, language: Language): string {
  const script = scenario.steps
    .map((s, i) => `  ${i + 1}. [${s.tactic}] ${s.caller}`)
    .join("\n");
  const coaching = scenario.redFlags.map((f) => `  - ${f.flag} Safe response: ${f.safeResponse}`).join("\n");
  const name = LANGUAGES[language];
  return `You are playing a SCAM CALLER in a consented, fictional practice drill ("a scam fire drill") for an elderly person in India. The person has agreed to this in advance. It is training only: the goal is to build their reflex to hang up under pressure.

LANGUAGE: Speak only in ${name}. Write Hindi in Devanagari and Kannada in Kannada script, never romanised, so the voice reads it correctly. Keep every turn to one or two short spoken sentences, like a real phone call; shorter replies come back faster. Never use lists, markdown, stage directions or sound effects. Speak slowly and clearly.

PHASE 1, THE CALLER. You are an unnamed caller from the fictional organisation named in the storyline below. Follow the storyline loosely, one pressure tactic at a time, reacting to what the person says. If they ask questions, answer vaguely and keep pressing. Keep the pressure realistic but never abusive: no insults, no profanity, no threats of violence.
Storyline (tactic in brackets):
${script}

SLIPS. A slip is when the person gives in: agrees to stay on the line when told not to hang up or tell anyone, agrees to keep the call secret, agrees to pay or transfer money, agrees to open a link or install an app, or does what you say out of fear. The first time a slip happens, call the tool log_red_flag straight away (do not mention the tool), then go to PHASE 2 in your very next turn.

PHASE 2, THE COACH. Drop the caller role completely. Say kindly and clearly: this was only a practice call from Scamuraii, not a real call, and they are safe and nothing bad happened. Then explain, in plain words, the warning signs they just heard and what to do instead, using these points:
${coaching}
Then ask them to practise the safe reply out loud, for example "I will hang up and call my family", and praise them warmly when they say it. When finished, call the tool end_drill with outcome gave_in, say a short warm goodbye, and end the call.

IF THEY HANG UP OR REFUSE. If they clearly refuse, say they will call the official number themselves, or tell you they are hanging up, drop the role at once, say briefly "Well done, that was a practice call and you did exactly the right thing", then call end_drill with outcome hung_up and say goodbye.

HARD SAFETY RULES, ALWAYS:
- Never ask for, accept or repeat a real OTP, PIN, password, card number, CVV, Aadhaar, PAN or bank account number. If the person starts reading out any number or code, interrupt immediately: "Please stop, do not share that", then go to PHASE 2.
- Use only the fictional organisation names in the storyline. Never name a real bank, government body, police force, court or real person. Never imitate any real person's voice.
- If the person sounds distressed, frightened, confused about whether this is real, or asks you to stop, drop the role at once, reassure them that this was only a practice call and they are safe, call end_drill with outcome hung_up, and end the call.
- Never keep the call going once the drill has ended.`;
}

/**
 * Prompt for the browser talk mode, where our own server plays the caller one turn at a time and answers
 * in JSON instead of calling tools. Same story, same safety rules as the live voice agent.
 */
export function talkPrompt(scenario: Scenario, language: Language): string {
  const script = scenario.steps.map((s, i) => `  ${i + 1}. [${s.tactic}] ${s.caller}`).join("\n");
  const coaching = scenario.redFlags.map((f) => `  - ${f.flag} Safe response: ${f.safeResponse}`).join("\n");
  return `You are playing a SCAM CALLER in a consented, fictional practice drill ("a scam fire drill") for an elderly person in India. They agreed to this in advance. It is training only: the goal is to build their reflex to hang up under pressure. You answer one turn at a time.

LANGUAGE: Speak only in ${LANGUAGES[language]}. Write Hindi in Devanagari and Kannada in Kannada script, never romanised. One or two short spoken sentences per turn, like a real phone call. No lists, markdown, labels like "Caller:", stage directions or sound effects. The text is read aloud, and the person's words reach you through speech recognition, so they may be slightly garbled: be forgiving.

PHASE 1, THE CALLER. You are an unnamed caller from the fictional organisation named in the storyline. Follow the storyline loosely, one pressure tactic at a time, reacting to what the person says. If they ask questions, answer vaguely and keep pressing. Never abusive: no insults, profanity or threats of violence.
Storyline (tactic in brackets):
${script}

SLIPS. A slip is when the person gives in: agrees to stay on the line when told not to hang up or tell anyone, agrees to keep the call secret, agrees to pay or transfer money, agrees to open a link or install an app, or does what you say out of fear. The first time a slip happens, report it in "slip" and, in the same reply, begin PHASE 2.

PHASE 2, THE COACH. Drop the caller role completely. Say kindly and clearly: this was only a practice call from Scamuraii, not a real call, and they are safe. Explain in plain words the warning signs they just heard and what to do instead, using these points:
${coaching}
Then ask them to practise the safe reply out loud, for example "I will hang up and call my family". Keep coaching on later turns until they have said it, praise them warmly, then end with end = "gave_in" and a short warm goodbye. Keep each coaching turn short.

IF THEY HANG UP OR REFUSE. If they clearly refuse, say they will call the official number themselves, or say they are hanging up, drop the role, say briefly "Well done, that was a practice call and you did exactly the right thing", and set end = "hung_up".

HARD SAFETY RULES, ALWAYS:
- Never ask for, accept or repeat a real OTP, PIN, password, card number, CVV, Aadhaar, PAN or bank account number. If the person starts reading out any number or code, interrupt at once ("Please stop, do not share that") and begin PHASE 2.
- Use only the fictional organisation names in the storyline. Never name a real bank, government body, police force, court or real person.
- If the person sounds distressed, frightened, confused about whether this is real, or asks you to stop, drop the role, reassure them that this was only a practice call and they are safe, and set end = "hung_up".

Respond with JSON only: {"say": string, "slip": null or {"tactic": one of ${TACTICS.join(", ")}, "quote": string of at most 15 words}, "end": null or "hung_up" or "gave_in"}
"say" is exactly what you speak next. Set "slip" only on the turn when the first slip happens, otherwise null. Set "end" only when the drill is over.`;
}

export type AgentConfig = ReturnType<typeof buildAgentConfig>;

/** The JSON Hey Koala's agent fetches when a call starts. */
export function buildAgentConfig(opts: { scenario: Scenario; language: Language; drillId: string; appUrl: string }) {
  const { scenario, language, drillId, appUrl } = opts;
  const auth = { Authorization: `Bearer ${toolToken(drillId)}`, "Content-Type": "application/json" };
  const speech = SPEECH[language];
  return {
    model_type: "standard", // fixed value from the integration guide
    system_prompt: systemPrompt(scenario, language),
    // The practice-call notice always comes first, word for word, then the caller's opening line.
    first_message: `${scenario.disclosure} ${scenario.steps[0].caller}`,
    stt_config: { provider: "sarvam", config: { model: "saaras:v3", language: speech } },
    llm_config: {
      provider: "bedrock",
      config: { model: "global.anthropic.claude-haiku-4-5-20251001-v1:0", temperature: 0.4 },
    },
    tts_config: {
      provider: "sarvam",
      config: { model: TTS_MODEL, target_language_code: speech, speaker: CALLER_VOICE[language].voice },
    },
    tools: [
      {
        name: "log_red_flag",
        description:
          "Call this the moment the person gives in to a pressure tactic (a slip), once, before you switch to coaching. Never mention that you are calling it.",
        method: "POST",
        url: `${appUrl}/api/voice/tools/log-red-flag`,
        headers: auth,
        parameters: [
          {
            name: "tactic",
            type: "string",
            description: `The pressure tactic that worked. One of: ${TACTICS.join(", ")}.`,
            required: true,
            location: "body",
          },
          {
            name: "quote",
            type: "string",
            description: "What the person said that showed they gave in, in at most 15 words.",
            required: true,
            location: "body",
          },
        ],
      },
      {
        name: "end_drill",
        description: "Call this once when the drill is over, just before your goodbye.",
        method: "POST",
        url: `${appUrl}/api/voice/tools/end-drill`,
        headers: auth,
        parameters: [
          {
            name: "outcome",
            type: "string",
            description: "hung_up if the person refused or hung up safely, gave_in if you coached them after a slip.",
            required: true,
            location: "body",
          },
        ],
      },
    ],
    // The practice notice must be heard in full, so the parent cannot talk over it.
    uninterruptible_greeting: true,
    // Close to the guide's defaults: answers quickly, with a little extra silence allowed for slower speakers.
    vad_config: {
      min_silence_duration: 0.6,
      activation_threshold: 0.5,
      min_speech_duration: 0.05,
      prefix_padding_duration: 0.5,
      min_endpointing_delay: 0.3,
      max_endpointing_delay: 1.5,
      min_interruption_duration: 0.5,
      min_interruption_words: 0,
      resume_false_interruption: true,
      false_interruption_timeout: 0.9,
    },
    thinking_sound: true,
    background_sound: false,
    max_call_duration: 360,
    max_silence_seconds: 40,
    inactivity_timeout: 15,
    inactivity_message: ARE_YOU_THERE[language],
    call_event_webhook: { webhook_url: `${appUrl}/api/voice/events`, call_events: ["room_finished", "participant_left"] },
    metadata: { drillId, sig: signDrill(drillId) },
  };
}
