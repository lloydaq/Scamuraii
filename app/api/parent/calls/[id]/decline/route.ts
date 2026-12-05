import { requireUser, unauthorized } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { admin } from "@/lib/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// The parent declined a ringing practice call. The child sees it as declined.
export async function POST(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const limited = rateLimit(request, "parent-write", 30);
  if (limited) return limited;
  const user = await requireUser(request);
  if (!user) return unauthorized();

  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ error: "Not found" }, { status: 404 });

  try {
    const db = admin();
    const { data: elder } = await db.from("elders").select("id").eq("user_id", user.id).maybeSingle();
    if (!elder) return unauthorized();
    await db.from("calls").update({ status: "declined" }).eq("id", id).eq("elder_id", elder.id).eq("status", "pending");
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return Response.json({ error: "Could not decline the call" }, { status: 502 });
  }
}
