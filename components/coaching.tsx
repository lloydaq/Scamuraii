import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">{t.title}</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4 text-lg leading-relaxed">
        {picks.length > 0 && (
          <div className="rounded-lg border p-4">
            <p className="mb-2 text-sm font-semibold uppercase text-muted-foreground">{t.recapTitle}</p>
            <ul className="flex flex-col gap-2">
              {picks.map((p, i) => (
                <li key={i}>
                  <span className="mr-2 rounded-md bg-muted px-2 py-0.5 text-sm font-semibold">
                    {p.safe ? t.safe : t.risky}
                  </span>
                  {p.text}
                </li>
              ))}
            </ul>
            <p className="mt-3 font-medium">{endedSafely ? t.wellDone : t.tryAgain}</p>
          </div>
        )}
        <ol className="flex flex-col gap-4">
          {scenario.redFlags.map((f, i) => (
            <li key={i} className="rounded-lg border p-4">
              <p className="font-semibold">
                <span className="mb-1 block text-sm uppercase text-muted-foreground">{t.warning}</span>
                {f.flag}
              </p>
              <p className="mt-3">
                <span className="mb-1 block text-sm font-semibold uppercase text-muted-foreground">
                  {t.action}
                </span>
                {f.safeResponse}
              </p>
            </li>
          ))}
        </ol>
        <div className="rounded-lg bg-muted p-4 font-medium">
          <span className="mb-1 block text-sm uppercase text-muted-foreground">{t.reminderTitle}</span>
          {t.reminder}
        </div>
      </CardContent>
    </Card>
  );
}
