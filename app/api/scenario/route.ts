import {
  DIFFICULTIES,
  LANGUAGES,
  SCAM_TYPES,
  generateScenario,
  type Difficulty,
  type Language,
  type ScamType,
} from "@/lib/scenario";
import { rateLimit } from "@/lib/rate-limit";
import { readyScenario } from "@/lib/ready-scenarios";

export async function POST(request: Request) {
  const limited = rateLimit(request, "scenario", 20);
  if (limited) return limited;

  const { scamType, language, difficulty } = (await request.json().catch(() => null)) ?? {};

  if (
    !Object.hasOwn(SCAM_TYPES, scamType) ||
    !Object.hasOwn(LANGUAGES, language) ||
    !DIFFICULTIES.includes(difficulty)
  ) {
    return Response.json(
      {
        error: "Invalid input",
        scamTypes: Object.keys(SCAM_TYPES),
        languages: Object.keys(LANGUAGES),
        difficulties: DIFFICULTIES,
      },
      { status: 400 },
    );
  }

  try {
    return Response.json(
      await generateScenario(scamType as ScamType, language as Language, difficulty as Difficulty),
    );
  } catch (e) {
    // The AI service is down or its key has run out: play a ready-made English call so the drill still works.
    // `offline` tells the page the script is English whatever language was asked for.
    console.error(e);
    return Response.json({ ...readyScenario(scamType as ScamType), offline: true });
  }
}
