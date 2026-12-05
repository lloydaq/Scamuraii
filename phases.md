# Scamuraii build phases

Team Monolith (Lloyd Dsouza, Om Patkar), ForgeX 2026 (5-6 December 2026).
Favor a working demo over polish. Status: `[x]` done, `[~]` in progress, `[ ]` not started.

## Phase 0: Setup
- [x] Read `AGENTS.md` and the Next.js route-handler docs in `node_modules/next/dist/docs/`.
- [x] Read the Hey Koala API spec (`https://worker.heykoala.ai/openapi.json`).
- [x] `npm install`.
- [x] `.env.example` switched from AWS/Bedrock to `OPENROUTER_API_KEY` and `OPENROUTER_MODEL`.
- [x] `.env.local` created with real keys (gitignored, never committed).
- [ ] Remove the unused `@aws-sdk/client-bedrock-runtime` dependency from `package.json`.

## Phase 1: Scenario generator (MVP step 1)
- [x] `lib/llm.ts`: OpenRouter chat-completions client (plain `fetch`, no new dependency).
- [x] `lib/scenario.ts`: scam types, languages, difficulties, safety prompt, output validation, fixed disclosure text.
- [x] `app/api/scenario/route.ts`: `POST {scamType, language, difficulty}` returns `{title, disclosure, opening, lines[], redFlags[{flag, safeResponse}]}`.
- [x] Verified: `npm run build` passes; endpoint returns 200 in English, Hindi and Kannada; invalid input returns 400.
- [x] Prompt tweaks: unnamed caller and no named personal-detail fields (checked on English parcel and relative scripts; Hindi and Kannada not re-checked).
- [ ] Native-speaker review of the Hindi and Kannada wording.

## Phase 2: Drill runner (MVP step 2)
- [x] `lib/heykoala.ts`: the only module that talks to Hey Koala, `synthesize(text, language)` calling `POST /tts` (MP3).
- [x] `app/api/tts/route.ts`: server proxy so the API key stays off the client; stores nothing.
- [x] Sarvam `bulbul:v3` with speaker `shubh` returns MP3 for en-IN, hi-IN and kn-IN (checked through `/api/tts`). Voice quality and accent not yet listened to.
- [x] `app/drill/page.tsx` and `components/drill-runner.tsx`: pick scenario, consent, start, play the disclosure first, then the opening and each line, live transcript, "Stop practice call" always available.
- [x] Landing page (`app/page.tsx`) with link to the drill.
- [x] `npm run build` and eslint clean; `/` and `/drill` return 200 in dev.
- [ ] End-to-end click-through in a browser (start, transcript, audio, stop). Automated browser attempt failed (tab unresponsive); needs a manual check.

## Phase 2b: User interaction (quick-reply choices)
- [x] Scenario format changed to `steps[{caller, choices[{text, safe, reaction}]}]` (3-4 steps, 3 choices each, at least one safe and one unsafe per step), validated in `lib/scenario.ts`. Spoken text is stripped of speaker labels and stage directions.
- [x] Drill runner: caller line, then tap-to-reply buttons, then the caller's reaction (voice fetched on tap). A safe reply or the last step ends the call. The user's choice appears in the transcript. Stop works at any point, including while waiting for a reply.
- [x] Coaching recap of the user's answers (safe or risky) plus a localized well-done or try-again message.
- [x] Checked with two real scenario calls (parcel, relative; English only). Not yet clicked through in a browser; Hindi and Kannada scenarios in the new format not yet generated.

## Phase 3: Coaching screen (MVP step 3)
- [x] `components/coaching.tsx`: red flags with the safe response for each, in the drill's language. Shown when the drill ends or is stopped; built from the scenario already fetched, so it makes no extra API calls.
- [x] Standing reminder (fixed text in en, hi, kn) to never share OTPs, PINs, card numbers or passwords.
- [x] `npm run build` and eslint clean. Not yet seen in a browser; Hindi and Kannada UI labels need a native-speaker check.
- [ ] Decide whether stopping early should show only the red flags the caller reached (currently shows all).

## Phase 4: Docs and wrap-up
- [x] `README.md`: setup, env variables, how to run a drill. States Claude runs through OpenRouter, served from AWS Bedrock.
- [ ] Open question: whether the hackathon requires calling Bedrock directly with the AWS SDK (needs AWS credentials we do not have). `@aws-sdk/client-bedrock-runtime` is kept in `package.json` for now.
- [ ] Final `npm run dev` and `npm run build` check.

## Phase 5 (optional, only if time remains)
- [x] Supabase logging of completed drills. Table `public.drill_logs` (migration `create_drill_logs`, project `supabase-aqua-blanket`) holds scam type, language, difficulty, ended_safely, steps_taken, stopped_early. RLS on with no policies, so only the server secret key can insert. No audio, transcript, reply text or personal details.
- [x] `app/api/log/route.ts` validates input and inserts; the drill runner posts once when a drill ends (fire and forget, failures never affect the drill). Tested: valid insert returns 200 and the row appears; invalid input returns 400. The test row was deleted.
- [ ] Not yet seen end to end from the UI (a full drill writing its row).
- [ ] The log route has no rate limit, so anyone who can reach it can add rows.
- [ ] Upgrade from `/tts` playback to a live interactive caller via Hey Koala `POST /webCall` (needs a public webhook URL and LiveKit client wiring).

## Non-negotiable safety rules (apply to every phase)
- Never impersonate a real bank, government body, police or real named person. Fictional names only (for example "SafeBank Demo").
- Every drill opens with a clear disclosure that it is a practice call and can be stopped at any time.
- Never ask for real OTPs, PINs, card numbers or passwords, even in a drill. Coaching teaches never to share them.
- Do not store audio or personal details beyond what is needed to run the drill.
