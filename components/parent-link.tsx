"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Enso } from "@/components/enso";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { authFetch, browserSupabase } from "@/lib/supabase-browser";

/** The parent opens their family's link once on their phone. No password: the phone keeps the session. */
export function ParentLink({ invite }: { invite: string }) {
  const router = useRouter();
  const [alias, setAlias] = useState<string | null>(null);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/join/${invite}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((info) => setAlias(info.alias))
      .catch(() => setError("This link is not valid. Please ask your family for a new one."));
  }, [invite]);

  async function link() {
    const supabase = browserSupabase("parent");
    if (!supabase) return setError("Linking is not set up on this site yet.");
    setBusy(true);
    setError("");
    const { data } = await supabase.auth.getSession();
    if (!data.session) {
      const { error: err } = await supabase.auth.signInAnonymously();
      if (err) {
        setBusy(false);
        return setError(
          /anonymous/i.test(err.message)
            ? "Phone linking is switched off. Ask your family to turn on anonymous sign-ins in Supabase."
            : err.message,
        );
      }
    }
    const res = await authFetch("parent", "/api/parent/link", {
      method: "POST",
      body: JSON.stringify({ invite, consent }),
    });
    const out = await res?.json().catch(() => ({}));
    setBusy(false);
    if (!res?.ok) return setError(out?.error ?? "Could not link this phone. Please try again.");
    router.replace("/parent");
  }

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center gap-6 px-6 py-10 text-center">
      <Enso className="size-24 text-primary" />
      {alias === null && !error && <p className="text-muted-foreground">Loading…</p>}
      {alias !== null && (
        <>
          <h1 className="text-4xl font-semibold text-primary">Namaste, {alias}</h1>
          <p className="text-xl text-muted-foreground">
            Your family wants to send you practice calls, so you can learn to spot scam calls safely.
          </p>
          <div className="flex items-start gap-3 rounded-2xl border border-border bg-card p-5 text-left">
            <Checkbox id="parent-consent" checked={consent} onCheckedChange={(v) => setConsent(v === true)} className="mt-1 size-7" />
            <Label htmlFor="parent-consent" className="text-lg leading-snug">
              I agree to receive practice calls from my family on this phone. Every call is marked as practice, and I can
              hang up at any time.
            </Label>
          </div>
          <Button size="lg" className="h-16 w-full rounded-xl text-xl" disabled={!consent || busy} onClick={link}>
            {busy ? "Linking…" : "Link this phone"}
          </Button>
        </>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-risk/40 bg-risk/5 px-4 py-3 text-risk">
          {error}
        </p>
      )}
    </div>
  );
}
