# Scamuraii

Fire drills for scam calls, built for ForgeX 2026 by Lloyd Dsouza and Om Patkar (team Monolith).

Consented, realistic scam-call drills for India's elderly in Kannada, Hindi and English. The user opts in, a practice caller plays a scam-style script, the user answers by tapping replies, and afterwards gets coaching on what to notice and what to do.

## Safety rules

- Every call opens with a fixed notice that it is a practice call and can be stopped at any time. The notice is written by the code, not the model.
- Caller organisations are fictional (for example "SafeBank Demo"). Real banks, government bodies, police and named people are never used.
- The caller never asks for a real OTP, PIN, card number or password. Coaching teaches users never to share them.
- No audio is stored. The scenario is held in the browser only while the drill runs, and the server keeps nothing.

## How it works

**For a family**
1. A family member opens `/family`, adds one or two parents (a short alias such as "Appa" and a language) and confirms the parents have agreed. They get a private dashboard link `/family/<token>` and one practice link per parent, with a QR code.
2. The parent opens their link `/join/<invite>` on their phone, sees a greeting, their belt level and a suggested scenario, and agrees again before the call. The call is clearly marked as practice and can be stopped at any time.
3. During the call, each risky reply is a **slip**. It appears on the family dashboard within a few seconds, with the time into the call and the pressure tactic (authority, fear, secrecy, urgency, payment, links). The dashboard shows drills done, hang-up time and trend, the weak-spot tactic, the belt (White, Orange, Green, Black), a suggested harder next drill, and an AI report with tips for the family and for the parent.

**With accounts** (recommended)
1. The family member logs in at `/login` (email and password), adds a parent on `/home` (alias, language, consent) and links the parent's phone by QR code or link (`/link/<invite>`; the parent agrees once, no password).
2. The family member picks a scam type and level and taps **Send call**. It rings on the parent's phone (`/parent`) as an incoming practice call; only calls the family sent can appear there.
3. The result comes back to `/home`: slips with times, pass or not, score, hang-up time, weak spot, belt, and tips for the family and for the parent.

**For anyone** `/drill` is a one-off practice call with no family link. It only logs anonymous metadata.

**Under the hood**
- `POST /api/scenario` writes a fictional script as JSON: caller steps (each tagged with a pressure tactic), reply choices with the caller's reaction, and red flags. Scenarios: digital arrest, KYC update, parcel fee, relative in trouble.
- `POST /api/tts` turns each caller line into speech through Hey Koala.
- `POST /api/family`, `GET /api/family/[token]`, `GET /api/join/[invite]` and `POST /api/drill` (start, slip, finish) store and serve the family data. Secret tokens in the links are the only credentials; every query is scoped to the token's family or parent.
- **Live voice call** (`/join/<invite>` > "Start voice call"): `POST /api/voice/start` writes the script and opens a Hey Koala web call; the agent fetches its settings from `POST /api/voice/config` (Claude Haiku 4.5 on AWS Bedrock through Hey Koala, Sarvam for Kannada, Hindi and English speech). It plays the scammer, calls `log_red_flag` when the parent gives in (`POST /api/voice/tools/log-red-flag`, which shows on the dashboard), switches to coaching, and calls `end_drill`. Every voice endpoint is protected by a per-drill HMAC. The webhook must be reachable from the internet, so voice calls only work on the deployed public address, not on localhost. The tap-to-reply drill is the fallback.
- **Talk mode** (backup): the parent speaks, Chrome turns it into text, `POST /api/talk/turn` writes the caller's next line with Claude, and Hey Koala reads it aloud. The live call screen offers it if the live call cannot connect. Chrome only.
- Finishing a drill scores it, and the model writes the tips (rule-based tips are the fallback).

## Stack

- Next.js 16 (App Router), TypeScript, Tailwind, shadcn/ui.
- LLM: Claude models (default Haiku 5.5) through the OpenRouter OpenAI-compatible API, which serves them from AWS Bedrock.
- Design: calm indigo-on-mist palette with a brush-drawn ensō, Atkinson Hyperlegible Next for readability, large tap targets, and `lang`-tagged Hindi and Kannada text.
- Abuse protection: `lib/rate-limit.ts` limits each API route per client (best effort, in memory per server instance).
- Voice: Hey Koala text-to-speech (Sarvam `bulbul:v3`). All Hey Koala calls are in `lib/heykoala.ts`.
- Data: Supabase (see `supabase/schema.sql`). Families, parents (alias only), drills and slips for family drills; one anonymous metadata row per solo practice call. Row-level security is on with no policies, so only the server key can read or write. No audio, no phone numbers.
- The live call uses Hey Koala's browser SDK, `@heykoalaai/client`.

## Setup

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev                  # http://localhost:3000
```

### Environment variables

Set these in `.env.local`. It is gitignored: never commit it and never share the keys.

| Variable | Purpose |
| --- | --- |
| `AI_PROVIDER` | Optional. `openrouter` (default) or `gemini` (Google AI Studio's free tier) |
| `OPENROUTER_API_KEY` | OpenRouter key used to generate scenarios |
| `OPENROUTER_MODEL` | Model id, default `anthropic/claude-haiku-5.5` |
| `GEMINI_API_KEY` | Google AI Studio key, used when `AI_PROVIDER=gemini` |
| `GEMINI_MODEL` | Optional. Gemini model id, default `gemini-3.8-flash` |
| `HEYKOALA_API_KEY` | Hey Koala key, sent as the `X-API-Key` header |
| `HEYKOALA_BASE_URL` | `https://worker.heykoala.ai` |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL (for drill logging) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase secret key, used only on the server to read and write drill data |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase public key (or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`), used in the browser only to log in |
| `TOOL_SECRET` | Any long random string. Signs the per-call credentials for the live voice webhook and tools |
| `APP_URL` | Optional. The public address Hey Koala should call back, if it differs from the site's own address |

If the AI service fails (for example its key has run out), the tap-to-reply drill plays a ready-made English call instead (`lib/ready-scenarios.ts`), and if the voice service fails the caller is read with the browser's own voice. Talk mode, live calls and family features still need a working AI key.

The tables are defined in `supabase/schema.sql`; run it in the Supabase SQL editor to create them. Without the Supabase variables, solo practice calls still work and logging is skipped, but family features need them.


Restart `npm run dev` after changing `.env.local`.

## Running a drill

1. Open `/drill`.
2. Choose the scam type, language and difficulty.
3. Tick the consent box and press **Start practice call**.
4. Listen to the caller, then tap a reply. Press **Stop practice call** at any time.
5. Read the coaching screen when the call ends.

Each drill makes one model call and about 7 to 9 short voice requests, so avoid needless test runs if the API budget is shared.

## Scripts

- `npm run dev`: development server.
- `npm run build`: production build. Stop the dev server before running it, and delete `.next` before starting dev again, or Turbopack may crash.
- `npm run lint`: ESLint.

## Project docs

- `phases.md`: build phases and progress.
- `memory.md`: decisions and gotchas for anyone picking the project up.
