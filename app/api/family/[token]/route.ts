import { summarize, type DrillRow, type SlipRow } from "@/lib/dashboard";
import { rateLimit } from "@/lib/rate-limit";
import { admin } from "@/lib/supabase";

const LIVE_WINDOW_MS = 15 * 60 * 1000;

// The family dashboard. The secret token in the URL is the only credential, so it is checked
// for shape before it touches the database and every query is scoped to that family.
export async function GET(request: Request, ctx: { params: Promise<{ token: string }> }) {
  const limited = rateLimit(request, "dashboard", 600); // the page refreshes every few seconds
  if (limited) return limited;

  const { token } = await ctx.params;
  if (!/^[a-f0-9]{32}$/.test(token)) return Response.json({ error: "Not found" }, { status: 404 });

  try {
    const db = admin();
    const { data: family } = await db.from("families").select("id").eq("dashboard_token", token).maybeSingle();
    if (!family) return Response.json({ error: "Not found" }, { status: 404 });

    const { data: elders } = await db
      .from("elders")
      .select("id, alias, language, invite_token")
      .eq("family_id", family.id)
      .order("created_at");
    const ids = (elders ?? []).map((e) => e.id);
    const { data: drills } = ids.length
      ? await db.from("drills").select("*").in("elder_id", ids).order("started_at", { ascending: false }).limit(80)
      : { data: [] };
    const drillIds = (drills ?? []).map((d) => d.id);
    const { data: slips } = drillIds.length
      ? await db.from("slips").select("*").in("drill_id", drillIds).order("seconds_into_call")
      : { data: [] };
    const { data: goods } = drillIds.length
      ? await db.from("good_moves").select("drill_id, text, seconds_into_call").in("drill_id", drillIds).order("seconds_into_call")
      : { data: [] };

    const now = Date.now();
    return Response.json({
      parents: (elders ?? []).map((e) => {
        const mine = ((drills ?? []) as DrillRow[]).filter((d) => d.elder_id === e.id);
        const mineSlips = ((slips ?? []) as SlipRow[]).filter((s) => mine.some((d) => d.id === s.drill_id));
        return {
          alias: e.alias,
          language: e.language,
          inviteToken: e.invite_token,
          summary: summarize(mine, mineSlips),
          drills: mine.slice(0, 5).map((d) => ({
            id: d.id,
            scamType: d.scam_type,
            difficulty: d.difficulty,
            startedAt: d.started_at,
            live: d.ended_at === null && now - new Date(d.started_at).getTime() < LIVE_WINDOW_MS,
            endedSafely: d.ended_safely,
            stoppedEarly: d.stopped_early,
            hangupSeconds: d.hangup_seconds,
            score: d.score,
            report: d.report,
            slips: mineSlips
              .filter((s) => s.drill_id === d.id)
              .map((s) => ({ tactic: s.tactic, seconds: s.seconds_into_call, text: s.reply_text })),
            goodMoves: (goods ?? [])
              .filter((g) => g.drill_id === d.id)
              .map((g) => ({ text: g.text, seconds: g.seconds_into_call })),
          })),
        };
      }),
    });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not load the dashboard" }, { status: 502 });
  }
}
