import type { DrillRow } from "@/lib/dashboard";
import { finishDrill } from "@/lib/finish";
import { redactNumbers } from "@/lib/redact";
import { chatJsonStream } from "@/lib/llm";
import { rateLimit } from "@/lib/rate-limit";
import { toTactic, type Language, type Scenario } from "@/lib/scenario";
import { admin } from "@/lib/supabase";
import { talkPrompt } from "@/lib/voice";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const MAX_HISTORY = 12; // recent turns only: Indic text is token-heavy, and a shorter prompt answers faster
const MAX_TEXT = 400;
const MAX_SAY = 560; // the voice endpoint takes at most 600 characters per request
const MIN_SENTENCE = 25; // shorter sentences are voiced together with the next one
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
    if (drill.ended_at) return new Response(JSON.stringify({ done: true, say: "", end: "hung_up" }) + "\n");

    const [{ data: slipRows }, { data: goodRows }] = await Promise.all([
      db.from("slips").select("major, reply_text").eq("drill_id", drill.id).order("seconds_into_call"),
      db.from("good_moves").select("text").eq("drill_id", drill.id).order("seconds_into_call"),
    ]);
    const slipsSoFar = slipRows?.length ?? 0;
    const hadMajor = (slipRows ?? []).some((s) => s.major);
    // What happened so far, so the ending's feedback can name it (the model sees only the words, not our records).
    const record =
      `Slips so far: ${slipRows?.length ? slipRows.map((s) => `"${s.reply_text}"${s.major ? " (major)" : ""}`).join("; ") : "none"}. ` +
      `Good moves so far: ${goodRows?.length ? goodRows.map((g) => g.text).join("; ") : "none"}.`;

    const transcript = history.map((t) => `${t.who === "caller" ? "Caller" : "Person"}: ${t.text}`).join("\n");
    const phase =
      slipsSoFar === 0
        ? "You are in PHASE 1, the caller."
        : hadMajor || slipsSoFar >= MAJOR_AFTER
          ? "A major slip has happened: you must be in PHASE 2, the coach."
          : "If you have already started coaching in the conversation above, continue PHASE 2; otherwise stay in PHASE 1 unless this turn is a major slip.";
    // A hard limit so a drill always reaches a proper ending, even if the model keeps going.
    const callerTurns = history.filter((t) => t.who === "caller").length;
    // The caller pushes back once after the first good move; after a second one the person has won and it ends.
    const resistedTwice = !hadMajor && (goodRows?.length ?? 0) >= 2;
    const wrapUp =
      callerTurns >= MAX_CALLER_TURNS
        ? " This call has gone on long enough: give THE ENDING now and set end."
        : resistedTwice
          ? ' They have already resisted at least twice and held firm: stop pressuring. Give THE ENDING now and set end to "hung_up".'
          : "";
    const system = talkPrompt(drill.script as Scenario, drill.language as Language, drill.scam_type, elder.call_name);
    const user =
      `Conversation so far:\n${transcript || "(the call has just started)"}\n\n` +
      `Your turns so far: ${callerTurns}. ${record} ${phase}${wrapUp}\n` +
      `The person just said: "${b.parentText.trim().slice(0, MAX_TEXT)}"\n` +
      `If those words say they are hanging up, cutting or ending the call, give THE ENDING now and set end. ` +
      `THE ENDING always has all three parts: it was a practice call and they are safe; feedback (mention as a mistake only the slips listed above, or say there were none); goodbye.\n` +
      `Write your next turn as JSON.`;


    // Stream the reply: each finished sentence of "say" goes to the browser at once, so its voice can start
    // while the model is still writing. Hindi and Kannada take the model noticeably longer to write.
    // Response lines: {"say": sentence} as they are ready, then {"done": true, "say", "end"} or {"error"}.
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        const send = (o: object) => controller.enqueue(encoder.encode(JSON.stringify(o) + "\n"));
        const voiced = sentenceStream((sentence) => send({ say: sentence }));
        try {
          // Indic text needs many tokens, so leave room. If a reply comes back cut off or malformed before
          // anything was said, try once more; once the parent has heard part of it, keep what was said.
          let raw: TurnReply = {};
          try {
            raw = (await chatJsonStream(system, user, { maxTokens: 1200, fastest: true, noThinking: true }, voiced.update)) as TurnReply;
          } catch (e) {
            if (!voiced.spoken()) raw = (await chatJsonStream(system, user, { fastest: true, noThinking: true }, voiced.update)) as TurnReply;
            else console.error("Turn reply incomplete:", e instanceof Error ? e.message : e);
          }
          voiced.finish(typeof raw.say === "string" ? raw.say : undefined);
          const say = voiced.spoken();
          if (!say) throw new Error("The model returned no speech");

          const seconds = Math.max(0, Math.round((Date.now() - new Date(drill.connected_at ?? drill.started_at).getTime()) / 1000));
          // The model sometimes re-reports an earlier slip or good move (often in its ending): record each once.
          const good = typeof raw.good === "string" ? redactNumbers(raw.good.trim()).slice(0, 200) : "";
          if (good && !(goodRows ?? []).some((g) => same(g.text, good))) {
            await db.from("good_moves").insert({ drill_id: drill.id, text: good, seconds_into_call: seconds });
          }
          const quote = raw.slip
            ? redactNumbers((typeof raw.slip.quote === "string" ? raw.slip.quote : b.parentText).trim()).slice(0, 300) || "(gave in)"
            : "";
          if (raw.slip && slipsSoFar < MAJOR_AFTER && !(slipRows ?? []).some((r) => same(r.reply_text, quote))) {
            await db.from("slips").insert({
              drill_id: drill.id,
              step_index: slipsSoFar,
              tactic: toTactic(raw.slip.tactic),
              seconds_into_call: seconds,
              reply_text: quote,
              major: raw.slip.major === true || slipsSoFar + 1 >= MAJOR_AFTER,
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
          send({ done: true, say, end });
        } catch (e) {
          console.error(e instanceof Error ? e.message : e);
          send({ error: "The caller could not reply. Please try again." });
        } finally {
          controller.close();
        }
      },
    });
    return new Response(stream, {
      headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store" },
    });
  } catch (e) {
    console.error(e instanceof Error ? e.message : e);
    return bad("The caller could not reply. Please try again.", 502);
  }
}

/** Same words, ignoring case, spacing and punctuation. */
function same(a: string, b: string): boolean {
  const norm = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
  return norm(a) === norm(b);
}

/** The text of the "say" field in a JSON reply that may still be arriving, or null if it has not started. */
function readSay(json: string): string | null {
  const start = /"say"\s*:\s*"/.exec(json);
  if (!start) return null;
  let out = "";
  for (let i = start.index + start[0].length; i < json.length; i++) {
    const c = json[i];
    if (c === '"') break; // the field is complete
    if (c !== "\\") {
      out += c;
      continue;
    }
    const next = json[i + 1];
    if (next === undefined) break; // an escape cut in half: wait for more
    if (next === "u") {
      const hex = json.slice(i + 2, i + 6);
      if (hex.length < 4) break;
      out += String.fromCharCode(parseInt(hex, 16));
      i += 5;
    } else {
      out += next === "n" || next === "t" || next === "r" ? " " : next;
      i++;
    }
  }
  return out;
}

/**
 * Hands out the caller's words one sentence at a time as the reply streams in. Very short sentences are
 * joined to the next, and the total is capped at what the voice endpoint takes.
 */
function sentenceStream(emit: (sentence: string) => void) {
  const parts: string[] = [];
  let used = 0; // characters of "say" already handed out
  let latest = "";
  const spoken = () => parts.join(" ");
  const out = (text: string) => {
    const t = text.trim();
    const room = MAX_SAY - spoken().length;
    if (!t || room <= 1) return;
    const piece = t.length > room ? trimToSentence(t, room) : t;
    parts.push(piece);
    emit(piece);
  };
  return {
    spoken,
    update(soFar: string) {
      latest = soFar;
      const text = readSay(soFar);
      if (text === null) return;
      for (;;) {
        const rest = text.slice(used);
        const ends = /[.!?।]+(?=\s)/g;
        let cut = -1;
        for (let m = ends.exec(rest); m; m = ends.exec(rest)) {
          const e = m.index + m[0].length;
          if (rest.slice(0, e).trim().length >= MIN_SENTENCE) {
            cut = e;
            break;
          }
        }
        if (cut < 0) return;
        out(rest.slice(0, cut));
        used += cut;
      }
    },
    /** Hands out whatever is left once the reply is complete (`full` is the parsed "say", if it parsed). */
    finish(full?: string) {
      const text = full ?? readSay(latest) ?? "";
      out(text.slice(used));
      used = text.length;
    },
  };
}
