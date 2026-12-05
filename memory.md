# Project memory: Scamuraii

Facts and decisions for anyone (human or AI agent) picking this project up. No secrets belong in this file.

## What it is
Consented, realistic fire drills for scam calls, for elderly users in India. The user opts in, a drill caller plays a scam-style script in Kannada, Hindi or English, then the user gets coaching on what to notice and what to do. Built by team Monolith for ForgeX 2026. See `phases.md` for progress.

## Stack and decisions
- Next.js 16.4.6 (App Router, TypeScript), Tailwind 4, shadcn/ui. This Next.js has breaking changes: read the relevant guide in `node_modules/next/dist/docs/` before writing code (see `AGENTS.md`). Route handler `params` is a Promise.
- LLM: OpenRouter's OpenAI-compatible API at `https://openrouter.ai/api/v1`, not AWS Bedrock directly. Default model `anthropic/claude-haiku-5.5`, overridable with `OPENROUTER_MODEL`. `anthropic/claude-sonnet-5.5` also exists. The team key has a shared $50 budget and stops working on 6 December 2026, 11:59 PM IST. Haiku is the cheapest.
- Voice: Hey Koala. Spec is at `https://worker.heykoala.ai/openapi.json` (the `/docs` page is only a Swagger shell). Auth header is `X-API-Key`. Chosen approach for the MVP: `POST /tts` (providers `cartesia` or `sarvam`, returns MP3), not `/webCall`. Planned default: Sarvam `bulbul:v3`, language codes `en-IN`, `hi-IN`, `kn-IN`. Voice names are unconfirmed until checked with the key. All Hey Koala calls live in one module, `lib/heykoala.ts` (not yet written).
- The practice-call disclosure is fixed text in `lib/scenario.ts`, written by code in all three languages, so the model can never skip it.

## Environment variables (`.env.local`, gitignored; `.env.example` is the template)
- `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`
- `HEYKOALA_API_KEY`, `HEYKOALA_BASE_URL` (`https://worker.heykoala.ai`)
- Optional, for Supabase logging: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- Never hardcode keys, never commit `.env.local`, never paste keys in chat or Discord.

## Safety rules (non-negotiable)
- Fictional organisation names only; never impersonate a real bank, government body, police or real named person.
- Open every drill with a clear practice-call disclosure and say the user can stop at any time.
- Never ask for real OTPs, PINs, card numbers or passwords, even in a drill.
- Store no audio and no personal details beyond what running the drill needs.

## Current state (update as it changes)
- Phases 1 to 3 are built: scenario generator, drill runner with tap-to-reply choices (Hey Koala `/tts` plays the caller; the user answers with buttons, no speech recognition), and the coaching screen. `npm run build` and eslint pass.
- Scenario JSON is `{title, disclosure, steps[{caller, choices[{text, safe, reaction}]}], redFlags[{flag, safeResponse}]}`. A safe choice ends the call after its reaction.
- Credits: each drill costs one Haiku call plus about 7 to 9 short voice clips. Avoid unnecessary test calls (shared $50 budget).
- Dev servers: do not run `npm run build` while `npm run dev` is running (it corrupts `.next` and Turbopack panics). Stop dev, build, delete `.next`, restart dev.
- Supabase logging is live: project `supabase-aqua-blanket` (ref `wjoiyjjrxxnyzkcvfgga`, ap-south-1), table `public.drill_logs` with RLS on and no policies. `app/api/log/route.ts` inserts with `SUPABASE_SERVICE_ROLE_KEY` (server only). The route uses only the origin of `NEXT_PUBLIC_SUPABASE_URL`, because a URL with a trailing path made the client fail with "Invalid path specified in request URL".
- Work is uncommitted on branch `main`; nothing has been committed or pushed yet.
- `@aws-sdk/client-bedrock-runtime` is kept in `package.json` and unused. The user said Bedrock must be used; open question is whether that means direct SDK calls (needs AWS credentials we do not have) or just the OpenRouter-to-Bedrock route we already use.
- `npx tsc --noEmit` reports `LayoutProps` not found in `app/layout.tsx`. This comes from the Next-generated global type; `npm run build` is clean, so it is not a real failure.
- `README.md` is written and matches the app. `docs/README.md` still holds only the old Hey Koala PDF line.

## Gotchas learned
- A dev server left running keeps its port and its old environment. After changing `.env.local`, restart the server. Stop only the specific process holding the port, not every Node process.
- On Windows, an OpenRouter `401 Missing Authentication header` came from the key value in `.env.local` (the exact cause was never inspected). Updating the key with the OpenRouter key from the ForgeX email fixed it.
- Hindi and Kannada output has not been reviewed by a native speaker yet.
- Early scripts used a first name for the caller and named personal-detail fields; fixed in the prompt (unnamed caller, no named fields). Model output once included "Caller:" labels and narration that the voice would read aloud; `spoken()` in `lib/scenario.ts` strips them.
- Working agreement: after each phase, update both `phases.md` and `memory.md` before reporting done.
