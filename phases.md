# Scamuraii build phases

Team Monolith (Lloyd Dsouza, Om Patkar), ForgeX 2026 (5-6 December 2026). Source of truth: the idea brief (see `memory.md`).
Favor a working demo over polish. Status: `[x]` done, `[~]` in progress, `[ ]` not started.
Demo is 6 December (20 minutes): sign up a parent, a judge takes the drill, slips appear live, coaching, report, then a second drill that passes. The OpenRouter key stops on 6 December 11:59 PM IST.

## Done: foundation (phases 0 to 2c of the first plan)
- [x] Next.js app, OpenRouter client (`lib/llm.ts`), Hey Koala TTS module (`lib/heykoala.ts`), scenario generator with a fixed practice-call notice and safety prompt, validation and spoken-text clean-up.
- [x] Turn-based tap-to-reply drill with live transcript, Stop at any time, and a coaching screen in the drill's language (en, hi, kn).
- [x] Anonymous metadata log (`drill_logs`, RLS on, no policies), rate limit on all API routes, calm indigo and mist design with the brush ensō, Atkinson Hyperlegible Next.
- [x] Deployed on Vercel (`https://scamuraii.vercel.app`, Supabase integration plus OpenRouter and Hey Koala keys); API smoke test passed.
- [x] README, `phases.md`, `memory.md`; MVP merged to `main` as PR #2.

## Phase A: Scenarios and pressure tactics
- [x] Every caller step and red flag carries a pressure tactic (authority, fear, secrecy, urgency, payment, link); unknown values fall back to urgency instead of rejecting the scenario.
- [x] Digital arrest scenario added (fictional "Central Cyber Bureau"). Safety prompt now also bans CBI, RBI, police and other real agencies, and asking for Aadhaar, PAN or account numbers. Checked with one generated scenario: fictional agency, tactics spread across authority, fear, secrecy and payment, no secrets requested.

## Phase B: Families, consent and data (brief phases 4 to 5)
- [x] Schema in `supabase/schema.sql`, applied to the project: `families`, `elders`, `drills`, `slips` (plus the older anonymous `drill_logs`). Parents are identified by an alias only. RLS on, no policies. Test data deleted.
- [x] `/family` sign-up (one or two parents, alias and language, attestation that they agreed) creates a family, returns a secret dashboard link and one invite per parent.
- [x] `/join/[invite]` greets the parent, shows belt and suggested scenario, takes their own consent, and runs the drill in their language.
- [x] `POST /api/drill` (start, slip, finish) saves events as they happen. Checked: bad tokens 404, a drill id from another parent is rejected, finishing twice is idempotent, at most 10 slips per drill.

## Phase C: Live family dashboard and report
- [x] `/family/[token]` refreshes every 3 seconds (polling, not Supabase Realtime, so no public keys or policies are needed). Shows slips with time into the call, hang-up time and trend, weak-spot tactic with bars, belt, suggested next drill, QR code and copy link for each parent's practice link.
- [x] Score per drill (replaced in Phase O) and belt from passed drills weighted by level (1 point Orange, 3 Green, 6 Black).
- [x] AI report on finish: tips for the family in English and for the parent in their language, rule-based family tips as fallback. Checked with a real Kannada report.
- [x] API-level flow test passed end to end; dashboard and join page checked in a browser.
- [ ] Not yet checked in a browser: a full family drill (the parent's real tap-through), the sign-up form, phone-sized screens, and the deployed site.
- [ ] Parent-language tips (`elderTips`) are stored but not yet shown anywhere.
- [ ] Optional family code word.

## Phase D: Live voice agent (the brief's core differentiator)
- [x] Guide read (`Web Call API — Integration Guide.pdf`) and the provider catalogue checked. Hey Koala has a native `bedrock` LLM provider (this is how the Bedrock rule is met: Claude Haiku 4.5 `global.anthropic.claude-haiku-4-5-20251001-v1:0`), Sarvam STT `saaras:v3` and Sarvam TTS `bulbul:v3` for en-IN, hi-IN and kn-IN.
- [x] `POST /api/voice/start` writes the script and creates a voice drill, then calls Hey Koala `POST /webCall`. `POST /api/voice/config` is the agent's config webhook (prompt, first message with the fixed practice notice, models, tools, call-event webhook). `POST /api/voice/tools/[tool]` handles `log_red_flag` and `end_drill`. `POST /api/voice/events` closes a drill if the parent just closes the tab.
- [x] Per-drill HMAC credential (`TOOL_SECRET`) protects the webhook, tools and events. Tested locally with signed and forged requests: forged and unsigned are refused, slips and the end tool write correctly, a second end call and a config call after the end are ignored.
- [x] Two-phase prompt: unnamed caller from a fictional organisation, then coach on the first slip (reveal it is practice, explain the warning signs, have the parent practise the safe reply), or a warm "well done" if they hang up. Hard rules: no OTP, PIN, Aadhaar, PAN or account numbers, fictional names only, end immediately if the parent sounds distressed.
- [x] `components/voice-call.tsx` uses Hey Koala's browser SDK `@heykoalaai/client` (from the second guide, `HeyKoala_API_Integration_Guide (3).pdf`): `call.start({ token })`, status events, live captions, mute and a large Hang up button. No LiveKit address is needed. The parent's page offers "Start voice call" or "Practise by tapping instead"; if the live call cannot connect within 25 seconds the screen offers the browser talk mode.
- [x] Config corrected from the second guide: Sarvam TTS keys are `target_language_code` and `speaker`; added `model_type: standard`, `uninterruptible_greeting` (the practice notice cannot be talked over), a slower `vad_config` for elderly speakers, `call_events`, and noise cancellation (`krisp_viva`, level 75) on the web call.
- [ ] Needs `TOOL_SECRET` (any long random string) set on Vercel. The webhook must be reachable from the internet, so the first real call test has to run on the public production URL (preview URLs sit behind Vercel login).
- [ ] Real-call test by a person with a microphone: not possible from here. Unknowns to confirm in that test: whether the agent can end the call itself after `end_drill`, what the call-end event payload looks like (it is logged), Kannada voice quality, and latency.
- [x] BACKUP, no LiveKit address needed: browser talk mode (`components/talk-call.tsx`, `POST /api/talk/start`, `POST /api/talk/turn`). The parent speaks, Chrome's speech recognition turns it into text (en-IN, hi-IN, kn-IN), our server plays the caller one turn at a time with Claude (same prompt, safety rules and slip logic), and Hey Koala reads the reply aloud. Slips go straight to the family dashboard. Offered on the live call screen as "Talk to the caller in this browser" if the live call cannot connect. Tested in English at API level: caller phase, slip caught, coaching, safe phrase practised, drill closed and scored.
- [ ] Not tested: real microphone and speech recognition (needs Chrome and a person), Kannada and Hindi recognition quality, turn latency (expect a few seconds), Safari and Firefox (show a "use Chrome" message).
- [x] Noise cancellation is on for web calls (`krisp_viva`, level 75).
- [x] Faster replies: Sarvam `bulbul:v4-flash` voices (measured about 1.0 s per line instead of 1.5 s with `bulbul:v3`; male conversational voices `deven_en_conversation`, `amit_hi_conversational`, `chetan_kn_conversation`), one or two sentences per turn, turn-taking close to the guide's defaults, and a soft typing sound while the caller "thinks".
- [x] Phone-style call screen (`components/call-screen.tsx`) for both the live call and talk mode: full screen, "Practice call · not a real call" badge always visible, incoming call with Accept and Decline (live call), "Unknown number" with a timer, live captions, round Mute and Speaker buttons and a big red Hang up. Speaker switches between full and quieter volume (browsers cannot route to the earpiece). Checked in a browser: incoming screen and the failure screen with the talk-mode fallback.
- [ ] Not yet seen: the in-call screen during a real call, on a phone.

## Phase F: Accounts (child logs in, sends calls; parent's phone linked once)
- [x] Supabase Auth. Child: email and password (`/login`). Parent: one-time phone link `/link/<invite>` with their own consent; the phone keeps an anonymous Supabase session, so no password.
- [x] Child home `/home`: add parents (alias, language, consent), QR code and link to connect each parent's phone, send a practice call (choose parent, scam type, level; suggested next level shown; consent tick each time), and see every call's status and feedback (slips with times, pass or not, score, hang-up time, tips for the family, tips the parent heard), weak spot and belt.
- [x] Parent phone `/parent`: waits quietly and rings (incoming call screen) only when the family sends a call. The parent cannot change the scam type or level (the server takes them from the call). Decline is recorded and shown to the child.
- [x] Server: `lib/auth.ts` checks the Supabase token on every new route; tables stay locked (no browser database access). Routes: `GET /api/me`, `POST /api/me/parents`, `POST /api/me/calls`, `POST /api/parent/link`, `GET /api/parent/me`, `POST /api/parent/calls/[id]/decline`. Voice and talk start take an optional `callId`.
- [x] Tested end to end with real tokens (22 checks): consent required everywhere, a stranger cannot send a call to someone else's parent, the parent only sees the child's call, the server keeps the child's scam type even if the phone asks for another, feedback reaches the child, decline shows up, a finished call cannot be taken again. Test users and data deleted.
- [ ] Supabase settings (the user): turn on "Allow anonymous sign-ins" and turn off "Confirm email" (Authentication > Sign In / Providers). Locally add `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`) to `.env.local`; Vercel already has it from the Supabase integration.
- [ ] Not yet seen in a browser: logging in, the child home with data, linking a phone, a call ringing on the parent page.
- [ ] Later: email notification to the child when a call finishes; cancel a waiting call.

## Phase G: Faster calls (branch feat/faster-calls)
- [x] The script is written in the background (`after()`) the moment the child sends a call, and saved on the call. Measured: send 0.5 s, script ready about 9 s later; answering then starts in 0.5 s instead of 5 to 10 s.
- [x] If the live call cannot work (no `TOOL_SECRET`, or the site is on localhost so Hey Koala cannot reach the webhook), `/api/voice/start` answers at once with `fallback: true` and the phone goes straight to browser talk mode: 0.1 s instead of a 25 s wait. The connect timeout for a real live call is 15 s (was 25 s).
- [x] Talk mode fetches the practice notice and the opening line's voices at the same time. Caller replies are capped (350 tokens) and routed to OpenRouter's lowest-latency provider (measured about 1.4 s against 1.6 s on a short reply). A full caller turn is still about 3 s of model time plus about 1 s of voice.
- [ ] The real live call (Hey Koala, streaming) is the fastest path; it needs `TOOL_SECRET` on Vercel and a test on the public site.

## Phase H: Longer, realistic calls with a proper ending (branch feat/longer-calls)
- [x] Fixed a bug from Phase G: the 350-token cap cut Kannada and Hindi replies mid-JSON ("Unexpected end of JSON input" on the live site), so talk mode errored and ended the call. Now 1200 tokens, one automatic retry, and if a reply still fails the caller says "Sorry, the line is not clear, could you say that again?" instead of ending.
- [x] Longer escalating call (about 6 to 10 caller turns): authority, then fishing with safe questions only (bank or branch city, UPI or net banking, anyone at home, family names, an SMS just now, going to the bank or ATM, keeping it confidential), then pressure, then the big ask. Minor slips (answering a fishing question, agreeing to stay on or keep it secret) are recorded live and the caller keeps going; a major slip (agreeing to pay, install, open a link, go to an ATM, share any code, or starting to say a number) or a third slip switches to coaching at once.
- [x] Safety kept: the caller never asks for an actual OTP, PIN, password, CVV, card, account, Aadhaar or PAN number, date of birth, full address or exact savings; it asks whether they WILL do something and the "yes" is the slip. Any digits that reach a stored slip are replaced with "[number removed]" (`lib/redact.ts`).
- [x] Proper ending: coaching recaps what they agreed to, has them say the safe line once, then a warm goodbye; coaching is capped at 3 turns and the server forces a wrap-up after 14 caller turns. Talk mode says a goodbye even when it runs out of turns.
- [x] End screen on the parent's phone (`components/call-result.tsx`, `GET /api/drill/result`): how it went and tips in their language (standard tips if the AI tips take over 15 s).
- [x] Faster feedback: closing a drill is instant and the AI report is written in the background (`after()`), so the child's page shows the call as done at once and the tips about 7 s later. The voice tools reply immediately, so the agent no longer waits on the report.
- [x] Live call: snappier turn-taking (silence 0.5 s, endpointing 0.25 to 1.2 s), calls up to 9 minutes, slip tool has a minor or major severity. If the live agent ends without calling `end_drill`, the phone closes the drill itself.
- [x] Tested end to end in English and one Kannada turn (throwaway users, deleted).
- [ ] Talk-mode replies still take about 3 to 5 s each (model time). The live Hey Koala call is the fast path, and the live site's logs show calls are still falling back to talk mode, so `TOOL_SECRET` is most likely still missing on Vercel.

## Phase I: Ringing, profile and caller name (branch fix/ringing-profile-callname)
- [x] Opening the parent's page rang by itself: a call stuck as "started" (from the earlier cut-off bug) counted as ringing. Now only "pending" calls ring; unanswered calls older than 1 hour and calls abandoned part-way (over 20 minutes) become "missed" (`expireStaleCalls` in `lib/calls.ts`, run when the parent's page checks and when the child sends). The child sees "Missed". Stale calls no longer block sending a new one.
- [x] Header shows "Profile" (with the first letter of the email) instead of "Log in" once the family member is logged in, and stays in step on log in and out (`components/account-link.tsx`).
- [x] "What should the caller call them?" is required when adding a parent and can be changed on the family page (`PATCH /api/me/parents/[id]`). The name goes into the prepared script and both the live agent and talk mode prompts, which must use exactly it and no other family title. Tested: a relative-in-trouble call named "Ajji" said "Ajji, it's me, your grandson" and never "Grandma" or "Appa". Quotes and brackets are stripped from the name before it reaches the AI.
- [ ] Parents added before this change have no caller name; the family page asks for one (the caller is polite without a name until then).

## Phase J: Language per call, smarter names, demo script (branch feat/call-language-names)
- [x] The child picks the language for each call (defaults to the parent's usual language); the script, the voice, the ringing screen and the end screen all follow it (`calls.language`).
- [x] Names: a relative-in-trouble caller uses the family's name for the parent (for example Appa). A stranger (officer, bank, courier) uses a real name if the family gave one; if the family only gave a family title like "Appa", the stranger asks "May I know your good name?" and uses the answer. Giving a name is not a slip (`addressingRule`, `isFamilyTitle` in `lib/scenario.ts`).
- [x] Hindi and Kannada scripts must be in Devanagari and Kannada script (a Hindi test came back romanised); a script in Latin letters is rejected and rewritten.
- [x] Tested: Kannada KYC call for a parent whose usual language is English asked the name, then said "ರಮೇಶ್ ಜೀ" and never "Appa"; Hindi relative call opened "अप्पा, मैं आपका भांजा बोल रहा हूँ…"; Kannada and Hindi voices generated (1.2 to 1.9 s).
- [x] Demo script: `docs/demo-script.md` (checklist for tonight, 20-minute run of show, likely questions, what to do if something breaks).
- [ ] Not tested: Kannada and Hindi on the real live Hey Koala call (Sarvam speech-to-text), and Chrome's speech recognition for Kannada in talk mode. Native-speaker review still open.

## Phase K: Ringing sound on the parent's phone (branch claude/amazing-noether-t187mh)
- [x] Fixed: no sound when a call arrived on the parent's phone. The old ringtone made a new Web Audio context for each call, outside any tap, which phones keep muted; "Turn on ringing" also closed its context at once, throwing the permission away; and iPhone mutes Web Audio on the silent switch.
- [x] Now `lib/ringtone.ts` generates the ring as a WAV loop and plays it through one shared `<audio>` element that a tap unlocks once and every later call reuses (it also rings with the iPhone silent switch on). "Turn on ringing" plays one short test ring; any tap on the parent page also unlocks sound; vibration repeats with each ring on Android. The parent page keeps the screen awake (Wake Lock) while waiting.
- [x] Checked in Chromium: the WAV plays, the test ring stops after 1.5 s, a call arriving later with no tap rings with sound, hang-up stops it, a second call rings again. `npm run build` and lint pass.
- [ ] Not yet heard on a real iPhone and Android phone. A locked phone or a closed tab cannot ring: the page must stay open (the screen lock keeps it on).
- [x] Faster ring: the parent page checks for a call every 2 s (was 4 s) and the "about to ring" pause is 1 s (was 2.5 s), so the phone rings within about 3 s of Send. `/api/parent/me` limit raised to 1500 per 10 minutes because phones on one wifi share an IP.
- [x] Parent page: "Getting ready…" with the ensō while loading; a large "Turn on ringing" button with one line of explanation; then a "Ready · Keep this page open" card. Home page: "Try a practice call myself" now has a visible outline. Checked in screenshots at phone size.

## Phase L: Kannada speed and the Profile page (branch feat/profile-kannada-speed)
- [x] Kannada and Hindi turns are capped at one short sentence of about 12 words (they take 3 to 4 times more tokens than English); talk mode voices each sentence separately and in parallel, so the first sentence plays as soon as it is ready; the history sent each turn is the last 12 lines. Measured in Kannada: replies about 64 characters (was about 150), voice 0.8 to 1.1 s (was 1.9 s), first sound 0.5 to 0.7 s. The AI still needs about 4 s per reply in browser mode; the live call is the fast path.
- [x] Profile page `/profile` (the header's Profile button): tabs for Scores & analysis (belt, calls finished, pass rate, average score, average hang-up time, a written "What we see" analysis from `lib/analysis.ts`, a score-per-call chart with pass marks and hover, weak-spot bars, latest AI tips, action plan), Call history (every call, filter by parent, expandable details), Family members (edit name, caller name and language, re-link a phone, remove with confirmation, add) and Account (name, email, change password, sign out).
- [x] API: `/api/me` returns each parent's finished-drill history; `PATCH /api/me/parents/[id]` edits alias, caller name and language; `DELETE` removes a parent and their calls. Tested: history and summary correct, edits saved, invalid language refused, another user cannot edit or remove, removal works.
- [ ] Not seen in a browser yet (local login needs the Supabase public key); check it on the website.

## Phase M: Good moves and faster answers (branch feat/good-moves-fast-end)
- [x] Good moves are recorded and shown to the family ("What they did well" in the call panel: child page, Profile history, old dashboard). Live call: the agent sends them with `end_drill` (`good_moves`, no extra round trip); talk mode: each reply can carry a `good` phrase. Table `good_moves`.
- [x] The live agent speaks before calling a tool (goodbye first, then `end_drill`; the tool reply tells it not to speak again), and the config webhook warms the tools route so the first tool call is not slowed by a cold start.
- [x] A real scammer pushes back: after the first good move the caller pressures once more, and only ends when the parent holds firm or hangs up, with at most two short sentences of praise.
- [x] Answering fixed: the parent answering before the background script was ready made the app write a second full script (21 s). Now spoken calls use a lighter "voice" script (no tap-mode choices, 3 steps, 3 red flags) and answering waits for the one already being written. Measured script writing: English 14.4 s full vs 9.9 s voice (then cut further), Kannada 31.2 s full vs 15.3 s voice. Answering 2 s after sending now takes 5 s (was 21 s); later answers about 0.5 s.
- [x] Tested in talk mode: caller pushed back twice, ended on the hang-up, 3 good moves recorded, passed with 100.
- [ ] Live-call path (good_moves on end_drill, speak-first) not tested with a real call here.

## Phase N: End-to-end QA (branch qa/e2e-fixes)
- [x] 96 API checks run against the dev server with throwaway accounts (all deleted afterwards): public pages, tap practice, old secret-link flow, Supabase settings, sign-in rules, add/edit/remove parents, phone linking, sending calls, ringing, decline, stale calls, talk-mode call end to end (slip, good move, digit redaction, result screen, AI report, child page), live-call fallback, rate limit. 95 passed first time; the one failure is fixed below.
- [x] Fixed: a call answered more than 20 minutes after it was sent was marked "missed" while still in progress. Stale answered calls are now judged by when their drill started; a finished drill marks its call done.
- [x] Fixed: text typed in boxes shrank to 14 px on laptop screens (a shared input style overrode every page's larger size). Now 18 px everywhere, as designed for older eyes.
- [x] Fixed (local dev only): pages fell back to Times because the theme's font variables do not exist at runtime in dev. Fonts now come from plain CSS variables; the live site was already correct.
- [x] Browser checks: landing, tap practice call to the end screen, family sign-up to dashboard, sign-in redirects, invalid link messages. No console errors.
- [ ] Still untested here: a real live Hey Koala call on the public site, and native-speaker review of Hindi and Kannada.

## Phase O: Fair scoring of the feedback report (branch qa/e2e-fixes)
- [x] Problem: any slip failed the call and capped the score at 30, and good moves did not count. Real data: a call with 2 slips and 4 good moves scored 10/100.
- [x] Slips now have a size (`slips.major`, migration `slips_major`). Only a big slip (agreed to pay, install, open a link, share a code) fails the call; a parent who made a small slip and then hung up passes.
- [x] New score: 100, minus 15 per small slip, minus 35 per big slip, plus 5 per good move (up to 3); passed 50 to 100, not passed 0 to 45.
- [x] The AI report is told the slip sizes and good moves, and praises what went well first.
- [x] Tested in talk mode: small slip then hang-up passed with 90 (was not passed, 20); big slip failed with 29; clean call with 2 good moves 100.
- [ ] Old calls keep their old scores until re-scored (needs approval to change live data).

## Phase P: Faster Hindi and Kannada replies in talk mode (branch qa/e2e-fixes)
- [x] Measured: the voice is quick in every language (about 1 s per sentence). The wait was the AI reply: 3.7 to 4.9 s in Hindi and Kannada (3.1 s English), voiced only once the whole reply was written.
- [x] Turn replies now stream (`chatJsonStream` in `lib/llm.ts`, NDJSON from `/api/talk/turn`): each sentence is voiced the moment it is written and played in order, and the caption grows as it arrives.
- [x] The model's hidden thinking step is off for conversation turns (`noThinking`), which cut about 1 to 1.5 s before the first word. Scripts and reports keep it.
- [x] So a slip still switches to coaching at once without thinking, the reply JSON now puts "slip" before "say", and the server forces coaching on the next turn once a big slip is recorded.
- [x] Result, first sentence ready: Hindi 1.4 to 2.2 s (was 3.7 to 3.9), Kannada 1.7 to 2.3 s (was 3.9 to 4.9), English 1.8 to 2.2 s (was 3.1 to 3.5). Slip sizes, good moves, scoring, drill closing and the AI report re-tested.
- [ ] The live Hey Koala call is unchanged (its speech runs inside Hey Koala); still untested on the public site.

## Phase Q: Live-call config trimmed to the integration guide (branch qa/e2e-fixes)
- [x] The agent config sends only the guide's fields. Removed 7 undocumented keys (thinking_sound, background_sound, max_call_duration, max_silence_seconds, inactivity_timeout, inactivity_message, metadata) and the default `location` on tool parameters. /webCall request unchanged (all its fields are in the guide).
- [ ] Check on a real live call that the agent still ends on time without max_call_duration.

## Phase R: Faster Hindi scripts and word-by-word captions (branch qa/e2e-fixes)
- [x] Spoken-call scripts skip the model's hidden thinking step: Hindi 5.7 to 6.2 s (was 6.8 to 10.1 s). Kannada unchanged at about 13 to 15 s (its length, not thinking, is the cost). Scripts are still validated.
- [x] Talk mode: the caller's caption fills in word by word in step with the voice (timed against the playing clip), and the parent's words appear live as they speak (interim speech results; only settled words are sent).
- [x] Fixed (dev): an answered call stayed on "Calling…" because React's dev double mount cancelled the auto-answer; and the talk call ran twice at once (two drills, duplicate captions, silent audio). Each run now has its own cancel flag and starts a tick later.
- [x] Checked in Chrome: Hindi call connects, captions reveal word by word, the call ends with a goodbye after silence, no console errors.
- [ ] Live captions of the parent's own words need a real microphone test.

## Phase S: No more minute-long waits; Kannada scripts in half the time (branch qa/e2e-fixes)
- [x] Cause of a minute's wait in a Kannada call: a stalled AI request with no timeout (slip at 39 s, next reply at 117 s). Turn replies now give up if no words arrive in 8 s and retry once; scripts and reports give up after 45 s; voice requests after 15 s with one retry.
- [x] Kannada spoken scripts: the storyline is written in English and only the opening line is translated (`translateOpening`). Script ready in 6.7 to 8.0 s (was 12 to 17 s); answering straight after sending 7.3 s (was 16.3 s). Spoken-script coaching notes and later steps are English notes for the live caller (Hindi script 4.4 to 4.5 s).
- [x] Tested: a Kannada call end to end, every turn's first words in 1.7 to 2.0 s, "yes, I have UPI" recorded as a small slip, good moves recorded.

## Phase T: Shorter English scripts; relative-in-trouble is a stranger (branch qa/e2e-fixes)
- [x] English spoken scripts were the slowest (4.9 to 10.9 s, long lines and sometimes 4 steps). Spoken scripts now have length limits (opening under 160 characters, other steps and notes at most 15 words): English 3.2 to 5.5 s, Hindi 3.3 to 3.9 s, Kannada 5.4 to 6.4 s.
- [x] Relative in trouble: the caller is always a stranger (hospital, police, the relative's friend), never the relative. The opening greets the parent by name, says it is about their son or grandson and asks his name; it never invents one. Telling the caller the relative's name is a small slip; refusing or asking the caller to say it is a good move.
- [x] Every caller is now a stranger, so "What should a stranger on the phone call them?" takes the parent's name (for example Ramesh Sir). Family titles such as Appa, Amma or Ajji are refused when adding or editing; an old family title shows as not set so the page asks again (until then the caller asks their name).
- [x] Tested: input rules (Appa and Ajji refused, Ramesh Sir accepted, old Appa shown as not set) and an English relative call: name volunteered = small slip, caller used it, money question = big slip and coaching, good move recorded.

## Phase U: Natural endings with feedback; Kannada scripts in about 4 s (branch qa/e2e-fixes)
- [x] THE ENDING replaces the stock goodbye: in natural, varied words the caller says it was a practice call and they are safe, gives short feedback on this call (one thing they did well and, if they slipped, that same slip as the thing to do differently, or that there was no slip), then says goodbye. Indic endings may use three short sentences.
- [x] Talk mode tells the AI which slips and good moves were recorded, ends the call when the person says they are hanging up or has resisted twice, and records each slip and good move only once (a repeated slip had cut a score from 95 to 80).
- [x] Kannada scripts: the opening is translated while the English storyline is still streaming. 3.7 to 4.6 s (was 5.4 to 6.4 s).
- [x] Tested: English and Kannada calls with a small slip (feedback names the actual slip, score 95) and an English call with no slips (praise only).

## Phase V: First live calls on the public site (6 December 2026)
- [x] Zespan observability added (PR #22) and removed again (PR #23); it was not the cause of the failures below.
- [x] Finding: before today `TOOL_SECRET` was not set on Vercel, so every call on the public site used the browser talk mode; real live Hey Koala calls had never run there.
- [x] With `TOOL_SECRET` set, three English live calls failed the same way: Hey Koala fetched `/api/voice/config` 2 to 3 s after the start, then the page showed "The caller did not answer" and hung up at its 15 s connect timeout (each call ended 15 to 18 s after starting, no slips).
- [x] For the demo: `TOOL_SECRET` and `ZESPAN_API_KEY` moved from Production to Preview on Vercel (values kept), and production redeployed, so calls use the working browser talk mode.
- [ ] To retry live calls: merge `fix/live-call-connect-timeout` (45 s connect timeout) and `chore/live-call-timing` (logs each start-up step), move `TOOL_SECRET` back to Production, redeploy, make one call and read the timings. If the agent still never speaks, the next suspect is `temperature` in the Bedrock `llm_config` (Hey Koala lists only `model` as an accepted Bedrock field).

## Phase W: After ForgeX, keep the public site working (7 December 2026)
- [x] Finding: the ForgeX OpenRouter key expired on 6 December 2026, 11:59 PM IST. Every script, talk turn and report now fails with "OpenRouter 401: API key expired"; the public tap drill showed "The practice call could not be prepared".
- [x] `lib/llm.ts` can use Google AI Studio's free tier (`AI_PROVIDER=gemini`, `GEMINI_API_KEY`) as well as OpenRouter.
- [x] When the AI fails, `/api/scenario` plays a ready-made English call (`lib/ready-scenarios.ts`, one per scam type) and the page says so; when Hey Koala voice fails, the tap drill reads the caller with the browser's own voice.
- [ ] Put a working AI key on Vercel Production (own OpenRouter key, or a free Gemini key with `AI_PROVIDER=gemini`), then redeploy. Check whether the Hey Koala key still works after the event.

## Phase E: Deployment, hardening and demo
- [x] Vercel project, env vars, rate limit (20 scenarios, 200 voice, 40 log per 10 minutes per client, best effort in memory per instance).
- [ ] Redeploy each phase and re-run the smoke test on the live URL; test on a phone.
- [ ] Demo fallback: pre-generated scenarios and audio, a `?demo=1` path with no model or voice calls, a recorded backup video, phone hotspot, a rehearsed 20-minute script (see the brief's demo plan) and who presents what.
- [ ] Native-speaker review of Hindi and Kannada text.
- [ ] Open: whether the rules need direct Bedrock SDK calls (we use the organisers' OpenRouter key, which they say runs on Bedrock). `@aws-sdk/client-bedrock-runtime` is kept in `package.json`.

## Later (pitch only, not built this weekend)
- Bank and insurer cohort view (aggregates only, minimum group size, never named customers), bank-triggered drills, real phone drills, "Was that a scam?" helpline, drill from today's news.

## Non-negotiable safety rules (apply to every phase)
- Consent in advance by the parent, and they can stop any time. No covert tests.
- Only made-up agency and company names; never CBI, RBI, police or a real bank, and never imitate a real person's voice.
- Every drill opens with a clear practice-call notice (fixed text written by code).
- Never ask for, or let anyone read out, a real OTP, PIN, Aadhaar, PAN or account number.
- Store only what a drill needs: aliases, choices, tactics and timings. No audio, no phone numbers.
- If a parent sounds very distressed (live voice), end the drill with reassurance.
