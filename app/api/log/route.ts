import { rateLimit } from "@/lib/rate-limit";
import { DIFFICULTIES, LANGUAGES, SCAM_TYPES } from "@/lib/scenario";
import { admin } from "@/lib/supabase";

// Anonymous practice calls (no family invite) log only metadata. No audio, transcript, reply text
// or anything that identifies a person.
export async function POST(request: Request) {
  const limited = rateLimit(request, "log", 40);
  if (limited) return limited;

  const b = (await request.json().catch(() => null)) ?? {};

  if (
    !Object.hasOwn(SCAM_TYPES, b.scamType) ||
    !Object.hasOwn(LANGUAGES, b.language) ||
    !DIFFICULTIES.includes(b.difficulty) ||
    typeof b.endedSafely !== "boolean" ||
    typeof b.stoppedEarly !== "boolean" ||
    !Number.isInteger(b.stepsTaken) ||
    b.stepsTaken < 0 ||
    b.stepsTaken > 10
  ) {
    return Response.json({ error: "Invalid input" }, { status: 400 });
  }

  try {
    const { error } = await admin().from("drill_logs").insert({
      scam_type: b.scamType,
      language: b.language,
      difficulty: b.difficulty,
      ended_safely: b.endedSafely,
      steps_taken: b.stepsTaken,
      stopped_early: b.stoppedEarly,
    });
    if (error) throw error;
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return Response.json({ error: "Could not log drill" }, { status: 502 });
  }
}
