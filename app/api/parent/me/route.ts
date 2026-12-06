import { requireUser, unauthorized } from "@/lib/auth";
import { summarize, type DrillRow, type SlipRow } from "@/lib/dashboard";
import { expireStaleCalls } from "@/lib/calls";
import { rateLimit } from "@/lib/rate-limit";
import { admin } from "@/lib/supabase";

// What a linked parent's phone shows: their name, level, and only the calls their family sent that are waiting.
export async function GET(request: Request) {
  const limited = rateLimit(request, "parent-me", 1500); // each phone checks every 2 s; phones on one wifi share an IP
  if (limited) return limited;
  const user = await requireUser(request);
  if (!user) return unauthorized();

  try {
    const db = admin();
    const { data: elder } = await db
      .from("elders")
      .select("id, alias, language, invite_token")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!elder) return Response.json({ linked: false });
    // Old unanswered calls and abandoned ones are missed: opening this page must not ring for them.
    await expireStaleCalls(elder.id);

    const [{ data: calls }, { data: drills }] = await Promise.all([
      db
        .from("calls")
        .select("id, scam_type, difficulty, status, created_at, language")
        .eq("elder_id", elder.id)
        .eq("status", "pending") // only calls that are waiting to be answered ring
        .order("created_at"),
      db.from("drills").select("*").eq("elder_id", elder.id),
    ]);
    const ids = (drills ?? []).map((d) => d.id);
    const { data: slips } = ids.length ? await db.from("slips").select("*").in("drill_id", ids) : { data: [] };
    const s = summarize((drills ?? []) as DrillRow[], (slips ?? []) as SlipRow[]);

    return Response.json({
      linked: true,
      alias: elder.alias,
      language: elder.language,
      // The parent's own credential for the call routes; it never leaves this parent's phone.
      inviteToken: elder.invite_token,
      belt: s.belt,
      drillsDone: s.completed,
      calls: (calls ?? []).map((c) => ({
        id: c.id,
        scamType: c.scam_type,
        difficulty: c.difficulty,
        status: c.status,
        language: c.language,
        createdAt: c.created_at,
      })),
    });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return Response.json({ error: "Could not load your calls" }, { status: 502 });
  }
}
