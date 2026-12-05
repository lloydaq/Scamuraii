import { requireUser, unauthorized } from "@/lib/auth";
import { cleanCallName } from "@/lib/calls";
import { rateLimit } from "@/lib/rate-limit";
import { admin } from "@/lib/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

// The child changes what the caller calls their parent. Applies to calls sent from now on.
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const limited = rateLimit(request, "me-write", 30);
  if (limited) return limited;
  const user = await requireUser(request);
  if (!user || user.isAnonymous) return unauthorized();

  const { id } = await ctx.params;
  const b = (await request.json().catch(() => null)) ?? {};
  const callName = cleanCallName(b.callName);
  if (!UUID.test(id) || !callName) {
    return Response.json({ error: "Type what the caller should call them (up to 40 letters)." }, { status: 400 });
  }

  try {
    const db = admin();
    // Only a parent in this child's own family can be changed.
    const { data: elder } = await db
      .from("elders")
      .select("id, families!inner(owner_id)")
      .eq("id", id)
      .eq("families.owner_id", user.id)
      .maybeSingle();
    if (!elder) return Response.json({ error: "Parent not found" }, { status: 404 });

    const { error } = await db.from("elders").update({ call_name: callName }).eq("id", elder.id);
    if (error) throw error;
    return Response.json({ callName });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return Response.json({ error: "Could not save that. Please try again." }, { status: 502 });
  }
}
