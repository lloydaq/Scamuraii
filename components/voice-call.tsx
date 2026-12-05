"use client";

import { useEffect, useRef, useState } from "react";
import type { Room } from "livekit-client";
import { Button } from "@/components/ui/button";
import { Enso } from "@/components/enso";
import type { Difficulty, ScamType } from "@/lib/scenario";

type Status = "starting" | "live" | "ended" | "error";

type Props = {
  invite: string;
  scamType: ScamType;
  difficulty: Difficulty;
  onExit: () => void;
};

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** A live practice call with the voice agent. Hanging up is the pass, so the button is always in reach. */
export function VoiceCall({ invite, scamType, difficulty, onExit }: Props) {
  const [status, setStatus] = useState<Status>("starting");
  const [error, setError] = useState("");
  const [elapsed, setElapsed] = useState(0);

  const roomRef = useRef<Room | null>(null);
  const drillIdRef = useRef<string | null>(null);
  const startedRef = useRef(0);
  const hungUpRef = useRef(false);
  const audioHost = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;

    async function begin() {
      try {
        const res = await fetch("/api/voice/start", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ invite, scamType, difficulty }),
        });
        if (res.status === 429) throw new Error("Too many calls just now. Please wait a few minutes and try again.");
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error ?? "The call could not be started. Please try again.");
        if (cancelled) return;
        drillIdRef.current = data.drillId;

        const { Room, RoomEvent, Track } = await import("livekit-client");
        const room = new Room({
          audioCaptureDefaults: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        roomRef.current = room;

        room.on(RoomEvent.TrackSubscribed, (track) => {
          if (track.kind === Track.Kind.Audio) audioHost.current?.appendChild(track.attach());
        });
        // The agent leaving the room means the caller has ended the call.
        room.on(RoomEvent.ParticipantDisconnected, () => setStatus("ended"));
        room.on(RoomEvent.Disconnected, () => setStatus((s) => (s === "error" ? s : "ended")));

        await room.connect(data.livekitUrl, data.token);
        await room.localParticipant.setMicrophoneEnabled(true);
        startedRef.current = Date.now();
        if (!cancelled) setStatus("live");
      } catch (e) {
        if (cancelled) return;
        const denied = e instanceof Error && /permission|denied|notallowed/i.test(e.message);
        setError(
          denied
            ? "The microphone is blocked. Allow the microphone for this page, then try again."
            : e instanceof Error
              ? e.message
              : "The call could not be started. Please try again.",
        );
        setStatus("error");
      }
    }
    begin();

    return () => {
      cancelled = true;
      roomRef.current?.disconnect();
    };
  }, [invite, scamType, difficulty]);

  useEffect(() => {
    if (status !== "live") return;
    const id = setInterval(() => setElapsed(Math.round((Date.now() - startedRef.current) / 1000)), 1000);
    return () => clearInterval(id);
  }, [status]);

  function hangUp() {
    if (hungUpRef.current) return;
    hungUpRef.current = true;
    const seconds = Math.round((Date.now() - startedRef.current) / 1000);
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
          hangupSeconds: seconds,
        }),
      }).catch(() => {});
    }
    roomRef.current?.disconnect();
    setStatus("ended");
  }

  return (
    <section aria-label="Practice call" className="mx-auto flex w-full max-w-2xl flex-col items-center gap-6 px-6 pb-16 text-center">
      <div ref={audioHost} className="hidden" />
      <Enso progress={status === "ended" ? 1 : status === "live" ? Math.min(elapsed / 240, 0.9) : 0} className="size-40 text-primary" />

      {status === "starting" && (
        <div role="status">
          <h1 className="text-3xl font-semibold text-primary">Connecting your call…</h1>
          <p className="mt-2 text-muted-foreground">If your phone asks, please allow the microphone.</p>
        </div>
      )}

      {status === "live" && (
        <>
          <div role="status">
            <h1 className="text-3xl font-semibold text-primary">Practice call in progress</h1>
            <p className="mt-2 text-muted-foreground">
              Speak naturally, as you would on a real call. This is only practice. {mmss(elapsed)}
            </p>
          </div>
          <Button
            variant="outline"
            size="lg"
            className="h-16 w-full max-w-sm rounded-xl border-risk text-xl text-risk hover:bg-risk/10 hover:text-risk"
            onClick={hangUp}
          >
            Hang up
          </Button>
          <p className="max-w-[40ch] text-base text-muted-foreground">
            You can hang up at any time. Hanging up on a caller who pressures you is the right thing to do.
          </p>
        </>
      )}

      {status === "ended" && (
        <>
          <div role="status">
            <h1 className="text-3xl font-semibold text-primary">The call has ended</h1>
            <p className="mt-2 max-w-[44ch] text-muted-foreground">
              Thank you for practising. Your family can see how it went.
            </p>
          </div>
          <Button size="lg" className="h-14 w-full max-w-sm rounded-xl text-lg" onClick={onExit}>
            Practise another call
          </Button>
        </>
      )}

      {status === "error" && (
        <>
          <p role="alert" className="max-w-[44ch] rounded-xl border border-risk/40 bg-risk/5 px-4 py-3 text-risk">
            {error}
          </p>
          <Button size="lg" variant="outline" className="h-14 w-full max-w-sm rounded-xl text-lg" onClick={onExit}>
            Go back
          </Button>
        </>
      )}
    </section>
  );
}
