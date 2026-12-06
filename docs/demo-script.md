# Scamuraii demo script (ForgeX 2026, 6 December)

20 minutes. Lloyd Dsouza (voice and product) and Om Patkar (backend and AI systems).
Goal: a judge takes a real practice call on their own phone, slips appear live on the projector, the AI
coaches them, the report lands on the family page, then a second call where they hang up and pass.

Every figure below comes from our idea brief. Say "estimated" where the brief says estimate.

---

## Tonight (do all of this, then rehearse twice)

1. **Vercel:** `TOOL_SECRET` is set (any long random text) and the latest `main` is deployed. Without it, calls fall back to the slower browser mode.
2. **Supabase, Authentication > Sign In / Providers:** "Allow anonymous sign-ins" is ON (the parent's phone link needs it), "Confirm email" is OFF.
3. **Demo accounts on `https://scamuraii.vercel.app`:**
   - Laptop (projector): logged in as the family at `/login`. The header shows **Profile**.
   - One parent added already: name "Appa", "What should a stranger on the phone call them?" = "Ramesh Sir" (a real name; family titles such as Appa are refused), language Kannada.
   - Leave the QR code for Appa visible (parent card, "Link Appa's phone"). The judge will scan it.
   - A spare phone of ours, already linked, ringing turned on, as a backup "parent" if the judge's phone misbehaves.
4. **Devices:** Chrome on both. Phone volume at maximum, not on silent. Laptop sound off (to avoid echo).
5. **Network:** venue wifi tested at the stage; phone hotspot ready as backup.
6. **Backup video:** a screen recording of one full call (ring, slips appearing, coaching, report). Keep it open in a tab.
7. **Rehearse** the whole run twice, timed. One full call takes 2 to 4 minutes.
8. The AI key stops at 11:59 PM IST on 6 December: the demo is before that, but do not burn it on endless rehearsals.

---

## Run of show

### 0:00 to 2:00, the problem (Lloyd)
- "Digital arrest scams are taking the savings of India's elderly. Scammers pose as police or CBI officers, keep them on the line, tell them to keep it secret, and make them move money."
- "The Supreme Court has called it a national crisis, with an estimated 3,000 crore lost. I4C counted more than 92,000 digital arrest cases in just the first ten months of 2024."
- "Most victims had heard the warnings. They fall for it anyway, because in the moment the caller creates panic, authority and secrecy. Lectures teach facts. They do not build the reflex to hang up."
- "Google's ShieldUp! study with 3,000 people found that practising scam scenarios improved real-world recognition, and it still held 21 days later. So we built a fire drill, for scam calls."

### 2:00 to 3:00, set up a parent (Lloyd, on the projector)
- Show the family page (Profile). "I'm the son. My father is 'Appa'."
- Point at: language, "What should the caller call them?", consent tick. "Parents agree first. Every call is clearly marked as practice and they can hang up any time."
- Show the QR code. "Appa links his phone once. No password to remember."

### 3:00 to 9:00, a judge takes the call (Lloyd runs it, Om narrates the projector)
1. Ask a judge for their phone. They scan the QR code, tick "I agree", tap **Link this phone**, then **Turn on ringing**.
2. On the projector: **Send a practice call**: Digital arrest, Medium, in the judge's language (English, हिन्दी or ಕನ್ನಡ). Tick "has agreed". Tap **Send call**.
3. The judge's phone rings: "Unknown number", with the "Practice call, not a real call" badge. They tap Accept.
4. Tell the judge: "Talk to it like a real call. Play along a little."
5. Om, on the projector: point at the call's status changing, then each **slip appearing with its time and tactic** (for example "0:41, 'I won't tell anyone', Secrecy").
6. Lloyd: "Notice it never asks for a real OTP or Aadhaar. It asks whether they *will* share it. The yes is the slip, and the AI stops before any number is said."

### 9:00 to 11:00, coaching and the report
- On the phone: the AI drops the role, says this was a practice call, explains the warning signs, asks the judge to say "I will hang up and call my family", then says goodbye. The phone shows how it went and tips in their language.
- On the projector (it updates by itself within seconds): pass or not, score, each slip with time, weak spot, belt, "What to talk about", the action plan, and the tips the parent heard.
- Line: "This is the moment that matters for the family: which pressure works on their parent, and what to talk about tonight."

### 11:00 to 13:00, the second call passes
- Send another call to the same phone: KYC update, Easy, English.
- Ask the judge: "This time, hang up as soon as you are suspicious."
- On the projector: "Hung up safely", the hang-up time, the score, the belt moving up.
- Line: "Our success metric is the share of seniors who hang up correctly by their third drill, and how fast."

### 13:00 to 17:00, how it is built, safety and business (Om)
- **Voice:** Hey Koala Web Call API runs the call; the browser joins with Hey Koala's SDK. Our server answers Hey Koala's config webhook for each call.
- **Brain:** Claude Haiku on AWS Bedrock, through Hey Koala's built-in Bedrock provider, plays the scammer live. Scripts and reports are written by Claude through the organisers' OpenRouter key, which is served from Bedrock.
- **Speech:** Sarvam for Kannada, Hindi and English, both listening and speaking.
- **Mid-call tools:** `log_red_flag` writes each slip to Supabase the moment it happens; `end_drill` closes the drill.
- **Speed:** the script is written the moment the family sends the call, so answering is instant. If the live call cannot connect, the phone falls back to a browser voice mode automatically.
- **Safety, built in:** consent from both sides; fictional agencies only (Central Cyber Bureau, SafeBank Demo), never CBI, RBI or a real bank; never asks for a real OTP, PIN, Aadhaar, PAN or account number, and any digits spoken are removed before saving; ends kindly if the person is distressed; no audio stored by us; parents are stored by a short name only.
- **Business** (from the brief): banks, NBFCs and insurers are the main customer, about ₹15 to 25 per enrolled senior per month (our starting estimate); families are the entry point at ₹99 a month for up to two parents. First pilot: 50 seniors through Mangaluru senior citizen associations.

### 17:00 to 20:00, questions

---

## Likely questions, short answers

- **Is it ethical to scam old people?** It is a consented fire drill. Parents agree first, every call says it is practice, they can hang up any time, and it ends kindly if they are distressed. It never collects real secrets.
- **What if they read out a real OTP?** The caller never asks for one; it asks whether they will, and the yes ends the role-play. If digits are spoken anyway, they are removed before anything is saved.
- **Why voice, not a quiz?** Scams happen on calls. Only a call that talks back and pushes builds the reflex to hang up.
- **Where is Bedrock?** The live caller runs on Claude Haiku via Hey Koala's Bedrock provider; scripts and reports go through the organisers' OpenRouter key, which is served from Bedrock.
- **Languages?** Kannada, Hindi and English, chosen per call. The caller addresses the parent the way the family sets; strangers like a fake officer ask for the name, as real scammers do.
- **What do banks get?** The same drills for their senior customers, with results only as anonymous group totals. That view is on our roadmap, not built this weekend.
- **What is next?** Real phone drills (no app or link), bank-triggered drills, more languages, and the month-one pilot.

---

## If something breaks

| Problem | Do this |
| --- | --- |
| The live call does not connect | It switches to browser talk mode by itself. Keep going; say "this is our backup voice mode". |
| The judge's phone will not link or ring | Use our spare linked phone and hand it to the judge. |
| Microphone blocked | Phone settings > Chrome > Microphone: allow. Or use the spare phone. |
| No sound | Volume up; silent switch off; tap "Turn on ringing" again. |
| Wifi down | Switch both devices to the phone hotspot. |
| Anything else | Play the backup video and narrate over it. |

## Honest limits (say them if asked)
- Browser talk mode takes about 3 to 5 seconds per reply; the live call is quicker.
- Hindi and Kannada wording has not yet been reviewed by a native speaker.
- The bank and insurer group view is a roadmap item.
