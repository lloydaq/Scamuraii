"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Coaching, type DrillPick } from "@/components/coaching";
import { Label } from "@/components/ui/label";
import type { Choice, Difficulty, Language, ScamType, Scenario } from "@/lib/scenario";

type Phase = "setup" | "loading" | "playing" | "done";
type Line = { kind: "notice" | "caller" | "user"; text: string };

const SCAM_OPTIONS: { value: ScamType; label: string }[] = [
  { value: "kyc", label: "Fake KYC update" },
  { value: "parcel", label: "Fake parcel delivery fee" },
  { value: "relative", label: "Fake relative in trouble" },
];
const LANGUAGE_OPTIONS: { value: Language; label: string }[] = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिन्दी (Hindi)" },
  { value: "kn", label: "ಕನ್ನಡ (Kannada)" },
];
const DIFFICULTY_OPTIONS: Difficulty[] = ["easy", "medium", "hard"];

const PROMPT: Record<Language, string> = {
  en: "How do you reply?",
  hi: "आप क्या जवाब देंगे?",
  kn: "ನೀವು ಏನು ಉತ್ತರಿಸುತ್ತೀರಿ?",
};

const selectClass =
  "h-12 w-full rounded-lg border border-input bg-background px-3 text-lg outline-none focus-visible:ring-2 focus-visible:ring-ring";

async function fetchAudio(text: string, language: Language): Promise<string> {
  const res = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, language }),
  });
  if (!res.ok) throw new Error("Could not load the voice");
  return URL.createObjectURL(await res.blob());
}

/** Starts fetching audio now; the returned promise is already "handled" so an unused one cannot crash. */
function prefetch(text: string, language: Language): Promise<string> {
  const p = fetchAudio(text, language);
  p.catch(() => {});
  return p;
}

export function DrillRunner() {
  const [scamType, setScamType] = useState<ScamType>("kyc");
  const [language, setLanguage] = useState<Language>("en");
  const [difficulty, setDifficulty] = useState<Difficulty>("easy");
  const [consent, setConsent] = useState(false);
  const [phase, setPhase] = useState<Phase>("setup");
  const [transcript, setTranscript] = useState<Line[]>([]);
  const [error, setError] = useState("");
  const [stopped, setStopped] = useState(false);
  const [choices, setChoices] = useState<Choice[] | null>(null);
  const [picks, setPicks] = useState<DrillPick[]>([]);
  // Kept in memory only so the coaching screen can show it; language is the one used for this drill.
  const [completed, setCompleted] = useState<{ scenario: Scenario; language: Language } | null>(null);

  const stopRef = useRef(false);
  const playbackRef = useRef<{ audio: HTMLAudioElement; finish: () => void } | null>(null);
  const choiceRef = useRef<((c: Choice | null) => void) | null>(null);

  function playUrl(url: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const audio = new Audio(url);
      playbackRef.current = { audio, finish: resolve };
      audio.onended = () => resolve();
      audio.onerror = () => reject(new Error("Audio playback failed"));
      audio.play().catch(reject);
    });
  }

  /** Shows `line` and plays its audio. Returns false if the drill was stopped. */
  async function say(audioUrl: Promise<string>, line: Line): Promise<boolean> {
    const url = await audioUrl;
    if (stopRef.current) {
      URL.revokeObjectURL(url);
      return false;
    }
    setTranscript((t) => [...t, line]);
    try {
      await playUrl(url);
    } finally {
      URL.revokeObjectURL(url);
    }
    return !stopRef.current;
  }

  function waitForChoice(options: Choice[]): Promise<Choice | null> {
    return new Promise((resolve) => {
      choiceRef.current = resolve;
      setChoices(options);
    });
  }

  function pickChoice(choice: Choice) {
    setChoices(null);
    choiceRef.current?.(choice);
    choiceRef.current = null;
  }

  function stopDrill() {
    stopRef.current = true;
    setStopped(true);
    setChoices(null);
    choiceRef.current?.(null);
    choiceRef.current = null;
    playbackRef.current?.audio.pause();
    playbackRef.current?.finish();
  }

  async function startDrill() {
    stopRef.current = false;
    setStopped(false);
    setError("");
    setTranscript([]);
    setPicks([]);
    setChoices(null);
    setCompleted(null);
    setPhase("loading");
    const safeFlags: boolean[] = []; // one entry per reply the user tapped
    let loaded = false;

    try {
      const res = await fetch("/api/scenario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scamType, language, difficulty }),
      });
      if (!res.ok) throw new Error("Could not prepare the practice call");
      const scenario: Scenario = await res.json();
      if (stopRef.current) return setPhase("done");

      loaded = true;
      setCompleted({ scenario, language });
      setPhase("playing");

      // The practice-call notice always plays first. Fetch the first caller line while it plays.
      let nextCaller = prefetch(scenario.steps[0].caller, language);
      if (!(await say(prefetch(scenario.disclosure, language), { kind: "notice", text: scenario.disclosure }))) {
        return finish(loaded, safeFlags);
      }

      for (let i = 0; i < scenario.steps.length; i++) {
        const step = scenario.steps[i];
        await new Promise((r) => setTimeout(r, 500));
        if (!(await say(nextCaller, { kind: "caller", text: step.caller }))) break;

        const choice = await waitForChoice(step.choices);
        if (!choice) break;
        safeFlags.push(choice.safe);
        setPicks((p) => [...p, { text: choice.text, safe: choice.safe }]);
        setTranscript((t) => [...t, { kind: "user", text: choice.text }]);

        const hasNext = !choice.safe && i + 1 < scenario.steps.length;
        if (hasNext) nextCaller = prefetch(scenario.steps[i + 1].caller, language);
        if (!(await say(prefetch(choice.reaction, language), { kind: "caller", text: choice.reaction }))) break;
        if (!hasNext) break; // a safe reply (or the last step) ends the call
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    }
    finish(loaded, safeFlags);
  }

  function finish(loaded: boolean, safeFlags: boolean[]) {
    playbackRef.current = null;
    setChoices(null);
    setPhase("done");
    if (!loaded) return;
    // Metadata only; a logging failure must never disturb the drill.
    fetch("/api/log", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scamType,
        language,
        difficulty,
        endedSafely: safeFlags.some(Boolean),
        stepsTaken: safeFlags.length,
        stoppedEarly: stopRef.current,
      }),
    }).catch(() => {});
  }

  const running = phase === "loading" || phase === "playing";

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6 p-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Practice scam call</CardTitle>
          <CardDescription className="text-base">
            This is a training exercise. The caller is fictional and you can stop at any time.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <Label className="flex flex-col items-start gap-2 text-lg">
            Type of scam
            <select
              className={selectClass}
              value={scamType}
              disabled={running}
              onChange={(e) => setScamType(e.target.value as ScamType)}
            >
              {SCAM_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Label>
          <Label className="flex flex-col items-start gap-2 text-lg">
            Language
            <select
              className={selectClass}
              value={language}
              disabled={running}
              onChange={(e) => setLanguage(e.target.value as Language)}
            >
              {LANGUAGE_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </Label>
          <Label className="flex flex-col items-start gap-2 text-lg">
            Difficulty
            <select
              className={selectClass}
              value={difficulty}
              disabled={running}
              onChange={(e) => setDifficulty(e.target.value as Difficulty)}
            >
              {DIFFICULTY_OPTIONS.map((d) => (
                <option key={d} value={d}>
                  {d[0].toUpperCase() + d.slice(1)}
                </option>
              ))}
            </select>
          </Label>

          <div className="flex items-start gap-3">
            <Checkbox
              id="consent"
              checked={consent}
              disabled={running}
              onCheckedChange={(v) => setConsent(v === true)}
            />
            <Label htmlFor="consent" className="text-base leading-snug">
              I understand this is a practice call, not a real one, and I agree to take part.
            </Label>
          </div>

          {running ? (
            <Button size="lg" variant="destructive" className="h-14 text-lg" onClick={stopDrill}>
              Stop practice call
            </Button>
          ) : (
            <Button size="lg" className="h-14 text-lg" disabled={!consent} onClick={startDrill}>
              {phase === "done" ? "Start another practice call" : "Start practice call"}
            </Button>
          )}
          {error && (
            <p role="alert" className="text-base text-destructive">
              {error}
            </p>
          )}
        </CardContent>
      </Card>

      {(transcript.length > 0 || phase === "loading") && (
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Live transcript</CardTitle>
          </CardHeader>
          <CardContent>
            <ul aria-live="polite" className="flex flex-col gap-3 text-lg leading-relaxed">
              {phase === "loading" && <li className="text-muted-foreground">Preparing your practice call…</li>}
              {transcript.map((line, i) => (
                <li
                  key={i}
                  className={
                    line.kind === "notice"
                      ? "rounded-lg bg-muted p-3 font-medium"
                      : line.kind === "user"
                        ? "ml-8 rounded-lg border border-primary p-3"
                        : "rounded-lg border p-3"
                  }
                >
                  <span className="mb-1 block text-sm font-semibold uppercase text-muted-foreground">
                    {line.kind === "notice" ? "Practice call notice" : line.kind === "user" ? "You" : "Caller (practice)"}
                  </span>
                  {line.text}
                </li>
              ))}
            </ul>

            {choices && (
              <div className="mt-4 flex flex-col gap-3">
                <p className="text-lg font-semibold">{PROMPT[completed?.language ?? language]}</p>
                {choices.map((c, i) => (
                  <Button key={i} variant="outline" size="lg" className="h-auto whitespace-normal py-3 text-left text-lg" onClick={() => pickChoice(c)}>
                    {c.text}
                  </Button>
                ))}
              </div>
            )}

            {phase === "done" && (
              <p className="mt-4 text-lg font-medium">
                {stopped ? "You stopped the practice call." : "The practice call has ended."}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {phase === "done" && completed && (
        <Coaching scenario={completed.scenario} language={completed.language} picks={picks} />
      )}
    </div>
  );
}
