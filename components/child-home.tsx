"use client";

import { QRCodeSVG } from "qrcode.react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { ActionPlan, BELT_STYLE, CopyButton, DrillPanel, TacticBars, type Drill } from "@/components/family-dashboard";
import { OptionGroup } from "@/components/option-group";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Difficulty, Language, ScamType } from "@/lib/scenario";
import { SCAM_LABEL, TACTIC_LABEL, type Belt, type Counts } from "@/lib/stats";
import { authFetch, browserSupabase } from "@/lib/supabase-browser";
import type { Tactic } from "@/lib/scenario";

type Call = {
  id: string;
  scamType: ScamType;
  difficulty: Difficulty;
  status: "pending" | "started" | "done" | "declined" | "cancelled" | "missed";
  createdAt: string;
  result: Drill | null;
};
type Parent = {
  id: string;
  alias: string;
  callName: string | null;
  language: Language;
  inviteToken: string;
  linked: boolean;
  summary: {
    completed: number;
    passes: number;
    avgHangupSeconds: number | null;
    tacticCounts: Counts;
    weakSpot: Tactic | null;
    belt: Belt;
    next: { scamType: ScamType; difficulty: Difficulty };
  };
  calls: Call[];
};

const LANGUAGE_OPTIONS: { value: Language; label: string; lang: string }[] = [
  { value: "en", label: "English", lang: "en" },
  { value: "hi", label: "हिन्दी", lang: "hi" },
  { value: "kn", label: "ಕನ್ನಡ", lang: "kn" },
];
const SCAM_OPTIONS: { value: ScamType; label: string; hint: string }[] = [
  { value: "arrest", label: "Digital arrest", hint: "A fake officer says they are under arrest and must stay on the call." },
  { value: "kyc", label: "KYC update", hint: "Says their bank account will be blocked unless they verify it." },
  { value: "parcel", label: "Parcel fee", hint: "Says a parcel is held until they pay a small fee." },
  { value: "relative", label: "Relative in trouble", hint: "A stranger says your son or grandson is in trouble and needs money." },
];
const LEVEL_OPTIONS: { value: Difficulty; label: string; hint: string }[] = [
  { value: "easy", label: "Easy", hint: "Obvious signs" },
  { value: "medium", label: "Medium", hint: "Convincing" },
  { value: "hard", label: "Hard", hint: "Calm, subtle" },
];
const LANGUAGE_NAME: Record<Language, string> = { en: "English", hi: "Hindi", kn: "Kannada" };

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-5 rounded-2xl border border-border bg-card p-5 md:p-6">
      <h2 className="text-2xl font-semibold text-primary">{title}</h2>
      {children}
    </section>
  );
}

export function AddParent({ onAdded }: { onAdded: () => void }) {
  const [alias, setAlias] = useState("");
  const [callName, setCallName] = useState("");
  const [language, setLanguage] = useState<Language>("kn");
  const [attested, setAttested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await authFetch("child", "/api/me/parents", {
      method: "POST",
      body: JSON.stringify({ alias, callName, language, attested }),
    });
    const data = await res?.json().catch(() => ({}));
    setBusy(false);
    if (!res?.ok) return setError(data?.error ?? "Could not add your parent.");
    setAlias("");
    setCallName("");
    setAttested(false);
    onAdded();
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label htmlFor="alias" className="text-base">
          What do you call them? (a short name, such as Appa or Amma)
        </Label>
        <Input id="alias" value={alias} maxLength={30} onChange={(e) => setAlias(e.target.value)} className="h-12 text-lg" />
      </div>
      <div className="flex flex-col gap-2">
        <Label htmlFor="callname" className="text-base">
          What should a stranger on the phone call them?
        </Label>
        <Input
          id="callname"
          value={callName}
          maxLength={40}
          onChange={(e) => setCallName(e.target.value)}
          className="h-12 text-lg"
        />
        <p className="text-base text-muted-foreground">
          Their name, the way a stranger on the phone would say it, for example Ramesh Sir or Lakshmi Madam. Not Appa or Amma: the caller never knows family names.
        </p>
      </div>
      <OptionGroup legend="Language for their calls" name="new-language" value={language} options={LANGUAGE_OPTIONS} onChange={setLanguage} layout="pills" />
      <div className="flex items-start gap-3">
        <Checkbox id="attest-parent" checked={attested} onCheckedChange={(v) => setAttested(v === true)} className="mt-1 size-6" />
        <Label htmlFor="attest-parent" className="text-base leading-snug">
          I have asked them and they agree to receive practice calls. Every call is marked as practice and they can hang up
          at any time.
        </Label>
      </div>
      <Button type="submit" size="lg" className="h-12 self-start rounded-xl px-6 text-base" disabled={busy || !alias.trim() || !callName.trim() || !attested}>
        {busy ? "Adding…" : "Add parent"}
      </Button>
      {error && <p role="alert" className="text-risk">{error}</p>}
    </form>
  );
}

export function LinkPhone({ parent }: { parent: { alias: string; inviteToken: string } }) {
  const url = `${typeof window === "undefined" ? "" : window.location.origin}/link/${parent.inviteToken}`;
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-dashed border-border p-4 sm:flex-row sm:items-center">
      <QRCodeSVG value={url} size={128} marginSize={1} className="shrink-0 rounded-lg bg-white p-1" />
      <div className="flex min-w-0 flex-col gap-2">
        <p className="font-semibold">Link {parent.alias}&apos;s phone</p>
        <p className="text-base text-muted-foreground">
          Scan this code with their phone, or send them the link. They open it once and agree; no password needed.
        </p>
        <div className="flex flex-wrap gap-2">
          <CopyButton text={url} label="Copy link" />
        </div>
      </div>
    </div>
  );
}


/** What the AI caller calls this parent, with a way to change it. */
function CallNameEditor({ parent, onSaved }: { parent: Parent; onSaved: () => void }) {
  const [editing, setEditing] = useState(!parent.callName);
  const [value, setValue] = useState(parent.callName ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await authFetch("child", `/api/me/parents/${parent.id}`, {
      method: "PATCH",
      body: JSON.stringify({ callName: value }),
    });
    const data = await res?.json().catch(() => ({}));
    setBusy(false);
    if (!res?.ok) return setError(data?.error ?? "Could not save that.");
    setEditing(false);
    onSaved();
  }

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-card px-4 py-3">
        <p>
          The caller calls {parent.alias} <span className="font-semibold">“{parent.callName}”</span>
        </p>
        <Button variant="outline" className="h-10 rounded-xl text-base" onClick={() => setEditing(true)}>
          Change
        </Button>
      </div>
    );
  }
  return (
    <form onSubmit={save} className="flex flex-col gap-2 rounded-xl border border-border bg-card p-4">
      <Label htmlFor={`callname-${parent.id}`} className="text-base">
        What should a stranger on the phone call {parent.alias}?
      </Label>
      <p className="text-base text-muted-foreground">Their name, the way a stranger on the phone would say it, for example Ramesh Sir or Lakshmi Madam. Not Appa or Amma: the caller never knows family names.</p>
      <div className="flex flex-wrap gap-2">
        <Input
          id={`callname-${parent.id}`}
          value={value}
          maxLength={40}
          onChange={(e) => setValue(e.target.value)}
          className="h-12 max-w-xs text-lg"
        />
        <Button type="submit" className="h-12 rounded-xl px-5 text-base" disabled={busy || !value.trim()}>
          {busy ? "Saving…" : "Save"}
        </Button>
      </div>
      {error && <p role="alert" className="text-risk">{error}</p>}
    </form>
  );
}

function SendCall({ parents, onSent }: { parents: Parent[]; onSent: () => void }) {
  const [parentId, setParentId] = useState(parents[0].id);
  const parent = parents.find((p) => p.id === parentId) ?? parents[0];
  const [scamType, setScamType] = useState<ScamType>(parent.summary.next.scamType);
  const [difficulty, setDifficulty] = useState<Difficulty>(parent.summary.next.difficulty);
  const [language, setLanguage] = useState<Language>(parent.language);
  const [attested, setAttested] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function send() {
    setBusy(true);
    setMessage(null);
    const res = await authFetch("child", "/api/me/calls", {
      method: "POST",
      body: JSON.stringify({ parentId: parent.id, scamType, difficulty, language, attested }),
    });
    const data = await res?.json().catch(() => ({}));
    setBusy(false);
    if (!res?.ok) return setMessage({ ok: false, text: data?.error ?? "Could not send the call." });
    setAttested(false);
    setMessage({
      ok: true,
      text: parent.linked
        ? `Sent. It will ring on ${parent.alias}'s phone.`
        : `Sent. It will ring once ${parent.alias}'s phone is linked.`,
    });
    onSent();
  }

  return (
    <div className="flex flex-col gap-5">
      {parents.length > 1 && (
        <OptionGroup
          legend="Who should get the call?"
          name="to-parent"
          value={parentId}
          options={parents.map((p) => ({ value: p.id, label: p.alias, hint: p.linked ? "Phone linked" : "Phone not linked yet" }))}
          onChange={setParentId}
          layout="pills"
        />
      )}
      <OptionGroup legend="Type of scam" name="send-scam" value={scamType} options={SCAM_OPTIONS} onChange={setScamType} />
      <OptionGroup legend="How tricky?" name="send-level" value={difficulty} options={LEVEL_OPTIONS} onChange={setDifficulty} layout="pills" />
      <OptionGroup legend="Language of the call" name="send-language" value={language} options={LANGUAGE_OPTIONS} onChange={setLanguage} layout="pills" />
      <p className="text-base text-muted-foreground">
        Suggested for {parent.alias}: {SCAM_LABEL[parent.summary.next.scamType]}, {parent.summary.next.difficulty}.
        {parent.callName ? ` The caller will call them “${parent.callName}”.` : ""}
      </p>
      <div className="flex items-start gap-3">
        <Checkbox id="attest-call" checked={attested} onCheckedChange={(v) => setAttested(v === true)} className="mt-1 size-6" />
        <Label htmlFor="attest-call" className="text-base leading-snug">
          {parent.alias} knows I may send practice calls and has agreed.
        </Label>
      </div>
      <Button size="lg" className="h-14 rounded-xl text-lg" disabled={busy || !attested} onClick={send}>
        {busy ? "Sending…" : `Send call to ${parent.alias}`}
      </Button>
      {message && (
        <p role={message.ok ? "status" : "alert"} className={message.ok ? "font-medium text-safe" : "text-risk"}>
          {message.text}
        </p>
      )}
    </div>
  );
}

function CallItem({ call, parent }: { call: Call; parent: Parent }) {
  const sent = new Date(call.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  const title = `${SCAM_LABEL[call.scamType]}, ${call.difficulty}`;
  if (call.result && (call.status === "done" || call.result.live)) {
    return (
      <li className="flex flex-col gap-2">
        <p className="text-base text-muted-foreground">Sent {sent}</p>
        <DrillPanel drill={call.result} lang={parent.language} />
        {!call.result.live && call.result.report && call.result.report.elderTips.length > 0 && (
          <details className="rounded-xl border border-border p-4">
            <summary className="cursor-pointer font-semibold">Tips {parent.alias} was given</summary>
            <ul lang={parent.language} className="mt-2 list-disc space-y-1 pl-5">
              {call.result.report.elderTips.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </details>
        )}
      </li>
    );
  }
  const status =
    call.status === "pending"
      ? parent.linked
        ? `Ringing on ${parent.alias}'s phone, waiting for them to answer`
        : `Waiting: link ${parent.alias}'s phone so it can ring`
      : call.status === "started"
        ? "Connecting…"
        : call.status === "declined"
          ? `${parent.alias} declined the call. Declining an unknown caller is a safe habit too.`
          : call.status === "missed"
            ? `Missed: ${parent.alias} did not answer within an hour, so it stopped ringing. Send a new call any time.`
            : "Cancelled";
  return (
    <li className="flex flex-col gap-1 rounded-xl border border-border p-4">
      <p className="font-semibold">{title}</p>
      <p className="text-base text-muted-foreground">
        Sent {sent} · {status}
      </p>
    </li>
  );
}

export function ChildHome() {
  const router = useRouter();
  const [parents, setParents] = useState<Parent[] | null>(null);
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);

  const load = useCallback(async () => {
    const res = await authFetch("child", "/api/me");
    if (!res || res.status === 401) return router.replace("/login");
    if (res.status === 429) return;
    if (!res.ok) return setError("Could not refresh just now. Retrying…");
    setError("");
    setParents((await res.json()).parents);
  }, [router]);

  useEffect(() => {
    browserSupabase("child")
      ?.auth.getUser()
      .then(({ data }) => setEmail(data.user?.email ?? ""));
    const first = setTimeout(load, 0);
    const id = setInterval(() => {
      if (!document.hidden) load();
    }, 3000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [load]);

  async function signOut() {
    await browserSupabase("child")?.auth.signOut();
    router.replace("/login");
  }

  if (!parents) {
    return <p className="mx-auto max-w-3xl px-6 py-10 text-muted-foreground">{error || "Loading your family…"}</p>;
  }

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-6 py-8 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-4xl font-semibold text-primary">Your family</h1>
          {email && <p className="text-base text-muted-foreground">Signed in as {email}</p>}
        </div>
        <Button variant="outline" className="h-11 rounded-xl text-base" onClick={signOut}>
          Sign out
        </Button>
      </div>
      {error && <p className="text-base text-muted-foreground">{error}</p>}

      {parents.length === 0 ? (
        <Panel title="Add your parent">
          <AddParent onAdded={load} />
        </Panel>
      ) : (
        <>
          <Panel title="Send a practice call">
            <SendCall parents={parents} onSent={load} />
          </Panel>

          {parents.map((p) => (
            <section key={p.id} aria-label={p.alias} className="flex flex-col gap-5 border-t border-border pt-8">
              <div className="flex flex-wrap items-center gap-3">
                <h2 className="text-3xl font-semibold">{p.alias}</h2>
                <span className="text-muted-foreground">{LANGUAGE_NAME[p.language]}</span>
                <span className={`rounded-full px-3 py-1 text-base font-semibold ${BELT_STYLE[p.summary.belt]}`}>
                  {p.summary.belt} belt
                </span>
                <span className={`text-base font-medium ${p.linked ? "text-safe" : "text-muted-foreground"}`}>
                  {p.linked ? "Phone linked" : "Phone not linked yet"}
                </span>
              </div>

              <CallNameEditor parent={p} onSaved={load} />
              {!p.linked && <LinkPhone parent={p} />}

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <p className="font-heading text-3xl font-semibold text-primary">{p.summary.completed}</p>
                  <p className="text-base text-muted-foreground">Calls done, {p.summary.passes} passed</p>
                </div>
                <div>
                  <p className="font-heading text-3xl font-semibold text-primary">
                    {p.summary.avgHangupSeconds === null ? "–" : mmss(p.summary.avgHangupSeconds)}
                  </p>
                  <p className="text-base text-muted-foreground">Average hang-up time</p>
                </div>
                <div>
                  <p className="font-heading text-3xl font-semibold text-primary">
                    {p.summary.weakSpot ? TACTIC_LABEL[p.summary.weakSpot] : "None yet"}
                  </p>
                  <p className="text-base text-muted-foreground">Weak spot</p>
                </div>
              </div>

              <div>
                <h3 className="mb-3 text-xl font-semibold">Calls and feedback</h3>
                {p.calls.length ? (
                  <ul className="flex flex-col gap-4" aria-live="polite">
                    {p.calls.map((c) => (
                      <CallItem key={c.id} call={c} parent={p} />
                    ))}
                  </ul>
                ) : (
                  <p className="text-muted-foreground">No calls sent yet. Send one above.</p>
                )}
              </div>

              {p.summary.completed > 0 && (
                <div>
                  <h3 className="mb-3 text-xl font-semibold">Which pressure works on {p.alias}</h3>
                  <TacticBars counts={p.summary.tacticCounts} />
                </div>
              )}
              {p.summary.completed > 0 && <ActionPlan counts={p.summary.tacticCounts} alias={p.alias} />}

              {p.linked && (
                <details className="text-base text-muted-foreground">
                  <summary className="cursor-pointer">Link {p.alias} on a different phone</summary>
                  <div className="mt-3">
                    <LinkPhone parent={p} />
                  </div>
                </details>
              )}
            </section>
          ))}

          {parents.length < 4 &&
            (adding ? (
              <Panel title="Add another parent">
                <AddParent
                  onAdded={() => {
                    setAdding(false);
                    load();
                  }}
                />
              </Panel>
            ) : (
              <Button variant="outline" className="h-12 self-start rounded-xl text-base" onClick={() => setAdding(true)}>
                Add another parent
              </Button>
            ))}
        </>
      )}
    </div>
  );
}
