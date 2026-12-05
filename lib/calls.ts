import { DIFFICULTIES, SCAM_TYPES, type Difficulty, type ScamType, type Scenario } from "./scenario";
import { admin } from "./supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** `script` is the scenario prepared when the child sent the call, if it is ready. */
export type ResolvedCall = { scamType: ScamType; difficulty: Difficulty; callId: string | null; script: Scenario | null };

/**
 * Decides what a starting drill is about. A call the child sent fixes the scam type and level (the parent
 * cannot change them); without one, the browser's choice is used. Returns null if the call cannot be taken.
 */
export async function resolveCall(
  elderId: string,
  body: { callId?: unknown; scamType?: unknown; difficulty?: unknown },
): Promise<ResolvedCall | null> {
  if (body.callId === undefined || body.callId === null) {
    if (!Object.hasOwn(SCAM_TYPES, body.scamType as string) || !DIFFICULTIES.includes(body.difficulty as Difficulty)) {
      return null;
    }
    return { scamType: body.scamType as ScamType, difficulty: body.difficulty as Difficulty, callId: null, script: null };
  }
  if (typeof body.callId !== "string" || !UUID.test(body.callId)) return null;

  const db = admin();
  // A started call can be taken again, for example after the live call fell back to talk mode.
  const { data: call } = await db
    .from("calls")
    .select("id, scam_type, difficulty, status, script")
    .eq("id", body.callId)
    .eq("elder_id", elderId)
    .in("status", ["pending", "started"])
    .maybeSingle();
  if (!call) return null;
  await db.from("calls").update({ status: "started" }).eq("id", call.id);
  return { scamType: call.scam_type, difficulty: call.difficulty, callId: call.id, script: call.script ?? null };
}

/** Records which drill answered a call, so the child's view can show its result. */
export async function attachDrill(callId: string | null, drillId: string) {
  if (callId) await admin().from("calls").update({ drill_id: drillId }).eq("id", callId);
}
