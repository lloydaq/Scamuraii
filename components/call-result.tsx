"use client";

import { useEffect, useState } from "react";
import { Check, ShieldCheck } from "lucide-react";
import type { Language } from "@/lib/scenario";

type Result = {
  done: boolean;
  endedSafely: boolean | null;
  score: number | null;
  slips: number;
  elderTips: string[] | null;
  reportReady: boolean;
};

const TEXT: Record<
  Language,
  { saving: string; safe: string; learn: string; slips: (n: number) => string; remember: string; family: string; tips: string[] }
> = {
  en: {
    saving: "Saving your call…",
    safe: "Well done! You handled the call safely.",
    learn: "Good practice. Here is what to remember next time.",
    slips: (n) => (n === 1 ? "The caller got you to agree to 1 thing." : `The caller got you to agree to ${n} things.`),
    remember: "Remember",
    family: "Your family can see how it went.",
    tips: [
      "Never share an OTP, PIN or bank details on a call.",
      "Hang up and call the official number yourself.",
      "Tell a family member before you do anything.",
    ],
  },
  hi: {
    saving: "आपकी कॉल सेव हो रही है…",
    safe: "बहुत अच्छा! आपने कॉल को सुरक्षित तरीके से संभाला।",
    learn: "अच्छा अभ्यास। अगली बार के लिए यह याद रखें।",
    slips: (n) => `कॉल करने वाले ने आपसे ${n} बात मनवाई।`,
    remember: "याद रखें",
    family: "आपका परिवार देख सकता है कि कॉल कैसी रही।",
    tips: [
      "कॉल पर कभी भी OTP, PIN या बैंक की जानकारी न दें।",
      "फ़ोन काटें और आधिकारिक नंबर पर खुद कॉल करें।",
      "कुछ भी करने से पहले परिवार के किसी सदस्य को बताएँ।",
    ],
  },
  kn: {
    saving: "ನಿಮ್ಮ ಕರೆಯನ್ನು ಉಳಿಸಲಾಗುತ್ತಿದೆ…",
    safe: "ಚೆನ್ನಾಗಿ ಮಾಡಿದಿರಿ! ನೀವು ಕರೆಯನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ನಿಭಾಯಿಸಿದಿರಿ.",
    learn: "ಒಳ್ಳೆಯ ಅಭ್ಯಾಸ. ಮುಂದಿನ ಬಾರಿಗೆ ಇದನ್ನು ನೆನಪಿಡಿ.",
    slips: (n) => `ಕರೆ ಮಾಡಿದವರು ನಿಮ್ಮಿಂದ ${n} ವಿಷಯಕ್ಕೆ ಒಪ್ಪಿಗೆ ಪಡೆದರು.`,
    remember: "ನೆನಪಿಡಿ",
    family: "ಕರೆ ಹೇಗಿತ್ತು ಎಂದು ನಿಮ್ಮ ಕುಟುಂಬದವರು ನೋಡಬಹುದು.",
    tips: [
      "ಕರೆಯಲ್ಲಿ ಎಂದಿಗೂ OTP, PIN ಅಥವಾ ಬ್ಯಾಂಕ್ ವಿವರಗಳನ್ನು ಹೇಳಬೇಡಿ.",
      "ಕರೆ ಕಟ್ ಮಾಡಿ, ಅಧಿಕೃತ ಸಂಖ್ಯೆಗೆ ನೀವೇ ಕರೆ ಮಾಡಿ.",
      "ಏನಾದರೂ ಮಾಡುವ ಮೊದಲು ಕುಟುಂಬದವರಿಗೆ ತಿಳಿಸಿ.",
    ],
  },
};

const POLL_MS = 2000;
const TIPS_WAIT_MS = 15000; // after this, show the standard tips rather than keep the parent waiting

/** The end of a practice call: how it went and what to remember, in the parent's language. */
export function CallResult({ invite, drillId, language }: { invite: string; drillId: string; language: Language }) {
  const t = TEXT[language] ?? TEXT.en;
  const [result, setResult] = useState<Result | null>(null);
  const [waitedLong, setWaitedLong] = useState(false);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const started = Date.now();
    async function poll() {
      try {
        const res = await fetch(`/api/drill/result?invite=${invite}&drillId=${drillId}`, { cache: "no-store" });
        if (res.ok) {
          const r: Result = await res.json();
          if (stopped) return;
          setResult(r);
          if (r.reportReady) return; // everything is in: stop asking
        }
      } catch {
        // try again on the next tick
      }
      if (Date.now() - started > TIPS_WAIT_MS) setWaitedLong(true);
      if (Date.now() - started < 60000 && !stopped) timer = setTimeout(poll, POLL_MS);
    }
    timer = setTimeout(poll, 500);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [invite, drillId]);

  if (!result?.done) return <p className="text-center text-white/80">{t.saving}</p>;

  const tips = result.elderTips?.length ? result.elderTips : waitedLong ? t.tips : null;
  return (
    <div lang={language} className="flex flex-col gap-4 text-left">
      <div className="flex items-start gap-3 rounded-2xl bg-white/10 px-4 py-4">
        <ShieldCheck aria-hidden="true" className={`mt-1 size-7 shrink-0 ${result.endedSafely ? "text-[#86bfa3]" : "text-[#e0b37f]"}`} />
        <div>
          <p className="text-xl font-semibold text-white">{result.endedSafely ? t.safe : t.learn}</p>
          {result.slips > 0 && <p className="mt-1 text-white/80">{t.slips(result.slips)}</p>}
        </div>
      </div>
      {tips ? (
        <div className="rounded-2xl bg-white/5 px-4 py-4">
          <p className="mb-2 font-semibold text-white">{t.remember}</p>
          <ul className="flex flex-col gap-2">
            {tips.map((tip, i) => (
              <li key={i} className="flex gap-2 text-white/90">
                <Check aria-hidden="true" className="mt-1 size-5 shrink-0 text-[#86bfa3]" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="text-center text-white/70">…</p>
      )}
      <p className="text-center text-base text-white/70">{t.family}</p>
    </div>
  );
}
