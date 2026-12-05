"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { Mic, MicOff, Phone, PhoneOff, Volume1, Volume2 } from "lucide-react";
import { Enso } from "@/components/enso";

export type CallPhase = "incoming" | "connecting" | "live" | "ended" | "error";
export type CallCaption = { id: string; who: "caller" | "you"; text: string };

type Props = {
  phase: CallPhase;
  /** What a phone would show for the caller. */
  callerLabel?: string;
  /** Timer or state under the caller label, e.g. "01:23" or "Calling…". */
  statusText: string;
  /** What is happening right now, e.g. "Caller speaking". */
  activity?: string;
  captions: CallCaption[];
  lang?: string;
  progress: number;
  muted: boolean;
  onToggleMute: () => void;
  speaker: boolean;
  onToggleSpeaker: () => void;
  onHangUp: () => void;
  onAccept?: () => void;
  onDecline?: () => void;
  error?: string;
  /** Buttons shown once the call is over (or failed). */
  footer?: ReactNode;
  /** Shown in place of the captions when the call is over: how it went and what to remember. */
  summary?: ReactNode;
};

function RoundButton({
  label,
  onClick,
  pressed,
  tone = "neutral",
  size = "md",
  autoFocus,
  children,
}: {
  label: string;
  onClick: () => void;
  pressed?: boolean;
  tone?: "neutral" | "danger" | "accept";
  size?: "md" | "lg";
  autoFocus?: boolean;
  children: ReactNode;
}) {
  const colour =
    tone === "danger"
      ? "bg-[#b4443a] text-white hover:bg-[#c24e43]"
      : tone === "accept"
        ? "bg-[#2f7a5f] text-white hover:bg-[#36886a]"
        : pressed
          ? "bg-[#eef0ee] text-[#1f2430]"
          : "bg-white/12 text-white hover:bg-white/20";
  const dim = size === "lg" ? "size-20" : "size-16";
  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={onClick}
        aria-label={label}
        aria-pressed={pressed}
        autoFocus={autoFocus}
        className={`${dim} ${colour} flex items-center justify-center rounded-full transition-colors focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-white`}
      >
        {children}
      </button>
      <span aria-hidden="true" className="text-base text-white/80">
        {label}
      </span>
    </div>
  );
}

/** A full-screen phone call. The practice badge stays visible the whole time, so it is never mistaken for a real call. */
export function CallScreen(p: Props) {
  const captionsEnd = useRef<HTMLDivElement>(null);

  // A call owns the whole screen: stop the page behind it from scrolling.
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    captionsEnd.current?.scrollIntoView({ block: "nearest" });
  }, [p.captions]);

  const ringing = p.phase === "incoming" || p.phase === "connecting";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Practice call"
      className="fixed inset-0 z-50 flex flex-col items-center bg-[#1b2030] px-6 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-[#eef0ee]"
    >
      <p className="rounded-full border border-white/25 px-4 py-1 text-base">Practice call · not a real call</p>

      <div className="mt-8 flex flex-col items-center text-center">
        <div className="relative">
          {ringing && (
            <span aria-hidden="true" className="absolute inset-0 rounded-full bg-white/10 motion-safe:animate-ping" />
          )}
          <div className="relative rounded-full bg-white/8 p-5">
            <Enso progress={p.progress} className="size-24 text-[#c9d2ee]" />
          </div>
        </div>
        <h1 className="mt-5 font-heading text-3xl font-semibold text-white">{p.callerLabel ?? "Unknown number"}</h1>
        <p role="status" className="mt-1 text-lg tabular-nums text-white/75">
          {p.statusText}
        </p>
        {p.activity && <p className="text-base text-white/60">{p.activity}</p>}
      </div>

      <div className="mt-6 w-full max-w-md flex-1 overflow-y-auto">
        {p.summary}
        {!p.summary && p.captions.length > 0 && (
          <ul aria-live="polite" aria-label="Captions" className="flex flex-col gap-2">
            {p.captions.map((c) => (
              <li
                key={c.id}
                lang={p.lang}
                className={
                  c.who === "you"
                    ? "ml-10 rounded-2xl rounded-br-sm bg-[#2e3f72] px-4 py-2 text-white"
                    : "mr-10 rounded-2xl rounded-bl-sm bg-white/10 px-4 py-2 text-white"
                }
              >
                <span className="sr-only">{c.who === "you" ? "You: " : "Caller: "}</span>
                {c.text}
              </li>
            ))}
            <div ref={captionsEnd} />
          </ul>
        )}
        {p.phase === "error" && p.error && (
          <p role="alert" className="rounded-2xl bg-[#b4443a]/20 px-4 py-3 text-center text-white">
            {p.error}
          </p>
        )}
      </div>

      <div className="mt-4 flex w-full max-w-md flex-col items-center gap-6">
        {p.phase === "incoming" && (
          <div className="flex w-full justify-around">
            <RoundButton label="Decline" tone="danger" size="lg" onClick={p.onDecline ?? p.onHangUp}>
              <PhoneOff className="size-8" aria-hidden="true" />
            </RoundButton>
            <RoundButton label="Accept" tone="accept" size="lg" autoFocus onClick={p.onAccept ?? (() => {})}>
              <Phone className="size-8" aria-hidden="true" />
            </RoundButton>
          </div>
        )}

        {(p.phase === "connecting" || p.phase === "live") && (
          <>
            <div className="flex w-full justify-around">
              <RoundButton label={p.muted ? "Unmute" : "Mute"} pressed={p.muted} onClick={p.onToggleMute}>
                {p.muted ? <MicOff className="size-7" aria-hidden="true" /> : <Mic className="size-7" aria-hidden="true" />}
              </RoundButton>
              <RoundButton label="Speaker" pressed={p.speaker} onClick={p.onToggleSpeaker}>
                {p.speaker ? (
                  <Volume2 className="size-7" aria-hidden="true" />
                ) : (
                  <Volume1 className="size-7" aria-hidden="true" />
                )}
              </RoundButton>
            </div>
            <RoundButton label="Hang up" tone="danger" size="lg" autoFocus onClick={p.onHangUp}>
              <PhoneOff className="size-8" aria-hidden="true" />
            </RoundButton>
          </>
        )}

        {(p.phase === "ended" || p.phase === "error") && <div className="flex w-full flex-col gap-3">{p.footer}</div>}
      </div>
    </div>
  );
}

/** Applies a volume to every audio element on the page now and to any added later (the SDK adds its own). */
export function watchAudioVolume(getVolume: () => number): () => void {
  const apply = () => document.querySelectorAll("audio").forEach((a) => (a.volume = getVolume()));
  apply();
  const observer = new MutationObserver(apply);
  observer.observe(document.body, { childList: true, subtree: true });
  return () => observer.disconnect();
}

/** Full volume for "Speaker" on, quieter like an earpiece when off. Browsers cannot switch to the real earpiece. */
export const volumeFor = (speaker: boolean) => (speaker ? 1 : 0.45);
export const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
