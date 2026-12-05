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
    console.error(e);
    return Response.json({ error: "Could not generate scenario" }, { status: 502 });
  }
}
