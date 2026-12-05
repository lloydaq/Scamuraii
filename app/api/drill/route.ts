import type { DrillRow } from "@/lib/dashboard";
import { finishDrill } from "@/lib/finish";
import { rateLimit } from "@/lib/rate-limit";
import { DIFFICULTIES, SCAM_TYPES, TACTICS, type Tactic } from "@/lib/scenario";
import { admin } from "@/lib/supabase";

const HEX32 = /^[a-f0-9]{32}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_SLIPS = 10;
const isInt = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= min && v <= max;

const bad = (message: string, status = 400) => Response.json({ error: message }, { status });

// Events from a parent's drill: start, each slip as it happens (so the family sees it live), finish.
// The invite token identifies the parent; every drill id is checked to belong to that parent.
export async function POST(request: Request) {
  const limited = rateLimit(request, "drill", 120);
  if (limited) return limited;

  const b = (await request.json().catch(() => null)) ?? {};
  if (typeof b.invite !== "string" || !HEX32.test(b.invite)) return bad("Invalid invitation");

  try {
    const db = admin();
    const { data: elder } = await db
      .from("elders")
      .select("id, language")
      .eq("invite_token", b.invite)
      .maybeSingle();
    if (!elder) return bad("Invitation not found", 404);

    if (b.type === "start") {
      if (!Object.hasOwn(SCAM_TYPES, b.scamType) || !DIFFICULTIES.includes(b.difficulty)) return bad("Invalid drill");
      const { data, error } = await db
        .from("drills")
        .insert({ elder_id: elder.id, scam_type: b.scamType, language: elder.language, difficulty: b.difficulty })
        .select("id")
        .single();
      if (error) throw error;
      return Response.json({ drillId: data.id });
    }

    if (typeof b.drillId !== "string" || !UUID.test(b.drillId)) return bad("Invalid drill");
    const { data: drill } = await db
      .from("drills")
      .select("*")
      .eq("id", b.drillId)
      .eq("elder_id", elder.id)
      .maybeSingle<DrillRow>();
    if (!drill) return bad("Drill not found", 404);

    if (b.type === "slip") {
      if (
        drill.ended_at ||
        !isInt(b.stepIndex, 0, 10) ||
        !TACTICS.includes(b.tactic) ||
        !isInt(b.secondsIntoCall, 0, 3600) ||
        typeof b.replyText !== "string" ||
        !b.replyText.trim()
      ) {
        return bad("Invalid slip");
      }
      const { count } = await db.from("slips").select("id", { count: "exact", head: true }).eq("drill_id", drill.id);
      if ((count ?? 0) >= MAX_SLIPS) return bad("Too many slips for one drill");
      const { error } = await db.from("slips").insert({
        drill_id: drill.id,
        step_index: b.stepIndex,
        tactic: b.tactic as Tactic,
        seconds_into_call: b.secondsIntoCall,
        reply_text: b.replyText.trim().slice(0, 300),
      });
      if (error) throw error;
      return Response.json({ ok: true });
    }

    if (b.type === "finish") {
      if (
        typeof b.endedSafely !== "boolean" ||
        typeof b.stoppedEarly !== "boolean" ||
        !(b.hangupSeconds === null || isInt(b.hangupSeconds, 0, 3600))
      ) {
        return bad("Invalid result");
      }
      const { score } = await finishDrill(drill, {
        endedSafely: b.endedSafely,
        stoppedEarly: b.stoppedEarly,
        hangupSeconds: b.hangupSeconds,
      });
      return Response.json({ ok: true, score });
    }

    return bad("Unknown event");
  } catch (e) {
    console.error(e);
    return bad("Could not save the drill", 502);
  }
}
