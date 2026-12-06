// The only module that talks to Hey Koala. Swap this file to change voice provider.
import type { Language } from "./scenario";

const PROVIDER = "sarvam";
/** Sarvam's low-latency model. Its voices are per language, so each language has its own caller voice. */
export const TTS_MODEL = "bulbul:v4-flash";
export const CALLER_VOICE: Record<Language, { voice: string; language: string }> = {
  en: { voice: "deven_en_conversation", language: "en-IN" },
  hi: { voice: "amit_hi_conversational", language: "hi-IN" },
  kn: { voice: "chetan_kn_conversation", language: "kn-IN" },
};
const MODEL = TTS_MODEL;
const TTS_TIMEOUT_MS = 15_000;
const VOICES = CALLER_VOICE;

/** Returns MP3 audio for `text`. Nothing is stored. */
export async function synthesize(text: string, language: Language): Promise<ArrayBuffer> {
  const key = process.env.HEYKOALA_API_KEY?.trim();
  const base = (process.env.HEYKOALA_BASE_URL || "https://worker.heykoala.ai").trim().replace(/\/$/, "");
  if (!key) throw new Error("HEYKOALA_API_KEY is not set");

  // A sentence normally takes about 1 s. If a request stalls or fails, try once more rather than going silent.
  const once = async () => {
    const res = await fetch(`${base}/tts`, {
      method: "POST",
      headers: { "X-API-Key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ provider: PROVIDER, model: MODEL, text, ...VOICES[language] }),
      signal: AbortSignal.timeout(TTS_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`Hey Koala ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return res.arrayBuffer();
  };
  return once().catch(once);
}

/**
 * Starts a live voice call. Returns the token the browser uses to join the LiveKit room. The agent then
 * POSTs to `webhookUrl` to learn how to behave, so that URL must be reachable from the internet.
 */
export async function createWebCall(opts: {
  name: string;
  identity: string;
  webhookUrl: string;
  metadata: Record<string, unknown>;
}): Promise<{ token: string; roomName: string; agentName: string }> {
  const key = process.env.HEYKOALA_API_KEY?.trim();
  const base = (process.env.HEYKOALA_BASE_URL || "https://worker.heykoala.ai").trim().replace(/\/$/, "");
  if (!key) throw new Error("HEYKOALA_API_KEY is not set");

  const res = await fetch(`${base}/webCall`, {
    method: "POST",
    headers: { "X-API-Key": key, "Content-Type": "application/json" },
    body: JSON.stringify({
      participant_name: opts.name,
      participant_identity: opts.identity,
      webhook_url: opts.webhookUrl,
      metadata: opts.metadata,
      // As the integration guide shows: filters background voices, useful in a noisy living room.
      noise_cancellation: true,
      noise_cancellation_provider: "krisp_viva",
      noise_cancellation_level: 75,
    }),
  });
  if (!res.ok) throw new Error(`Hey Koala ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  return { token: data.token, roomName: data.room_name, agentName: data.agent_name };
}
