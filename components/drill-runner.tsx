"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Coaching, type DrillPick } from "@/components/coaching";
import { Enso } from "@/components/enso";
import { IncomingCall } from "@/components/incoming-call";
import { Label } from "@/components/ui/label";
import { OptionGroup } from "@/components/option-group";
import { TalkCall } from "@/components/talk-call";
import { VoiceCall } from "@/components/voice-call";
import { createRingtone, type Ringtone } from "@/lib/ringtone";
import { rememberElder } from "@/lib/saved-logins";
import type { Choice, Difficulty, Language, ScamType, Scenario } from "@/lib/scenario";

type Phase = "setup" | "loading" | "playing" | "done";
type Line = { kind: "notice" | "caller" | "user"; text: string };

const SCAM_OPTIONS: { value: ScamType; label: string; hint: string }[] = [
  { value: "arrest", label: "Digital arrest call", hint: "A fake officer says you are under “digital arrest” and must stay on the call." },
  { value: "kyc", label: "KYC update call", hint: "Says your bank account will be blocked unless you verify it." },
  { value: "parcel", label: "Parcel fee call", hint: "Says a parcel is held until you pay a small fee." },
  { value: "relative", label: "Relative in trouble", hint: "A stranger says your son or grandson is in trouble and needs money." },
];
const LANGUAGE_OPTIONS: { value: Language; label: string; lang: string }[] = [
  { value: "en", label: "English", lang: "en" },
  { value: "hi", label: "हिन्दी", lang: "hi" },
  { value: "kn", label: "ಕನ್ನಡ", lang: "kn" },
];
const DIFFICULTY_OPTIONS: { value: Difficulty; label: string; hint: string }[] = [
  { value: "easy", label: "Easy", hint: "Obvious signs" },
  { value: "medium", label: "Medium", hint: "Sounds convincing" },
  { value: "hard", label: "Hard", hint: "Calm and subtle" },
];

const YOUR_TURN: Record<Language, string> = {
  en: "How do you reply?",
  hi: "आप क्या जवाब देंगे?",
  kn: "ನೀವು ಏನು ಉತ್ತರಿಸುತ್ತೀರಿ?",
};

const RATE_LIMIT_MESSAGE = "Too many practice calls just now. Please wait a few minutes and try again.";

/**
 * The caller's line as an audio URL, or null when the voice service is unavailable (for example its key has run
 * out): the line is then read with the browser's own voice instead, so the drill still works.
 */
async function fetchAudio(text: string, language: Language): Promise<string | null> {
  const res = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, language }),
  }).catch(() => null);
  if (res?.status === 429) throw new Error(RATE_LIMIT_MESSAGE);
  if (!res?.ok) return null;
  return URL.createObjectURL(await res.blob());
}

const SPEECH_LANG: Record<Language, string> = { en: "en-IN", hi: "hi-IN", kn: "kn-IN" };

/** Reads `text` with the browser's built-in voice. Resolves when it ends; `stop` cuts it short. */
function speakWithBrowser(text: string, language: Language): { done: Promise<void>; stop: () => void } {
  const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
  if (!synth) return { done: Promise.resolve(), stop: () => {} };
  let finish = () => {};
  const done = new Promise<void>((resolve) => {
    // Some browsers never fire "end"; give up after a generous reading time so the drill cannot hang.
    const timer = setTimeout(resolve, Math.min(30_000, 2_000 + text.length * 90));
    finish = () => {
      clearTimeout(timer);
      resolve();
    };
  });
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = SPEECH_LANG[language];
  const voice = synth.getVoices().find((v) => v.lang.replace("_", "-").startsWith(SPEECH_LANG[language]));
  if (voice) utterance.voice = voice;
  utterance.onend = () => finish();
  utterance.onerror = () => finish();
  synth.cancel();
  synth.speak(utterance);
  return {
    done,
    stop: () => {
      synth.cancel();
      finish();
    },
  };
}

const OFFLINE_NOTE =
  "The AI that writes fresh calls is offline right now, so this is a ready-made practice call in English.";

/** Wall-clock milliseconds; a plain function so event handlers can time the call. */
function nowMs(): number {
  return Date.now();
}

/** Sends a drill event for a parent who joined by invite. Failures never disturb the drill. */
function postDrill(invite: string, body: object): Promise<Response> {
  return fetch("/api/drill", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ invite, ...body }),
  });
}

type JoinInfo = {
  alias: string;
  language: Language;
  belt: string;
  suggested: { scamType: ScamType; difficulty: Difficulty };
};

/** Starts fetching audio now; the returned promise is already "handled" so an unused one cannot crash. */
function prefetch(text: string, language: Language): Promise<string | null> {
  const p = fetchAudio(text, language);
  p.catch(() => {});
  return p;
}

export function DrillRunner({ invite }: { invite?: string }) {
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
  const [progress, setProgress] = useState(0);
  // Kept in memory only so the coaching screen can show it; language is the one used for this drill.
  const [completed, setCompleted] = useState<{ scenario: Scenario; language: Language } | null>(null);
  // Set when a parent opens their family invite link: alias, language and the level to practise.
  const [join, setJoin] = useState<JoinInfo | null>(null);
  const [joinError, setJoinError] = useState("");
  const [voice, setVoice] = useState(false);
  const [talk, setTalk] = useState(false);
  // A parent's call starts as a ringing phone; this holds which kind of call answering it opens.
  const [ringing, setRinging] = useState<{ mode: "voice" | "tap"; ringtone: Ringtone } | null>(null);
  const drillIdRef = useRef<string | null>(null);
  const callStartRef = useRef(0);
  const hangupRef = useRef<number | null>(null);

  const stopRef = useRef(false);
  const playbackRef = useRef<{ stop: () => void; finish: () => void } | null>(null);
  // The language the current drill is spoken in (English when a ready-made call stands in for the AI).
  const drillLanguageRef = useRef<Language>("en");
  const choiceRef = useRef<((c: Choice | null) => void) | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const coachingRef = useRef<HTMLDivElement>(null);

  const dialogLanguage = completed?.language ?? language;

  useEffect(() => {
    if (!invite) return;
    fetch(`/api/join/${invite}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((info: JoinInfo) => {
        setJoin(info);
        rememberElder(invite, info.alias); // next time, the login page can offer one-tap "Continue as …"
        setLanguage(info.language);
        setScamType(info.suggested.scamType);
        setDifficulty(info.suggested.difficulty);
      })
      .catch(() => setJoinError("This invitation link is not valid. Please ask your family for a new one."));
  }, [invite]);

  // Keep the newest line and the reply buttons in view.
  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    endRef.current?.scrollIntoView({ behavior: calm ? "auto" : "smooth", block: "nearest" });
  }, [transcript, choices]);

  useEffect(() => {
    if (phase === "done") coachingRef.current?.scrollIntoView({ block: "start" });
  }, [phase]);

  function playUrl(url: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const audio = new Audio(url);
      playbackRef.current = { stop: () => audio.pause(), finish: resolve };
      audio.onended = () => resolve();
      audio.onerror = () => reject(new Error("Audio playback failed. Check your volume and try again."));
      audio.play().catch(reject);
    });
  }

  /** Shows `line` and plays its audio. Returns false if the drill was stopped. */
  async function say(audioUrl: Promise<string | null>, line: Line): Promise<boolean> {
    const url = await audioUrl;
    if (stopRef.current) {
      if (url) URL.revokeObjectURL(url);
      return false;
    }
    setTranscript((t) => [...t, line]);
    if (!url) {
      const speech = speakWithBrowser(line.text, drillLanguageRef.current);
      playbackRef.current = { stop: speech.stop, finish: speech.stop };
      await speech.done;
      return !stopRef.current;
    }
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
    playbackRef.current?.stop();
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
    setProgress(0);
    setPhase("loading");
    const safeFlags: boolean[] = []; // one entry per reply the user tapped
    let loaded = false;

    try {
      const res = await fetch("/api/scenario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scamType, language, difficulty }),
      });
      if (res.status === 429) throw new Error(RATE_LIMIT_MESSAGE);
      if (!res.ok) throw new Error("The practice call could not be prepared. Please try again.");
      const { offline, ...scenario }: Scenario & { offline?: boolean } = await res.json();
      if (stopRef.current) return setPhase("done");
      const lang: Language = offline ? "en" : language;
      drillLanguageRef.current = lang;

      loaded = true;
      setCompleted({ scenario, language: lang });
      setPhase("playing");
      drillIdRef.current = null;
      hangupRef.current = null;
      if (invite) {
        try {
          const started = await postDrill(invite, { type: "start", scamType, difficulty });
          if (started.ok) drillIdRef.current = (await started.json()).drillId;
        } catch {
          // The drill still runs; it just will not appear on the family dashboard.
        }
      }

      // The practice-call notice always plays first. Fetch the first caller line while it plays.
      if (offline) setTranscript([{ kind: "notice", text: OFFLINE_NOTE }]);
      let nextCaller = prefetch(scenario.steps[0].caller, lang);
      if (!(await say(prefetch(scenario.disclosure, lang), { kind: "notice", text: scenario.disclosure }))) {
        return finish(loaded, safeFlags);
      }

      for (let i = 0; i < scenario.steps.length; i++) {
        const step = scenario.steps[i];
        await new Promise((r) => setTimeout(r, 500));
        if (i === 0) callStartRef.current = nowMs();
        if (!(await say(nextCaller, { kind: "caller", text: step.caller }))) break;

        const choice = await waitForChoice(step.choices);
        if (!choice) break;
        safeFlags.push(choice.safe);
        const seconds = Math.round((nowMs() - callStartRef.current) / 1000);
        if (choice.safe && hangupRef.current === null) hangupRef.current = seconds;
        if (invite && drillIdRef.current && !choice.safe) {
          // A risky reply is a slip: tell the family dashboard now, with the tactic that was working.
          postDrill(invite, {
            type: "slip",
            drillId: drillIdRef.current,
            stepIndex: i,
            tactic: step.tactic,
            secondsIntoCall: seconds,
            replyText: choice.text,
          }).catch(() => {});
        }
        setProgress((i + 1) / (scenario.steps.length + 1));
        setPicks((p) => [...p, { text: choice.text, safe: choice.safe }]);
        setTranscript((t) => [...t, { kind: "user", text: choice.text }]);

        const hasNext = !choice.safe && i + 1 < scenario.steps.length;
        if (hasNext) nextCaller = prefetch(scenario.steps[i + 1].caller, lang);
        if (!(await say(prefetch(choice.reaction, lang), { kind: "caller", text: choice.reaction }))) break;
        if (!hasNext) break; // a safe reply (or the last step) ends the call
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
    }
    finish(loaded, safeFlags);
  }

  function finish(loaded: boolean, safeFlags: boolean[]) {
    playbackRef.current = null;
    setChoices(null);
    setProgress(1);
    setPhase("done");
    if (!loaded) return;
    if (invite && drillIdRef.current) {
      postDrill(invite, {
        type: "finish",
        drillId: drillIdRef.current,
        endedSafely: safeFlags.some(Boolean),
        stoppedEarly: stopRef.current,
        hangupSeconds: hangupRef.current,
      }).catch(() => {});
      return;
    }
    // Anonymous practice: metadata only; a logging failure must never disturb the drill.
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
  const showCall = running || phase === "done";

  const status =
    phase === "loading"
      ? "Preparing the call…"
      : phase === "done"
        ? stopped
          ? "You stopped the call"
          : "The call has ended"
        : choices
          ? YOUR_TURN[dialogLanguage]
          : "The caller is speaking…";

  if (invite && joinError) {
    return (
      <p role="alert" className="mx-auto max-w-2xl px-6 text-risk">
        {joinError}
      </p>
    );
  }
  if (invite && !join) return <p className="mx-auto max-w-2xl px-6 text-muted-foreground">Loading your invitation…</p>;

  if (invite && ringing) {
    return (
      <IncomingCall
        scamType={scamType}
        language={language}
        ringtone={ringing.ringtone}
        onClose={() => setRinging(null)}
        onAnswer={() => {
          const mode = ringing.mode;
          setRinging(null);
          if (mode === "voice") setVoice(true);
          else startDrill();
        }}
      />
    );
  }

  if (invite && talk) {
    return (
      <TalkCall
        invite={invite}
        scamType={scamType}
        difficulty={difficulty}
        onExit={() => {
          setTalk(false);
          setConsent(false); // ask for consent again before every call
        }}
      />
    );
  }

  if (invite && voice) {
    return (
      <VoiceCall
        invite={invite}
        scamType={scamType}
        difficulty={difficulty}
        autoAccept
        onExit={() => {
          setVoice(false);
          setConsent(false); // ask for consent again before every call
        }}
        onFallback={() => {
          setVoice(false);
          setTalk(true); // the live call could not connect: talk in the browser instead
        }}
      />
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-6 pb-16">
      {!showCall && (
        <section aria-labelledby="setup-title" className="flex flex-col gap-6">
          <div>
            <h1 id="setup-title" className="text-3xl font-semibold text-primary">
              {join ? `Hello, ${join.alias}` : "Choose a practice call"}
            </h1>
            <p className="mt-2 text-muted-foreground">
              {join
                ? `Your family asked you to try a practice call. It is not a real call. Tap how you would reply, and stop at any time. Your level: ${join.belt} belt.`
                : "A fictional caller will phone you. Tap how you would reply. You can stop at any time."}
            </p>
          </div>

          <OptionGroup
            legend="What kind of call?"
            name="scam-type"
            value={scamType}
            options={SCAM_OPTIONS}
            onChange={setScamType}
          />
          {!join && (
            <>
              <OptionGroup
                legend="Language"
                name="language"
                value={language}
                options={LANGUAGE_OPTIONS}
                onChange={setLanguage}
                layout="pills"
              />
              <OptionGroup
                legend="How tricky?"
                name="difficulty"
                value={difficulty}
                options={DIFFICULTY_OPTIONS}
                onChange={setDifficulty}
                layout="pills"
              />
            </>
          )}

          <div className="flex items-start gap-3 rounded-xl border border-border bg-card p-4">
            <Checkbox id="consent" checked={consent} onCheckedChange={(v) => setConsent(v === true)} className="mt-1 size-6" />
            <Label htmlFor="consent" className="text-base leading-snug">
              I understand this is a practice call, not a real one, and I agree to take part.
            </Label>
          </div>

          {invite ? (
            <div className="flex flex-col gap-3">
              <Button
                size="lg"
                className="h-14 rounded-xl text-lg"
                disabled={!consent}
                onClick={() => setRinging({ mode: "voice", ringtone: createRingtone() })}
              >
                Ring my phone for a voice call
              </Button>
              <Button
                size="lg"
                variant="outline"
                className="h-14 rounded-xl text-lg"
                disabled={!consent}
                onClick={() => setRinging({ mode: "tap", ringtone: createRingtone() })}
              >
                Ring my phone, I will tap my replies
              </Button>
            </div>
          ) : (
            <Button size="lg" className="h-14 rounded-xl text-lg" disabled={!consent} onClick={startDrill}>
              Start practice call
            </Button>
          )}
          {!consent && <p className="-mt-3 text-base text-muted-foreground">Tick the box above to start.</p>}
        </section>
      )}

      {showCall && (
        <section aria-label="Practice call" className="flex flex-col gap-5">
          <div className="sticky top-0 z-10 -mx-6 flex items-center gap-4 border-b border-border bg-background/95 px-6 py-3 backdrop-blur">
            <Enso progress={progress} className="size-14 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="font-heading text-lg font-semibold leading-tight">Practice call</p>
              <p lang={choices ? dialogLanguage : undefined} role="status" className="text-base text-muted-foreground">
                {status}
              </p>
            </div>
            {running && (
              <Button
                variant="outline"
                size="lg"
                className="h-12 rounded-xl border-risk px-5 text-base text-risk hover:bg-risk/10 hover:text-risk"
                onClick={stopDrill}
              >
                Stop call
              </Button>
            )}
          </div>

          <ul aria-live="polite" className="flex flex-col gap-3">
            {transcript.map((line, i) => (
              <li
                key={i}
                lang={dialogLanguage}
                className={
                  line.kind === "notice"
                    ? "rounded-xl bg-secondary px-4 py-3 text-base font-medium"
                    : line.kind === "user"
                      ? "ml-10 rounded-xl rounded-br-sm bg-primary px-4 py-3 text-primary-foreground"
                      : "mr-10 rounded-xl rounded-bl-sm border border-border bg-card px-4 py-3"
                }
              >
                {line.kind === "caller" && <span className="sr-only">Caller: </span>}
                {line.kind === "user" && <span className="sr-only">You: </span>}
                {line.text}
              </li>
            ))}
          </ul>

          {choices && (
            <div role="group" aria-label={YOUR_TURN[dialogLanguage]} lang={dialogLanguage} className="flex flex-col gap-3">
              <p className="font-semibold">{YOUR_TURN[dialogLanguage]}</p>
              {choices.map((c, i) => (
                <Button
                  key={i}
                  variant="outline"
                  className="h-auto min-h-14 justify-start whitespace-normal rounded-xl border-primary/40 bg-card px-4 py-3 text-left text-lg font-normal hover:bg-primary/5"
                  onClick={() => pickChoice(c)}
                >
                  {c.text}
                </Button>
              ))}
            </div>
          )}

          {error && (
            <p role="alert" className="rounded-xl border border-risk/40 bg-risk/5 px-4 py-3 text-risk">
              {error}
            </p>
          )}
          <div ref={endRef} />
        </section>
      )}

      {phase === "done" && (
        <div ref={coachingRef} className="flex scroll-mt-24 flex-col gap-6">
          {completed && <Coaching scenario={completed.scenario} language={completed.language} picks={picks} />}
          <Button size="lg" className="h-14 rounded-xl text-lg" onClick={() => {
              setConsent(false); // ask for consent again before every call
              setPhase("setup");
            }}>
            Practise another call
          </Button>
        </div>
      )}
    </div>
  );
}
