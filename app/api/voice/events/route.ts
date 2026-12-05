import type { DrillRow } from "@/lib/dashboard";
import { finishDrill } from "@/lib/finish";
import { admin } from "@/lib/supabase";
import { verifyDrill } from "@/lib/voice";

/** The payload shape is not documented, so look for our signed `metadata` anywhere inside it. */
function findMeta(node: unknown, depth = 0): { drillId: string; sig: string } | null {
  if (!node || typeof node !== "object" || depth > 4) return null;
  const o = node as Record<string, unknown>;
  if (typeof o.drillId === "string" && typeof o.sig === "string") return { drillId: o.drillId, sig: o.sig };
  for (const v of Object.values(o)) {
    const found = findMeta(v, depth + 1);
    if (found) return found;
  }
  return null;
}

// Call updates from Hey Koala (for example "the call ended"). A safety net: if a parent closes the tab
// without hanging up, the drill is still closed, as "stopped early".
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  console.log("voice event:", JSON.stringify(body)?.slice(0, 800)); // the shape is undocumented, so keep a trace

  const meta = findMeta(body);
  if (!meta || !verifyDrill(meta.drillId, meta.sig)) return Response.json({ ok: true }); // nothing to act on

  try {
    const { data: drill } = await admin().from("drills").select("*").eq("id", meta.drillId).maybeSingle<DrillRow>();
    if (drill && !drill.ended_at) {
      await finishDrill(drill, { endedSafely: false, stoppedEarly: true, hangupSeconds: null });
    }
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
  }
  return Response.json({ ok: true });
}
