import { rateLimit } from "@/lib/rate-limit";
import { DIFFICULTIES, SCAM_TYPES, generateScenario, type Difficulty, type Language, type ScamType } from "@/lib/scenario";
import { admin } from "@/lib/supabase";

const bad = (message: string, status = 400) => Response.json({ error: message }, { status });

// Starts a browser talk drill: writes the script, creates the drill, and returns the opening lines.
export async function POST(request: Request) {
  const limited = rateLimit(request, "talk-start", 15);
  if (limited) return limited;

  const b = (await request.json().catch(() => null)) ?? {};
  if (typeof b.invite !== "string" || !/^[a-f0-9]{32}$/.test(b.invite)) return bad("Invalid invitation");
  if (!Object.hasOwn(SCAM_TYPES, b.scamType) || !DIFFICULTIES.includes(b.difficulty)) return bad("Invalid drill");

  try {
    const db = admin();
    const { data: elder } = await db
      .from("elders")
      .select("id, language")
      .eq("invite_token", b.invite)
      .maybeSingle();
    if (!elder) return bad("Invitation not found", 404);

    const scenario = await generateScenario(b.scamType as ScamType, elder.language as Language, b.difficulty as Difficulty);
    const { data: drill, error } = await db
      .from("drills")
      .insert({
        elder_id: elder.id,
        scam_type: b.scamType,
        language: elder.language,
        difficulty: b.difficulty,
        mode: "voice", // a talk drill only counts as passed if the parent hangs up without a slip
        script: scenario,
        connected_at: new Date().toISOString(),
      })
      .select("id")
      .single();
    if (error) throw error;

    // The practice-call notice always comes first, then the caller's opening line.
    return Response.json({
      drillId: drill.id,
      language: elder.language,
      disclosure: scenario.disclosure,
      opening: scenario.steps[0].caller,
    });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return bad("The call could not be started. Please try again.", 502);
  }
}
