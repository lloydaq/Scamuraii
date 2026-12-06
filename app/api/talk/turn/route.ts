import type { DrillRow } from "@/lib/dashboard";
import { finishDrill } from "@/lib/finish";
import { redactNumbers } from "@/lib/redact";
import { chatJson } from "@/lib/llm";
import { rateLimit } from "@/lib/rate-limit";
import { toTactic, type Language, type Scenario } from "@/lib/scenario";
import { admin } from "@/lib/supabase";
import { talkPrompt } from "@/lib/voice";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_HISTORY = 12; // recent turns only: Indic text is token-heavy, and a shorter prompt answers faster
const MAX_TEXT = 400;
const bad = (message: string, status = 400) => Response.json({ error: message }, { status });

type Turn = { who: "caller" | "parent"; text: string };
type TurnReply = {
  say?: unknown;
  slip?: { tactic?: unknown; quote?: unknown; major?: unknown } | null;
  good?: unknown;
  end?: unknown;
};

const MAJOR_AFTER = 3; // a third slip of any kind counts as major, so the caller starts coaching
const MAX_CALLER_TURNS = 14; // after this many caller turns, the caller must wrap up

/** The voice endpoint takes at most 600 characters, so cut a long turn at the last full sentence. */
function trimToSentence(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const end = Math.max(cut.lastIndexOf("."), cut.lastIndexOf("?"), cut.lastIndexOf("!"), cut.lastIndexOf("।"));
  return end > max * 0.5 ? cut.slice(0, end + 1) : cut;
}

// One turn of the browser talk drill: the parent's words in, the caller's next words out. The server
// records any slip itself and closes the drill when the model says the drill is over.
export async function POST(request: Request) {
  const limited = rateLimit(request, "talk-turn", 150);
  if (limited) return limited;

  const b = (await request.json().catch(() => null)) ?? {};
  if (typeof b.invite !== "string" || !/^[a-f0-9]{32}$/.test(b.invite)) return bad("Invalid invitation");
  if (typeof b.drillId !== "string" || !UUID.test(b.drillId)) return bad("Invalid drill");
  if (typeof b.parentText !== "string" || !b.parentText.trim()) return bad("Nothing was heard");
  const history: Turn[] = (Array.isArray(b.history) ? b.history : [])
    .filter((t: Turn) => (t?.who === "caller" || t?.who === "parent") && typeof t.text === "string")
    .slice(-MAX_HISTORY)
    .map((t: Turn) => ({ who: t.who, text: t.text.slice(0, MAX_TEXT) }));

  try {
    const db = admin();
    const { data: elder } = await db.from("elders").select("id, call_name").eq("invite_token", b.invite).maybeSingle();
    if (!elder) return bad("Invitation not found", 404);
    const { data: drill } = await db
      .from("drills")
      .select("*")
      .eq("id", b.drillId)
      .eq("elder_id", elder.id)
      .maybeSingle<DrillRow>();
    if (!drill || drill.mode !== "voice" || !drill.script) return bad("Drill not found", 404);
    if (drill.ended_at) return Response.json({ say: "", end: "hung_up" });

    const { count } = await db.from("slips").select("id", { count: "exact", head: true }).eq("drill_id", drill.id);
    const slipsSoFar = count ?? 0;

    const transcript = history.map((t) => `${t.who === "caller" ? "Caller" : "Person"}: ${t.text}`).join("\n");
    const phase =
      slipsSoFar === 0
        ? "You are in PHASE 1, the caller."
        : slipsSoFar >= MAJOR_AFTER
          ? "You must be in PHASE 2, the coach."
          : "If you have already started coaching in the conversation above, continue PHASE 2; otherwise stay in PHASE 1 unless this turn is a major slip.";
    // A hard limit so a drill always reaches a proper ending, even if the model keeps going.
    const callerTurns = history.filter((t) => t.who === "caller").length;
    const wrapUp =
      callerTurns >= MAX_CALLER_TURNS
        ? " This call has gone on long enough: give the PROPER ENDING now and set end."
        : "";
    const system = talkPrompt(drill.script as Scenario, drill.language as Language, drill.scam_type, elder.call_name);
    const user =
      `Conversation so far:\n${transcript || "(the call has just started)"}\n\n` +
      `Your turns so far: ${callerTurns}. Slips recorded so far: ${slipsSoFar}. ${phase}${wrapUp}\n` +
      `The person just said: "${b.parentText.trim().slice(0, MAX_TEXT)}"\n` +
      `Write your next turn as JSON.`;

    // Kannada and Hindi need far more tokens than English, so leave room; and if a reply still comes back
    // cut off or malformed, try once more rather than ending the call.
    let raw: TurnReply;
    try {
      raw = (await chatJson(system, user, { maxTokens: 1200, fastest: true })) as TurnReply;
    } catch {
      raw = (await chatJson(system, user, { fastest: true })) as TurnReply;
    }

    const say = typeof raw.say === "string" ? trimToSentence(raw.say.trim(), 560) : "";
    if (!say) throw new Error("The model returned no speech");

    const seconds = Math.max(0, Math.round((Date.now() - new Date(drill.connected_at ?? drill.started_at).getTime()) / 1000));
    if (typeof raw.good === "string" && raw.good.trim()) {
      await db.from("good_moves").insert({
        drill_id: drill.id,
        text: redactNumbers(raw.good.trim()).slice(0, 200),
        seconds_into_call: seconds,
      });
    }
    if (raw.slip && slipsSoFar < MAJOR_AFTER) {
      const quote = typeof raw.slip.quote === "string" ? raw.slip.quote : b.parentText;
      await db.from("slips").insert({
        drill_id: drill.id,
        step_index: slipsSoFar,
        tactic: toTactic(raw.slip.tactic),
        seconds_into_call: seconds,
        reply_text: redactNumbers(quote.trim()).slice(0, 300) || "(gave in)",
      });
    }

    const end = raw.end === "hung_up" || raw.end === "gave_in" ? raw.end : null;
    if (end) {
      await finishDrill(drill, {
        endedSafely: end === "hung_up",
        stoppedEarly: false,
        hangupSeconds: end === "hung_up" ? seconds : null,
      });
    }
    return Response.json({ say, end });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return bad("The caller could not reply. Please try again.", 502);
  }
}
