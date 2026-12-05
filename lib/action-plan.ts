import type { Language, Tactic } from "./scenario";

// Concrete "what to do" steps. The targeted step for each pressure tactic is shown only when that tactic
// actually worked on the person, so the plan follows the analysis rather than being generic.

const TARGETED: Record<Tactic, Record<Language, string>> = {
  authority: {
    en: "Real police, courts, banks and couriers never give orders over an unexpected call. Say \"I will call the official number myself\" and hang up.",
    hi: "असली पुलिस, अदालत, बैंक या कूरियर अचानक आए फ़ोन पर आदेश नहीं देते। \"मैं आधिकारिक नंबर पर खुद कॉल करूँगा/करूँगी\" कहकर फ़ोन काट दें।",
    kn: "ನಿಜವಾದ ಪೊಲೀಸ್, ನ್ಯಾಯಾಲಯ, ಬ್ಯಾಂಕ್ ಅಥವಾ ಕೊರಿಯರ್‌ನವರು ಅನಿರೀಕ್ಷಿತ ಕರೆಯಲ್ಲಿ ಆದೇಶ ನೀಡುವುದಿಲ್ಲ. \"ನಾನೇ ಅಧಿಕೃತ ಸಂಖ್ಯೆಗೆ ಕರೆ ಮಾಡುತ್ತೇನೆ\" ಎಂದು ಹೇಳಿ ಕರೆ ಕಟ್ ಮಾಡಿ.",
  },
  fear: {
    en: "Threats of arrest or a blocked account are meant to frighten you. Stay calm, hang up, and ask a family member before doing anything.",
    hi: "गिरफ़्तारी या खाता बंद होने की धमकी डराने के लिए होती है। शांत रहें, फ़ोन काटें और कुछ भी करने से पहले परिवार के किसी सदस्य से पूछें।",
    kn: "ಬಂಧನ ಅಥವಾ ಖಾತೆ ನಿರ್ಬಂಧದ ಬೆದರಿಕೆ ಹೆದರಿಸಲು ಮಾತ್ರ. ಶಾಂತವಾಗಿರಿ, ಕರೆ ಕಟ್ ಮಾಡಿ, ಏನಾದರೂ ಮಾಡುವ ಮೊದಲು ಕುಟುಂಬದವರನ್ನು ಕೇಳಿ.",
  },
  secrecy: {
    en: "Anyone who says \"tell no one\" is a scammer. Tell a family member straight away.",
    hi: "जो कहे \"किसी को मत बताना\", वह ठग है। तुरंत परिवार के किसी सदस्य को बताएँ।",
    kn: "\"ಯಾರಿಗೂ ಹೇಳಬೇಡಿ\" ಎನ್ನುವವರು ವಂಚಕರು. ತಕ್ಷಣ ಕುಟುಂಬದ ಯಾರಿಗಾದರೂ ತಿಳಿಸಿ.",
  },
  urgency: {
    en: "\"Do it now\" is a trick to stop you thinking. Never decide during a call. Hang up and call back later.",
    hi: "\"अभी करो\" कहना आपको सोचने से रोकने की चाल है। कॉल के दौरान कभी फ़ैसला न लें। फ़ोन काटें और बाद में खुद कॉल करें।",
    kn: "\"ಈಗಲೇ ಮಾಡಿ\" ಎನ್ನುವುದು ನಿಮ್ಮನ್ನು ಯೋಚಿಸಲು ಬಿಡದ ತಂತ್ರ. ಕರೆಯ ಸಮಯದಲ್ಲಿ ಎಂದಿಗೂ ನಿರ್ಧಾರ ಮಾಡಬೇಡಿ. ಕರೆ ಕಟ್ ಮಾಡಿ, ನಂತರ ನೀವೇ ಕರೆ ಮಾಡಿ.",
  },
  payment: {
    en: "No genuine authority collects money by phone to \"verify\" or \"release\" anything. Never transfer money during a call.",
    hi: "कोई असली अधिकारी \"जाँच\" या \"रिहाई\" के लिए फ़ोन पर पैसे नहीं माँगता। कॉल के दौरान कभी पैसे न भेजें।",
    kn: "ನಿಜವಾದ ಅಧಿಕಾರಿಗಳು \"ಪರಿಶೀಲನೆ\" ಅಥವಾ \"ಬಿಡುಗಡೆ\"ಗಾಗಿ ಫೋನ್‌ನಲ್ಲಿ ಹಣ ಕೇಳುವುದಿಲ್ಲ. ಕರೆಯ ಸಮಯದಲ್ಲಿ ಎಂದಿಗೂ ಹಣ ಕಳುಹಿಸಬೇಡಿ.",
  },
  link: {
    en: "Never open a link or install an app because a caller or message asked. Open your bank's own app yourself.",
    hi: "किसी कॉल करने वाले के कहने पर कोई लिंक न खोलें और कोई ऐप इंस्टॉल न करें। अपने बैंक का ऐप खुद खोलें।",
    kn: "ಕರೆ ಮಾಡಿದವರು ಹೇಳಿದರೆಂದು ಯಾವುದೇ ಲಿಂಕ್ ತೆರೆಯಬೇಡಿ, ಆ್ಯಪ್ ಇನ್‌ಸ್ಟಾಲ್ ಮಾಡಬೇಡಿ. ನಿಮ್ಮ ಬ್ಯಾಂಕ್‌ನ ಆ್ಯಪ್ ಅನ್ನು ನೀವೇ ತೆರೆಯಿರಿ.",
  },
};

// The same four steps help against every scam, so they always appear.
const GENERAL: Record<Language, string[]> = {
  en: [
    "Hang up the moment someone asks for money, an OTP or PIN, or says \"tell no one\".",
    "Call the official number yourself, from your card or your bank's own website. Never use a number the caller gave you.",
    "Tell a family member before you act on any call, and agree on a family code word with them.",
    "If you already shared something or paid, call 1930 (the national cyber crime helpline) at once, tell your bank, and report at cybercrime.gov.in.",
  ],
  hi: [
    "जैसे ही कोई पैसे, OTP या PIN माँगे, या कहे \"किसी को मत बताना\", फ़ोन काट दें।",
    "आधिकारिक नंबर पर खुद कॉल करें, जो आपके कार्ड या बैंक की अपनी वेबसाइट पर हो। कॉल करने वाले का दिया नंबर कभी इस्तेमाल न करें।",
    "किसी भी कॉल पर कुछ करने से पहले परिवार के किसी सदस्य को बताएँ, और उनके साथ एक पारिवारिक कोड शब्द तय करें।",
    "अगर आपने कुछ बता दिया या पैसे भेज दिए, तो तुरंत 1930 (राष्ट्रीय साइबर अपराध हेल्पलाइन) पर कॉल करें, अपने बैंक को बताएँ और cybercrime.gov.in पर शिकायत करें।",
  ],
  kn: [
    "ಯಾರಾದರೂ ಹಣ, OTP ಅಥವಾ PIN ಕೇಳಿದ ಕೂಡಲೇ, ಅಥವಾ \"ಯಾರಿಗೂ ಹೇಳಬೇಡಿ\" ಎಂದ ಕೂಡಲೇ ಕರೆ ಕಟ್ ಮಾಡಿ.",
    "ನಿಮ್ಮ ಕಾರ್ಡ್ ಅಥವಾ ಬ್ಯಾಂಕ್‌ನ ಸ್ವಂತ ವೆಬ್‌ಸೈಟ್‌ನಲ್ಲಿರುವ ಅಧಿಕೃತ ಸಂಖ್ಯೆಗೆ ನೀವೇ ಕರೆ ಮಾಡಿ. ಕರೆ ಮಾಡಿದವರು ಕೊಟ್ಟ ಸಂಖ್ಯೆಯನ್ನು ಎಂದಿಗೂ ಬಳಸಬೇಡಿ.",
    "ಯಾವುದೇ ಕರೆಯ ಮೇಲೆ ಕ್ರಮ ತೆಗೆದುಕೊಳ್ಳುವ ಮೊದಲು ಕುಟುಂಬದವರಿಗೆ ತಿಳಿಸಿ, ಮತ್ತು ಅವರೊಂದಿಗೆ ಒಂದು ಕುಟುಂಬದ ಕೋಡ್ ಪದವನ್ನು ನಿಗದಿಪಡಿಸಿ.",
    "ನೀವು ಈಗಾಗಲೇ ಏನಾದರೂ ಹಂಚಿಕೊಂಡಿದ್ದರೆ ಅಥವಾ ಹಣ ಕಳುಹಿಸಿದ್ದರೆ, ತಕ್ಷಣ 1930 (ರಾಷ್ಟ್ರೀಯ ಸೈಬರ್ ಅಪರಾಧ ಸಹಾಯವಾಣಿ) ಗೆ ಕರೆ ಮಾಡಿ, ನಿಮ್ಮ ಬ್ಯಾಂಕ್‌ಗೆ ತಿಳಿಸಿ ಮತ್ತು cybercrime.gov.in ನಲ್ಲಿ ದೂರು ನೀಡಿ.",
  ],
};

/**
 * Steps to avoid being scammed. `tactics` are the pressure tactics that worked on the person, most
 * important first; at most three targeted steps are returned so the list stays short enough to act on.
 */
export function actionPlan(tactics: Tactic[], language: Language): { targeted: string[]; general: string[] } {
  const unique = [...new Set(tactics)].slice(0, 3);
  return { targeted: unique.map((t) => TARGETED[t][language]), general: GENERAL[language] };
}
