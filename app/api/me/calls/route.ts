import { after } from "next/server";
import { requireUser, unauthorized } from "@/lib/auth";
import { expireStaleCalls } from "@/lib/calls";
import { rateLimit } from "@/lib/rate-limit";
import { DIFFICULTIES, LANGUAGES, SCAM_TYPES, generateScenario, type Difficulty, type Language, type ScamType } from "@/lib/scenario";
import { admin } from "@/lib/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_WAITING = 3;

// Writing the script in the background can take a while; give it room after the response is sent.
export const maxDuration = 60;

// The child sends a practice call to one of their parents. Only these calls ring on the parent's phone.
export async function POST(request: Request) {
  const limited = rateLimit(request, "me-write", 30);
  if (limited) return limited;
  const user = await requireUser(request);
  if (!user || user.isAnonymous) return unauthorized();

  const b = (await request.json().catch(() => null)) ?? {};
  if (
    typeof b.parentId !== "string" ||
    !UUID.test(b.parentId) ||
    !Object.hasOwn(SCAM_TYPES, b.scamType) ||
    !DIFFICULTIES.includes(b.difficulty) ||
    b.attested !== true ||
    (b.language != null && !Object.hasOwn(LANGUAGES, b.language))
  ) {
    return Response.json({ error: "Choose a parent, a type of call and a level, and confirm they agreed." }, { status: 400 });
  }

  try {
    const db = admin();
    // The parent must belong to this child's family.
    const { data: elder } = await db
      .from("elders")
      .select("id, family_id, language, call_name, families!inner(owner_id)")
      .eq("id", b.parentId)
      .eq("families.owner_id", user.id)
      .maybeSingle();
    if (!elder) return Response.json({ error: "Parent not found" }, { status: 404 });
    // Old unanswered or abandoned calls are missed and must not block a new one.
    await expireStaleCalls(elder.id);

    const { count } = await db
      .from("calls")
      .select("id", { count: "exact", head: true })
      .eq("elder_id", elder.id)
      .in("status", ["pending", "started"]);
    if ((count ?? 0) >= MAX_WAITING) {
      return Response.json(
        { error: "There are already calls waiting for this parent. Wait until they answer one." },
        { status: 409 },
      );
    }

    const { data: call, error } = await db
      .from("calls")
      .insert({
        elder_id: elder.id,
        created_by: user.id,
        scam_type: b.scamType,
        difficulty: b.difficulty,
        language: b.language ?? null,
      })
      .select("id")
      .single();
    if (error) throw error;

    // Write the scenario now, after replying, so the parent's call starts the moment they answer.
    after(async () => {
      try {
        const script = await generateScenario(
          b.scamType as ScamType,
          (b.language ?? elder.language) as Language,
          b.difficulty as Difficulty,
          elder.call_name,
          { voice: true }, // spoken calls need no tap-to-reply choices, and this is much quicker to write
        );
        await db.from("calls").update({ script }).eq("id", call.id).is("script", null);
      } catch (e) {
        console.error("Could not prepare the script in advance:", e instanceof Error ? e.message : e);
      }
    });
    return Response.json({ id: call.id });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return Response.json({ error: "Could not send the call. Please try again." }, { status: 502 });
  }
}
