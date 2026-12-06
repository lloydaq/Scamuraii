import { randomBytes } from "node:crypto";
import { requireUser, unauthorized } from "@/lib/auth";
import { cleanCallName, NOT_A_FAMILY_TITLE } from "@/lib/calls";
import { rateLimit } from "@/lib/rate-limit";
import { isFamilyTitle, LANGUAGES } from "@/lib/scenario";
import { admin } from "@/lib/supabase";

const MAX_PARENTS = 4;
const token = () => randomBytes(16).toString("hex");

// The child adds a parent (alias and language only). Their family is created the first time.
export async function POST(request: Request) {
  const limited = rateLimit(request, "me-write", 30);
  if (limited) return limited;
  const user = await requireUser(request);
  if (!user || user.isAnonymous) return unauthorized();

  const b = (await request.json().catch(() => null)) ?? {};
  const alias = typeof b.alias === "string" ? b.alias.trim() : "";
  const callName = cleanCallName(b.callName);
  if (!alias || alias.length > 30 || !callName || !Object.hasOwn(LANGUAGES, b.language) || b.attested !== true) {
    return Response.json(
      { error: "Add a short name, what the caller should call them, a language, and confirm they have agreed." },
      { status: 400 },
    );
  }
  if (isFamilyTitle(callName)) return Response.json({ error: NOT_A_FAMILY_TITLE }, { status: 400 });

  try {
    const db = admin();
    let { data: family } = await db.from("families").select("id").eq("owner_id", user.id).maybeSingle();
    if (!family) {
      const { data, error } = await db
        .from("families")
        .insert({ owner_id: user.id, dashboard_token: token() })
        .select("id")
        .single();
      if (error) throw error;
      family = data;
    }
    const { count } = await db.from("elders").select("id", { count: "exact", head: true }).eq("family_id", family.id);
    if ((count ?? 0) >= MAX_PARENTS) {
      return Response.json({ error: `You can add up to ${MAX_PARENTS} parents.` }, { status: 400 });
    }
    const { data: elder, error } = await db
      .from("elders")
      .insert({ family_id: family.id, alias, call_name: callName, language: b.language, invite_token: token() })
      .select("id, invite_token")
      .single();
    if (error) throw error;
    return Response.json({ id: elder.id, inviteToken: elder.invite_token });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return Response.json({ error: "Could not add your parent. Please try again." }, { status: 502 });
  }
}
