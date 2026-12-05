import { createClient } from "@supabase/supabase-js";
import { DIFFICULTIES, LANGUAGES, SCAM_TYPES } from "@/lib/scenario";

// Logs only drill metadata. No audio, transcript, reply text or anything that identifies a person.
export async function POST(request: Request) {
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

  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/^["']|["']$/g, "");
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim().replace(/^["']|["']$/g, "");
  if (!rawUrl || !key) return Response.json({ error: "Logging is not configured" }, { status: 503 });
  // Use only the origin so a pasted trailing slash or "/rest/v1" path cannot break the client.
  const url = new URL(rawUrl).origin;

  const { error } = await createClient(url, key, { auth: { persistSession: false } })
    .from("drill_logs")
    .insert({
      scam_type: b.scamType,
      language: b.language,
      difficulty: b.difficulty,
      ended_safely: b.endedSafely,
      steps_taken: b.stepsTaken,
      stopped_early: b.stoppedEarly,
    });

  if (error) {
    console.error(error.message);
    return Response.json({ error: "Could not log drill" }, { status: 502 });
  }
  return Response.json({ ok: true });
}
