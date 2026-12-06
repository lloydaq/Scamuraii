"use client";

import { QRCodeSVG } from "qrcode.react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { actionPlan } from "@/lib/action-plan";
import { rememberFamily } from "@/lib/saved-logins";
import { SCAM_LABEL, TACTIC_LABEL, type Belt, type Counts, type Report } from "@/lib/stats";
import type { Difficulty, Language, ScamType, Tactic } from "@/lib/scenario";
import { TACTICS } from "@/lib/scenario";

type Slip = { tactic: Tactic; seconds: number; text: string };
export type Drill = {
  id: string;
  scamType: ScamType;
  difficulty: Difficulty;
  startedAt: string;
  live: boolean;
  endedSafely: boolean | null;
  stoppedEarly: boolean | null;
  hangupSeconds: number | null;
  score: number | null;
  report: Report | null;
  slips: Slip[];
  /** What the parent did well (refused, asked for proof, said they would call family...). */
  goodMoves?: { text: string; seconds: number }[];
};
type Parent = {
  alias: string;
  language: Language;
  inviteToken: string;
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
  drills: Drill[];
};

const LANGUAGE_NAME: Record<Language, string> = { en: "English", hi: "Hindi", kn: "Kannada" };
export const BELT_STYLE: Record<Belt, string> = {
  White: "border border-border bg-card text-foreground",
  Orange: "bg-[#a4601c] text-white",
  Green: "bg-safe text-white",
  Black: "bg-foreground text-background",
};

const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function Stat({ value, label, note }: { value: string; label: string; note?: string }) {
  return (
    <div>
      <p className="font-heading text-3xl font-semibold tabular-nums text-primary">{value}</p>
      <p className="text-base text-muted-foreground">{label}</p>
      {note && <p className="text-base text-muted-foreground">{note}</p>}
    </div>
  );
}

export function TacticBars({ counts }: { counts: Counts }) {
  const max = Math.max(1, ...TACTICS.map((t) => counts[t]));
  return (
    <ul className="flex flex-col gap-2" aria-label="Slips by pressure tactic">
      {TACTICS.map((t) => (
        <li key={t} className="grid grid-cols-[8.5rem_1fr_2rem] items-center gap-3 text-base">
          <span>{TACTIC_LABEL[t]}</span>
          <span className="h-3 rounded-full bg-secondary">
            <span
              className="block h-3 rounded-full bg-risk transition-[width] duration-500"
              style={{ width: `${(counts[t] / max) * 100}%` }}
            />
          </span>
          <span className="tabular-nums text-muted-foreground">{counts[t]}</span>
        </li>
      ))}
    </ul>
  );
}

export function ActionPlan({ counts, alias }: { counts: Counts; alias: string }) {
  const ranked = TACTICS.filter((t) => counts[t] > 0).sort((a, b) => counts[b] - counts[a]);
  const plan = actionPlan(ranked, "en");
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-safe/50 bg-card p-4">
      <h3 className="text-xl font-semibold">Steps to keep {alias} from being scammed</h3>
      {plan.targeted.length > 0 && (
        <div>
          <p className="font-semibold text-risk">Based on what worked on {alias}</p>
          <ol className="mt-2 list-decimal space-y-1 pl-6">
            {plan.targeted.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ol>
        </div>
      )}
      <div>
        <p className="font-semibold text-safe">For every family</p>
        <ol className="mt-2 list-decimal space-y-1 pl-6">
          {plan.general.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="outline"
      className="h-11 rounded-xl text-base"
      onClick={async () => {
        await navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? "Copied" : label}
    </Button>
  );
}

export function DrillPanel({ drill, lang }: { drill: Drill; lang: Language }) {
  const title = `${SCAM_LABEL[drill.scamType]}, ${drill.difficulty}`;
  return (
    <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-3">
        {drill.live ? (
          <span className="flex items-center gap-2 font-semibold text-safe">
            <span className="size-2.5 rounded-full bg-safe motion-safe:animate-pulse" aria-hidden="true" />
            Practising now
          </span>
        ) : (
          <span className={`font-semibold ${drill.endedSafely ? "text-safe" : "text-risk"}`}>
            {drill.endedSafely ? "Hung up safely" : drill.stoppedEarly ? "Stopped early" : "Did not hang up"}
          </span>
        )}
        <span className="text-muted-foreground">{title}</span>
        {drill.score !== null && <span className="ml-auto font-heading text-2xl font-semibold">{drill.score}/100</span>}
      </div>

      {drill.hangupSeconds !== null && <p>Hung up after {mmss(drill.hangupSeconds)}.</p>}

      {drill.slips.length > 0 ? (
        <ul className="flex flex-col gap-2" aria-live="polite">
          {drill.slips.map((s, i) => (
            <li key={i} className="flex gap-3">
              <span className="w-12 shrink-0 font-semibold tabular-nums text-risk">{mmss(s.seconds)}</span>
              <span>
                <span lang={lang}>“{s.text}”</span>{" "}
                <span className="rounded-md bg-secondary px-2 py-0.5 text-base">{TACTIC_LABEL[s.tactic]}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">
          {drill.live ? "No slips so far. They will appear here the moment they happen." : "No slips in this drill."}
        </p>
      )}

      {drill.goodMoves && drill.goodMoves.length > 0 && (
        <div>
          <p className="font-semibold text-safe">What they did well</p>
          <ul className="mt-2 flex flex-col gap-1">
            {drill.goodMoves.map((g, i) => (
              <li key={i} className="flex gap-2">
                <span aria-hidden="true" className="font-semibold text-safe">✓</span>
                <span>{g.text}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!drill.live && drill.report && (
        <div className="border-t border-border pt-4">
          <p className="font-semibold">What to talk about</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {drill.report.familyTips.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
          <p className="mt-3 text-muted-foreground">
            Suggested next drill: {SCAM_LABEL[drill.report.nextDrill.scamType]}, {drill.report.nextDrill.difficulty}.
          </p>
        </div>
      )}
      {!drill.live && !drill.report && <p className="text-muted-foreground">Writing the report…</p>}
    </div>
  );
}

function ParentSection({ parent, origin }: { parent: Parent; origin: string }) {
  const s = parent.summary;
  const inviteUrl = `${origin}/join/${parent.inviteToken}`;
  const latest = parent.drills[0];
  return (
    <section aria-label={parent.alias} className="flex flex-col gap-6 border-t border-border pt-8">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="text-3xl font-semibold">{parent.alias}</h2>
        <span className="text-muted-foreground">{LANGUAGE_NAME[parent.language]}</span>
        <span className={`rounded-full px-3 py-1 text-base font-semibold ${BELT_STYLE[s.belt]}`}>{s.belt} belt</span>
      </div>

      <div className="grid grid-cols-2 gap-6 md:grid-cols-4">
        <Stat value={String(s.completed)} label="Drills done" note={`${s.passes} passed`} />
        <Stat
          value={s.avgHangupSeconds === null ? "–" : mmss(s.avgHangupSeconds)}
          label="Average hang-up time"
          note={
            s.firstHangupSeconds !== null && s.lastHangupSeconds !== null && s.passes > 1
              ? `${mmss(s.firstHangupSeconds)} to ${mmss(s.lastHangupSeconds)}`
              : undefined
          }
        />
        <Stat value={s.weakSpot ? TACTIC_LABEL[s.weakSpot] : "None yet"} label="Weak spot" />
        <Stat
          value={SCAM_LABEL[s.next.scamType]}
          label="Suggested next"
          note={`${s.next.difficulty} level`}
        />
      </div>

      {latest ? (
        <DrillPanel drill={latest} lang={parent.language} />
      ) : (
        <p className="rounded-xl border border-dashed border-border p-4 text-muted-foreground">
          No drills yet. Send {parent.alias} the link below, and the first practice call will show up here as it
          happens.
        </p>
      )}

      {s.completed > 0 && (
        <div>
          <h3 className="mb-3 text-xl font-semibold">Which pressure works on {parent.alias}</h3>
          <TacticBars counts={s.tacticCounts} />
        </div>
      )}

      {s.completed > 0 && <ActionPlan counts={s.tacticCounts} alias={parent.alias} />}

      <div className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center">
        {origin && <QRCodeSVG value={inviteUrl} size={132} className="shrink-0 rounded-lg" marginSize={1} />}
        <div className="flex min-w-0 flex-col gap-3">
          <div>
            <p className="font-semibold">Practice link for {parent.alias}</p>
            <p className="text-base text-muted-foreground">
              Open it on their phone or scan the code. They will see a clear notice before every call.
            </p>
            <p className="mt-1 truncate text-base text-muted-foreground">{inviteUrl}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <CopyButton text={inviteUrl} label="Copy practice link" />
            <a
              href={inviteUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center rounded-xl border border-border px-4 text-base font-medium hover:bg-secondary"
            >
              Open it here
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}

export function FamilyDashboard({ token }: { token: string }) {
  const [parents, setParents] = useState<Parent[] | null>(null);
  const [error, setError] = useState("");
  // Only read after the data has loaded in the browser, so the server render never depends on it.
  const origin = typeof window === "undefined" ? "" : window.location.origin;

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/family/${token}`, { cache: "no-store" });
      if (res.status === 404) return setError("This dashboard link is not valid.");
      if (res.status === 429) return; // skip a beat; the next refresh will catch up
      if (!res.ok) throw new Error();
      setParents((await res.json()).parents);
      rememberFamily(token); // the login page offers this dashboard next time
      setError("");
    } catch {
      setError("Could not refresh just now. Retrying…");
    }
  }, [token]);

  useEffect(() => {
    // First load right away, then refresh every few seconds so slips appear while a parent is on a call.
    const first = setTimeout(load, 0);
    const id = setInterval(() => {
      if (!document.hidden) load();
    }, 3000);
    return () => {
      clearTimeout(first);
      clearInterval(id);
    };
  }, [load]);

  if (error && !parents) {
    return (
      <p role="alert" className="mx-auto max-w-3xl px-6 text-risk">
        {error}
      </p>
    );
  }
  if (!parents) return <p className="mx-auto max-w-3xl px-6 text-muted-foreground">Loading…</p>;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-6 pb-16">
      <div className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold text-primary">Family dashboard</h1>
        <p className="text-muted-foreground">
          This page updates by itself. Slips appear as they happen. Keep this page&apos;s link private: anyone who has
          it can see your family&apos;s results.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          {origin && <CopyButton text={`${origin}/family/${token}`} label="Copy dashboard link" />}
          {error && <span className="text-base text-muted-foreground">{error}</span>}
        </div>
      </div>
      {parents.map((p) => (
        <ParentSection key={p.inviteToken} parent={p} origin={origin} />
      ))}
    </div>
  );
}
