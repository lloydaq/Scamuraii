import { summarize, type DrillRow, type SlipRow } from "@/lib/dashboard";
import { rateLimit } from "@/lib/rate-limit";
import { admin } from "@/lib/supabase";

// What a parent sees when they open their invite link: their alias, language and the level to practise.
export async function GET(request: Request, ctx: { params: Promise<{ invite: string }> }) {
  const limited = rateLimit(request, "join", 60);
  if (limited) return limited;

  const { invite } = await ctx.params;
  if (!/^[a-f0-9]{32}$/.test(invite)) return Response.json({ error: "Not found" }, { status: 404 });

  try {
    const db = admin();
    const { data: elder } = await db
      .from("elders")
      .select("id, alias, language")
      .eq("invite_token", invite)
      .maybeSingle();
    if (!elder) return Response.json({ error: "Not found" }, { status: 404 });

    const { data: drills } = await db.from("drills").select("*").eq("elder_id", elder.id);
    const ids = (drills ?? []).map((d) => d.id);
    const { data: slips } = ids.length ? await db.from("slips").select("*").in("drill_id", ids) : { data: [] };
    const s = summarize((drills ?? []) as DrillRow[], (slips ?? []) as SlipRow[]);

    return Response.json({
      alias: elder.alias,
      language: elder.language,
      belt: s.belt,
      suggested: s.next,
    });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not load your invitation" }, { status: 502 });
  }
}
