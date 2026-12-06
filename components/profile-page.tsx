"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, X } from "lucide-react";
import { AddParent, LinkPhone } from "@/components/child-home";
import { ActionPlan, BELT_STYLE, DrillPanel, TacticBars, type Drill } from "@/components/family-dashboard";
import { OptionGroup } from "@/components/option-group";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { averageScore, describeParent, type HistoryPoint } from "@/lib/analysis";
import type { Difficulty, Language, ScamType, Tactic } from "@/lib/scenario";
import { SCAM_LABEL, type Belt, type Counts } from "@/lib/stats";
import { authFetch, browserSupabase } from "@/lib/supabase-browser";

type Call = {
  id: string;
  scamType: ScamType;
  difficulty: Difficulty;
  status: "pending" | "started" | "done" | "declined" | "cancelled" | "missed";
  createdAt: string;
  language: Language | null;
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
    firstHangupSeconds: number | null;
    lastHangupSeconds: number | null;
    tacticCounts: Counts;
    weakSpot: Tactic | null;
    belt: Belt;
    next: { scamType: ScamType; difficulty: Difficulty };
  };
  history: (HistoryPoint & { id: string; difficulty: Difficulty; slips: number })[];
  calls: Call[];
};
type Tab = "overview" | "history" | "family" | "account";

const LANGUAGE_NAME: Record<Language, string> = { en: "English", hi: "Hindi", kn: "Kannada" };
const LANGUAGE_OPTIONS: { value: Language; label: string; lang: string }[] = [
  { value: "en", label: "English", lang: "en" },
  { value: "hi", label: "हिन्दी", lang: "hi" },
  { value: "kn", label: "ಕನ್ನಡ", lang: "kn" },
];
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const longDate = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="font-heading text-3xl font-semibold tabular-nums text-primary">{value}</p>
      <p className="text-base text-muted-foreground">{label}</p>
    </div>
  );
}

/** Score per finished call, oldest first. One series, so no legend; each bar is marked passed or not. */
function ScoreChart({ points }: { points: Parent["history"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 600;
  const H = 180;
  const PAD_L = 34;
  const PAD_B = 30;
  const plotW = W - PAD_L;
  const plotH = H - PAD_B - 8;
  const slot = plotW / Math.max(points.length, 1);
  const barW = Math.min(36, Math.max(8, slot - 4));
  const y = (score: number) => 8 + plotH - (score / 100) * plotH;
  const hovered = hover === null ? null : points[hover];

  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="text-xl font-semibold">Score per call</figcaption>
      <div className="relative">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`Scores of ${points.length} calls, oldest first`}>
          {[0, 50, 100].map((v) => (
            <g key={v}>
              <line x1={PAD_L} x2={W} y1={y(v)} y2={y(v)} className="stroke-border" strokeWidth={1} />
              <text x={PAD_L - 6} y={y(v) + 4} textAnchor="end" className="fill-muted-foreground text-[12px]">
                {v}
              </text>
            </g>
          ))}
          {points.map((p, i) => {
            const score = p.score ?? 0;
            const x = PAD_L + i * slot + (slot - barW) / 2;
            const top = Math.min(y(score), y(0) - 2); // a zero score still shows as a thin bar
            const r = Math.min(4, barW / 2, y(0) - top);
            return (
              <g key={p.id}>
                {/* Rounded top, square base on the axis. */}
                <path
                  d={`M${x},${y(0)} V${top + r} Q${x},${top} ${x + r},${top} H${x + barW - r} Q${x + barW},${top} ${x + barW},${top + r} V${y(0)} Z`}
                  className={hover === i ? "fill-primary" : "fill-primary/80"}
                />
                <text x={x + barW / 2} y={H - 8} textAnchor="middle" className="fill-muted-foreground text-[13px]">
                  {p.endedSafely ? "✓" : "✕"}
                </text>
                {/* A hit area larger than the bar, for hover and keyboard focus. */}
                <rect
                  x={PAD_L + i * slot}
                  y={0}
                  width={slot}
                  height={H}
                  fill="transparent"
                  tabIndex={0}
                  aria-label={`${shortDate(p.startedAt)}, ${SCAM_LABEL[p.scamType]}, score ${score}, ${p.endedSafely ? "passed" : "not passed"}`}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover(i)}
                  onBlur={() => setHover(null)}
                />
              </g>
            );
          })}
        </svg>
        {hovered && hover !== null && (
          <div
            role="tooltip"
            className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg border border-border bg-card px-3 py-2 text-base shadow-md"
            style={{ left: `${((PAD_L + hover * slot + slot / 2) / W) * 100}%` }}
          >
            <p className="font-semibold">
              {hovered.score ?? 0}/100 · {hovered.endedSafely ? "Passed" : "Not passed"}
            </p>
            <p className="text-muted-foreground">
              {SCAM_LABEL[hovered.scamType]}, {hovered.difficulty} · {shortDate(hovered.startedAt)}
            </p>
            {hovered.slips > 0 && <p className="text-muted-foreground">{hovered.slips} slips</p>}
          </div>
        )}
      </div>
      <p className="text-base text-muted-foreground">✓ hung up safely · ✕ gave in at some point</p>
    </figure>
  );
}

function Overview({ parents }: { parents: Parent[] }) {
  if (!parents.length) return <p className="text-muted-foreground">Add a family member first, on the Family members tab.</p>;
  return (
    <div className="flex flex-col gap-12">
      {parents.map((p) => {
        const s = p.summary;
        const avg = averageScore(p.history);
        const latestTips = p.calls.find((c) => c.result?.report?.familyTips?.length)?.result?.report?.familyTips;
        return (
          <section key={p.id} aria-label={p.alias} className="flex flex-col gap-6">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-3xl font-semibold">{p.alias}</h2>
              <span className={`rounded-full px-3 py-1 text-base font-semibold ${BELT_STYLE[s.belt]}`}>{s.belt} belt</span>
              <span className="text-muted-foreground">{LANGUAGE_NAME[p.language]}</span>
            </div>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat value={String(s.completed)} label="Calls finished" />
              <Stat value={s.completed ? `${Math.round((s.passes / s.completed) * 100)}%` : "–"} label="Hung up safely" />
              <Stat value={avg === null ? "–" : String(avg)} label="Average score" />
              <Stat value={s.avgHangupSeconds === null ? "–" : mmss(s.avgHangupSeconds)} label="Average hang-up time" />
            </div>

            <div className="rounded-xl border border-border bg-card p-5">
              <h3 className="mb-2 text-xl font-semibold">What we see</h3>
              <p className="leading-relaxed">{describeParent(p.alias, s, p.history).join(" ")}</p>
            </div>

            {p.history.length > 0 && <ScoreChart points={p.history} />}

            {s.completed > 0 && (
              <div>
                <h3 className="mb-3 text-xl font-semibold">Which pressure works on {p.alias}</h3>
                <TacticBars counts={s.tacticCounts} />
              </div>
            )}

            {latestTips && (
              <div className="rounded-xl border border-border bg-card p-5">
                <h3 className="mb-2 text-xl font-semibold">What to talk about (latest call)</h3>
                <ul className="list-disc space-y-1 pl-5">
                  {latestTips.map((t, i) => (
                    <li key={i}>{t}</li>
                  ))}
                </ul>
              </div>
            )}
            {s.completed > 0 && <ActionPlan counts={s.tacticCounts} alias={p.alias} />}
          </section>
        );
      })}
    </div>
  );
}

function resultLabel(c: Call, alias: string): { text: string; tone: "safe" | "risk" | "muted" } {
  if (c.result && !c.result.live && c.status === "done") {
    return c.result.endedSafely ? { text: "Passed", tone: "safe" } : { text: "Not passed", tone: "risk" };
  }
  if (c.result?.live) return { text: "In progress", tone: "muted" };
  if (c.status === "pending") return { text: `Waiting for ${alias}`, tone: "muted" };
  if (c.status === "declined") return { text: "Declined", tone: "muted" };
  if (c.status === "missed") return { text: "Missed", tone: "muted" };
  return { text: "Cancelled", tone: "muted" };
}

function History({ parents }: { parents: Parent[] }) {
  const [who, setWho] = useState<string>("all");
  const [open, setOpen] = useState<string | null>(null);
  const rows = useMemo(
    () =>
      parents
        .filter((p) => who === "all" || p.id === who)
        .flatMap((p) => p.calls.map((c) => ({ call: c, parent: p })))
        .sort((a, b) => b.call.createdAt.localeCompare(a.call.createdAt)),
    [parents, who],
  );

  return (
    <div className="flex flex-col gap-4">
      {parents.length > 1 && (
        <OptionGroup
          legend="Show calls for"
          name="history-who"
          value={who}
          options={[{ value: "all", label: "Everyone" }, ...parents.map((p) => ({ value: p.id, label: p.alias }))]}
          onChange={setWho}
          layout="pills"
        />
      )}
      {!rows.length ? (
        <p className="text-muted-foreground">No calls yet. Send one from the family page.</p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[640px] text-left text-base">
            <thead className="bg-secondary text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">When</th>
                <th className="px-4 py-3 font-semibold">Who</th>
                <th className="px-4 py-3 font-semibold">Call</th>
                <th className="px-4 py-3 font-semibold">Language</th>
                <th className="px-4 py-3 font-semibold">Result</th>
                <th className="px-4 py-3 text-right font-semibold">Score</th>
                <th className="px-4 py-3 text-right font-semibold">Hang-up</th>
                <th className="px-4 py-3">
                  <span className="sr-only">Details</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ call, parent }) => {
                const r = resultLabel(call, parent.alias);
                const isOpen = open === call.id;
                return [
                  <tr key={call.id} className="border-t border-border">
                    <td className="px-4 py-3 whitespace-nowrap">{longDate(call.createdAt)}</td>
                    <td className="px-4 py-3">{parent.alias}</td>
                    <td className="px-4 py-3">
                      {SCAM_LABEL[call.scamType]}, {call.difficulty}
                    </td>
                    <td className="px-4 py-3">{LANGUAGE_NAME[call.language ?? parent.language]}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          r.tone === "safe" ? "text-safe" : r.tone === "risk" ? "text-risk" : "text-muted-foreground"
                        }`}
                      >
                        {r.tone === "safe" && <Check aria-hidden="true" className="size-4" />}
                        {r.tone === "risk" && <X aria-hidden="true" className="size-4" />}
                        {r.text}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">{call.result?.score ?? "–"}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {call.result?.hangupSeconds != null ? mmss(call.result.hangupSeconds) : "–"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {call.result && (
                        <Button
                          variant="ghost"
                          className="h-9 text-base"
                          aria-expanded={isOpen}
                          onClick={() => setOpen(isOpen ? null : call.id)}
                        >
                          {isOpen ? "Hide" : "Details"}
                        </Button>
                      )}
                    </td>
                  </tr>,
                  isOpen && call.result ? (
                    <tr key={`${call.id}-details`} className="border-t border-border">
                      <td colSpan={8} className="px-4 py-4">
                        <DrillPanel drill={call.result} lang={call.language ?? parent.language} />
                      </td>
                    </tr>
                  ) : null,
                ];
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function EditParent({ parent, onChanged }: { parent: Parent; onChanged: () => void }) {
  const [alias, setAlias] = useState(parent.alias);
  const [callName, setCallName] = useState(parent.callName ?? "");
  const [language, setLanguage] = useState<Language>(parent.language);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [confirming, setConfirming] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const res = await authFetch("child", `/api/me/parents/${parent.id}`, {
      method: "PATCH",
      body: JSON.stringify({ alias, callName, language }),
    });
    const data = await res?.json().catch(() => ({}));
    setBusy(false);
    if (!res?.ok) return setMessage({ ok: false, text: data?.error ?? "Could not save." });
    setMessage({ ok: true, text: "Saved. New calls will use this." });
    onChanged();
  }

  async function remove() {
    setBusy(true);
    const res = await authFetch("child", `/api/me/parents/${parent.id}`, { method: "DELETE" });
    setBusy(false);
    if (!res?.ok) return setMessage({ ok: false, text: "Could not remove them." });
    onChanged();
  }

  return (
    <section aria-label={parent.alias} className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-2xl font-semibold">{parent.alias}</h2>
        <span className={`text-base font-medium ${parent.linked ? "text-safe" : "text-muted-foreground"}`}>
          {parent.linked ? "Phone linked" : "Phone not linked yet"}
        </span>
      </div>
      <form onSubmit={save} className="flex flex-col gap-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label htmlFor={`alias-${parent.id}`} className="text-base">
              What you call them
            </Label>
            <Input id={`alias-${parent.id}`} value={alias} maxLength={30} onChange={(e) => setAlias(e.target.value)} className="h-12 text-lg" />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={`call-${parent.id}`} className="text-base">
              What a stranger on the phone calls them
            </Label>
            <Input
              id={`call-${parent.id}`}
              value={callName}
              maxLength={40}
              onChange={(e) => setCallName(e.target.value)}
              placeholder="Ramesh Sir"
              className="h-12 text-lg"
            />
            <p className="text-sm text-muted-foreground">Their name, not Appa or Amma: the caller is a stranger.</p>
          </div>
        </div>
        <OptionGroup legend="Usual language" name={`lang-${parent.id}`} value={language} options={LANGUAGE_OPTIONS} onChange={setLanguage} layout="pills" />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" className="h-12 rounded-xl px-6 text-base" disabled={busy || !alias.trim() || !callName.trim()}>
            {busy ? "Saving…" : "Save changes"}
          </Button>
          {message && (
            <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-safe" : "text-risk"}>
              {message.text}
            </p>
          )}
        </div>
      </form>

      <details>
        <summary className="cursor-pointer text-base text-muted-foreground">
          {parent.linked ? `Link ${parent.alias} on a different phone` : `Link ${parent.alias}'s phone`}
        </summary>
        <div className="mt-3">
          <LinkPhone parent={parent} />
        </div>
      </details>

      <div className="border-t border-border pt-4">
        {!confirming ? (
          <Button variant="outline" className="h-11 rounded-xl border-risk/50 text-base text-risk hover:bg-risk/10 hover:text-risk" onClick={() => setConfirming(true)}>
            Remove {parent.alias}
          </Button>
        ) : (
          <div role="alert" className="flex flex-col gap-3 rounded-xl border border-risk/40 bg-risk/5 p-4">
            <p>
              Remove {parent.alias}? This permanently deletes them and all their calls, scores and feedback. It cannot be
              undone.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button className="h-11 rounded-xl bg-risk text-base text-white hover:bg-risk/90" disabled={busy} onClick={remove}>
                Yes, remove {parent.alias}
              </Button>
              <Button variant="outline" className="h-11 rounded-xl text-base" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

function Family({ parents, onChanged }: { parents: Parent[]; onChanged: () => void }) {
  return (
    <div className="flex flex-col gap-6">
      {parents.map((p) => (
        <EditParent key={p.id} parent={p} onChanged={onChanged} />
      ))}
      {parents.length < 4 && (
        <section className="flex flex-col gap-4 rounded-2xl border border-dashed border-border p-5">
          <h2 className="text-2xl font-semibold">Add a family member</h2>
          <AddParent onAdded={onChanged} />
        </section>
      )}
    </div>
  );
}

function Account() {
  const router = useRouter();
  const supabase = browserSupabase("child");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [nameMsg, setNameMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [passMsg, setPassMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    supabase?.auth.getUser().then(({ data }) => {
      setEmail(data.user?.email ?? "");
      setName((data.user?.user_metadata?.name as string | undefined) ?? "");
    });
  }, [supabase]);

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    const { error } = (await supabase?.auth.updateUser({ data: { name: name.trim().slice(0, 60) } })) ?? {};
    setNameMsg(error ? { ok: false, text: error.message } : { ok: true, text: "Saved." });
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 8) return setPassMsg({ ok: false, text: "Use at least 8 characters." });
    if (password !== confirm) return setPassMsg({ ok: false, text: "The two passwords do not match." });
    const { error } = (await supabase?.auth.updateUser({ password })) ?? {};
    if (error) return setPassMsg({ ok: false, text: error.message });
    setPassword("");
    setConfirm("");
    setPassMsg({ ok: true, text: "Password changed." });
  }

  async function signOut() {
    await supabase?.auth.signOut();
    router.replace("/login");
  }

  return (
    <div className="flex max-w-xl flex-col gap-6">
      <form onSubmit={saveName} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-2xl font-semibold">Your details</h2>
        <p className="text-muted-foreground">Email: {email || "…"}</p>
        <Label htmlFor="your-name" className="text-base">
          Your name
        </Label>
        <Input id="your-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className="h-12 text-lg" />
        <div className="flex items-center gap-3">
          <Button type="submit" className="h-11 rounded-xl px-5 text-base">
            Save name
          </Button>
          {nameMsg && <p className={nameMsg.ok ? "text-safe" : "text-risk"}>{nameMsg.text}</p>}
        </div>
      </form>

      <form onSubmit={savePassword} className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-5">
        <h2 className="text-2xl font-semibold">Change password</h2>
        <Label htmlFor="new-password" className="text-base">
          New password
        </Label>
        <Input id="new-password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 text-lg" />
        <Label htmlFor="confirm-password" className="text-base">
          Type it again
        </Label>
        <Input id="confirm-password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} className="h-12 text-lg" />
        <div className="flex items-center gap-3">
          <Button type="submit" className="h-11 rounded-xl px-5 text-base" disabled={!password}>
            Change password
          </Button>
          {passMsg && <p className={passMsg.ok ? "text-safe" : "text-risk"}>{passMsg.text}</p>}
        </div>
      </form>

      <Button variant="outline" className="h-12 self-start rounded-xl text-base" onClick={signOut}>
        Sign out
      </Button>
    </div>
  );
}

/** The family member's profile: scores and analysis, every call made, family members, and their account. */
export function ProfilePage() {
  const router = useRouter();
  const [parents, setParents] = useState<Parent[] | null>(null);
  const [tab, setTab] = useState<Tab>("overview");

  const load = useCallback(async () => {
    const res = await authFetch("child", "/api/me");
    if (!res || res.status === 401) return router.replace("/login");
    if (!res.ok) return;
    setParents((await res.json()).parents);
  }, [router]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const id = setInterval(() => {
      if (!document.hidden) load();
    }, 5000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [load]);

  const tabs: { id: Tab; label: string }[] = [
    { id: "overview", label: "Scores & analysis" },
    { id: "history", label: "Call history" },
    { id: "family", label: "Family members" },
    { id: "account", label: "Account" },
  ];

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-8 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-4xl font-semibold text-primary">Profile</h1>
        <Link href="/home" className={buttonVariants({ className: "h-12 rounded-xl px-6 text-base" })}>
          Send a practice call
        </Link>
      </div>

      <div role="tablist" aria-label="Profile sections" className="flex flex-wrap gap-1 rounded-xl bg-secondary p-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            onClick={() => setTab(t.id)}
            className={`h-11 flex-1 whitespace-nowrap rounded-lg px-4 text-base font-semibold transition-colors ${
              tab === t.id ? "bg-card text-primary shadow-sm" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel">
        {tab === "account" ? (
          <Account />
        ) : !parents ? (
          <p className="text-muted-foreground">Loading…</p>
        ) : tab === "overview" ? (
          <Overview parents={parents} />
        ) : tab === "history" ? (
          <History parents={parents} />
        ) : (
          <Family parents={parents} onChanged={load} />
        )}
      </div>
    </div>
  );
}
