import { synthesize } from "@/lib/heykoala";
import { rateLimit } from "@/lib/rate-limit";
import { LANGUAGES, type Language } from "@/lib/scenario";

const MAX_CHARS = 600;

export async function POST(request: Request) {
  const limited = rateLimit(request, "tts", 200);
  if (limited) return limited;

  const { text, language } = (await request.json().catch(() => null)) ?? {};

  if (
    typeof text !== "string" ||
    !text.trim() ||
    text.length > MAX_CHARS ||
    !Object.hasOwn(LANGUAGES, language)
  ) {
    return Response.json({ error: "Invalid input" }, { status: 400 });
  }

  try {
    const audio = await synthesize(text, language as Language);
    return new Response(audio, { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "no-store" } });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not synthesize speech" }, { status: 502 });
  }
}
