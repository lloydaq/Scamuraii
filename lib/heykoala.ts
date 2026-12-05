// The only module that talks to Hey Koala. Swap this file to change voice provider.
import type { Language } from "./scenario";

const PROVIDER = "sarvam";
const MODEL = "bulbul:v3";
const VOICES: Record<Language, { voice: string; language: string }> = {
  en: { voice: "shubh", language: "en-IN" },
  hi: { voice: "shubh", language: "hi-IN" },
  kn: { voice: "shubh", language: "kn-IN" },
};

/** Returns MP3 audio for `text`. Nothing is stored. */
export async function synthesize(text: string, language: Language): Promise<ArrayBuffer> {
  const key = process.env.HEYKOALA_API_KEY?.trim();
  const base = (process.env.HEYKOALA_BASE_URL || "https://worker.heykoala.ai").trim().replace(/\/$/, "");
  if (!key) throw new Error("HEYKOALA_API_KEY is not set");

  const res = await fetch(`${base}/tts`, {
    method: "POST",
    headers: { "X-API-Key": key, "Content-Type": "application/json" },
    body: JSON.stringify({ provider: PROVIDER, model: MODEL, text, ...VOICES[language] }),
  });
  if (!res.ok) throw new Error(`Hey Koala ${res.status}: ${(await res.text()).slice(0, 300)}`);
  return res.arrayBuffer();
}
