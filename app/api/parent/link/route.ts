import { requireUser, unauthorized } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { admin } from "@/lib/supabase";

// A parent opens the link their child sent, agrees, and this phone becomes theirs. No password: the phone
// holds an anonymous Supabase session. Opening the link on a new phone moves the parent to that phone.
export async function POST(request: Request) {
  const limited = rateLimit(request, "parent-link", 20);
  if (limited) return limited;
  const user = await requireUser(request);
  if (!user) return unauthorized();

  const b = (await request.json().catch(() => null)) ?? {};
  if (typeof b.invite !== "string" || !/^[a-f0-9]{32}$/.test(b.invite) || b.consent !== true) {
    return Response.json({ error: "Please agree to practice calls first." }, { status: 400 });
  }

  try {
    const db = admin();
    const { data: elder } = await db.from("elders").select("id, alias").eq("invite_token", b.invite).maybeSingle();
    if (!elder) return Response.json({ error: "This link is not valid. Ask your family for a new one." }, { status: 404 });

    // One phone, one parent: free this phone from any earlier parent record first.
    await db.from("elders").update({ user_id: null }).eq("user_id", user.id).neq("id", elder.id);
    const { error } = await db
      .from("elders")
      .update({ user_id: user.id, consented_at: new Date().toISOString() })
      .eq("id", elder.id);
    if (error) throw error;
    return Response.json({ alias: elder.alias });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return Response.json({ error: "Could not link this phone. Please try again." }, { status: 502 });
  }
}
