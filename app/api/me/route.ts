import { requireUser, unauthorized } from "@/lib/auth";
import { summarize, type DrillRow, type SlipRow } from "@/lib/dashboard";
import { rateLimit } from "@/lib/rate-limit";
import { isFamilyTitle } from "@/lib/scenario";
import { admin } from "@/lib/supabase";

const LIVE_WINDOW_MS = 15 * 60 * 1000;

type CallRow = {
  id: string;
  elder_id: string;
  created_at: string;
  scam_type: string;
  difficulty: string;
  status: string;
  drill_id: string | null;
  language: string | null;
};

// The child's home: their parents, each parent's progress, and every call they sent with its result.
export async function GET(request: Request) {
  const limited = rateLimit(request, "me", 600); // the page refreshes every few seconds
  if (limited) return limited;
  const user = await requireUser(request);
  if (!user || user.isAnonymous) return unauthorized();

  try {
    const db = admin();
    const { data: family } = await db.from("families").select("id").eq("owner_id", user.id).maybeSingle();
    if (!family) return Response.json({ parents: [] });

    const { data: elders } = await db
      .from("elders")
      .select("id, alias, call_name, language, invite_token, user_id, consented_at")
      .eq("family_id", family.id)
      .order("created_at");
    const ids = (elders ?? []).map((e) => e.id);
    if (!ids.length) return Response.json({ parents: [] });

    const [{ data: calls }, { data: drills }] = await Promise.all([
      db.from("calls").select("*").in("elder_id", ids).order("created_at", { ascending: false }).limit(40),
      db.from("drills").select("*").in("elder_id", ids).order("started_at", { ascending: false }).limit(200),
    ]);
    const drillIds = (drills ?? []).map((d) => d.id);
    const { data: slips } = drillIds.length
      ? await db.from("slips").select("*").in("drill_id", drillIds).order("seconds_into_call")
      : { data: [] };
    const { data: goods } = drillIds.length
      ? await db.from("good_moves").select("drill_id, text, seconds_into_call").in("drill_id", drillIds).order("seconds_into_call")
      : { data: [] };

    const allDrills = (drills ?? []) as DrillRow[];
    const allSlips = (slips ?? []) as SlipRow[];
    const now = Date.now();

    return Response.json({
      parents: (elders ?? []).map((e) => {
        const mine = allDrills.filter((d) => d.elder_id === e.id);
        const mineSlips = allSlips.filter((s) => mine.some((d) => d.id === s.drill_id));
        return {
          id: e.id,
          alias: e.alias,
          // An old family title ("Appa") is not a name a stranger would use: show it as not set, so the page asks.
          callName: e.call_name && !isFamilyTitle(e.call_name) ? e.call_name : null,
          language: e.language,
          inviteToken: e.invite_token,
          linked: Boolean(e.user_id),
          consented: Boolean(e.consented_at),
          summary: summarize(mine, mineSlips),
          // Finished drills, oldest first, for the score chart and the written analysis.
          history: mine
            .filter((d) => d.ended_at)
            .sort((a, b) => a.started_at.localeCompare(b.started_at))
            .slice(-30)
            .map((d) => ({
              id: d.id,
              startedAt: d.started_at,
              scamType: d.scam_type,
              difficulty: d.difficulty,
              language: d.language,
              score: d.score,
              endedSafely: d.ended_safely,
              hangupSeconds: d.hangup_seconds,
              slips: mineSlips.filter((s) => s.drill_id === d.id).length,
            })),
          calls: ((calls ?? []) as CallRow[])
            .filter((c) => c.elder_id === e.id)
            .map((c) => {
              const d = mine.find((x) => x.id === c.drill_id);
              return {
                id: c.id,
                scamType: c.scam_type,
                difficulty: c.difficulty,
                status: c.status,
                language: c.language,
                createdAt: c.created_at,
                result: d
                  ? {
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
                    }
                  : null,
              };
            }),
        };
      }),
    });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return Response.json({ error: "Could not load your family" }, { status: 502 });
  }
}
