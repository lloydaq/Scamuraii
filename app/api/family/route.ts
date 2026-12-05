import { randomBytes } from "node:crypto";
import { rateLimit } from "@/lib/rate-limit";
import { LANGUAGES, type Language } from "@/lib/scenario";
import { admin } from "@/lib/supabase";

const token = () => randomBytes(16).toString("hex");

// A family signs up. Each parent is identified by an alias only (for example "Appa").
export async function POST(request: Request) {
  const limited = rateLimit(request, "family", 10);
  if (limited) return limited;

  const body = (await request.json().catch(() => null)) ?? {};
  const parents: { alias: string; language: Language }[] = Array.isArray(body.parents) ? body.parents : [];

  if (
    body.attested !== true ||
    parents.length < 1 ||
    parents.length > 2 ||
    !parents.every(
      (p) =>
        typeof p?.alias === "string" &&
        p.alias.trim().length >= 1 &&
        p.alias.trim().length <= 30 &&
        Object.hasOwn(LANGUAGES, p.language),
    )
  ) {
    return Response.json(
      { error: "Add one or two parents with a short alias and a language, and confirm they have agreed." },
      { status: 400 },
    );
  }

  try {
    const db = admin();
    const dashboardToken = token();
    const { data: family, error: familyError } = await db
      .from("families")
      .insert({ dashboard_token: dashboardToken })
      .select("id")
      .single();
    if (familyError) throw familyError;

    const rows = parents.map((p) => ({
      family_id: family.id,
      alias: p.alias.trim(),
      language: p.language,
      invite_token: token(),
    }));
    const { error: elderError } = await db.from("elders").insert(rows);
    if (elderError) {
      await db.from("families").delete().eq("id", family.id); // do not leave a family with no parents
      throw elderError;
    }
    return Response.json({
      dashboardToken,
      parents: rows.map((r) => ({ alias: r.alias, language: r.language, inviteToken: r.invite_token })),
    });
  } catch (e) {
    console.error(e);
    return Response.json({ error: "Could not set up the family. Please try again." }, { status: 502 });
  }
}
