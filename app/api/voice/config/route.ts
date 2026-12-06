import { after } from "next/server";
import { appUrl } from "@/lib/app-url";
import type { DrillRow } from "@/lib/dashboard";
import type { Language, Scenario } from "@/lib/scenario";
import { admin } from "@/lib/supabase";
import { buildAgentConfig, verifyDrill } from "@/lib/voice";

// Hey Koala's agent calls this when a call starts: "how should I behave on this call?" It must answer
// within 10 seconds, so it only reads the script saved when the drill was created.
export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) ?? {};
  const meta = body.metadata ?? {};
  if (!verifyDrill(meta.drillId, meta.sig)) return Response.json({ allow: false });

  try {
    const db = admin();
    const { data: drill } = await db.from("drills").select("*").eq("id", meta.drillId).maybeSingle<DrillRow>();
    if (!drill || drill.mode !== "voice" || drill.ended_at || !drill.script) return Response.json({ allow: false });

    const { data: elder } = await db.from("elders").select("call_name").eq("id", drill.elder_id).maybeSingle();

    // Slip times are measured from the moment the agent joins.
    await db.from("drills").update({ connected_at: new Date().toISOString() }).eq("id", drill.id).is("connected_at", null);

    // Wake the tools route now, so the agent's first tool call mid-call does not wait for a cold start.
    const base = appUrl(request);
    after(() => fetch(`${base}/api/voice/tools/warm`, { method: "POST" }).catch(() => {}));

    console.log(`voice config ${drill.id}: fetched ${Date.now() - new Date(drill.started_at).getTime()} ms after the call was created`);
    return Response.json(
      buildAgentConfig({
        scenario: drill.script as Scenario,
        language: drill.language as Language,
        drillId: drill.id,
        appUrl: appUrl(request),
        callName: elder?.call_name ?? null,
        scamType: drill.scam_type,
      }),
    );
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return Response.json({ allow: false });
  }
}
