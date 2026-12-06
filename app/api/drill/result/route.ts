import type { DrillRow } from "@/lib/dashboard";
import { rateLimit } from "@/lib/rate-limit";
import { admin } from "@/lib/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// The parent's own result, for the end-of-call screen. The parent's invite token proves the drill is theirs.
export async function GET(request: Request) {
  const limited = rateLimit(request, "drill-result", 120);
  if (limited) return limited;

  const url = new URL(request.url);
  const invite = url.searchParams.get("invite") ?? "";
  const drillId = url.searchParams.get("drillId") ?? "";
  if (!/^[a-f0-9]{32}$/.test(invite) || !UUID.test(drillId)) return Response.json({ error: "Not found" }, { status: 404 });

  try {
    const db = admin();
    const { data: elder } = await db.from("elders").select("id").eq("invite_token", invite).maybeSingle();
    if (!elder) return Response.json({ error: "Not found" }, { status: 404 });
    const { data: drill } = await db
      .from("drills")
      .select("*")
      .eq("id", drillId)
      .eq("elder_id", elder.id)
      .maybeSingle<DrillRow>();
    if (!drill) return Response.json({ error: "Not found" }, { status: 404 });
    const { count } = await db.from("slips").select("id", { count: "exact", head: true }).eq("drill_id", drill.id);
    const { data: goods } = await db.from("good_moves").select("text").eq("drill_id", drill.id).order("seconds_into_call");

    return Response.json({
      done: Boolean(drill.ended_at),
      endedSafely: drill.ended_safely,
      score: drill.score,
      slips: count ?? 0,
      elderTips: drill.report?.elderTips ?? null,
      goodMoves: (goods ?? []).map((g) => g.text),
      reportReady: Boolean(drill.report),
    });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return Response.json({ error: "Could not load the result" }, { status: 502 });
  }
}
