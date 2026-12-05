"use client";

import { PhoneIncoming, Users, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { extractCode, forgetElder, forgetFamily, useSavedLogins } from "@/lib/saved-logins";

type Who = "elder" | "family";

const COPY: Record<Who, { check: (code: string) => string; go: (code: string) => string; bad: string }> = {
  elder: {
    check: (c) => `/api/join/${c}`,
    go: (c) => `/join/${c}`,
    bad: "That practice link did not work. Please ask your family to send it again.",
  },
  family: {
    check: (c) => `/api/family/${c}`,
    go: (c) => `/family/${c}`,
    bad: "That dashboard link did not work. Check you copied all of it.",
  },
};

function CodeForm({ who, label, hint, cta }: { who: Who; label: string; hint: string; cta: string }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const id = `${who}-code`;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const code = extractCode(value);
    if (!code) return setError("Paste the whole link, or the long code at the end of it.");
    setBusy(true);
    setError("");
    try {
      const res = await fetch(COPY[who].check(code), { cache: "no-store" });
      if (res.status === 429) throw new Error("Too many tries just now. Please wait a minute.");
      if (!res.ok) throw new Error(COPY[who].bad);
      router.push(COPY[who].go(code));
    } catch (err) {
      setError(err instanceof Error ? err.message : COPY[who].bad);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <Label htmlFor={id} className="text-base font-semibold">
        {label}
      </Label>
      <Input
        id={id}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={who === "elder" ? "https://…/join/…" : "https://…/family/…"}
        autoComplete="off"
        spellCheck={false}
        aria-describedby={`${id}-hint${error ? ` ${id}-error` : ""}`}
        aria-invalid={error ? true : undefined}
        className="h-14 rounded-xl text-lg"
      />
      <p id={`${id}-hint`} className="text-base text-muted-foreground">
        {hint}
      </p>
      {error && (
        <p id={`${id}-error`} role="alert" className="text-base text-risk">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" disabled={busy || !value.trim()} className="h-14 rounded-xl text-lg">
        {busy ? "Checking…" : cta}
      </Button>
    </form>
  );
}

function Saved({ label, href, onForget }: { label: string; href: string; onForget: () => void }) {
  return (
    <li className="flex items-stretch gap-2">
      <Link
        href={href}
        className="flex min-h-14 flex-1 items-center rounded-xl bg-primary px-5 text-lg font-semibold text-primary-foreground hover:bg-primary/90"
      >
        {label}
      </Link>
      <Button
        variant="outline"
        className="h-auto w-14 rounded-xl"
        aria-label={`Forget “${label}” on this device`}
        onClick={onForget}
      >
        <X aria-hidden="true" className="size-5" />
      </Button>
    </li>
  );
}

export function LoginPanel() {
  const saved = useSavedLogins();
  const [who, setWho] = useState<Who>("elder");

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-6 pb-16">
      <div>
        <h1 className="text-4xl font-semibold text-primary">Log in</h1>
        <p className="mt-2 max-w-[56ch] text-muted-foreground">
          There are no passwords to remember. Your private link is your key, and this device remembers it for next time.
        </p>
      </div>

      <div role="tablist" aria-label="Who is logging in?" className="grid gap-3 sm:grid-cols-2">
        {(
          [
            { key: "elder", icon: PhoneIncoming, title: "I'm a parent or grandparent", sub: "Take a practice call", subLang: "हिन्दी · ಕನ್ನಡ · English" },
            { key: "family", icon: Users, title: "I'm family", sub: "See the family dashboard", subLang: "" },
          ] as const
        ).map((tab) => {
          const active = who === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              id={`tab-${tab.key}`}
              aria-selected={active}
              aria-controls={`panel-${tab.key}`}
              onClick={() => setWho(tab.key)}
              className={`flex items-center gap-4 rounded-2xl border-2 p-5 text-left transition-colors ${
                active ? "border-primary bg-card" : "border-border bg-card/60 hover:border-primary/50"
              }`}
            >
              <span
                className={`flex size-14 shrink-0 items-center justify-center rounded-full ${
                  active ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground"
                }`}
              >
                <tab.icon aria-hidden="true" className="size-7" />
              </span>
              <span>
                <span className="block font-heading text-xl font-semibold">{tab.title}</span>
                <span className="block text-base text-muted-foreground">{tab.sub}</span>
                {tab.subLang && <span className="block text-base text-muted-foreground">{tab.subLang}</span>}
              </span>
            </button>
          );
        })}
      </div>

      {who === "elder" ? (
        <section id="panel-elder" role="tabpanel" aria-labelledby="tab-elder" className="flex flex-col gap-6">
          {saved.elders.length > 0 && (
            <div className="flex flex-col gap-3">
              <h2 className="text-2xl font-semibold">Welcome back</h2>
              <ul className="flex flex-col gap-3">
                {saved.elders.map((e) => (
                  <Saved
                    key={e.invite}
                    label={`Continue as ${e.alias}`}
                    href={`/join/${e.invite}`}
                    onForget={() => forgetElder(e.invite)}
                  />
                ))}
              </ul>
            </div>
          )}
          <div className="rounded-2xl border border-border bg-card p-5">
            <p className="mb-4 text-lg">
              <span className="font-semibold">Easiest:</span> point your phone camera at the QR code your family showed you.
              Your practice phone will ring.
            </p>
            <CodeForm
              who="elder"
              label="Or paste the practice link your family sent"
              hint="It came on WhatsApp or SMS and has /join/ in it."
              cta="Continue to my practice call"
            />
          </div>
        </section>
      ) : (
        <section id="panel-family" role="tabpanel" aria-labelledby="tab-family" className="flex flex-col gap-6">
          {saved.families.length > 0 && (
            <div className="flex flex-col gap-3">
              <h2 className="text-2xl font-semibold">Your dashboards on this device</h2>
              <ul className="flex flex-col gap-3">
                {saved.families.map((f, i) => (
                  <Saved
                    key={f.token}
                    label={saved.families.length > 1 ? `Family dashboard ${i + 1}` : "Open my family dashboard"}
                    href={`/family/${f.token}`}
                    onForget={() => forgetFamily(f.token)}
                  />
                ))}
              </ul>
            </div>
          )}
          <div className="rounded-2xl border border-border bg-card p-5">
            <CodeForm
              who="family"
              label="Paste your private dashboard link"
              hint="You got it when you set up your family. It has /family/ in it."
              cta="Open dashboard"
            />
          </div>
          <p className="text-base text-muted-foreground">
            New here?{" "}
            <Link href="/family" className="font-semibold text-primary underline underline-offset-4">
              Set up practice calls for your parents
            </Link>
            .
          </p>
        </section>
      )}

      <p className="border-t border-border pt-6 text-base text-muted-foreground">
        Keep these links private: anyone who has one can open it. On a shared phone, tap × to forget a link on this
        device.
      </p>
    </div>
  );
}
