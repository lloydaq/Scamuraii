"use client";

import { useEffect, useRef, useState } from "react";
import type { HeyKoalaCall } from "@heykoalaai/client";
import { Button } from "@/components/ui/button";
import { Enso } from "@/components/enso";
import type { Difficulty, ScamType } from "@/lib/scenario";

type Status = "starting" | "connecting" | "listening" | "thinking" | "speaking" | "ended" | "error";
type Caption = { id: string; speaker: "agent" | "user"; text: string };

type Props = {
  invite: string;
  scamType: ScamType;
  difficulty: Difficulty;
  onExit: () => void;
  /** Offered when the live call cannot start, so the parent can still practise by talking in the browser. */
  onFallback: () => void;
};

const CONNECT_TIMEOUT_MS = 25000;
const nowMs = () => Date.now();
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

const HEADLINE: Record<Status, string> = {
  starting: "Connecting your call…",
  connecting: "Connecting your call…",
  listening: "Your turn: speak now",
  thinking: "The caller is thinking…",
  speaking: "The caller is speaking",
  ended: "The call has ended",
  error: "The call could not connect",
};

/** A live practice call with the Hey Koala voice agent. Hanging up is the pass, so the button is always in reach. */
export function VoiceCall({ invite, scamType, difficulty, onExit, onFallback }: Props) {
  const [status, setStatus] = useState<Status>("starting");
  const [error, setError] = useState("");
  const [captions, setCaptions] = useState<Caption[]>([]);
  const [muted, setMuted] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  const callRef = useRef<HeyKoalaCall | null>(null);
  const drillIdRef = useRef<string | null>(null);
  const startedRef = useRef(0);
  const hungUpRef = useRef(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [captions]);

  useEffect(() => {
    let cancelled = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const offs: (() => void)[] = [];

    const fail = (message: string) => {
      if (cancelled) return;
      setError(message);
      setStatus("error");
    };

    async function begin() {
      try {
        const res = await fetch("/api/voice/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ invite, scamType, difficulty }),
        });
        if (res.status === 429) throw new Error("Too many calls just now. Please wait a few minutes and try again.");
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? "The call could not be started.");
        if (cancelled) return;
        drillIdRef.current = data.drillId;

        const { HeyKoalaCall } = await import("@heykoalaai/client");
        const call = new HeyKoalaCall();
        callRef.current = call;

        offs.push(
          call.on("status", (s) => {
            if (cancelled || s === "idle") return;
            if (s === "listening" || s === "thinking" || s === "speaking") {
              clearTimeout(timeout);
              if (!startedRef.current) startedRef.current = nowMs();
            }
            setStatus(s);
          }),
          call.on("muted", setMuted),
          call.on("transcript", (t) => {
            if (cancelled) return;
            // Segments repeat with the same id while they are still being spoken, so update in place.
            setCaptions((cs) => {
              const i = cs.findIndex((c) => c.id === t.id);
              const next = { id: t.id, speaker: t.speaker, text: t.text };
              return i === -1 ? [...cs, next] : cs.map((c, j) => (j === i ? next : c));
            });
          }),
          call.on("error", (e) => {
            clearTimeout(timeout);
            fail(
              e.code === "microphone_failed"
                ? "The microphone is blocked. Allow the microphone for this page, then try again."
                : "The call could not connect. Please try again.",
            );
          }),
        );

        // If the agent never joins (for example it cannot reach our server), do not leave the parent waiting.
        timeout = setTimeout(() => {
          if (!startedRef.current) {
            call.end().catch(() => {});
            fail("The caller did not answer. You can try again, or talk to the caller in this browser instead.");
          }
        }, CONNECT_TIMEOUT_MS);

        await call.start({ token: data.token });
      } catch (e) {
        clearTimeout(timeout);
        fail(e instanceof Error ? e.message : "The call could not be started. Please try again.");
      }
    }
    begin();

    return () => {
      cancelled = true;
      clearTimeout(timeout);
      offs.forEach((off) => off());
      callRef.current?.end().catch(() => {});
    };
  }, [invite, scamType, difficulty]);

  const live = status === "listening" || status === "thinking" || status === "speaking";
  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => setElapsed(Math.round((nowMs() - startedRef.current) / 1000)), 1000);
    return () => clearInterval(id);
  }, [live]);

  function hangUp() {
    if (hungUpRef.current) return;
    hungUpRef.current = true;
    if (drillIdRef.current) {
      // Hanging up is the pass. The server decides whether it counts, since a slip earlier means it does not.
      fetch("/api/drill", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invite,
          type: "finish",
          drillId: drillIdRef.current,
          endedSafely: true,
          stoppedEarly: false,
          hangupSeconds: startedRef.current ? Math.round((nowMs() - startedRef.current) / 1000) : 0,
        }),
      }).catch(() => {});
    }
    callRef.current?.end().catch(() => {});
    setStatus("ended");
  }

  return (
    <section aria-label="Practice call" className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6 px-6 pb-16 text-center">
      <Enso
        progress={status === "ended" ? 1 : live ? Math.min(elapsed / 240, 0.9) : 0}
        className={`size-36 text-primary ${status === "listening" ? "motion-safe:animate-pulse" : ""}`}
      />

      <div role="status">
        <h1 className="text-3xl font-semibold text-primary">{HEADLINE[status]}</h1>
        {status === "starting" || status === "connecting" ? (
          <p className="mt-2 text-muted-foreground">If your phone asks, please allow the microphone.</p>
        ) : null}
        {live && (
          <p className="mt-2 text-muted-foreground">
            Speak naturally, as you would on a real call. This is only practice. {mmss(elapsed)}
          </p>
        )}
        {status === "ended" && (
          <p className="mt-2 max-w-[44ch] text-muted-foreground">Thank you for practising. Your family can see how it went.</p>
        )}
      </div>

      {captions.length > 0 && (
        <ul aria-live="polite" className="flex w-full flex-col gap-3 text-left">
          {captions.map((c) => (
            <li
              key={c.id}
              className={
                c.speaker === "user"
                  ? "ml-10 rounded-xl rounded-br-sm bg-primary px-4 py-3 text-primary-foreground"
                  : "mr-10 rounded-xl rounded-bl-sm border border-border bg-card px-4 py-3"
              }
            >
              <span className="sr-only">{c.speaker === "user" ? "You: " : "Caller: "}</span>
              {c.text}
            </li>
          ))}
          <div ref={endRef} />
        </ul>
      )}

      {live && (
        <div className="flex w-full max-w-sm flex-col gap-3">
          <Button
            variant="outline"
            size="lg"
            className="h-16 rounded-xl border-risk text-xl text-risk hover:bg-risk/10 hover:text-risk"
            onClick={hangUp}
          >
            Hang up
          </Button>
          <Button variant="ghost" className="h-11 text-base" onClick={() => callRef.current?.toggleMute()}>
            {muted ? "Unmute my microphone" : "Mute my microphone"}
          </Button>
          <p className="text-base text-muted-foreground">
            You can hang up at any time. Hanging up on a caller who pressures you is the right thing to do.
          </p>
        </div>
      )}

      {status === "ended" && (
        <Button size="lg" className="h-14 w-full max-w-sm rounded-xl text-lg" onClick={onExit}>
          Practise another call
        </Button>
      )}

      {status === "error" && (
        <>
          <p role="alert" className="max-w-[44ch] rounded-xl border border-risk/40 bg-risk/5 px-4 py-3 text-risk">
            {error}
          </p>
          <div className="flex w-full max-w-sm flex-col gap-3">
            <Button size="lg" className="h-14 rounded-xl text-lg" onClick={onFallback}>
              Talk to the caller in this browser
            </Button>
            <Button size="lg" variant="outline" className="h-14 rounded-xl text-lg" onClick={onExit}>
              Go back
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
