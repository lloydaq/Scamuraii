"use client";

import { useEffect, useRef, useState } from "react";
import type { HeyKoalaCall } from "@heykoalaai/client";
import { CallResult } from "@/components/call-result";
import { CallScreen, mmss, volumeFor, watchAudioVolume, type CallCaption, type CallPhase } from "@/components/call-screen";
import { Button } from "@/components/ui/button";
import type { Difficulty, Language, ScamType } from "@/lib/scenario";

type Props = {
  invite: string;
  scamType: ScamType;
  difficulty: Difficulty;
  onExit: () => void;
  /** Offered when the live call cannot start, so the parent can still practise by talking in the browser. */
  onFallback: () => void;
  /** A call the family sent; it fixes the scam type and level on the server. */
  callId?: string;
  /** Declining an incoming call. Defaults to simply leaving. */
  onDecline?: () => void;
  /** The parent already answered a ringing screen, so connect straight away instead of asking again. */
  autoAccept?: boolean;
};

type Agent = "listening" | "thinking" | "speaking" | null;

// How long the agent may take to start speaking. Its first start warms up speech recognition, the AI and the
// voice; at 15 s we were hanging up on agents that had fetched their settings and were about to speak.
const CONNECT_TIMEOUT_MS = 45000;
const nowMs = () => Date.now();
const ACTIVITY: Record<Exclude<Agent, null>, string> = {
  speaking: "Caller speaking",
  listening: "Listening to you",
  thinking: "…",
};

/** A live practice call with the Hey Koala voice agent, shown like a real phone call. */
export function VoiceCall({ invite, scamType, difficulty, onExit, onFallback, callId, onDecline, autoAccept }: Props) {
  const [phase, setPhase] = useState<CallPhase>(autoAccept ? "connecting" : "incoming");
  const [agent, setAgent] = useState<Agent>(null);
  const [error, setError] = useState("");
  const [captions, setCaptions] = useState<CallCaption[]>([]);
  const [muted, setMuted] = useState(false);
  const [speaker, setSpeaker] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [drillId, setDrillId] = useState<string | null>(null);
  const [language, setLanguage] = useState<Language>("en");

  const callRef = useRef<HeyKoalaCall | null>(null);
  const offsRef = useRef<(() => void)[]>([]);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const drillIdRef = useRef<string | null>(null);
  const startedRef = useRef(0);
  const hungUpRef = useRef(false);
  const unmountedRef = useRef(false);
  const speakerRef = useRef(true);

  // Hang up if the screen goes away, and keep the caller's volume in line with the Speaker button.
  useEffect(() => {
    unmountedRef.current = false;
    const stopWatching = watchAudioVolume(() => volumeFor(speakerRef.current));
    const offs = offsRef; // the list fills in later, so read it at cleanup time through the ref object
    return () => {
      unmountedRef.current = true;
      stopWatching();
      clearTimeout(timeoutRef.current);
      offs.current.forEach((off) => off());
      callRef.current?.end().catch(() => {});
    };
  }, []);

  // Answered on the ringing screen already: connect once, a tick after mounting.
  const autoStarted = useRef(false);
  useEffect(() => {
    if (!autoAccept || autoStarted.current) return;
    // Marked started only when it really runs: React's dev mode mounts twice and cancels the first timer.
    const t = setTimeout(() => {
      autoStarted.current = true;
      accept();
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- connect once, on mount
  }, [autoAccept]);

  useEffect(() => {
    if (phase !== "live") return;
    const id = setInterval(() => setElapsed(Math.round((nowMs() - startedRef.current) / 1000)), 1000);
    return () => clearInterval(id);
  }, [phase]);

  const fail = (message: string) => {
    if (unmountedRef.current) return;
    clearTimeout(timeoutRef.current);
    setError(message);
    setPhase("error");
  };

  async function accept() {
    setPhase("connecting");
    // Timing of each connection step, sent to the server logs so a slow start can be traced.
    const t0 = nowMs();
    const seen = new Set<string>();
    const trace = (stage: string) => {
      if (seen.has(stage)) return;
      seen.add(stage);
      const body = JSON.stringify({ source: "client-timing", stage, ms: nowMs() - t0, drillId: drillIdRef.current });
      navigator.sendBeacon?.("/api/voice/events", new Blob([body], { type: "application/json" }));
    };
    try {
      const res = await fetch("/api/voice/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invite, scamType, difficulty, callId }),
      });
      if (res.status === 429) throw new Error("Too many calls just now. Please wait a few minutes and try again.");
      const data = await res.json().catch(() => ({}));
      if (data.fallback) return onFallback(); // the live call cannot work here: talk in the browser straight away
      if (!res.ok) throw new Error(data.error ?? "The call could not be started.");
      if (unmountedRef.current || hungUpRef.current) return;
      drillIdRef.current = data.drillId;
      setDrillId(data.drillId);
      trace("call-created");
      if (data.language) setLanguage(data.language);

      const { HeyKoalaCall } = await import("@heykoalaai/client");
      const call = new HeyKoalaCall();
      callRef.current = call;

      offsRef.current.push(
        call.on("status", (s) => {
          if (unmountedRef.current || hungUpRef.current) return;
          trace(`status-${s}`);
          if (s === "listening" || s === "thinking" || s === "speaking") {
            clearTimeout(timeoutRef.current);
            if (!startedRef.current) startedRef.current = nowMs();
            setAgent(s);
            setPhase("live");
          } else if (s === "ended") {
            if (!hungUpRef.current && drillIdRef.current) {
              // The caller ended the call. Normally the agent already closed the drill; if not, close it here.
              // A very short call counts as stopped early; otherwise the server checks for slips.
              hungUpRef.current = true;
              const seconds = startedRef.current ? Math.round((nowMs() - startedRef.current) / 1000) : 0;
              fetch("/api/drill", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  invite,
                  type: "finish",
                  drillId: drillIdRef.current,
                  endedSafely: seconds >= 30,
                  stoppedEarly: seconds < 30,
                  hangupSeconds: null,
                }),
              }).catch(() => {});
            }
            setPhase("ended");
          }
        }),
        call.on("muted", setMuted),
        call.on("transcript", (t) => {
          if (unmountedRef.current) return;
          // Segments repeat with the same id while they are still being spoken, so update in place.
          setCaptions((cs) => {
            const next: CallCaption = { id: t.id, who: t.speaker === "user" ? "you" : "caller", text: t.text };
            const i = cs.findIndex((c) => c.id === t.id);
            return i === -1 ? [...cs, next] : cs.map((c, j) => (j === i ? next : c));
          });
        }),
        call.on("error", (e) =>
          fail(
            e.code === "microphone_failed"
              ? "The microphone is blocked. Allow the microphone for this page, then try again."
              : "The call could not connect. Please try again.",
          ),
        ),
      );

      // If the caller never answers (for example the agent cannot reach our server), do not leave the parent waiting.
      timeoutRef.current = setTimeout(() => {
        if (!startedRef.current) {
          trace("gave-up");
          call.end().catch(() => {});
          fail("The caller did not answer. You can try again, or talk to the caller in this browser instead.");
        }
      }, CONNECT_TIMEOUT_MS);

      await call.start({ token: data.token });
      trace("joined-room");
    } catch (e) {
      fail(e instanceof Error ? e.message : "The call could not be started. Please try again.");
    }
  }

  function hangUp() {
    if (hungUpRef.current) return;
    hungUpRef.current = true;
    clearTimeout(timeoutRef.current);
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
    setPhase("ended");
  }

  function toggleSpeaker() {
    speakerRef.current = !speakerRef.current;
    setSpeaker(speakerRef.current);
    document.querySelectorAll("audio").forEach((a) => (a.volume = volumeFor(speakerRef.current)));
  }

  const statusText =
    phase === "incoming"
      ? "Incoming call…"
      : phase === "connecting"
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
      activity={phase === "live" && agent ? ACTIVITY[agent] : undefined}
      captions={captions}
      progress={phase === "ended" ? 1 : phase === "live" ? Math.min(elapsed / 240, 0.9) : 0}
      muted={muted}
      onToggleMute={() => callRef.current?.toggleMute()}
      speaker={speaker}
      onToggleSpeaker={toggleSpeaker}
      onHangUp={hangUp}
      onAccept={accept}
      onDecline={onDecline ?? onExit}
      error={error}
      summary={phase === "ended" && drillId ? <CallResult invite={invite} drillId={drillId} language={language} /> : undefined}
      footer={
        phase === "ended" ? (
          <>
            <Button size="lg" className="h-14 rounded-xl bg-[#eef0ee] text-lg text-[#1f2430] hover:bg-white" onClick={onExit}>
              Done
            </Button>
          </>
        ) : (
          <>
            <Button size="lg" className="h-14 rounded-xl bg-[#eef0ee] text-lg text-[#1f2430] hover:bg-white" onClick={onFallback}>
              Talk to the caller in this browser
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="h-14 rounded-xl border-white/40 bg-transparent text-lg text-white hover:bg-white/10 hover:text-white"
              onClick={onExit}
            >
              Go back
            </Button>
          </>
        )
      }
    />
  );
}
