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
- [x] Score per drill (100 minus 20 per slip when passed, floor 40; at most 30 when not passed) and belt from passed drills weighted by level (1 point Orange, 3 Green, 6 Black).
- [x] AI report on finish: tips for the family in English and for the parent in their language, rule-based family tips as fallback. Checked with a real Kannada report.
- [x] API-level flow test passed end to end; dashboard and join page checked in a browser.
- [ ] Not yet checked in a browser: a full family drill (the parent's real tap-through), the sign-up form, phone-sized screens, and the deployed site.
- [ ] Parent-language tips (`elderTips`) are stored but not yet shown anywhere.
- [ ] Optional family code word.

## Phase D: Live voice agent (the brief's core differentiator)
- [ ] Needs the Hey Koala Web Call integration guide (the PDF from the organiser). The OpenAPI spec does not say what the config webhook must return, how to point the agent at Bedrock, or how tools and events work.
- [ ] `/api/voice/config`, `/api/voice/events` and tools `log_red_flag` and `end_drill`; LiveKit join from the parent's phone by link or QR.
- [ ] Two-phase prompt: scammer role with safety rules, then switch to coach on a slip. Kannada quality check with Sarvam.
- [ ] The tap-to-reply drill stays as the offline fallback.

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
