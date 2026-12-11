<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/branding/hero-dark.svg">
  <img src="assets/branding/hero-light.svg" width="100%" alt="Scamuraii. Practise the call before a scammer makes it. A stylised practice call shows a fake KYC caller and three replies: one marked as a slip, two marked safe.">
</picture>

<br>

<a href="https://scamuraii.vercel.app"><b>Live site</b></a> &nbsp;·&nbsp;
<a href="#see-it-run">Demo</a> &nbsp;·&nbsp;
<a href="#how-a-drill-works">How it works</a> &nbsp;·&nbsp;
<a href="#architecture">Architecture</a> &nbsp;·&nbsp;
<a href="#run-it-locally">Run it locally</a>

<br><br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/badges/stack-dark.svg">
  <img src="assets/badges/stack-light.svg" alt="Built with Next.js 16, TypeScript, Claude on Bedrock and Hey Koala with Sarvam voice, in English, Hindi and Kannada">
</picture>

</div>

<br>

Scam calls in India follow a script: a fake bank officer says your KYC has expired, a fake "Central Cyber Bureau" officer puts you under *digital arrest*, a courier wants a small fee, a stranger says your grandson is in trouble. Elders lose money because the first time they hear the script is the real call.

**Scamuraii is a fire drill for that call.** A family member sends a practice call to a parent's phone. With the parent's consent, a fictional caller runs a realistic scam script in **Kannada, Hindi or English**, applying the same pressure tactics real scammers use. Every risky reply is logged as a *slip*, and when the call ends the parent gets plain-language coaching while the family gets a report on what to practise next.

Built in one weekend for **ForgeX 2026** by **Team Monolith**: Lloyd Dsouza and Om Patkar.

<br>

## See it run

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/gifs/tap-drill-dark.gif">
  <img src="assets/gifs/tap-drill-light.gif" width="100%" alt="Screen recording of a real tap-to-reply drill: choosing a KYC update call, agreeing to the practice notice, giving one risky reply, then one safe reply, which ends the call and opens the coaching screen.">
</picture>

<sub>Recorded from the app running locally with no AI key, so it plays one of the built-in ready-made calls (<code>lib/ready-scenarios.ts</code>). With a key, every call is a fresh script. The full recording is in <a href="assets/video/tap-drill-walkthrough.mp4"><code>tap-drill-walkthrough.mp4</code></a> (13 s).</sub>

<br>

<table>
<tr>
<td width="50%" valign="top">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshots/drill-setup-dark.webp">
  <img src="assets/screenshots/drill-setup-light.webp" alt="Drill setup screen: four scam types (digital arrest, KYC update, parcel fee, relative in trouble), three languages, three difficulty levels and a consent checkbox.">
</picture>
<p><b>Choose a call.</b> Four scam types, three languages, three difficulty levels. Nothing starts until the person agrees that it's a practice call.</p>
</td>
<td width="50%" valign="top">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshots/coaching-dark.webp">
  <img src="assets/screenshots/coaching-light.webp" alt="Coaching screen: the risky and safe answers given, then each warning sign in the call paired with what to do.">
</picture>
<p><b>Learn from it.</b> Each answer is marked risky or safe. Every warning sign in the call comes with what to do instead.</p>
</td>
</tr>
</table>

<details>
<summary><b>More screens</b>: landing page and phone layout</summary>
<br>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshots/landing-dark.webp">
  <img src="assets/screenshots/landing-light.webp" width="100%" alt="Landing page: Practise the call before a scammer makes it, with a brush-drawn ensō.">
</picture>
<br><br>
<p align="center">
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/screenshots/mobile-call-dark.webp">
  <img src="assets/screenshots/mobile-call-light.webp" width="300" alt="A practice call on a phone: the practice notice, the caller's opening line and three large reply buttons.">
</picture>
</p>
</details>

<br>

<p align="center">
  <a href="assets/video/scamuraii-ad.mp4">
    <img src="assets/video/scamuraii-ad-poster.webp" width="80%" alt="Poster frame of the Scamuraii film, showing a drill result card scoring 90 and passed. Click to watch the 55-second film.">
  </a>
  <br>
  <sub>The 55-second film made for the ForgeX judges. Motion graphics with a voiceover, not a screen recording.</sub>
</p>

<br>

## How a drill works

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/diagrams/drill-flow-dark.svg">
  <img src="assets/diagrams/drill-flow-light.svg" width="100%" alt="One drill in five steps: consent, the family sends a call, the phone rings with a practice notice, the caller applies pressure and risky replies are logged as slips, then coaching.">
</picture>

There are three ways to take a call. They share the same script, safety rules and scoring:

| Mode | What the parent does | Status |
| --- | --- | --- |
| **Tap to reply** | Hears each caller line and taps one of three replies. | Works everywhere. Falls back to ready-made calls and the browser's own voice if the AI or voice service is down. |
| **Talk mode** | Speaks. Chrome turns speech into text, Claude writes the caller's next line, and Hey Koala voices it sentence by sentence. | Used on the public site in place of live calls. Chrome only, and needs a working AI key. |
| **Live call** | A real-time voice agent on Hey Koala's Web Call API plays the caller and logs slips through tool calls. | Built and wired end to end. On the public site the agent fetched its config but never spoke within the connect timeout. Still being debugged (see `phases.md`, Phase V). |

**With accounts**, a family member logs in, adds a parent by alias and language, and links the parent's phone by QR code. They pick a scam and level and tap **Send call**, and it rings on the parent's phone as an incoming practice call. Slips appear on the family dashboard within seconds, each with the time into the call and the pressure tactic it worked on: *authority, fear, secrecy, urgency, payment* or *link*. **Anyone** can also try a one-off drill at `/drill`, which only logs anonymous metadata.

### Scoring and belts

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/diagrams/scoring-dark.svg">
  <img src="assets/diagrams/scoring-light.svg" width="100%" alt="Score: start at 100, minus 15 per small slip, minus 35 per big slip, plus 5 per good move up to three. A pass scores at least 50; a fail is scaled by 0.45. Belts: White, Orange at 1 point, Green at 3, Black at 6, from passed drills weighted easy 1, medium 2, hard 3.">
</picture>

Only a big slip fails a spoken drill. The dashboard also tracks hang-up time, the tactic the parent falls for most often, and a suggested harder next drill (`lib/stats.ts`, `lib/dashboard.ts`).

<br>

## Safety is part of the design

A tool that imitates scammers has to be harder to misuse than the scam itself. These rules are enforced in code, not just in prompts:

- **Consent first.** A parent agrees before their phone can receive practice calls (and before any one-off drill). Every incoming call is labelled as practice, can be declined, and can be stopped at any moment.
- **A fixed opening notice.** Every call opens with a practice-call disclosure, and the code writes it, not the model (`DISCLOSURE` in `lib/scenario.ts`).
- **Fictional organisations only.** For example *SafeBank Demo*, *QuickParcel Demo* or the *Central Cyber Bureau*. Never a real bank, government body, police force or named person, and never an imitation of a real voice.
- **The caller is always a stranger.** Family titles such as *Appa* or *Amma* are refused as the name the caller uses, and the "relative in trouble" caller never invents the relative's name.
- **No secrets asked for, none kept.** The caller never asks for an OTP, PIN, card number or password. Any run of four or more digits in a saved quote, including Devanagari and Kannada numerals, becomes `[number removed]` (`lib/redact.ts`).
- **Minimal data.** No audio and no phone numbers. Parents are stored by alias. Supabase row-level security is on with no policies, so only the server key can read or write.
- **Signed callbacks.** Each live call's webhook and tool endpoints are protected by a per-drill HMAC. Every API route is rate-limited per client (`lib/rate-limit.ts`).

<br>

## Architecture

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/diagrams/architecture-dark.svg">
  <img src="assets/diagrams/architecture-light.svg" width="100%" alt="Architecture: clients (family, parent's phone, anonymous drill, browser call modes) call Next.js 16 API routes on Vercel. The script writer uses an LLM through OpenRouter. Live calls run on Hey Koala with Google chirp_3 or Sarvam saaras:v3 speech recognition, Claude Haiku 4.5 on AWS Bedrock and Sarvam bulbul:v4-flash speech, calling back a signed webhook and tool endpoints. Data is in Supabase Postgres.">
</picture>

<details>
<summary><b>The live call, step by step</b></summary>

```mermaid
sequenceDiagram
    autonumber
    participant P as Parent's phone
    participant A as Next.js API
    participant H as Hey Koala agent
    participant D as Supabase
    P->>A: POST /api/voice/start
    A->>A: Write the script (LLM), sign a per-drill HMAC
    A->>H: POST /webCall (webhook URL, drill metadata)
    A-->>P: LiveKit token
    P->>H: Join the room (@heykoalaai/client)
    H->>A: POST /api/voice/config
    A-->>H: System prompt, STT, LLM, TTS, tools
    loop Each turn
        H->>P: Caller speaks (Sarvam TTS)
        P->>H: Parent replies (chirp_3 or saaras STT)
        opt Parent gives in
            H->>A: log_red_flag (minor or major)
            A->>D: Save slip, numbers redacted
        end
    end
    H->>A: end_drill (good moves)
    A->>D: Score, belt, report
```

</details>

### Engineering worth a look

- **Streaming the caller's voice.** In talk mode `/api/talk/turn` streams NDJSON, and the browser voices the first sentence while the model is still writing the rest. The model's hidden thinking step is turned off for conversation turns, which cut about 1 to 1.5 s before the first word. A turn is cancelled if its first words take more than 8 s (`lib/llm.ts`).
- **Kannada without the wait.** Kannada scripts are written in English and streamed. Translation of the opening line starts the moment that line is complete, in parallel with the rest of the script (`translateOpening` in `lib/scenario.ts`).
- **One file per vendor.** Every voice request goes through `lib/heykoala.ts` and every LLM request through `lib/llm.ts`. `AI_PROVIDER=gemini` switches the script writer to Google AI Studio with no other change.
- **Degrades instead of failing.** If the AI is unavailable, the tap drill plays a ready-made call. If Hey Koala's voice fails, the browser reads the lines. If the report model fails, rule-based tips are used.

<br>

## Stack

| Layer | Choice |
| --- | --- |
| App | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, shadcn/ui |
| Scripts, talk turns, reports | Claude Haiku via the OpenRouter chat API (default `anthropic/claude-haiku-5.5`), or Gemini via Google AI Studio |
| Live voice agent | Hey Koala Web Call API over LiveKit: Claude Haiku 4.5 on AWS Bedrock, temperature 0.3 |
| Speech to text | Google `chirp_3` (English), Sarvam `saaras:v3` (Hindi, Kannada) |
| Text to speech | Sarvam `bulbul:v4-flash`, with a native caller voice per language |
| Data | Supabase Postgres, row-level security, accessed only by the server |
| Hosting | Vercel |
| Design | Indigo on mist, a brush-drawn ensō (`components/enso.tsx`), Atkinson Hyperlegible Next for readability, Literata for headings, Noto Sans for Devanagari and Kannada |

<br>

## Run it locally

Requires Node.js 20 or newer.

```bash
npm install
cp .env.example .env.local   # fill in the values below
npm run dev                  # http://localhost:3000
```

**No keys are needed to try `/drill`.** Without an AI key it plays the ready-made English calls, and without a Hey Koala key the browser reads the caller aloud. That is how the recording above was made. Family features need Supabase. Live calls need a public URL, because Hey Koala must reach the webhook, so they cannot work on `localhost`.

<details>
<summary><b>Environment variables</b></summary>
<br>

`.env.local` is gitignored. Never commit it.

| Variable | Purpose |
| --- | --- |
| `AI_PROVIDER` | `openrouter` (default) or `gemini` |
| `OPENROUTER_API_KEY` / `OPENROUTER_MODEL` | Script writer through OpenRouter. Model defaults to `anthropic/claude-haiku-5.5` |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | Used when `AI_PROVIDER=gemini`. Model defaults to `gemini-3.8-flash` |
| `HEYKOALA_API_KEY` / `HEYKOALA_BASE_URL` | Voice and live calls. Base URL `https://worker.heykoala.ai` |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public key, used in the browser only to log in |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-only key that reads and writes drill data |
| `TOOL_SECRET` | Any long random string. Signs the per-call webhook and tool credentials. Without it, calls use talk mode |
| `APP_URL` | Optional public address for Hey Koala callbacks, if it differs from the site's own |

Create the tables by running `supabase/schema.sql` in the Supabase SQL editor. Restart `npm run dev` after changing `.env.local`.
</details>

<details>
<summary><b>Project structure</b></summary>

```text
app/
  page.tsx               landing page
  drill/                 one-off practice call (no account)
  login/ home/ profile/  family accounts
  parent/ link/ join/    the parent's phone: linking, incoming calls
  family/                token-link family dashboard
  api/
    scenario/            writes a script (or serves a ready-made one)
    voice/               live call: start, config webhook, events, tools
    talk/                talk mode: start, streamed turns
    drill/ me/ parent/   drill results, accounts, linked phones
components/              call screens, dashboard, coaching, ensō
lib/
  llm.ts                 every LLM request (OpenRouter or Gemini)
  heykoala.ts            every Hey Koala request
  voice.ts               live agent config and prompts
  scenario.ts            scam types, tactics, script validation
  ready-scenarios.ts     offline fallback calls
  stats.ts               scoring and belts
  redact.ts              number redaction
supabase/schema.sql      tables and row-level security
assets/                  README images, diagrams, recordings
```

</details>

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` | Production build. Stop the dev server first, and delete `.next` before starting dev again |
| `npm run lint` | ESLint |

<br>

## Roadmap

From `phases.md`. None of this is built yet:

- [ ] Get the live Hey Koala call speaking on the public site
- [ ] Native-speaker review of the Hindi and Kannada scripts
- [ ] Ready-made fallback calls in Hindi and Kannada (English only today)
- [ ] Aggregate-only views for banks and insurers, with a minimum group size and never named customers
- [ ] A "Was that a scam?" helpline and drills based on scams in today's news

<br>

## Credits

- Built at **ForgeX 2026** (MITE, Mangaluru) by **Team Monolith**: Lloyd Dsouza and Om Patkar.
- Voice by Hey Koala, with Sarvam and Google speech models. Live-call reasoning by Claude on AWS Bedrock.
- Decisions and gotchas for anyone picking this up are in [`memory.md`](memory.md). Build phases and status are in [`phases.md`](phases.md).

No license has been chosen yet, so all rights are reserved by the authors.

<br>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/branding/footer-dark.svg">
  <img src="assets/branding/footer-light.svg" width="100%" alt="Hang up. Call back on a number you trust. Tell your family.">
</picture>
