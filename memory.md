# Project memory: Scamuraii

Facts and decisions for anyone (human or AI agent) picking this project up. No secrets belong in this file.

## What it is
Consented, realistic fire drills for scam calls, for elderly users in India. The user opts in, a drill caller plays a scam-style script in Kannada, Hindi or English, then the user gets coaching on what to notice and what to do. Built by team Monolith for ForgeX 2026. See `phases.md` for progress.

## Source of truth: the idea brief
`C:\Users\Lloyd\Downloads\Scamuraii_Idea_Brief.pdf` (25 November 2026, 11 pages, ForgeX 2026 by Pace Wisdom). Where it disagrees with what was built first, the brief wins. Key points:
- Pitch: families give parents a consented, realistic practice call; the AI stops the moment the parent gives in, coaches them, and the family sees a report. Banks, NBFCs and insurers are the main paying customer (about 15 to 25 rupees per enrolled senior per month, an estimate); families are the entry point (99 rupees a month); companies and senior associations follow. Month-1 pilot: 50 seniors in Mangaluru. Success metric: share of seniors who hang up correctly by drill 3, and the drop in hang-up time.
- Flow: family signs up (parent's name, language, scam type, consent), the script is written fresh, the parent joins by link or QR, the AI plays the scammer, coaches on a slip, then the family report (score, hang-up time, weak spot, tips, harder next drill).
- Scenarios: digital arrest, KYC expiry, courier parcel, family emergency. Digital arrest is not built yet.
- Features: Core = realistic drills, instant coaching, live family dashboard, belt levels (White, Orange, Green, Black). Must = hang-up timer, weak-spot profile (authority, fear, secrecy, urgency), practise the right words. Should = family code word. Stretch = "Was that a scam?" helpline, drill from today's news. Later = real phone drills, bank-triggered drills.
- Intended tech: Hey Koala `POST /webCall` (LiveKit) with the agent's config fetched from our webhook (`/api/voice/config`); mid-call tools `log_red_flag` and `end_drill`; call-end webhook (`/api/voice/events`); Claude on Bedrock as brain (Haiku live, Sonnet for scripts and reports); Sarvam for Kannada, Hindi and voice; Supabase Realtime for the live dashboard; Vercel Mumbai. Tables: families, elders, scenarios, drills, red_flags (plus alerts).
- Hackathon rules: Hey Koala and AWS Bedrock are required. Our Bedrock access is the organisers' OpenRouter key, which they say is served from Bedrock. Demo is 6 December, 20 minutes: sign up a parent, a judge takes the drill live with slips on screen, coaching, report, then a second drill that passes. Fallback: phone hotspot plus a recorded video.
- Safety in the brief: consent in advance and stop any time; fictional agencies only (for example "Central Cyber Bureau"), never CBI, RBI or a real bank; never ask for or let anyone read out a real OTP, PIN, Aadhaar, PAN or account number; never imitate anyone's voice; end the drill with reassurance if the parent sounds distressed.
- What is built today is a turn-based tap-to-reply drill, not the live voice agent. It is the demo fallback and the data source for the family dashboard (each risky reply is a slip).

## Stack and decisions
- Next.js 16.4.6 (App Router, TypeScript), Tailwind 4, shadcn/ui. This Next.js has breaking changes: read the relevant guide in `node_modules/next/dist/docs/` before writing code (see `AGENTS.md`). Route handler `params` is a Promise.
- LLM: OpenRouter's OpenAI-compatible API at `https://openrouter.ai/api/v1`, not AWS Bedrock directly. Default model `anthropic/claude-haiku-5.5`, overridable with `OPENROUTER_MODEL`. `anthropic/claude-sonnet-5.5` also exists. The team key has a shared $50 budget and stops working on 6 December 2026, 11:59 PM IST. Haiku is the cheapest.
- After ForgeX (7 Dec 2026): the event key has expired. `AI_PROVIDER=gemini` with `GEMINI_API_KEY` switches to Google AI Studio (OpenAI-compatible endpoint; OpenRouter-only fields `provider` and `reasoning` are not sent). Without any working key the tap drill plays ready-made English calls from `lib/ready-scenarios.ts`, and the browser reads lines aloud if Hey Koala voice fails.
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
- Deployed: Vercel project `scamuraii` (team `lloyd25dsouza-5754`), production from `main`, public at `https://scamuraii.vercel.app`. All env vars are set on Vercel (Supabase ones come from the Vercel-Supabase integration). Env vars only apply after a redeploy. The redesign and rate limit are in the working tree but not yet committed or deployed. The demo fallback (Phase 7) is planned in `phases.md`, not built. The OpenRouter key expires 6 December 2026, 11:59 PM IST, so the live demo needs the fallback.
- The MVP is committed (`24afef0`) and pushed on branch `feat/scam-drill-mvp` of `lloydaq/Scamuraii`. The user opened the pull request into `main` by hand because the GitHub CLI is not installed here; its merge status was not verified.
- `@aws-sdk/client-bedrock-runtime` is kept in `package.json` and unused. The user said Bedrock must be used; open question is whether that means direct SDK calls (needs AWS credentials we do not have) or just the OpenRouter-to-Bedrock route we already use.
- `npx tsc --noEmit` reports `LayoutProps` not found in `app/layout.tsx`. This comes from the Next-generated global type; `npm run build` is clean, so it is not a real failure.
- `README.md` is written and matches the app. `docs/README.md` still holds only the old Hey Koala PDF line.

## Family product (built)
- Flow: `/family` sign-up (alias and language per parent, attestation) -> secret dashboard link `/family/<token>` plus per-parent `/join/<invite>` links with QR. Tokens are 32 hex characters generated server-side; they are the only credentials (a known shortcut instead of accounts). Every query is scoped to the token's family or parent.
- API: `POST /api/family`, `GET /api/family/[token]`, `GET /api/join/[invite]`, `POST /api/drill` {type: start | slip | finish}. Logic in `lib/stats.ts` (score, belt, weak spot, rule tips), `lib/dashboard.ts` (summaries), `lib/report.ts` (model tips with fallback), `lib/supabase.ts` (server-only admin client).
- Tables are in `supabase/schema.sql`. Dashboard polls every 3 seconds; limit is 600 requests per 10 minutes per client.
- Slips store the parent's tapped reply text (generated options, never typed by the parent) with the tactic and seconds into the call. Hang-up time is seconds from the first caller line to the first safe reply.
- Scenarios now carry `tactic` per step and per red flag. Digital arrest is the fourth scenario.
- Gotcha: the Supabase connector asks for confirmation on `delete` statements; the prompt can time out after 10 minutes, so just call again.

## Live voice (built, untested with a real call)
- Source: `Web Call API — Integration Guide.pdf` (4 pages, Downloads). Flow: our backend calls `POST /webCall` (X-API-Key) with `webhook_url` and `metadata`; response has `token`, `room_name`, `agent_name`; the browser joins LiveKit with the token. The agent POSTs `{room_name, phone_number, metadata}` to the webhook and we must reply within 10 seconds with a config. Config fields: `system_prompt`, `first_message` (spoken word for word), `stt_config`, `llm_config`, `tts_config` (each `{provider, config:{...}}`), `tools` (HTTP tools with `method`, `url`, `headers`, `parameters[{name,type,description,required,location}]`), `thinking_sound`, `background_sound`, `max_call_duration`, `max_silence_seconds`, `inactivity_timeout` and `inactivity_message`, `call_event_webhook`, `metadata`. `{"allow": false}` refuses the call.
- Providers (from `GET /providers`): LLM `bedrock` (native AWS Bedrock; ids need the `global.` or `apac.` prefix), STT `sarvam` (`saaras:v3`), TTS `sarvam` (`bulbul:v3`, config keys `model`, `language`, `voice`). We use Haiku 4.5 on Bedrock, Sarvam for speech, voice `shubh`.
- Current live-call settings: Bedrock Haiku 4.5 at temperature 0.3. STT for English is `google` `chirp_3` with `en-US` (Hey Koala lists only en-US for Google, and has no "genai" STT provider); Hindi and Kannada STT stay on Sarvam `saaras:v3`. Listing: `GET /providers?type=stt&provider=google`.
- Code: `lib/voice.ts` (HMAC credential, system prompt, agent config), `lib/finish.ts` (shared drill closing: score, belt, report), `lib/app-url.ts`, routes under `app/api/voice/`, `components/voice-call.tsx`. A spoken drill passes if the parent hung up or refused without a big slip (see Scoring below). The webhook, tools and events are all protected by an HMAC of the drill id keyed by `TOOL_SECRET`.
- Env needed for voice: `TOOL_SECRET` (random string), optional `APP_URL` (public address if it differs from the request origin). No LiveKit address: the browser SDK `@heykoalaai/client` (v0.2.0, maintained at Pace Wisdom) joins with just the token. Its API: `new HeyKoalaCall()`, `start({token})`, `end()`, `toggleMute()`, events `status` (connecting, listening, thinking, speaking, ended), `transcript` ({id, text, final, speaker}), `muted`, `error`, `ended`. Second guide: `HeyKoala_API_Integration_Guide (3).pdf` (Downloads). Sarvam TTS config keys are `model`, `target_language_code`, `speaker`. The Hey Koala agent must be able to reach our webhook, so test on `https://scamuraii.vercel.app`, not localhost or a Vercel preview.
- Unknowns until a real call: call-end event payload (logged by `/api/voice/events`), whether the agent can hang up by itself, Kannada quality.
- Tool use tip: PDF text extraction needed `pypdf`, installed only into the session scratch folder (the simple stdlib extractor fails on this PDF).

## Backup talk mode (built)
- Why: it was built while the LiveKit address looked missing. It turned out the Hey Koala SDK needs no address, so the live call is now the main path and talk mode is the fallback if the live call cannot connect (or the agent cannot reach our webhook, for example when testing on localhost).
- What: `components/talk-call.tsx` (browser SpeechRecognition for the parent, `/api/tts` Hey Koala voice for the caller), `app/api/talk/start` and `app/api/talk/turn` (Claude via OpenRouter, `talkPrompt` in `lib/voice.ts`, JSON reply `{say, slip, end}`; the server records the slip and closes the drill). Drills use `mode = 'voice'`, so they only pass if the parent hangs up with no slip.
- Parent page logic (`components/drill-runner.tsx`): in invite mode the main button is "Start voice call" (live Hey Koala); if it cannot connect, the call screen offers "Talk to the caller in this browser"; "Practise by tapping instead" is always there.
- Limits: needs Chrome; turns take a few seconds; each turn costs one model call plus one voice request (talk-turn limit 150 per 10 minutes per client, talk-start 15).
- Gotcha: shell heredocs eat backslashes in this environment (`"
"` becomes a real newline). Use the editor tool, or write script files, for anything with escapes.

## Call screen and speed (built on branch feat/call-ui)
- `components/call-screen.tsx` is the shared phone-call UI (always dark, practice badge always visible); `voice-call.tsx` (live, starts on Accept so the browser has a fresh click for microphone and audio) and `talk-call.tsx` (browser backup) both render it. Speaker toggles volume 1.0 / 0.45 on every audio element (`watchAudioVolume` follows the SDK's own audio tags).
- Voice model: `TTS_MODEL` and `CALLER_VOICE` in `lib/heykoala.ts` are the single source for both the agent config and `/api/tts`. `bulbul:v4-flash` voices are per language (`*_kn_*`, `*_hi_*`, `*_en_*`); `shubh` only exists on `bulbul:v3`.
- Production on 5 December evening was missing `TOOL_SECRET`, so live calls fell back; the live call only exists on the parent's `/join/<invite>` page, not on `/drill`.
- A teammate merged PR #4 (lantern theme, dark mode via next-themes, brief content on the landing page, `lib/brief.ts`). Start new work from `origin/main`.
- If the user's own `npm run dev` is on port 3000, use it instead of starting another, and do not run `next build` at the same time.

## Accounts (built on branch feat/accounts)
- Decisions by the user: parent links their phone once with no password (Supabase anonymous sign-in); child uses email and password.
- Browser Supabase is used only to log in (`lib/supabase-browser.ts`, separate storage keys `scamuraii-child` and `scamuraii-parent`, so both roles work on one laptop). Every data call goes to our API with the access token; `lib/auth.ts` verifies it with the service client. No RLS policies needed.
- Data: `families.owner_id` (child), `elders.user_id` and `elders.consented_at` (parent phone), `calls` table (pending, started, done, declined, cancelled), `drills.call_id`. `lib/calls.ts` `resolveCall` makes a sent call fix the scam type and level; `finishDrill` marks the call done.
- Pages: `/login`, `/home` (child), `/link/[invite]` (parent links once), `/parent` (parent phone; rings on a new call). The older secret-link pages `/family`, `/family/[token]` and `/join/[invite]` still work.
- Needs in Supabase: anonymous sign-ins on, email confirmation off for the demo. Needs `NEXT_PUBLIC_SUPABASE_ANON_KEY` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in the browser.
- Testing tip: a temporary dev-only route that creates confirmed users with the admin API and signs them in with a separate client (never the shared admin client) gives real tokens for API tests; delete users and the route afterwards.

## Speed notes
- Answering is fast because `calls.script` is prepared in `/api/me/calls` with `after()` from `next/server` (route `maxDuration = 60`). Start routes use `call.script` and only generate if it is not ready.
- `/api/voice/start` returns `{fallback: true}` (503) when the live call cannot work: no `TOOL_SECRET`, or `appUrl` is localhost. `VoiceCall` then calls `onFallback()` straight away. On localhost the live call can never connect, because Hey Koala must reach our webhook over the internet.
- `chatJson` options: `maxTokens`, and `fastest` (OpenRouter `provider: {sort: "latency"}`), used for talk turns.
- Vercel Hobby keeps runtime logs for 1 hour only (`since` must be under 60m).

## Conversation rules (Phase H)
- One shared prompt body `drillRules()` in `lib/voice.ts` for both the live agent (`systemPrompt`, tools) and talk mode (`talkPrompt`, JSON `{say, slip{tactic, quote, major}, end}`). Change the conversation there, once.
- The user asked for the caller to extract personal info. Decided: the caller fishes with safe questions only and treats "yes, I will share it" as the slip; it never asks for real OTP, PIN, Aadhaar, PAN, card or account numbers (a voice agent cannot cut in before a parent finishes saying a number, and it would end up in transcripts and recordings). This is also the brief's own non-negotiable rule.
- Lesson: never cap output tokens tightly for Indic languages; Kannada and Hindi use many more tokens per word.
- `finishDrill` closes and scores at once and writes the report with `after()`; it must be called inside a request.

## Caller name and ringing (Phase I)
- `elders.call_name` is how the AI addresses the parent (set by the child, required for new parents); it is passed to `generateScenario`, `systemPrompt`/`talkPrompt` (via `drillRules`). It is sent to the model, so treat it as data the child chose to share; `cleanCallName` strips prompt-injection characters.
- Call statuses: pending, started, done, declined, cancelled, missed. Only pending rings. `expireStaleCalls` runs in `/api/parent/me` and `/api/me/calls`.
- Header auth state: `AccountLink` (client) reads the child's Supabase session; the header itself stays a server component.

## Languages and names (Phase J)
- `calls.language` overrides the parent's language for one call; start routes use `call.language ?? elder.language`.
- `addressingRule(scamType, callName)` is the single naming rule for script writing and both call modes. Family titles are listed in `FAMILY_TITLES`.
- Lesson: the script writer must be told to use Devanagari or Kannada script (it once wrote romanised Hindi after seeing a Latin "Appa"); `validateScenario` now rejects scripts whose caller lines lack the native script.
- Demo plan lives in `docs/demo-script.md`.

## Profile (Phase K)
- `/profile` is the child's profile (tabs in `components/profile-page.tsx`); `/home` stays the place to send calls. The header's Profile button goes to `/profile`.
- The written analysis is rule-based (`describeParent` in `lib/analysis.ts`), so it is instant and always matches the numbers; AI tips come from the latest report.
- Account changes (name, password) go straight to Supabase Auth from the browser (`updateUser`), no server route.
- Removing a parent cascades to their drills, slips and calls; the UI asks to confirm with that consequence spelled out.

## Good moves and script speed (Phase M)
- `good_moves` table holds what the parent did well; slips stay negative-only, so every slip count and the voice pass rule are unchanged.
- Spoken calls use `generateScenario(..., { voice: true })`: no choices, 3 steps, 3 red flags. The full format (with tap choices) is only for `/api/scenario` (tap mode). Kannada full scripts took 31 s.
- `waitForScript(callId)` in `lib/calls.ts`: start routes wait up to 20 s for the background script before writing one.
- Tool-calling agents go silent while a tool runs: always instruct "speak first, then call the tool in the same turn".

## Scoring (Phase O)
- `scoreDrill(passed, {minor, major, goods})` in `lib/stats.ts`: 100, minus 15 per small slip, minus 35 per big slip, plus 5 per good move (up to 3). Passed drills score 50 to 100; not passed drills are scaled into 0 to 45, so a pass always beats a fail.
- Slip size is `slips.major` (voice tool `severity`, talk-mode `slip.major`; the 3rd slip is always big). Only a big slip fails a spoken drill; small slips lower the score. This matches what the prompts already tell the AI ("hung_up" = refused or hung up without a major slip).
- The AI report gets slip sizes and the good moves, and praises a good move before advising.
- Old drills were not re-scored (old slips have no size; rewriting live scores needs the user's go-ahead).

## Live calls on Vercel (Phase V)
- Production has no `TOOL_SECRET` on purpose (moved to Preview on 6 December 2026): calls use the browser talk mode. Live Hey Koala calls on the public site timed out at the page's 15 s connect limit after the agent fetched its config; not yet solved.
- Zespan was tried and removed; it did not cause the failures. Do not re-add it without a working live call first.
- Hey Koala lists only `model` as a Bedrock `llm_config` field; we also send `temperature`. Check this if the agent never speaks.
- Logs on the Hobby plan last 1 hour: read them right after a test call. Drill `connected_at` shows when Hey Koala fetched the config.

## Endings (Phase U)
- THE ENDING in `drillRules` (`lib/voice.ts`): practice-call notice, feedback naming the actual slip and one good move, goodbye. In talk mode the turn message lists the recorded slips and good moves, and forces the ending when the person says they are hanging up or after two good moves without a big slip (the model, without thinking, kept pressuring otherwise).
- `/api/talk/turn` skips a slip or good move whose words repeat one already recorded (`same()`).
- Kannada spoken scripts stream the English storyline (`writeScenario(..., onText)`) and start `translateOpening` as soon as `firstCallerLine` finds the complete opening.

## Strangers only (Phase T)
- `addressingRule(callName)` no longer takes the scam type: every caller is a stranger and uses the parent's name, or asks it if none (or only a family title) is stored. `/api/me` returns an old family title as `callName: null`; the add and edit routes refuse family titles (`NOT_A_FAMILY_TITLE` in `lib/calls.ts`).
- Relative in trouble: `SCAM_TYPES.relative` makes the opening ask the relative's name and never invent one (the model invented names until told this explicitly); `RELATIVE_CALL` in `lib/voice.ts` adds the live rules (volunteering the name = small slip).
- Spoken scripts have length limits in the "Format: voice" rule; without them English lines ran 250 to 300 characters.

## Timeouts and Kannada scripts (Phase S)
- `lib/llm.ts`: `chatJsonStream` aborts if the first words take over 8 s (`FIRST_WORDS_MS`), everything over 45 s (`WHOLE_REPLY_MS`); `synthesize` has a 15 s timeout and one retry. Before this, one stalled request froze a call for about a minute.
- Spoken scripts ("Format: voice"): only step 1's caller line is in the call's language; later steps, title and red flags are English notes. Kannada ignores that instruction, so Kannada spoken scripts are written in English and `translateOpening` translates the opening (limit 500 characters; Kannada runs longer than English). Validation checks native script only on the opening for spoken scripts.

## Captions and dev double mount (Phase R)
- Talk-mode captions: `callerLine()` in `components/talk-call.tsx` reveals words with `wordsUpTo(text, fraction)` from the clip's playback position; the parent's caption uses interim speech results, but only `isFinal` words become the reply (so mute or hang-up mid-sentence sends nothing).
- React dev mode mounts effects twice. Effects that start a call must not mark themselves started before their timer runs, and must use a per-run cancel flag (`stopped()`), not only a shared ref.
- Spoken-call scripts use `noThinking` (Hindi about 6 s). Kannada stays about 13 to 15 s.

## Live-call config follows the guide only (Phase Q)
- `buildAgentConfig` returns only the fields in `HeyKoala_API_Integration_Guide (3).pdf`: model_type, system_prompt, first_message, uninterruptible_greeting, stt_config, llm_config, tts_config, tools, vad_config, call_event_webhook. Removed the undocumented thinking_sound, background_sound, max_call_duration, max_silence_seconds, inactivity_timeout, inactivity_message and the reply's metadata (the drill id travels in the /webCall metadata). Tool parameters omit `location` (default body).
- With max_call_duration gone, the live call relies on the prompt to end (coaching capped at 3 turns, proper ending). The browser talk mode still has its own caps.

## Talk-mode speed (Phase P)
- `/api/talk/turn` answers with NDJSON lines: `{"say": sentence}` as each is ready, then `{"done": true, "say", "end"}` or `{"error"}`. `components/talk-call.tsx` `speakStream` voices and plays each sentence as it arrives.
- Conversation turns pass `noThinking: true` (OpenRouter `reasoning: {enabled: false}`): Haiku 5.5's hidden thinking added about 1 to 1.5 s before the first word. Without thinking the model must decide `slip` before `say` (field order in `talkPrompt`), or it keeps playing the caller after a big slip.
- One Kannada turn once took 12 s (provider spike); not handled with a timeout.

## QA notes (Phase N)
- `expireStaleCalls` judges a "started" call by its drill's `started_at` (not the call's `created_at`); if the drill already ended, the call is set to done.
- Don't add `md:text-sm` back to `components/ui/input.tsx`: it beats the `text-lg` pages pass in.
- In `app/globals.css`, use `--app-font-sans` and `--app-font-heading` for plain CSS. Tailwind's `@theme inline` font variables are not defined at runtime, so `var(--font-sans)` is empty in dev.
- QA was done with a temporary `app/api/dev-auth` route (test users, data peeks); it was deleted afterwards. Recreate it only for testing and never commit it.

## Design notes
- Palette (in `app/globals.css`): mist `#eef0ee`, panel `#fafbfa`, ink `#1f2430`, indigo `#2e3f72` (primary), pine `#2f6b55` (safe, `text-safe`), madder `#9c3f37` (risky, `text-risk`), stone `#c5cbc6` (borders). Keep it free of neon and pure black.
- Fonts are loaded in `app/layout.tsx`: Atkinson Hyperlegible Next (body), Literata (headings), Noto Sans Devanagari and Kannada. Build prints a harmless warning about a missing fallback-font override for Atkinson.
- The ensō is `components/enso.tsx` (a tapered filled shape revealed by an SVG mask). Setup choices use `components/option-group.tsx` (native radios). Chrome text is English; the dialogue, reply prompt and coaching are in the drill's language.
- Rate limit is `lib/rate-limit.ts`, applied at the top of each API route. Limits: scenario 20, tts 200, log 40 per 10 minutes per client IP, in memory per instance (best effort on Vercel). In local dev every request shares the IP "unknown", so heavy testing can hit 429; restart the dev server to clear it.
- Browser automation quirk: clicking the consent checkbox by element ref does not register; clicking its coordinates does.

## Gotchas learned
- A dev server left running keeps its port and its old environment. After changing `.env.local`, restart the server. Stop only the specific process holding the port, not every Node process.
- On Windows, an OpenRouter `401 Missing Authentication header` came from the key value in `.env.local` (the exact cause was never inspected). Updating the key with the OpenRouter key from the ForgeX email fixed it.
- Hindi and Kannada output has not been reviewed by a native speaker yet.
- Early scripts used a first name for the caller and named personal-detail fields; fixed in the prompt (unnamed caller, no named fields). Model output once included "Caller:" labels and narration that the voice would read aloud; `spoken()` in `lib/scenario.ts` strips them.
- Working agreement: after each phase, update both `phases.md` and `memory.md` before reporting done.
- Ringing (parent phone): browsers only play sound after a tap, so `lib/ringtone.ts` uses one shared `<audio>` element unlocked by the parent's first tap ("Turn on ringing" or any tap on `/parent`) and reused for every call. Never create a fresh audio player per call, and never close the unlocked one. A locked phone or closed tab cannot ring.
