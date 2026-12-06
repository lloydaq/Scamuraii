"use client";

import { Phone, PhoneOff, ShieldCheck } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { createRingtone, type Ringtone } from "@/lib/ringtone";
import type { Language, ScamType } from "@/lib/scenario";

type Stage = "waiting" | "ringing" | "declined" | "missed";

// Fictional caller IDs only, matching the names the scenario writer is allowed to use.
const CALLER: Record<ScamType, Record<Language, { name: string; line: string }>> = {
  arrest: {
    en: { name: "Central Cyber Bureau", line: "Mobile · Delhi" },
    hi: { name: "Central Cyber Bureau", line: "मोबाइल · दिल्ली" },
    kn: { name: "Central Cyber Bureau", line: "ಮೊಬೈಲ್ · ದೆಹಲಿ" },
  },
  kyc: {
    en: { name: "SafeBank Demo", line: "Customer care" },
    hi: { name: "SafeBank Demo", line: "ग्राहक सेवा" },
    kn: { name: "SafeBank Demo", line: "ಗ್ರಾಹಕ ಸೇವೆ" },
  },
  parcel: {
    en: { name: "QuickParcel Demo", line: "Delivery desk" },
    hi: { name: "QuickParcel Demo", line: "डिलीवरी डेस्क" },
    kn: { name: "QuickParcel Demo", line: "ಡೆಲಿವರಿ ಡೆಸ್ಕ್" },
  },
  relative: {
    en: { name: "Unknown number", line: "Mobile" },
    hi: { name: "अज्ञात नंबर", line: "मोबाइल" },
    kn: { name: "ಅಪರಿಚಿತ ಸಂಖ್ಯೆ", line: "ಮೊಬೈಲ್" },
  },
};

const TEXT: Record<
  Language,
  {
    tag: string;
    waiting: string;
    waitingHint: string;
    incoming: string;
    accept: string;
    decline: string;
    declinedTitle: string;
    declinedBody: string;
    missedTitle: string;
    missedBody: string;
    ringAgain: string;
    back: string;
  }
> = {
  en: {
    tag: "Practice call · Scamuraii",
    waiting: "Your phone will ring in a moment",
    waitingHint: "Answer it the way you would answer a real call.",
    incoming: "Incoming call…",
    accept: "Answer",
    decline: "Decline",
    declinedTitle: "You declined the call",
    declinedBody: "Not answering unknown callers is a safe habit. Want to practise what to say if you do pick up?",
    missedTitle: "Missed call",
    missedBody: "Nobody answered. You can ring again whenever you are ready.",
    ringAgain: "Ring again and answer",
    back: "Back",
  },
  hi: {
    tag: "अभ्यास कॉल · Scamuraii",
    waiting: "आपका फ़ोन थोड़ी देर में बजेगा",
    waitingHint: "इसका जवाब वैसे ही दें जैसे आप असली कॉल का देते हैं।",
    incoming: "कॉल आ रही है…",
    accept: "उठाएँ",
    decline: "काटें",
    declinedTitle: "आपने कॉल काट दी",
    declinedBody: "अनजान नंबर का फ़ोन न उठाना एक सुरक्षित आदत है। क्या आप अभ्यास करना चाहेंगे कि फ़ोन उठाने पर क्या कहें?",
    missedTitle: "मिस्ड कॉल",
    missedBody: "किसी ने जवाब नहीं दिया। जब आप तैयार हों, फिर से बजा सकते हैं।",
    ringAgain: "फिर से बजाएँ और उठाएँ",
    back: "वापस",
  },
  kn: {
    tag: "ಅಭ್ಯಾಸದ ಕರೆ · Scamuraii",
    waiting: "ನಿಮ್ಮ ಫೋನ್ ಸ್ವಲ್ಪ ಹೊತ್ತಿನಲ್ಲಿ ರಿಂಗ್ ಆಗುತ್ತದೆ",
    waitingHint: "ನಿಜವಾದ ಕರೆಗೆ ಉತ್ತರಿಸುವಂತೆಯೇ ಇದಕ್ಕೂ ಉತ್ತರಿಸಿ.",
    incoming: "ಕರೆ ಬರುತ್ತಿದೆ…",
    accept: "ಸ್ವೀಕರಿಸಿ",
    decline: "ತಿರಸ್ಕರಿಸಿ",
    declinedTitle: "ನೀವು ಕರೆಯನ್ನು ತಿರಸ್ಕರಿಸಿದಿರಿ",
    declinedBody: "ಅಪರಿಚಿತ ಕರೆಗಳಿಗೆ ಉತ್ತರಿಸದಿರುವುದು ಸುರಕ್ಷಿತ ಅಭ್ಯಾಸ. ಕರೆ ಸ್ವೀಕರಿಸಿದರೆ ಏನು ಹೇಳಬೇಕು ಎಂದು ಅಭ್ಯಾಸ ಮಾಡಲು ಬಯಸುವಿರಾ?",
    missedTitle: "ತಪ್ಪಿದ ಕರೆ",
    missedBody: "ಯಾರೂ ಉತ್ತರಿಸಲಿಲ್ಲ. ನೀವು ಸಿದ್ಧರಾದಾಗ ಮತ್ತೆ ರಿಂಗ್ ಮಾಡಬಹುದು.",
    ringAgain: "ಮತ್ತೆ ರಿಂಗ್ ಮಾಡಿ ಮತ್ತು ಸ್ವೀಕರಿಸಿ",
    back: "ಹಿಂದೆ",
  },
};

const WAIT_MS = 1000; // a short "about to ring" moment, then it rings
const RING_FOR_MS = 30000;

type Props = {
  scamType: ScamType;
  language: Language;
  /** Created in the click that opened this screen, so the browser lets it play sound. */
  ringtone: Ringtone;
  onAnswer: () => void;
  onClose: () => void;
};

/** A full-screen phone ringing screen shown before a parent's practice call. */
export function IncomingCall({ scamType, language, ringtone: firstRingtone, onAnswer, onClose }: Props) {
  const t = TEXT[language];
  const caller = CALLER[scamType][language];
  const [stage, setStage] = useState<Stage>("waiting");
  const ringRef = useRef<Ringtone>(firstRingtone);
  const answerRef = useRef<HTMLButtonElement>(null);

  // waiting → ringing after a short pause; ringing → missed if nobody answers.
  useEffect(() => {
    if (stage === "waiting") {
      const id = setTimeout(() => setStage("ringing"), WAIT_MS);
      return () => clearTimeout(id);
    }
    if (stage === "ringing") {
      ringRef.current.start();
      answerRef.current?.focus();
      const id = setTimeout(() => setStage("missed"), RING_FOR_MS);
      return () => {
        clearTimeout(id);
        ringRef.current.stop();
      };
    }
  }, [stage]);

  function ringAgain() {
    ringRef.current = createRingtone(); // new one inside this click so sound is allowed again
    setStage("waiting");
  }

  function close() {
    ringRef.current.stop(); // also frees the audio if the call never got to ring
    onClose();
  }

  const ended = stage === "declined" || stage === "missed";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="incoming-title"
      lang={language}
      className="fixed inset-0 z-50 flex flex-col items-center justify-between bg-gradient-to-b from-[#1c2232] via-[#171c2a] to-[#10131c] px-6 pb-12 pt-6 text-[#e8e4d8]"
    >
      <p className="flex items-center gap-2 rounded-full border border-[#e8e4d8]/20 px-4 py-1.5 text-base text-[#e8e4d8]/80">
        <ShieldCheck aria-hidden="true" className="size-4 text-[#86bfa3]" />
        {t.tag}
      </p>

      <div className="flex flex-col items-center gap-6 text-center">
        {stage === "waiting" ? (
          <>
            <Phone aria-hidden="true" className="size-14 text-[#e8e4d8]/50" />
            <h1 id="incoming-title" className="max-w-[20ch] text-3xl font-semibold text-[#e8e4d8]">
              {t.waiting}
            </h1>
            <p className="max-w-[32ch] text-lg text-[#e8e4d8]/70">{t.waitingHint}</p>
          </>
        ) : ended ? (
          <>
            <PhoneOff aria-hidden="true" className="size-14 text-[#e0907f]" />
            <h1 id="incoming-title" className="text-3xl font-semibold text-[#e8e4d8]">
              {stage === "declined" ? t.declinedTitle : t.missedTitle}
            </h1>
            <p className="max-w-[34ch] text-lg text-[#e8e4d8]/75">
              {stage === "declined" ? t.declinedBody : t.missedBody}
            </p>
          </>
        ) : (
          <>
            <div className="relative flex size-40 items-center justify-center">
              <span aria-hidden="true" className="call-ripple absolute inset-0 rounded-full border-2 border-[#a9b8ea]/40" />
              <span
                aria-hidden="true"
                className="call-ripple absolute inset-0 rounded-full border-2 border-[#a9b8ea]/40 [animation-delay:0.9s]"
              />
              <span className="flex size-32 items-center justify-center rounded-full bg-[#2e3f72] font-heading text-5xl font-semibold text-[#e8e4d8]">
                {caller.name.charAt(0)}
              </span>
            </div>
            <div>
              <p role="status" className="text-lg text-[#e8e4d8]/70">
                {t.incoming}
              </p>
              <h1 id="incoming-title" className="mt-1 text-4xl font-semibold text-[#e8e4d8]">
                {caller.name}
              </h1>
              <p className="mt-1 text-lg text-[#e8e4d8]/60">{caller.line}</p>
            </div>
          </>
        )}
      </div>

      {stage === "ringing" && (
        <div className="flex w-full max-w-sm items-start justify-between px-4">
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => setStage("declined")}
              aria-label={t.decline}
              className="flex size-20 items-center justify-center rounded-full bg-[#9c3f37] text-[#fafbfa] shadow-lg transition-transform focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-[#e8e4d8] active:scale-95"
            >
              <PhoneOff aria-hidden="true" className="size-9" />
            </button>
            <span className="text-lg">{t.decline}</span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <button
              ref={answerRef}
              type="button"
              onClick={onAnswer}
              aria-label={t.accept}
              className="call-wiggle flex size-20 items-center justify-center rounded-full bg-[#2f6b55] text-[#fafbfa] shadow-lg transition-transform focus-visible:outline-4 focus-visible:outline-offset-4 focus-visible:outline-[#e8e4d8] active:scale-95"
            >
              <Phone aria-hidden="true" className="size-9" />
            </button>
            <span className="text-lg">{t.accept}</span>
          </div>
        </div>
      )}

      {stage === "waiting" && (
        <button type="button" onClick={close} className="h-14 rounded-xl px-6 text-lg text-[#e8e4d8]/80 underline-offset-4 hover:underline">
          {t.back}
        </button>
      )}

      {ended && (
        <div className="flex w-full max-w-sm flex-col gap-3">
          <button
            type="button"
            onClick={ringAgain}
            className="h-14 rounded-xl bg-[#2f6b55] text-lg font-semibold text-[#fafbfa] focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[#e8e4d8]"
          >
            {t.ringAgain}
          </button>
          <button
            type="button"
            onClick={close}
            className="h-14 rounded-xl border border-[#e8e4d8]/30 text-lg focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-[#e8e4d8]"
          >
            {t.back}
          </button>
        </div>
      )}
    </div>
  );
}
