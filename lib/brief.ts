// Content from the ForgeX 2026 idea brief (Team Monolith), kept in one place so the pages stay readable.

export const STEPS = [
  { n: "1", title: "Family signs up", body: "Parent's name, language, scam to practise, and consent." },
  { n: "2", title: "Script is written", body: "AWS Bedrock writes a fresh, realistic scam script for this drill." },
  { n: "3", title: "Parent joins the call", body: "By link or QR code on their phone (real calls later)." },
  { n: "4", title: "The AI plays the scammer", body: "Pushes with urgency, fear and secrecy, just like real scammers." },
  { n: "5", title: "Slip → coach", body: "When the parent gives in, the AI stops and coaches them in 1 minute." },
  { n: "6", title: "Family report", body: "Score, hang-up time, weak spot, tips, and a harder next drill." },
];

export const PARENT_SEES = [
  "A normal-looking call from an “officer” or “bank staff” in Kannada, Hindi or English.",
  "If they hang up or refuse: “Well done, that was a safety drill.” A short recap of the 3 rules.",
  "If they start to give in (agree to stay on, keep it secret, read out an Aadhaar or OTP): the AI interrupts at once, explains the warning signs kindly, and has them practise saying the safe reply out loud.",
];

export const FAMILY_SEES = [
  "Each slip with its time, e.g. “1:12 — agreed to keep the call secret”.",
  "Hang-up time across drills, e.g. 3:10 → 1:20.",
  "Weak spot: which pressure tactic works on them (authority, fear, secrecy, urgency).",
  "A belt level (White → Orange → Green → Black) that rises as they pass harder drills.",
];

export const BELTS = [
  { name: "White", cls: "bg-[#e9e5d8] text-[#1f2430]" },
  { name: "Orange", cls: "bg-[#d9894f] text-[#1f2430]" },
  { name: "Green", cls: "bg-[#5d8f76] text-[#14181f]" },
  { name: "Black", cls: "bg-[#262b36] text-[#e8e4d8] ring-1 ring-border" },
];

export const SCENARIOS = [
  { name: "Digital arrest", claims: "Your Aadhaar is linked to a crime; stay on the call; tell no one", trains: "Police never arrest anyone over a call" },
  { name: "KYC expiry", claims: "Your account is blocked today; share the OTP to update", trains: "Never share an OTP; banks don't threaten" },
  { name: "Courier parcel", claims: "A parcel in your name has drugs; we're connecting you to police", trains: "Couriers never transfer you to police" },
  { name: "Family emergency", claims: "Your son had an accident; send money by UPI now; don't tell anyone", trains: "Hang up and call family; use a code word" },
];

export type Priority = "Core" | "Must" | "Should" | "Stretch" | "Later";
export const FEATURES: { priority: Priority; name: string; body: string }[] = [
  { priority: "Core", name: "Realistic scam drills", body: "AI scam caller in Kannada, Hindi or English, with fresh scripts every time" },
  { priority: "Core", name: "Instant coaching", body: "The AI breaks character the moment the parent slips and teaches the warning signs" },
  { priority: "Core", name: "Live family dashboard", body: "Slips appear as they happen; score, report and tips after the call" },
  { priority: "Core", name: "Belt levels", body: "Drills get harder as the parent improves" },
  { priority: "Must", name: "Hang-up timer", body: "Measures how fast they hang up; the number banks care about" },
  { priority: "Must", name: "Weak-spot profile", body: "Shows which pressure tactic works on this person" },
  { priority: "Must", name: "Practise the right words", body: "Parent rehearses a safe reply out loud to build the reflex" },
  { priority: "Should", name: "Family code word", body: "Coach helps set a code word; later drills check whether the parent asks for it" },
  { priority: "Stretch", name: "“Was that a scam?” helpline", body: "After a real suspicious call, the parent describes it and gets a clear verdict; family is alerted" },
  { priority: "Stretch", name: "Drill from today's news", body: "Paste a scam headline; Bedrock turns it into a new drill" },
  { priority: "Later", name: "Real phone drills", body: "Surprise drills by real phone call at random times (needs phone numbers)" },
  { priority: "Later", name: "Bank-triggered drills", body: "A bank sends a check-in drill when a senior suddenly breaks fixed deposits" },
];

export const SAFETY = [
  "The parent agrees to drills in advance and can stop any drill.",
  "The AI never asks for, or lets anyone read out, a real OTP, PIN, Aadhaar, PAN or account number. It interrupts at once.",
  "Only made-up agency and company names (e.g. “Central Cyber Bureau”); never CBI, RBI or a real bank.",
  "Never imitates anyone's voice. A relative's first name is used only if the family enters it.",
  "If the parent sounds very distressed, the drill ends immediately with reassurance.",
];

export const STACK = [
  { layer: "Voice platform", tool: "Hey Koala Web Call API (required)", why: "Runs the call over LiveKit, fetches the agent's instructions from our server, calls our tools mid-call, tells us when the call ends" },
  { layer: "Live call brain", tool: "Claude Haiku on AWS Bedrock", why: "Fast replies during the call; meets the Bedrock rule" },
  { layer: "Scripts and reports", tool: "Claude Sonnet on AWS Bedrock", why: "Writes a fresh scam script before each drill; turns slips into a score and tips after" },
  { layer: "Speech-to-text and voice", tool: "Sarvam (backup: AssemblyAI, Cartesia)", why: "Built for Kannada, Hindi and code-mixed speech" },
  { layer: "Noise filter", tool: "Krisp Viva", why: "Removes background voices in a noisy room" },
  { layer: "Frontend", tool: "Next.js, Tailwind CSS, shadcn/ui", why: "Fast to build; works on phone and laptop" },
  { layer: "Call widget", tool: "LiveKit React SDK, QR code", why: "Parent joins the call from a link or QR" },
  { layer: "Backend", tool: "Next.js API routes (TypeScript)", why: "One app, one deploy" },
  { layer: "Database", tool: "Supabase Postgres + Realtime (Mumbai)", why: "Dashboard updates live as slips are logged" },
  { layer: "Hosting", tool: "Vercel (Mumbai region)", why: "Public HTTPS for webhooks; close to the database" },
  { layer: "AI editor", tool: "Claude Code / Cursor (required)", why: "Rules require building with an AI editor" },
];

export const PIPELINE = [
  "Our page asks our server to start a drill. Bedrock writes the script and we save it.",
  "Our server calls Hey Koala POST /webCall and gets a call token. The parent joins with it.",
  "Hey Koala asks our /api/voice/config how to behave. We return the saved script, tools and model settings.",
  "During the call, the agent calls our tools log_red_flag and end_drill. Each slip is saved and shows live.",
  "When the call ends, Hey Koala calls /api/voice/events. Bedrock writes the report and sets the next level.",
];

export const TABLES = ["families", "elders", "scenarios", "drills", "red_flags", "alerts (for the helpline)"];

export const CUSTOMERS = [
  { who: "Banks, NBFCs, insurers (main)", why: "They lose money and trust when senior customers are scammed; SMS warnings don't change behaviour", pay: "About ₹15–25 per enrolled senior customer per month (starting estimate)" },
  { who: "Families (entry point)", why: "Working children living away from parents who want to protect them", pay: "₹99/month for up to 2 parents, 2 drills a month each" },
  { who: "Companies", why: "Employee benefit covering staff's parents", pay: "Per employee per year" },
  { who: "Senior citizen associations", why: "First pilot users in Mangaluru; proof that drills work", pay: "Free pilots" },
];

export const GTM = [
  { when: "Month 1", plan: "Pilot with 50 seniors through Mangaluru senior citizen associations, community groups and our own families. 3 drills each over 4 weeks; measure the drop in fail rate from drill 1 to drill 3." },
  { when: "Months 2–3", plan: "Launch the ₹99 family plan; reach working children through WhatsApp community groups and alumni networks." },
  { when: "Months 3–6", plan: "Use pilot results to approach banks headquartered in Mangaluru, such as Karnataka Bank, and regional co-operative banks, with a paid pilot for their senior customers. Add more languages." },
];

export const DIFFERENT = [
  "Existing scam quizzes for seniors are click-through and built around Western scams.",
  "Scam-call training (KnowBe4, Hoxhunt, Keepnet) exists only for company employees, in non-Indian languages.",
  "We couldn't find anyone running consented voice drills for Indian families, with Indian scams, in Kannada and Hindi.",
  "Scam detection apps (like Truecaller) block calls; we train people. The two work together.",
];

export const FEASIBILITY = [
  { need: "Browser voice call", status: "Confirmed: POST /webCall returns a LiveKit token", ok: true },
  { need: "Different instructions for each drill", status: "Confirmed: agent fetches its prompt from our webhook", ok: true },
  { need: "Agent reports slips mid-call", status: "Confirmed: tools call our endpoints during the call", ok: true },
  { need: "Know when a call ends", status: "Confirmed: call event webhook", ok: true },
  { need: "Bedrock as the agent's brain", status: "Confirmed by the organiser", ok: true },
  { need: "Kannada speech", status: "Confirmed: Sarvam, AssemblyAI or Cartesia", ok: true },
  { need: "Claude on Bedrock plays the scammer role", status: "Test in hour 1: clear drill and consent framing", ok: false },
  { need: "Kannada quality with code-mixed speech", status: "Test in hour 1: Sarvam vs AssemblyAI", ok: false },
];

export const RISKS = [
  { risk: "Who pays: families may not; banks decide slowly", answer: "Lead with banks and insurers; families are the entry point; prove results with free pilots first" },
  { risk: "Banks will want proof it reduces real losses", answer: "Track hang-up time and fail rate from the first pilot" },
  { risk: "Easy to copy", answer: "Edge from Indian-language quality, bank partnerships, and data on which tricks work on whom" },
  { risk: "Ethically sensitive: scaring elders", answer: "Consent, made-up agencies, no real data, instant stop on distress" },
  { risk: "Real surprise drills need phone numbers and telecom rules", answer: "Hey Koala provides numbers after the event; scripts reviewed and calling rules followed before launch" },
  { risk: "Many scams now use video calls", answer: "Voice drills train the first, most important moment: deciding to hang up" },
  { risk: "Venue Wi-Fi fails during the demo", answer: "Phone hotspot plus a recorded backup video" },
];

export const BUILD_COST = [
  { item: "AWS Bedrock", cost: "₹0", note: "Credentials provided on site" },
  { item: "Hey Koala web calls", cost: "₹0", note: "Provided for the event" },
  { item: "Sarvam speech", cost: "₹0–200", note: "₹100 free credits; about ₹70 per hour of testing" },
  { item: "Vercel + Supabase", cost: "₹0", note: "Free plans cover the demo" },
  { item: "AI editor", cost: "₹0", note: "Existing Claude Code or Cursor plan" },
  { item: "Total", cost: "Under ₹500", note: "" },
];

export const RUN_COST = [
  { item: "Voice minutes per drill (3 min at ₹4/min planning rate)", cost: "about ₹12" },
  { item: "Bedrock (script + report) per drill", cost: "about ₹2.50" },
  { item: "Cost per drill", cost: "about ₹15" },
  { item: "Family plan: 2 drills a month", cost: "₹99 revenue vs about ₹30 cost → about 70% margin" },
  { item: "Hosting once live (Vercel Pro + Supabase Pro)", cost: "about ₹4,000 a month" },
];

export const PHASES = [
  { phase: "0 · Prepare", when: "Now – 4 Dec", what: "Blank repo and live site (done), Supabase in Mumbai (done), Sarvam account (done), scam scenario notes (done), screen mockups (done), practise the tools in a throwaway project, line up Kannada test callers" },
  { phase: "1 · First call", when: "5 Dec, 9–11 am", what: "A scammer voice on Bedrock talks in the browser; test the scammer role and Kannada" },
  { phase: "2 · Slips and coaching", when: "5 Dec, 11:30 am–1 pm", what: "Two-phase prompt with safety rules; slips logged; switch to coaching; practise-the-words" },
  { phase: "3 · Bedrock brains", when: "5 Dec, 1:45–3 pm", what: "Fresh script per drill; report, score, hang-up timer and weak spot after the call" },
  { phase: "4 · Screens", when: "5 Dec, 3:30–6 pm", what: "Family sign-up with consent; QR code; live dashboard; family code word" },
  { phase: "5 · Test and polish", when: "5 Dec, 6–8 pm", what: "10 drills in 3 languages; stretch features only if 8 of 10 pass; push to GitHub" },
  { phase: "6 · Demo", when: "6 Dec", what: "Run one drill on venue Wi-Fi; live demo with a judge taking the drill" },
  { phase: "7 · Pilot", when: "Month 1", what: "50 seniors in Mangaluru; measure results" },
  { phase: "8 · Launch", when: "Months 2–6", what: "Family plan, real phone drills, bank pilots, more languages" },
];

export const TEAM = [
  { name: "Lloyd Dsouza", role: "Voice AI and product lead: Hey Koala calls, scammer and coach prompts, safety rules, voice testing, pitch and live demo" },
  { name: "Om Patkar", role: "Backend and AI systems lead: Bedrock pipeline, database and tool endpoints, live family dashboard" },
];

export const DEMO = [
  { min: "0–2", what: "The problem: crores lost to digital arrest scams; seniors get lectures, not practice" },
  { min: "2–3", what: "Sign up “Appa”: consent, Kannada, digital arrest" },
  { min: "3–9", what: "A judge scans the QR and takes the drill; slips appear live on the projector" },
  { min: "9–11", what: "The AI breaks character and coaches; report and score appear" },
  { min: "11–13", what: "A second drill where the person hangs up correctly: a pass" },
  { min: "13–17", what: "How it's built, safety rules, customers and business model" },
  { min: "17–20", what: "Questions" },
];

export const SOURCES = [
  "Hey Koala Web Call API — Integration Guide (PDF from Anmol Kamath, Pace Wisdom) and his email replies on Bedrock and Kannada support",
  "ForgeX 2026 rules and schedule — forgex.pacewisdom.in",
  "I4C digital arrest figures — securonix.com/blog/digital-arrest-scams-india-social-engineering",
  "Supreme Court and ₹3,000 crore losses — cyberpeace.org (scams targeting senior citizens)",
  "Delhi digital arrest cases targeting the elderly — theprint.in",
  "Google ShieldUp! inoculation study — cp-ai.org/education/ai-scams/simulation",
  "Enterprise vishing simulation languages — knowbe4.com press release",
  "RBI warning on KYC fraud — rbi.org.in press release 53185",
  "Courier parcel scam cases — thenewsminute.com, deccanherald.com, cyberpeace.org",
  "Sarvam pricing — docs.sarvam.ai/api/pricing · Claude pricing — platform.claude.com · Supabase and Vercel pricing pages",
];
