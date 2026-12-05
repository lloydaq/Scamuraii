"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { browserSupabase } from "@/lib/supabase-browser";

type Mode = "login" | "signup";

/** Email and password for the family member who sets up and sends the practice calls. */
export function LoginForm() {
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const supabase = browserSupabase("child");

  // Already signed in: go straight to the family page.
  useEffect(() => {
    supabase?.auth.getSession().then(({ data }) => {
      if (data.session) router.replace("/home");
    });
  }, [supabase, router]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return setError("Login is not set up on this site yet.");
    setBusy(true);
    setError("");
    setNotice("");
    const { data, error: err } =
      mode === "login"
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password });
    setBusy(false);
    if (err) return setError(err.message);
    if (!data.session) {
      // Supabase is set to confirm new email addresses first.
      return setNotice("Check your email and click the confirmation link, then log in here.");
    }
    router.replace("/home");
  }

  const tab = (m: Mode, label: string) => (
    <button
      type="button"
      role="tab"
      aria-selected={mode === m}
      onClick={() => {
        setMode(m);
        setError("");
        setNotice("");
      }}
      className={`h-12 flex-1 rounded-lg text-base font-semibold transition-colors ${
        mode === m ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"
      }`}
    >
      {label}
    </button>
  );

  return (
    <div className="mx-auto grid w-full max-w-5xl gap-10 px-6 py-10 md:grid-cols-[1fr_minmax(0,26rem)] md:items-center md:py-16">
      <div className="flex flex-col gap-5">
        <h1 className="max-w-[18ch] text-balance text-4xl font-semibold leading-tight text-primary md:text-5xl">
          Protect your parents with a practice call.
        </h1>
        <p className="max-w-[46ch] text-xl text-muted-foreground">
          Log in to add your parents, send them a safe practice scam call, and see how they did, with tips on what to
          talk about.
        </p>
        <ul className="flex flex-col gap-2 text-base text-muted-foreground">
          <li>Your parent links their phone once, with no password to remember.</li>
          <li>Only the calls you send will ring on their phone.</li>
          <li>Every call is clearly marked as practice, and they can hang up at any time.</li>
        </ul>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div role="tablist" aria-label="Log in or create an account" className="flex gap-1 rounded-xl bg-secondary p-1">
          {tab("login", "Log in")}
          {tab("signup", "Create account")}
        </div>

        <div className="flex flex-col gap-2">
          <Label htmlFor="email" className="text-base">
            Email
          </Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-12 text-lg"
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="password" className="text-base">
            Password
          </Label>
          <Input
            id="password"
            type="password"
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-12 text-lg"
          />
          {mode === "signup" && <p className="text-base text-muted-foreground">At least 8 characters.</p>}
        </div>

        <Button type="submit" size="lg" disabled={busy} className="h-14 rounded-xl text-lg">
          {busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}
        </Button>

        {error && (
          <p role="alert" className="rounded-xl border border-risk/40 bg-risk/5 px-4 py-3 text-risk">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="rounded-xl border border-safe/40 bg-safe/5 px-4 py-3">
            {notice}
          </p>
        )}

        <p className="border-t border-border pt-4 text-base text-muted-foreground">
          Are you a parent? Open the link or QR code your family sent you. You do not need an account.
        </p>
      </form>
    </div>
  );
}
