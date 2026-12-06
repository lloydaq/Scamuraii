import { DIFFICULTIES, SCAM_TYPES, type Difficulty, type Language, type ScamType, type Scenario } from "./scenario";
import { admin } from "./supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** `script` is the scenario prepared when the child sent the call, if it is ready. */
export type ResolvedCall = {
  scamType: ScamType;
  difficulty: Difficulty;
  callId: string | null;
  script: Scenario | null;
  /** The language the child chose for this call, if any. */
  language: Language | null;
};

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
    return { scamType: body.scamType as ScamType, difficulty: body.difficulty as Difficulty, callId: null, script: null, language: null };
  }
  if (typeof body.callId !== "string" || !UUID.test(body.callId)) return null;

  const db = admin();
  // A started call can be taken again, for example after the live call fell back to talk mode.
  const { data: call } = await db
    .from("calls")
    .select("id, scam_type, difficulty, status, script, language")
    .eq("id", body.callId)
    .eq("elder_id", elderId)
    .in("status", ["pending", "started"])
    .maybeSingle();
  if (!call) return null;
  await db.from("calls").update({ status: "started" }).eq("id", call.id);
  return { scamType: call.scam_type, difficulty: call.difficulty, callId: call.id, script: call.script ?? null, language: call.language ?? null };
}

/** Records which drill answered a call, so the child's view can show its result. */
export async function attachDrill(callId: string | null, drillId: string) {
  if (callId) await admin().from("calls").update({ drill_id: drillId }).eq("id", callId);
}

/** A sent call rings for up to an hour; after that it is missed and never rings again. */
export const RING_WINDOW_MS = 60 * 60 * 1000;
/** A call answered but never finished (the phone closed, or a failure) stops counting after this. */
const ABANDONED_MS = 20 * 60 * 1000;

/**
 * Marks old unanswered calls and abandoned ones as missed, so opening the parent's page never rings for them.
 * "Abandoned" is judged from when the call was answered (its drill started), not when it was sent: a call
 * sent long ago but answered a minute ago is still in progress.
 */
export async function expireStaleCalls(elderId: string) {
  const db = admin();
  const now = Date.now();
  await db
    .from("calls")
    .update({ status: "missed" })
    .eq("elder_id", elderId)
    .eq("status", "pending")
    .lt("created_at", new Date(now - RING_WINDOW_MS).toISOString());

  // Answered calls that have been "started" for a while: check their drill before deciding.
  const { data: started } = await db
    .from("calls")
    .select("id, drill_id")
    .eq("elder_id", elderId)
    .eq("status", "started")
    .lt("created_at", new Date(now - ABANDONED_MS).toISOString());
  if (!started?.length) return;
  const drillIds = started.map((c) => c.drill_id).filter((id): id is string => Boolean(id));
  const { data: drills } = drillIds.length
    ? await db.from("drills").select("id, started_at, ended_at").in("id", drillIds)
    : { data: [] };
  for (const call of started) {
    const drill = (drills ?? []).find((d) => d.id === call.drill_id);
    if (drill?.ended_at) {
      await db.from("calls").update({ status: "done" }).eq("id", call.id); // it did finish
    } else if (!drill || now - new Date(drill.started_at).getTime() > ABANDONED_MS) {
      await db.from("calls").update({ status: "missed" }).eq("id", call.id); // never connected, or left hanging
    }
  }
}

/** Shown when the child types a family title (Appa, Amma...) where the caller's name for the parent goes. */
export const NOT_A_FAMILY_TITLE =
  "Type their name, such as Ramesh Sir or Lakshmi Madam. The caller is a stranger, so it would never call them Appa or Amma.";

/**
 * How the caller should address a parent, as typed by the child. Kept short and stripped of characters
 * that could be used to smuggle instructions into the AI prompt.
 */
export function cleanCallName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.replace(/["<>{}\[\]\`]/g, "").replace(/\s+/g, " ").trim().slice(0, 40);
  return name || null;
}

/**
 * Waits for the script being written in the background since the child sent the call. Writing a second
 * one at the same time would only be slower. Returns null if it is not ready in time.
 */
export async function waitForScript(callId: string, maxMs = 20000): Promise<Scenario | null> {
  const db = admin();
  const until = Date.now() + maxMs;
  while (Date.now() < until) {
    const { data } = await db.from("calls").select("script").eq("id", callId).maybeSingle();
    if (data?.script) return data.script as Scenario;
    await new Promise((r) => setTimeout(r, 800));
  }
  return null;
}
