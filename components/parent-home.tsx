"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BellRing, CircleCheck } from "lucide-react";
import { Enso } from "@/components/enso";
import { IncomingCall } from "@/components/incoming-call";
import { TalkCall } from "@/components/talk-call";
import { Button } from "@/components/ui/button";
import { VoiceCall } from "@/components/voice-call";
import { createRingtone, unlockRingtone, type Ringtone } from "@/lib/ringtone";
import type { Difficulty, Language, ScamType } from "@/lib/scenario";
import { authFetch } from "@/lib/supabase-browser";

type WaitingCall = {
  id: string;
  scamType: ScamType;
  difficulty: Difficulty;
  status: string;
  createdAt: string;
  language: Language | null;
};
type Me = {
  linked: boolean;
  alias?: string;
  language?: Language;
  inviteToken?: string;
  belt?: string;
  drillsDone?: number;
  calls?: WaitingCall[];
};
type Screen = { call: WaitingCall; stage: "ringing" | "voice" | "talk"; ringtone?: Ringtone };

/**
 * The parent's phone. It waits quietly; when the family sends a practice call it rings like a real call.
 * Only calls the family sent can appear here, and the parent cannot change what kind of call it is.
 */
export function ParentHome() {
  const [me, setMe] = useState<Me | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [screen, setScreen] = useState<Screen | null>(null);
  const [handled, setHandled] = useState<string[]>([]);
  // Browsers only play sound after a tap on the page, so the parent turns ringing on once.
  const [ringingOn, setRingingOn] = useState(false);
  const [soundBlocked, setSoundBlocked] = useState(false);
  // Keeps the screen awake while waiting, so the page is still running when a call arrives.
  const wakeLock = useRef<WakeLockSentinel | null>(null);

  const keepScreenOn = useCallback(async () => {
    if (document.hidden || wakeLock.current) return;
    try {
      const lock = await navigator.wakeLock?.request("screen");
      if (!lock) return;
      wakeLock.current = lock;
      lock.addEventListener("release", () => {
        wakeLock.current = null;
      });
    } catch {
      // Not supported or not allowed (for example in battery saver): ringing still works while the screen is on.
    }
  }, []);

  async function turnOnRinging() {
    // This tap is what lets the phone ring with sound later. The parent hears one short ring as a check.
    const ok = await unlockRingtone({ preview: true });
    setSoundBlocked(!ok);
    setRingingOn(ok);
    void keepScreenOn();
  }

  // The browser drops the screen lock when the page is hidden; take it again when the parent comes back.
  useEffect(() => {
    if (!ringingOn) return;
    const onVisible = () => {
      if (!document.hidden) void keepScreenOn();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [ringingOn, keepScreenOn]);

  useEffect(
    () => () => {
      void wakeLock.current?.release().catch(() => {});
    },
    [],
  );

  const load = useCallback(async () => {
    const res = await authFetch("parent", "/api/parent/me");
    if (!res || res.status === 401) return setSignedOut(true);
    if (!res.ok) return;
    setMe(await res.json());
  }, []);

  useEffect(() => {
    const first = setTimeout(load, 0);
    // Check every 2 seconds for a call from the family, except while a call is on screen,
    // so the phone rings within about 3 seconds of the family pressing Send.
    const id = setInterval(() => {
      if (!document.hidden && !screen) load();
    }, 2000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [load, screen]);

  const waiting = me?.calls?.find((c) => !handled.includes(c.id));

  // A new call from the family rings straight away.
  useEffect(() => {
    if (screen || !waiting) return;
    const t = setTimeout(() => setScreen({ call: waiting, stage: "ringing", ringtone: createRingtone() }), 0);
    return () => clearTimeout(t);
  }, [waiting, screen]);

  const done = (call: WaitingCall) => {
    setHandled((h) => [...h, call.id]);
    setScreen(null);
    load();
  };

  async function decline(call: WaitingCall) {
    await authFetch("parent", `/api/parent/calls/${call.id}/decline`, { method: "POST" });
    done(call);
  }

  if (signedOut || me?.linked === false) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-5 px-6 py-16 text-center">
        <Enso className="size-24 text-primary" />
        <h1 className="text-3xl font-semibold text-primary">This phone is not linked yet</h1>
        <p className="text-xl text-muted-foreground">Ask your family to send you your practice link, then open it on this phone.</p>
      </div>
    );
  }
  if (!me) {
    return (
      <div role="status" className="mx-auto flex max-w-md flex-col items-center gap-5 px-6 py-24 text-center">
        <Enso className="size-24 text-primary motion-safe:animate-pulse" />
        <p className="text-2xl font-medium text-primary">Getting ready…</p>
      </div>
    );
  }

  if (screen && me.inviteToken) {
    const { call } = screen;
    if (screen.stage === "ringing" && screen.ringtone) {
      const ringtone = screen.ringtone;
      return (
        <IncomingCall
          scamType={call.scamType}
          language={call.language ?? me.language ?? "en"}
          ringtone={ringtone}
          onAnswer={() => {
            ringtone.stop();
            setScreen({ call, stage: "voice" });
          }}
          onClose={() => {
            ringtone.stop();
            decline(call);
          }}
        />
      );
    }
    return screen.stage === "voice" ? (
      <VoiceCall
        invite={me.inviteToken}
        callId={call.id}
        scamType={call.scamType}
        difficulty={call.difficulty}
        autoAccept
        onExit={() => done(call)}
        onFallback={() => setScreen({ call, stage: "talk" })}
      />
    ) : (
      <TalkCall
        invite={me.inviteToken}
        callId={call.id}
        scamType={call.scamType}
        difficulty={call.difficulty}
        onExit={() => done(call)}
      />
    );
  }

  return (
    <div
      className="mx-auto flex max-w-md flex-col items-center gap-5 px-6 py-16 text-center"
      // Any tap on this page also unlocks the ringtone, in case the parent never presses the button.
      onPointerDown={() => void unlockRingtone()}
    >
      <Enso className="size-28 text-primary" />
      <h1 className="text-4xl font-semibold text-primary">Namaste, {me.alias}</h1>
      {!ringingOn ? (
        <>
          <p className="text-xl text-muted-foreground">
            Tap the button once so this phone can ring when your family sends a practice call.
          </p>
          <Button size="lg" className="h-20 w-full rounded-2xl text-2xl shadow-md" onClick={turnOnRinging}>
            <BellRing aria-hidden="true" className="size-7" />
            Turn on ringing
          </Button>
          {soundBlocked && (
            <p role="alert" className="text-lg font-medium text-risk">
              This phone did not allow sound. Turn the volume up and tap the button again.
            </p>
          )}
        </>
      ) : (
        <div role="status" className="flex w-full flex-col items-center gap-3 rounded-2xl border-2 border-safe/40 bg-card px-6 py-7">
          <CircleCheck aria-hidden="true" className="size-12 text-safe" />
          <p className="text-2xl font-semibold text-safe">Ready</p>
          <p className="text-xl">Keep this page open. Your phone will ring here.</p>
          <p className="text-base text-muted-foreground">You should have heard a short ring. Keep the volume up.</p>
        </div>
      )}
      <p className="rounded-full border border-border px-4 py-1 text-base">
        {me.belt} belt · {me.drillsDone ?? 0} practice {me.drillsDone === 1 ? "call" : "calls"} done
      </p>
    </div>
  );
}
