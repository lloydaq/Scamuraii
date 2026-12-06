import { requireUser, unauthorized } from "@/lib/auth";
import { cleanCallName, NOT_A_FAMILY_TITLE } from "@/lib/calls";
import { rateLimit } from "@/lib/rate-limit";
import { isFamilyTitle, LANGUAGES } from "@/lib/scenario";
import { admin } from "@/lib/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** The parent, but only if they belong to this child's own family. */
async function ownParent(id: string, ownerId: string) {
  const { data } = await admin()
    .from("elders")
    .select("id, families!inner(owner_id)")
    .eq("id", id)
    .eq("families.owner_id", ownerId)
    .maybeSingle();
  return data;
}

// The child edits a parent: the name they use, what the caller calls them, and their usual language.
// Any field left out stays as it is.
export async function PATCH(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const limited = rateLimit(request, "me-write", 30);
  if (limited) return limited;
  const user = await requireUser(request);
  if (!user || user.isAnonymous) return unauthorized();

  const { id } = await ctx.params;
  const b = (await request.json().catch(() => null)) ?? {};
  const update: Record<string, string> = {};

  if (b.callName !== undefined) {
    const callName = cleanCallName(b.callName);
    if (!callName) return Response.json({ error: "Type what the caller should call them (up to 40 letters)." }, { status: 400 });
    if (isFamilyTitle(callName)) return Response.json({ error: NOT_A_FAMILY_TITLE }, { status: 400 });
    update.call_name = callName;
  }
  if (b.alias !== undefined) {
    const alias = typeof b.alias === "string" ? b.alias.trim() : "";
    if (!alias || alias.length > 30) return Response.json({ error: "Use a short name, up to 30 letters." }, { status: 400 });
    update.alias = alias;
  }
  if (b.language !== undefined) {
    if (!Object.hasOwn(LANGUAGES, b.language)) return Response.json({ error: "Choose English, Hindi or Kannada." }, { status: 400 });
    update.language = b.language;
  }
  if (!UUID.test(id) || !Object.keys(update).length) return Response.json({ error: "Nothing to change" }, { status: 400 });

  try {
    if (!(await ownParent(id, user.id))) return Response.json({ error: "Parent not found" }, { status: 404 });
    const { error } = await admin().from("elders").update(update).eq("id", id);
    if (error) throw error;
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return Response.json({ error: "Could not save that. Please try again." }, { status: 502 });
  }
}

// The child removes a parent. This deletes their calls and results too; the page asks to confirm first.
export async function DELETE(request: Request, ctx: { params: Promise<{ id: string }> }) {
  const limited = rateLimit(request, "me-write", 30);
  if (limited) return limited;
  const user = await requireUser(request);
  if (!user || user.isAnonymous) return unauthorized();

  const { id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ error: "Parent not found" }, { status: 404 });
  try {
    if (!(await ownParent(id, user.id))) return Response.json({ error: "Parent not found" }, { status: 404 });
    const { error } = await admin().from("elders").delete().eq("id", id);
    if (error) throw error;
    return Response.json({ ok: true });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return Response.json({ error: "Could not remove them. Please try again." }, { status: 502 });
  }
}
