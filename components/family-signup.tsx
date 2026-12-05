"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { OptionGroup } from "@/components/option-group";
import type { Language } from "@/lib/scenario";

type Parent = { alias: string; language: Language };

const LANGUAGE_OPTIONS: { value: Language; label: string; lang: string }[] = [
  { value: "en", label: "English", lang: "en" },
  { value: "hi", label: "हिन्दी", lang: "hi" },
  { value: "kn", label: "ಕನ್ನಡ", lang: "kn" },
];

export function FamilySignup() {
  const router = useRouter();
  const [parents, setParents] = useState<Parent[]>([{ alias: "", language: "kn" }]);
  const [attested, setAttested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const update = (i: number, patch: Partial<Parent>) =>
    setParents((ps) => ps.map((p, j) => (j === i ? { ...p, ...patch } : p)));
  const ready = attested && parents.every((p) => p.alias.trim().length > 0);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/family", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ parents, attested }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not set up your family. Please try again.");
      router.push(`/family/${data.dashboardToken}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-6 pb-16">
      <div>
        <h1 className="text-3xl font-semibold text-primary">Set up practice calls for your parents</h1>
        <p className="mt-2 text-muted-foreground">
          Each parent gets a private link to open on their phone. You get a dashboard that shows how the practice
          went, live. We only keep a short name you choose, never phone numbers or recordings.
        </p>
      </div>

      {parents.map((p, i) => (
        <fieldset key={i} className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
          <legend className="px-1 text-lg font-semibold">{parents.length > 1 ? `Parent ${i + 1}` : "Your parent"}</legend>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`alias-${i}`} className="text-base">
              What do you call them? (a short name, such as Appa or Amma)
            </Label>
            <Input
              id={`alias-${i}`}
              value={p.alias}
              maxLength={30}
              onChange={(e) => update(i, { alias: e.target.value })}
              className="h-12 text-lg"
              autoComplete="off"
            />
          </div>
          <OptionGroup
            legend="Language for their calls"
            name={`language-${i}`}
            value={p.language}
            options={LANGUAGE_OPTIONS}
            onChange={(language) => update(i, { language })}
            layout="pills"
          />
          {i > 0 && (
            <Button type="button" variant="ghost" className="self-start" onClick={() => setParents((ps) => ps.filter((_, j) => j !== i))}>
              Remove this parent
            </Button>
          )}
        </fieldset>
      ))}

      {parents.length < 2 && (
        <Button
          type="button"
          variant="outline"
          className="h-12 self-start rounded-xl text-base"
          onClick={() => setParents((ps) => [...ps, { alias: "", language: "kn" }])}
        >
          Add a second parent
        </Button>
      )}

      <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
        <Checkbox id="attest" checked={attested} onCheckedChange={(v) => setAttested(v === true)} className="mt-1 size-6" />
        <Label htmlFor="attest" className="text-base leading-snug">
          I have asked my parent{parents.length > 1 ? "s" : ""} and they agree to try practice calls. They will see a
          clear notice at the start of every call and can stop at any time.
        </Label>
      </div>

      <Button type="submit" size="lg" disabled={!ready || busy} className="h-14 rounded-xl text-lg">
        {busy ? "Setting up…" : "Create my family dashboard"}
      </Button>
      {error && (
        <p role="alert" className="rounded-xl border border-risk/40 bg-risk/5 px-4 py-3 text-risk">
          {error}
        </p>
      )}
    </form>
  );
}
