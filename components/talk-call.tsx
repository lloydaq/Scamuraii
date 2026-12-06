"use client";

import { useEffect, useRef, useState } from "react";
import { CallResult } from "@/components/call-result";
import { CallScreen, mmss, volumeFor, type CallCaption, type CallPhase } from "@/components/call-screen";
import { Button } from "@/components/ui/button";
import type { Difficulty, Language, ScamType } from "@/lib/scenario";

// The backup for the live voice call. The parent speaks, the browser turns it into text, our server
// writes the caller's next line, and Hey Koala reads it aloud. Shown like a real phone call.

type Activity = "caller" | "you" | "thinking" | null;

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};
type RecognitionCtor = new () => Recognition;

const SPEECH_LANG: Record<Language, string> = { en: "en-IN", hi: "hi-IN", kn: "kn-IN" };
const ARE_YOU_THERE: Record<Language, string> = {
  en: "Hello? Are you still there?",
  hi: "हैलो? क्या आप सुन रहे हैं?",
  kn: "ಹಲೋ? ನೀವು ಕೇಳಿಸಿಕೊಳ್ಳುತ್ತಿದ್ದೀರಾ?",
};
const ACTIVITY: Record<Exclude<Activity, null>, string> = {
  caller: "Caller speaking",
  you: "Listening to you",
  thinking: "…",
};
const SAY_AGAIN: Record<Language, string> = {
  en: "Sorry, the line is not clear. Could you say that again?",
  hi: "माफ़ कीजिए, आवाज़ साफ़ नहीं आई। क्या आप फिर से कह सकते हैं?",
  kn: "ಕ್ಷಮಿಸಿ, ಧ್ವನಿ ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ. ಮತ್ತೊಮ್ಮೆ ಹೇಳುತ್ತೀರಾ?",
};
const GOODBYE: Record<Language, string> = {
  en: "This was a practice call from Scamuraii. Thank you for practising. Goodbye.",
  hi: "यह Scamuraii की ओर से एक अभ्यास कॉल थी। अभ्यास करने के लिए धन्यवाद। नमस्ते।",
  kn: "ಇದು Scamuraii ಯಿಂದ ಅಭ್ಯಾಸದ ಕರೆ ಆಗಿತ್ತು. ಅಭ್ಯಾಸ ಮಾಡಿದ್ದಕ್ಕೆ ಧನ್ಯವಾದಗಳು. ನಮಸ್ಕಾರ."
};
const MAX_TURNS = 20; // a hard stop so a drill can never run on forever
const MAX_SILENCES = 2;
const LISTEN_MS = 14000;

const nowMs = () => Date.now();

/** Splits a reply into sentences (joining very short pieces), so the first can play while the rest are voiced. */
function sentences(text: string): string[] {
  const pieces = text.match(/[^.!?।|]+[.!?।|]*/g)?.map((p) => p.trim()).filter(Boolean) ?? [text];
  const out: string[] = [];
  for (const piece of pieces) {
    if (out.length && out[out.length - 1].length < 25) out[out.length - 1] += ` ${piece}`;
    else out.push(piece);
  }
  return out.length ? out : [text];
}
/**
 * The words of `text` the voice has reached, `fraction` (0 to 1) of the way through its clip. Progress is
 * measured in letters, so long words take longer, roughly as they do when spoken. The first word shows at once.
 */
function wordsUpTo(text: string, fraction: number): string {
  const words = text.split(/\s+/).filter(Boolean);
  const total = words.reduce((n, w) => n + w.length, 0);
  let reached = 0;
  let shown = 0;
  for (const w of words) {
    if (shown > 0 && reached >= fraction * total) break;
    reached += w.length;
    shown++;
  }
  return words.slice(0, shown).join(" ");
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function recognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const post = (path: string, body: object) =>
  fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

type Props = { invite: string; scamType: ScamType; difficulty: Difficulty; onExit: () => void; callId?: string };

export function TalkCall({ invite, scamType, difficulty, onExit, callId }: Props) {
  const [phase, setPhase] = useState<CallPhase>("connecting");
  const [activity, setActivity] = useState<Activity>(null);
  const [error, setError] = useState("");
  const [captions, setCaptions] = useState<CallCaption[]>([]);
  const [turns, setTurns] = useState(0);
  const [lang, setLang] = useState<Language>("en");
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [drillId, setDrillId] = useState<string | null>(null);

  const stopRef = useRef(false);
  const mutedRef = useRef(false);
  const speakerRef = useRef(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recRef = useRef<Recognition | null>(null);
  const drillRef = useRef<string | null>(null);
  const finishedRef = useRef(false);
  const startedRef = useRef(0);

  useEffect(() => {
    if (phase !== "live") return;
    const id = setInterval(() => setElapsed(Math.round((nowMs() - startedRef.current) / 1000)), 1000);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    const Ctor = recognitionCtor();
    if (!Ctor) {
      // A tick later, so this is not a state update inside the effect body.
      const t = setTimeout(() => {
        setError("Talking to the caller works in Google Chrome. Please open this link in Chrome, or practise by tapping.");
        setPhase("error");
      }, 0);
      return () => clearTimeout(t);
    }

    // This run stops when it is cleaned up or when the parent hangs up (hangUp sets stopRef).
    let cancelled = false;
    stopRef.current = false;
    const stopped = () => cancelled || stopRef.current;
    let language: Language = "en";
    let captionId = 0;
    const addCaption = (who: CallCaption["who"], text: string) => {
      const id = String(captionId++);
      setCaptions((c) => [...c, { id, who, text }]);
      return id;
    };
    const setCaptionText = (id: string, text: string) =>
      setCaptions((c) => c.map((x) => (x.id === id ? { ...x, text } : x)));
    const removeCaption = (id: string) => setCaptions((c) => c.filter((x) => x.id !== id));

    async function fetchAudio(text: string): Promise<string> {
      const res = await post("/api/tts", { text: text.slice(0, 590), language });
      if (res.status === 429) throw new Error("Too many calls just now. Please wait a few minutes and try again.");
      if (!res.ok) throw new Error("The caller's voice could not be loaded. Please try again.");
      return URL.createObjectURL(await res.blob());
    }

    /** Shows a caller line and plays it. `audio` is its voice if it was fetched in advance. */
    async function say(text: string, audio?: Promise<string>) {
      const speak = callerLine();
      if (audio) return speak(text, audio);
      // Ask for every sentence's voice at once; the first, shortest one is ready soonest and starts playing.
      const parts = sentences(text).map((sentence) => ({ sentence, audio: fetchAudio(sentence) }));
      parts.forEach((p) => p.audio.catch(() => {}));
      for (const p of parts) await speak(p.sentence, p.audio);
    }

    /**
     * One caller caption that fills in word by word in step with the voice. Call the returned function for
     * each sentence of the line, in order; it plays that sentence and reveals its words as they are spoken.
     */
    function callerLine() {
      let id: string | null = null;
      let done = "";
      return async (sentence: string, audio: Promise<string>) => {
        if (id === null) {
          id = addCaption("caller", "");
          setActivity("caller");
        }
        const lineId = id;
        const before = done;
        await play(audio, (f) => setCaptionText(lineId, `${before} ${wordsUpTo(sentence, f)}`.trim()));
        done = `${before} ${sentence}`.trim();
        setCaptionText(lineId, done);
      };
    }

    /** Plays one fetched voice clip to the end, reporting how far through it is (0 to 1) as it plays. */
    async function play(part: Promise<string>, onProgress?: (fraction: number) => void) {
      const url = await part;
      if (stopped()) return URL.revokeObjectURL(url);
      let ticker: ReturnType<typeof setInterval> | undefined;
      await new Promise<void>((resolve, reject) => {
        const player = new Audio(url);
        player.volume = volumeFor(speakerRef.current);
        audioRef.current = player;
        player.onplaying = () => {
          onProgress?.(0);
          clearInterval(ticker);
          ticker = setInterval(() => {
            if (player.duration > 0 && Number.isFinite(player.duration)) onProgress?.(player.currentTime / player.duration);
          }, 80);
        };
        player.onended = () => resolve();
        player.onerror = () => reject(new Error("Audio playback failed. Check your volume and try again."));
        player.play().catch(reject);
      }).finally(() => {
        clearInterval(ticker);
        URL.revokeObjectURL(url);
      });
    }

    /**
     * Reads the caller's streamed reply: each sentence is voiced the moment it arrives and played in order,
     * so the first words play while the rest are still being written. Returns null if nothing was said.
     */
    async function speakStream(res: Response): Promise<{ say: string; end: string | null } | null> {
      if (!res.body) return null;
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      const said: string[] = [];
      const speak = callerLine();
      let end: string | null = null;
      let playing: Promise<void> = Promise.resolve();
      let pending = "";
      const onSentence = (sentence: string) => {
        said.push(sentence);
        const audio = fetchAudio(sentence);
        audio.catch(() => {});
        playing = playing.then(() => speak(sentence, audio));
      };
      for (;;) {
        const { done, value } = await reader.read();
        if (done || stopped()) break;
        pending += decoder.decode(value, { stream: true });
        const lines = pending.split("\n");
        pending = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const msg = JSON.parse(line) as { say?: string; done?: boolean; end?: string | null; error?: string };
          if (msg.done) end = msg.end ?? null;
          else if (typeof msg.say === "string" && msg.say) onSentence(msg.say);
        }
      }
      await playing;
      return said.length ? { say: said.join(" "), end } : null;
    }

    /** Listens for one thing the parent says. Returns null on silence. Waits while the microphone is muted. */
    async function listen(): Promise<string | null> {
      while (mutedRef.current && !stopped()) await sleep(250);
      if (stopped()) return null;
      return new Promise((resolve, reject) => {
        const rec = new Ctor!();
        recRef.current = rec;
        rec.lang = SPEECH_LANG[language];
        rec.continuous = false;
        rec.interimResults = true; // words arrive while the parent is still speaking, for the live caption
        rec.maxAlternatives = 1;
        let heard: string | null = null;
        let captionId: string | null = null;
        const timer = setTimeout(() => rec.stop(), LISTEN_MS);
        rec.onresult = (e) => {
          const results = Array.from(e.results);
          const text = (rs: typeof results) => rs.map((r) => r[0]?.transcript ?? "").join(" ").replace(/\s+/g, " ").trim();
          // Only words Chrome has settled count as the reply; a mute or hang-up mid-sentence sends nothing.
          heard = text(results.filter((r) => r.isFinal)) || null;
          const live = text(results);
          if (!live) return;
          if (captionId === null) captionId = addCaption("you", live);
          else setCaptionText(captionId, live);
        };
        rec.onerror = (e) => {
          if (e.error === "not-allowed" || e.error === "service-not-allowed") {
            clearTimeout(timer);
            reject(new Error("The microphone is blocked. Allow the microphone for this page, then try again."));
          }
        };
        rec.onend = () => {
          clearTimeout(timer);
          if (captionId !== null) {
            if (heard) setCaptionText(captionId, heard);
            else removeCaption(captionId);
          }
          resolve(heard);
        };
        try {
          rec.start();
        } catch {
          clearTimeout(timer);
          resolve(null);
        }
      });
    }

    async function run() {
      try {
        const res = await post("/api/talk/start", { invite, scamType, difficulty, callId });
        if (res.status === 429) throw new Error("Too many calls just now. Please wait a few minutes and try again.");
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? "The call could not be started. Please try again.");
        drillRef.current = data.drillId;
        setDrillId(data.drillId);
        language = data.language;
        setLang(language);
        startedRef.current = nowMs();
        setPhase("live");

        // The practice notice always comes first, then the caller's opening line.
        const history: { who: "caller" | "parent"; text: string }[] = [
          { who: "caller", text: `${data.disclosure} ${data.opening}` },
        ];
        // Fetch both voices at once: the opening line is ready the moment the notice ends.
        const noticeAudio = fetchAudio(data.disclosure);
        const openingAudio = fetchAudio(data.opening);
        openingAudio.catch(() => {});
        await say(data.disclosure, noticeAudio);
        await say(data.opening, openingAudio);

        let silences = 0;
        let failures = 0;
        for (let turn = 0; turn < MAX_TURNS && !stopped(); turn++) {
          setActivity("you");
          const heard = await listen();
          if (stopped()) return;

          if (!heard) {
            if (mutedRef.current) continue; // muted on purpose: not silence
            silences++;
            if (silences >= MAX_SILENCES) break; // nobody is there: close it as stopped early
            await say(ARE_YOU_THERE[language]);
            continue;
          }
          silences = 0;
          history.push({ who: "parent", text: heard }); // already on screen: the caption filled in as they spoke
          setTurns(turn + 1);
          setActivity("thinking");

          const reply = await post("/api/talk/turn", { invite, drillId: drillRef.current, history, parentText: heard });
          if (reply.status === 429) throw new Error("Too many calls just now. Please wait a few minutes and try again.");
          // The reply streams in; its sentences are spoken as they arrive.
          const out = reply.ok ? await speakStream(reply).catch(() => null) : null;
          if (stopped()) return;
          if (!out) {
            // A hiccup must not end the call: ask them to repeat, like a real bad line.
            failures++;
            history.pop(); // forget the unanswered words; they will say them again
            if (failures >= 3) break;
            await say(SAY_AGAIN[language]);
            continue;
          }
          failures = 0;

          history.push({ who: "caller", text: out.say });
          if (out.end) {
            finishedRef.current = true; // the server already closed the drill
            setPhase("ended");
            return;
          }
        }
        // Ran out of turns or the parent went quiet: close the drill as stopped early.
        if (!stopped() && !finishedRef.current && drillRef.current) {
          finishedRef.current = true;
          await say(GOODBYE[language]).catch(() => {}); // always a proper goodbye, never a sudden stop
          post("/api/drill", {
            invite,
            type: "finish",
            drillId: drillRef.current,
            endedSafely: false,
            stoppedEarly: true,
            hangupSeconds: null,
          }).catch(() => {});
          setPhase("ended");
        }
      } catch (e) {
        if (stopped()) return;
        setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
        setPhase("error");
      }
    }
    // A tick later, and cancelled on cleanup: React's dev mode mounts twice, and the first mount must not
    // start a call (it would create a second drill and talk over the real one).
    const startTimer = setTimeout(run, 0);

    return () => {
      cancelled = true;
      clearTimeout(startTimer);
      audioRef.current?.pause();
      recRef.current?.abort();
    };
  }, [invite, scamType, difficulty, callId]);

  function hangUp() {
    stopRef.current = true;
    audioRef.current?.pause();
    recRef.current?.abort();
    if (!finishedRef.current && drillRef.current) {
      finishedRef.current = true;
      // Hanging up is the pass. The server decides whether it counts: a slip earlier means it does not.
      post("/api/drill", {
        invite,
        type: "finish",
        drillId: drillRef.current,
        endedSafely: true,
        stoppedEarly: false,
        hangupSeconds: Math.round((nowMs() - startedRef.current) / 1000),
      }).catch(() => {});
    }
    setPhase("ended");
  }

  function toggleMute() {
    mutedRef.current = !mutedRef.current;
    setMuted(mutedRef.current);
    if (mutedRef.current) recRef.current?.abort(); // stop listening right away
  }

  function toggleSpeaker() {
    speakerRef.current = !speakerRef.current;
    setSpeaker(speakerRef.current);
    if (audioRef.current) audioRef.current.volume = volumeFor(speakerRef.current);
  }

  const statusText =
    phase === "connecting"
      ? "Calling…"
      : phase === "live"
        ? mmss(elapsed)
        : phase === "ended"
          ? `Call ended${elapsed ? ` · ${mmss(elapsed)}` : ""}`
          : "Call failed";

  return (
    <CallScreen
      phase={phase}
      statusText={statusText}
      activity={phase === "live" && activity ? (muted && activity === "you" ? "Microphone muted" : ACTIVITY[activity]) : undefined}
      captions={captions}
      lang={lang}
      progress={phase === "ended" ? 1 : Math.min(turns / MAX_TURNS + 0.1, 0.9)}
      muted={muted}
      onToggleMute={toggleMute}
      speaker={speaker}
      onToggleSpeaker={toggleSpeaker}
      onHangUp={hangUp}
      error={error}
      summary={phase === "ended" && drillId ? <CallResult invite={invite} drillId={drillId} language={lang} /> : undefined}
      footer={
        <>
          <Button size="lg" className="h-14 rounded-xl bg-[#eef0ee] text-lg text-[#1f2430] hover:bg-white" onClick={onExit}>
            {phase === "ended" ? "Done" : "Go back"}
          </Button>
        </>
      }
    />
  );
}
