"use client";

import { useCallback, useEffect, useState } from "react";
import { Enso } from "@/components/enso";
import { TalkCall } from "@/components/talk-call";
import { VoiceCall } from "@/components/voice-call";
import type { Difficulty, Language, ScamType } from "@/lib/scenario";
import { authFetch } from "@/lib/supabase-browser";

type WaitingCall = { id: string; scamType: ScamType; difficulty: Difficulty; status: string; createdAt: string };
type Me = {
  linked: boolean;
  alias?: string;
  language?: Language;
  inviteToken?: string;
  belt?: string;
  drillsDone?: number;
  calls?: WaitingCall[];
};

/**
 * The parent's phone. It waits quietly; when the family sends a practice call it rings like a real call.
 * Only calls the family sent can appear here, and the parent cannot change what kind of call it is.
 */
export function ParentHome() {
  const [me, setMe] = useState<Me | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [active, setActive] = useState<{ call: WaitingCall; mode: "voice" | "talk" } | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);

  const load = useCallback(async () => {
    const res = await authFetch("parent", "/api/parent/me");
    if (!res || res.status === 401) return setSignedOut(true);
    if (!res.ok) return;
    setMe(await res.json());
  }, []);

  useEffect(() => {
    const first = setTimeout(load, 0);
    // Check every few seconds for a call from the family, except while a call is on screen.
    const id = setInterval(() => {
      if (!document.hidden && !active) load();
    }, 4000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [load, active]);

  const ringing = me?.calls?.find((c) => !skipped.includes(c.id));

  // A new call from the family rings straight away.
  useEffect(() => {
    if (!active && ringing) {
      const t = setTimeout(() => setActive({ call: ringing, mode: "voice" }), 0);
      return () => clearTimeout(t);
    }
  }, [ringing, active]);

  async function decline(call: WaitingCall) {
    setSkipped((s) => [...s, call.id]);
    setActive(null);
    await authFetch("parent", `/api/parent/calls/${call.id}/decline`, { method: "POST" });
    load();
  }

  function finished(call: WaitingCall) {
    setSkipped((s) => [...s, call.id]);
    setActive(null);
    load();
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
  if (!me) return <p className="mx-auto px-6 py-16 text-muted-foreground">Loading…</p>;

  if (active && me.inviteToken) {
    const { call } = active;
    return active.mode === "voice" ? (
      <VoiceCall
        invite={me.inviteToken}
        callId={call.id}
        scamType={call.scamType}
        difficulty={call.difficulty}
        onDecline={() => decline(call)}
        onExit={() => finished(call)}
        onFallback={() => setActive({ call, mode: "talk" })}
      />
    ) : (
      <TalkCall
        invite={me.inviteToken}
        callId={call.id}
        scamType={call.scamType}
        difficulty={call.difficulty}
        onExit={() => finished(call)}
      />
    );
  }

  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-5 px-6 py-16 text-center">
      <Enso className="size-28 text-primary" />
      <h1 className="text-4xl font-semibold text-primary">Namaste, {me.alias}</h1>
      <p className="text-xl text-muted-foreground">
        No practice calls right now. When your family sends one, it will ring here. Keep this page open.
      </p>
      <p className="rounded-full border border-border px-4 py-1 text-base">
        {me.belt} belt · {me.drillsDone ?? 0} practice {me.drillsDone === 1 ? "call" : "calls"} done
      </p>
    </div>
  );
}
