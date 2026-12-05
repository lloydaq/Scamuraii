"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Enso } from "@/components/enso";
import type { Difficulty, Language, ScamType } from "@/lib/scenario";

// The backup for the live voice call. The parent speaks, the browser turns it into text, our server
// writes the caller's next line, and Hey Koala reads it aloud. It needs no LiveKit address.

type Status = "starting" | "caller" | "you" | "thinking" | "ended" | "error" | "unsupported";
type Line = { who: "caller" | "parent"; text: string };

type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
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
const MAX_TURNS = 14; // a hard stop so a drill can never run on forever
const MAX_SILENCES = 2;
const LISTEN_MS = 14000;

const nowMs = () => Date.now();

function recognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const post = (path: string, body: object) =>
  fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

type Props = { invite: string; scamType: ScamType; difficulty: Difficulty; onExit: () => void };

export function TalkCall({ invite, scamType, difficulty, onExit }: Props) {
  const [status, setStatus] = useState<Status>("starting");
  const [error, setError] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [turns, setTurns] = useState(0);
  const [lang, setLang] = useState<Language>("en");

  const stopRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recRef = useRef<Recognition | null>(null);
  const drillRef = useRef<string | null>(null);
  const finishedRef = useRef(false);
  const startedRef = useRef(0);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [lines, status]);

  useEffect(() => {
    const Ctor = recognitionCtor();
    if (!Ctor) {
      // A tick later, so this is not a state update inside the effect body.
      const t = setTimeout(() => setStatus("unsupported"), 0);
      return () => clearTimeout(t);
    }

    let language: Language = "en";

    async function fetchAudio(text: string): Promise<string> {
      const res = await post("/api/tts", { text: text.slice(0, 590), language });
      if (res.status === 429) throw new Error("Too many calls just now. Please wait a few minutes and try again.");
      if (!res.ok) throw new Error("The caller's voice could not be loaded. Please try again.");
      return URL.createObjectURL(await res.blob());
    }

    /** Shows a caller line and plays it. */
    async function say(text: string) {
      setLines((l) => [...l, { who: "caller", text }]);
      setStatus("caller");
      const url = await fetchAudio(text);
      if (stopRef.current) return URL.revokeObjectURL(url);
      await new Promise<void>((resolve, reject) => {
        const audio = new Audio(url);
        audioRef.current = audio;
        audio.onended = () => resolve();
        audio.onerror = () => reject(new Error("Audio playback failed. Check your volume and try again."));
        audio.play().catch(reject);
      }).finally(() => URL.revokeObjectURL(url));
    }

    /** Listens for one thing the parent says. Returns null on silence. */
    function listen(): Promise<string | null> {
      return new Promise((resolve, reject) => {
        const rec = new Ctor!();
        recRef.current = rec;
        rec.lang = SPEECH_LANG[language];
        rec.continuous = false;
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        let heard: string | null = null;
        const timer = setTimeout(() => rec.stop(), LISTEN_MS);
        rec.onresult = (e) => {
          heard = e.results[0]?.[0]?.transcript?.trim() || null;
        };
        rec.onerror = (e) => {
          if (e.error === "not-allowed" || e.error === "service-not-allowed") {
            clearTimeout(timer);
            reject(new Error("The microphone is blocked. Allow the microphone for this page, then try again."));
          }
        };
        rec.onend = () => {
          clearTimeout(timer);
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
        const res = await post("/api/talk/start", { invite, scamType, difficulty });
        if (res.status === 429) throw new Error("Too many calls just now. Please wait a few minutes and try again.");
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? "The call could not be started. Please try again.");
        drillRef.current = data.drillId;
        language = data.language;
        setLang(language);
        startedRef.current = nowMs();

        const history: Line[] = [];
        // The practice notice always comes first, then the caller's opening line.
        history.push({ who: "caller", text: `${data.disclosure} ${data.opening}` });
        await say(`${data.disclosure} ${data.opening}`);

        let silences = 0;
        for (let turn = 0; turn < MAX_TURNS && !stopRef.current; turn++) {
          setStatus("you");
          const heard = await listen();
          if (stopRef.current) return;

          if (!heard) {
            silences++;
            if (silences >= MAX_SILENCES) break; // nobody is there: close it as stopped early
            await say(ARE_YOU_THERE[language]);
            continue;
          }
          silences = 0;
          history.push({ who: "parent", text: heard });
          setLines((l) => [...l, { who: "parent", text: heard }]);
          setTurns(turn + 1);
          setStatus("thinking");

          const reply = await post("/api/talk/turn", { invite, drillId: drillRef.current, history, parentText: heard });
          if (reply.status === 429) throw new Error("Too many calls just now. Please wait a few minutes and try again.");
          const out = await reply.json().catch(() => ({}));
          if (!reply.ok) throw new Error(out.error ?? "The caller could not reply. Please try again.");
          if (stopRef.current) return;

          history.push({ who: "caller", text: out.say });
          if (out.say) await say(out.say);
          if (out.end) {
            finishedRef.current = true; // the server already closed the drill
            setStatus("ended");
            return;
          }
        }
        // Ran out of turns or the parent went quiet: close the drill as stopped early.
        if (!stopRef.current && !finishedRef.current && drillRef.current) {
          finishedRef.current = true;
          post("/api/drill", {
            invite,
            type: "finish",
            drillId: drillRef.current,
            endedSafely: false,
            stoppedEarly: true,
            hangupSeconds: null,
          }).catch(() => {});
          setStatus("ended");
        }
      } catch (e) {
        if (stopRef.current) return;
        setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
        setStatus("error");
      }
    }
    run();

    return () => {
      stopRef.current = true;
      audioRef.current?.pause();
      recRef.current?.abort();
    };
  }, [invite, scamType, difficulty]);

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
    setStatus("ended");
  }

  const live = status === "caller" || status === "you" || status === "thinking";
  const headline: Record<Status, string> = {
    starting: "Connecting your call…",
    caller: "The caller is speaking",
    you: "Your turn: speak now",
    thinking: "The caller is thinking…",
    ended: "The call has ended",
    error: "The call stopped",
    unsupported: "This browser cannot listen",
  };

  return (
    <section aria-label="Practice call" className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6 px-6 pb-16 text-center">
      <Enso
        progress={status === "ended" ? 1 : Math.min(turns / MAX_TURNS + 0.1, 0.9)}
        className={`size-36 text-primary ${status === "you" ? "motion-safe:animate-pulse" : ""}`}
      />
      <div role="status">
        <h1 className="text-3xl font-semibold text-primary">{headline[status]}</h1>
        {status === "starting" && <p className="mt-2 text-muted-foreground">If your browser asks, please allow the microphone.</p>}
        {status === "you" && <p className="mt-2 text-muted-foreground">Speak as you would on a real call. This is only practice.</p>}
        {status === "ended" && (
          <p className="mt-2 max-w-[44ch] text-muted-foreground">Thank you for practising. Your family can see how it went.</p>
        )}
      </div>

      {status === "unsupported" && (
        <p className="max-w-[44ch] rounded-xl border border-border bg-card px-4 py-3">
          Talking to the caller works in Google Chrome. Please open this link in Chrome, or practise by tapping instead.
        </p>
      )}
      {status === "error" && (
        <p role="alert" className="max-w-[44ch] rounded-xl border border-risk/40 bg-risk/5 px-4 py-3 text-risk">
          {error}
        </p>
      )}

      {lines.length > 0 && (
        <ul aria-live="polite" className="flex w-full flex-col gap-3 text-left">
          {lines.map((l, i) => (
            <li
              key={i}
              lang={lang}
              className={
                l.who === "parent"
                  ? "ml-10 rounded-xl rounded-br-sm bg-primary px-4 py-3 text-primary-foreground"
                  : "mr-10 rounded-xl rounded-bl-sm border border-border bg-card px-4 py-3"
              }
            >
              <span className="sr-only">{l.who === "parent" ? "You: " : "Caller: "}</span>
              {l.text}
            </li>
          ))}
          <div ref={endRef} />
        </ul>
      )}

      {live && (
        <Button
          variant="outline"
          size="lg"
          className="h-16 w-full max-w-sm rounded-xl border-risk text-xl text-risk hover:bg-risk/10 hover:text-risk"
          onClick={hangUp}
        >
          Hang up
        </Button>
      )}
      {(status === "ended" || status === "error" || status === "unsupported") && (
        <Button size="lg" className="h-14 w-full max-w-sm rounded-xl text-lg" onClick={onExit}>
          {status === "ended" ? "Practise another call" : "Go back"}
        </Button>
      )}
    </section>
  );
}
