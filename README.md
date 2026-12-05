# Scamuraii

Fire drills for scam calls, built for ForgeX 2026 by Lloyd Dsouza and Om Patkar (team Monolith).

Consented, realistic scam-call drills for India's elderly in Kannada, Hindi and English. The user opts in, a practice caller plays a scam-style script, the user answers by tapping replies, and afterwards gets coaching on what to notice and what to do.

## Safety rules

- Every call opens with a fixed notice that it is a practice call and can be stopped at any time. The notice is written by the code, not the model.
- Caller organisations are fictional (for example "SafeBank Demo"). Real banks, government bodies, police and named people are never used.
- The caller never asks for a real OTP, PIN, card number or password. Coaching teaches users never to share them.
- No audio is stored. The scenario is held in the browser only while the drill runs, and the server keeps nothing.

## How it works

1. `POST /api/scenario` takes a scam type, language and difficulty and returns a fictional script as JSON: caller lines, reply choices with the caller's reaction to each, and the red flags being tested.
2. `/drill` plays the script. Each caller line is turned into speech by `POST /api/tts`, which calls Hey Koala. The user taps a reply, hears the caller's reaction, and a safe reply ends the call.
3. When the call ends, the coaching screen shows the user's answers, each red flag with the safe response, and a reminder never to share secret codes. It is in the same language as the drill.

## Stack

- Next.js 16 (App Router), TypeScript, Tailwind, shadcn/ui.
- LLM: Claude models (default Haiku 5.5) through the OpenRouter OpenAI-compatible API, which serves them from AWS Bedrock.
- Voice: Hey Koala text-to-speech (Sarvam `bulbul:v3`). All Hey Koala calls are in `lib/heykoala.ts`.
- Logging: Supabase stores one metadata row per finished drill (scam type, language, difficulty, whether it ended safely, steps taken, stopped early). No audio, transcript or personal data.
- The LiveKit packages are installed but not used yet.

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
| `OPENROUTER_API_KEY` | OpenRouter key used to generate scenarios |
| `OPENROUTER_MODEL` | Model id, default `anthropic/claude-haiku-5.5` |
| `HEYKOALA_API_KEY` | Hey Koala key, sent as the `X-API-Key` header |
| `HEYKOALA_BASE_URL` | `https://worker.heykoala.ai` |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL (for drill logging) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase secret key, used only on the server to insert log rows |

Logging needs a `drill_logs` table. Without the Supabase variables the drill still works and logging is skipped. The table is defined by the migration below:

```sql
create table public.drill_logs (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  scam_type text not null check (scam_type in ('kyc','parcel','relative')),
  language text not null check (language in ('en','hi','kn')),
  difficulty text not null check (difficulty in ('easy','medium','hard')),
  ended_safely boolean not null,
  steps_taken int not null check (steps_taken between 0 and 10),
  stopped_early boolean not null
);
alter table public.drill_logs enable row level security;
```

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
