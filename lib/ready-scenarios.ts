// Ready-made practice calls, used when the AI service cannot write a fresh script (for example when its key
// has run out), so the public tap-to-reply drill still works. English only for now; they follow the same
// safety rules as generated scripts: fictional organisations, an unnamed caller, and no request for any code,
// PIN, password or ID number.
import { DISCLOSURE, type ScamType, type Scenario } from "./scenario";

type Ready = Omit<Scenario, "disclosure">;

const READY: Record<ScamType, Ready> = {
  kyc: {
    title: "Your SafeBank Demo account will be blocked today",
    steps: [
      {
        caller:
          "Hello, this is the KYC desk of SafeBank Demo. Your account KYC has expired, and your account will be blocked at 6 PM today unless you verify it now.",
        tactic: "urgency",
        choices: [
          { text: "Oh no. What do I need to do?", safe: false, reaction: "Don't worry, it takes two minutes. I will send you a link by SMS right now." },
          { text: "I will call my bank on the number on my passbook.", safe: true, reaction: "If the account is blocked, it is your responsibility. Fine, do what you want." },
          { text: "I am hanging up now.", safe: true, reaction: "Hello? Hello? You will lose access to your money!" },
        ],
      },
      {
        caller: "I have sent you a link. Open it and fill in the verification form, and your account stays active.",
        tactic: "link",
        choices: [
          { text: "Okay, I am opening the link.", safe: false, reaction: "Good. Now do not cut the call, and do not tell anyone at the branch, it will delay the process." },
          { text: "Banks never ask me to verify through a link. I will not open it.", safe: true, reaction: "This is the official process. Your account will be blocked, remember that." },
          { text: "Let me ask my son first.", safe: true, reaction: "There is no time for that. Fine, but the block cannot be reversed." },
        ],
      },
      {
        caller: "To finish, a fee of 10 rupees must be paid on that page. Pay it in the next five minutes, or the block starts.",
        tactic: "payment",
        choices: [
          { text: "It is only 10 rupees, I will pay.", safe: false, reaction: "Thank you. Keep the phone near you, our team will call again to complete it." },
          { text: "No. I am ending this call and visiting my branch.", safe: true, reaction: "Visiting the branch will not help you today. Goodbye." },
          { text: "I will check with the bank's official helpline first.", safe: true, reaction: "The helpline will only say the same thing. Your choice." },
        ],
      },
    ],
    redFlags: [
      { flag: "A deadline today, with a threat to block your account.", safeResponse: "Hang up. Real banks give written notice; call the number on your passbook or card.", tactic: "urgency" },
      { flag: "A link sent by SMS to 'verify' your account.", safeResponse: "Never open such links. Do KYC only at the branch or in the bank's own app.", tactic: "link" },
      { flag: "Asked not to tell the branch.", safeResponse: "Secrecy is a warning sign. Tell your family and the bank.", tactic: "secrecy" },
      { flag: "A small fee to keep the account active.", safeResponse: "Do not pay. Hang up and check with the bank on a number you find yourself.", tactic: "payment" },
    ],
  },
  parcel: {
    title: "A parcel held until a small fee is paid",
    steps: [
      {
        caller:
          "Hello, I am calling from QuickParcel Demo. A parcel in your name is held at our warehouse because the address is incomplete.",
        tactic: "authority",
        choices: [
          { text: "A parcel? I did not order anything, but tell me more.", safe: false, reaction: "It may be a gift from a relative. We only need to update the address and collect a small fee." },
          { text: "I am not expecting any parcel. Goodbye.", safe: true, reaction: "Then it will be returned and you may be charged. Okay, goodbye." },
          { text: "I will check on the courier's official website myself.", safe: true, reaction: "The website will not show it. Fine, as you wish." },
        ],
      },
      {
        caller: "To release it, a redelivery fee of 25 rupees must be paid today. I will send you a payment link now.",
        tactic: "payment",
        choices: [
          { text: "Okay, send the link.", safe: false, reaction: "Sent. Please hurry, the parcel will be destroyed tonight if unpaid." },
          { text: "Couriers do not call me for fees. I will not pay.", safe: true, reaction: "Then the parcel is gone. Your loss." },
          { text: "I am hanging up.", safe: true, reaction: "Wait, wait, the fee is very small..." },
        ],
      },
      {
        caller: "The payment page is not opening for you? Install our delivery app from the link I send, it will be quicker.",
        tactic: "link",
        choices: [
          { text: "Okay, I will install it.", safe: false, reaction: "Good. Give it all the permissions it asks for, then I will guide you." },
          { text: "No. I never install apps a caller asks for.", safe: true, reaction: "It is a safe app, but okay. Goodbye." },
          { text: "I will ask my grandson to look at this first.", safe: true, reaction: "There is no need to involve anyone. Fine." },
        ],
      },
    ],
    redFlags: [
      { flag: "A parcel you never ordered.", safeResponse: "Hang up. Check any real order on the seller's or courier's own website.", tactic: "authority" },
      { flag: "A small fee by payment link.", safeResponse: "Never pay a fee through a link sent by a caller.", tactic: "payment" },
      { flag: "Asked to install an app.", safeResponse: "Never install an app a caller asks for; it can control your phone.", tactic: "link" },
    ],
  },
  relative: {
    title: "A stranger says your grandson is in trouble",
    steps: [
      {
        caller: "Hello, I am calling from City Care Hospital Demo. It is about your grandson. What is his name?",
        tactic: "fear",
        choices: [
          { text: "Is he okay? Please tell me what happened.", safe: false, reaction: "He had a road accident and needs surgery now. The hospital needs a deposit before we start." },
          { text: "I will call my grandson and his parents myself right now.", safe: true, reaction: "He cannot talk now! Fine, but every minute matters." },
          { text: "Why don't you tell me his name? I am hanging up.", safe: true, reaction: "Hello? Please listen..." },
        ],
      },
      {
        caller: "We need 20,000 rupees for the surgery deposit, right now. His phone is broken, so you cannot reach him.",
        tactic: "urgency",
        choices: [
          { text: "I will arrange the money.", safe: false, reaction: "Good. Do not tell the family yet, they will panic and waste time." },
          { text: "I will call the hospital's main number myself to check.", safe: true, reaction: "There is no time to check. Okay, okay." },
          { text: "I will not send money on a phone call. Goodbye.", safe: true, reaction: "If something happens to him, it is on you." },
        ],
      },
      {
        caller: "Keep this between us for now. Send the money to the account I give you, and I will message you a receipt.",
        tactic: "secrecy",
        choices: [
          { text: "Okay, I will not tell anyone. Give me the account.", safe: false, reaction: "Thank you. Stay on the line while you send it." },
          { text: "No. I am telling my family right now.", safe: true, reaction: "You are making a big mistake. Goodbye." },
          { text: "I am ending this call.", safe: true, reaction: "Wait, please..." },
        ],
      },
    ],
    redFlags: [
      { flag: "The caller does not know your grandson's name and asks you for it.", safeResponse: "Do not tell them. Hang up and call your family yourself.", tactic: "fear" },
      { flag: "Money needed right now, and the relative 'cannot be reached'.", safeResponse: "Call the relative and other family members on numbers you already have.", tactic: "urgency" },
      { flag: "Asked to keep it secret from the family.", safeResponse: "Secrecy is a warning sign. Tell your family at once.", tactic: "secrecy" },
    ],
  },
  arrest: {
    title: "A fake officer says you are under digital arrest",
    steps: [
      {
        caller:
          "This is the Central Cyber Bureau. A parcel with illegal items was found linked to your identity. You are under digital arrest and must stay on this call.",
        tactic: "authority",
        choices: [
          { text: "I have done nothing wrong! What should I do?", safe: false, reaction: "Stay calm and follow my instructions exactly. Do not cut this call." },
          { text: "No agency arrests anyone over a phone call. I am hanging up.", safe: true, reaction: "You are refusing an officer? This will be added to your case." },
          { text: "I will go to my local police station in person.", safe: true, reaction: "That will make things worse for you. Fine." },
        ],
      },
      {
        caller: "Do not tell anyone, not even your family. If you do, the case becomes public and you will be taken into custody.",
        tactic: "secrecy",
        choices: [
          { text: "Okay, I will not tell anyone.", safe: false, reaction: "Good. Now we must verify that your savings are clean." },
          { text: "I am telling my son right now.", safe: true, reaction: "You have been warned. Goodbye." },
          { text: "Real officers never ask me to hide things. I am ending the call.", safe: true, reaction: "This is your last chance..." },
        ],
      },
      {
        caller: "To clear your name, move your savings to a verification account. It will be returned after the inquiry.",
        tactic: "payment",
        choices: [
          { text: "If it clears my name, I will do it.", safe: false, reaction: "Very good. Stay on video and do exactly what I say." },
          { text: "No. I will not move any money. I am hanging up.", safe: true, reaction: "Then face the consequences." },
          { text: "I will report this call to the cyber crime helpline.", safe: true, reaction: "Hello? Hello?" },
        ],
      },
    ],
    redFlags: [
      { flag: "'Digital arrest' over a phone or video call.", safeResponse: "There is no such thing. Hang up; no real agency arrests anyone on a call.", tactic: "authority" },
      { flag: "Told to keep it secret from family.", safeResponse: "Tell your family straight away. Secrecy protects only the scammer.", tactic: "secrecy" },
      { flag: "Asked to move savings to a 'verification account'.", safeResponse: "Never move money on a caller's word. Report it to the cyber crime helpline.", tactic: "payment" },
      { flag: "Pressure to stay on the call.", safeResponse: "You can always hang up. Then call someone you trust.", tactic: "fear" },
    ],
  },
};

/** A ready-made English practice call for this scam type. */
export function readyScenario(scamType: ScamType): Scenario {
  return { ...READY[scamType], disclosure: DISCLOSURE.en };
}
