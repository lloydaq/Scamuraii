import { Check, ShieldAlert, TriangleAlert } from "lucide-react";
import { actionPlan } from "@/lib/action-plan";
import type { Language, Scenario } from "@/lib/scenario";

export type DrillPick = { text: string; safe: boolean };

const TEXT: Record<
  Language,
  {
    title: string;
    recapTitle: string;
    safe: string;
    risky: string;
    wellDone: string;
    tryAgain: string;
    warning: string;
    action: string;
    reminderTitle: string;
    reminder: string;
    planTitle: string;
    planFromAnswers: string;
    planAlways: string;
  }
> = {
  en: {
    title: "What to notice and what to do",
    recapTitle: "Your answers",
    safe: "Safe choice",
    risky: "Risky choice",
    wellDone: "Well done. You ended the call safely.",
    tryAgain: "The caller kept pressing. A real scammer will do the same. Next time, hang up and call the official number yourself.",
    warning: "Warning sign",
    action: "What to do",
    reminderTitle: "Always remember",
    reminder:
      "Never share your OTP, PIN, card number or password with anyone who calls you, even if they say they are from your bank. Real banks never ask for these.",
    planTitle: "Your steps to avoid being scammed",
    planFromAnswers: "Based on your answers",
    planAlways: "Always do these",
  },
  hi: {
    title: "क्या देखें और क्या करें",
    recapTitle: "आपके जवाब",
    safe: "सुरक्षित जवाब",
    risky: "जोखिम भरा जवाब",
    wellDone: "बहुत अच्छा। आपने कॉल सुरक्षित तरीके से खत्म की।",
    tryAgain: "कॉल करने वाला दबाव बनाता रहा। असली ठग भी ऐसा ही करते हैं। अगली बार फ़ोन काट दें और आधिकारिक नंबर पर खुद कॉल करें।",
    warning: "चेतावनी का संकेत",
    action: "क्या करें",
    reminderTitle: "हमेशा याद रखें",
    reminder:
      "कॉल करने वाले किसी भी व्यक्ति को अपना OTP, PIN, कार्ड नंबर या पासवर्ड कभी न बताएँ, भले ही वह खुद को आपके बैंक का बताए। असली बैंक ये कभी नहीं माँगते।",
    planTitle: "ठगी से बचने के लिए आपके कदम",
    planFromAnswers: "आपके जवाबों के आधार पर",
    planAlways: "हमेशा करें",
  },
  kn: {
    title: "ಏನನ್ನು ಗಮನಿಸಬೇಕು ಮತ್ತು ಏನು ಮಾಡಬೇಕು",
    recapTitle: "ನಿಮ್ಮ ಉತ್ತರಗಳು",
    safe: "ಸುರಕ್ಷಿತ ಆಯ್ಕೆ",
    risky: "ಅಪಾಯಕಾರಿ ಆಯ್ಕೆ",
    wellDone: "ಚೆನ್ನಾಗಿ ಮಾಡಿದಿರಿ. ನೀವು ಕರೆಯನ್ನು ಸುರಕ್ಷಿತವಾಗಿ ಮುಗಿಸಿದಿರಿ.",
    tryAgain: "ಕರೆ ಮಾಡಿದವರು ಒತ್ತಡ ಹಾಕುತ್ತಲೇ ಇದ್ದರು. ನಿಜವಾದ ವಂಚಕರೂ ಹೀಗೆಯೇ ಮಾಡುತ್ತಾರೆ. ಮುಂದಿನ ಬಾರಿ ಕರೆ ಕಟ್ ಮಾಡಿ, ಅಧಿಕೃತ ಸಂಖ್ಯೆಗೆ ನೀವೇ ಕರೆ ಮಾಡಿ.",
    warning: "ಎಚ್ಚರಿಕೆಯ ಸೂಚನೆ",
    action: "ಏನು ಮಾಡಬೇಕು",
    reminderTitle: "ಯಾವಾಗಲೂ ನೆನಪಿಡಿ",
    reminder:
      "ಕರೆ ಮಾಡುವ ಯಾರಿಗೂ ನಿಮ್ಮ OTP, PIN, ಕಾರ್ಡ್ ಸಂಖ್ಯೆ ಅಥವಾ ಪಾಸ್‌ವರ್ಡ್ ಎಂದಿಗೂ ಹೇಳಬೇಡಿ, ಅವರು ನಿಮ್ಮ ಬ್ಯಾಂಕ್‌ನವರು ಎಂದು ಹೇಳಿದರೂ ಸಹ. ನಿಜವಾದ ಬ್ಯಾಂಕ್‌ಗಳು ಇವುಗಳನ್ನು ಎಂದಿಗೂ ಕೇಳುವುದಿಲ್ಲ.",
    planTitle: "ವಂಚನೆಯಿಂದ ಪಾರಾಗಲು ನಿಮ್ಮ ಹೆಜ್ಜೆಗಳು",
    planFromAnswers: "ನಿಮ್ಮ ಉತ್ತರಗಳ ಆಧಾರದ ಮೇಲೆ",
    planAlways: "ಯಾವಾಗಲೂ ಮಾಡಿ",
  },
};

export function Coaching({
  scenario,
  language,
  picks,
}: {
  scenario: Scenario;
  language: Language;
  picks: DrillPick[];
}) {
  const t = TEXT[language];
  const endedSafely = picks.some((p) => p.safe);
  // Each reply lines up with the caller step it answered, so a risky reply names the tactic that worked.
  const plan = actionPlan(
    picks.flatMap((p, i) => (!p.safe && scenario.steps[i] ? [scenario.steps[i].tactic] : [])),
    language,
  );
  return (
    <section lang={language} aria-labelledby="coaching-title" className="flex flex-col gap-8">
      <h2 id="coaching-title" className="text-3xl font-semibold text-primary">
        {t.title}
      </h2>

      {picks.length > 0 && (
        <div className="flex flex-col gap-3">
          <h3 className="text-xl font-semibold">{t.recapTitle}</h3>
          <ul className="flex flex-col gap-2">
            {picks.map((p, i) => (
              <li key={i} className="flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3">
                {p.safe ? (
                  <Check aria-hidden="true" className="mt-1 size-5 shrink-0 text-safe" />
                ) : (
                  <TriangleAlert aria-hidden="true" className="mt-1 size-5 shrink-0 text-risk" />
                )}
                <div>
                  <p className={p.safe ? "font-semibold text-safe" : "font-semibold text-risk"}>
                    {p.safe ? t.safe : t.risky}
                  </p>
                  <p>{p.text}</p>
                </div>
              </li>
            ))}
          </ul>
          <p className={endedSafely ? "font-medium text-safe" : "font-medium"}>
            {endedSafely ? t.wellDone : t.tryAgain}
          </p>
        </div>
      )}

      <ol className="flex flex-col divide-y divide-border border-y border-border">
        {scenario.redFlags.map((f, i) => (
          <li key={i} className="grid gap-3 py-5">
            <div className="flex items-start gap-3">
              <TriangleAlert aria-hidden="true" className="mt-1 size-5 shrink-0 text-risk" />
              <div>
                <p className="text-base text-muted-foreground">{t.warning}</p>
                <p className="font-semibold">{f.flag}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Check aria-hidden="true" className="mt-1 size-5 shrink-0 text-safe" />
              <div>
                <p className="text-base text-muted-foreground">{t.action}</p>
                <p>{f.safeResponse}</p>
              </div>
            </div>
          </li>
        ))}
      </ol>

      <div className="flex flex-col gap-4 rounded-2xl border border-safe/50 bg-card p-5">
        <h3 className="font-heading text-2xl font-semibold text-primary">{t.planTitle}</h3>
        {plan.targeted.length > 0 && (
          <div>
            <p className="font-semibold text-risk">{t.planFromAnswers}</p>
            <ol className="mt-2 list-decimal space-y-2 pl-6">
              {plan.targeted.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ol>
          </div>
        )}
        <div>
          <p className="font-semibold text-safe">{t.planAlways}</p>
          <ol className="mt-2 list-decimal space-y-2 pl-6">
            {plan.general.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ol>
        </div>
      </div>

      <div className="flex items-start gap-3 rounded-xl border-l-4 border-safe bg-card px-4 py-4">
        <ShieldAlert aria-hidden="true" className="mt-1 size-6 shrink-0 text-safe" />
        <div>
          <p className="font-heading text-lg font-semibold">{t.reminderTitle}</p>
          <p>{t.reminder}</p>
        </div>
      </div>
    </section>
  );
}
