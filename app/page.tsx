import Link from "next/link";
import type { ReactNode } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Enso } from "@/components/enso";
import { SiteHeader } from "@/components/site-header";
import * as B from "@/lib/brief";

const PRIORITY_STYLE: Record<B.Priority, string> = {
  Core: "text-primary",
  Must: "text-safe",
  Should: "text-lantern",
  Stretch: "text-muted-foreground",
  Later: "text-muted-foreground",
};

function Section({ id, eyebrow, title, children }: { id: string; eyebrow: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-20 py-12">
      <hr className="brush-rule mb-8 text-primary" />
      <p className="text-base font-semibold uppercase tracking-widest text-lantern">{eyebrow}</p>
      <h2 id={`${id}-title`} className="mt-1 max-w-[24ch] text-balance text-3xl font-semibold text-primary md:text-4xl">
        {title}
      </h2>
      <div className="mt-6">{children}</div>
    </section>
  );
}

function Panel({ title, children, className = "" }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <div className={`rounded-2xl border border-border bg-card p-5 ${className}`}>
      {title && <h3 className="mb-3 text-xl font-semibold">{title}</h3>}
      {children}
    </div>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-col gap-3">
      {items.map((t) => (
        <li key={t} className="flex gap-3">
          <span aria-hidden="true" className="mt-3 size-2 shrink-0 rounded-full bg-lantern" />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5">
      <p className="font-heading text-4xl font-semibold text-primary">{value}</p>
      <p className="mt-1 text-base text-muted-foreground">{label}</p>
    </div>
  );
}

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-6 pb-16">
        {/* Hero */}
        <section className="grid items-center gap-8 py-10 md:grid-cols-[1.2fr_1fr] md:py-16">
          <div className="flex flex-col items-start gap-6">
            <p className="hanko text-lantern">Fire drills for scam calls</p>
            <h1 className="max-w-[18ch] text-balance text-5xl font-semibold leading-[1.1] text-primary md:text-6xl">
              Practise the call before a scammer makes it.
            </h1>
            <p className="max-w-[48ch] text-xl text-muted-foreground">
              Consented, realistic AI scam-call drills that train India&apos;s elderly to beat digital arrest and KYC fraud in
              Kannada, Hindi and English, before a real scammer calls.
            </p>
            <div className="flex flex-col items-start gap-3">
              <div className="flex flex-wrap gap-3">
                <Link href="/login" className={buttonVariants({ size: "lg", className: "h-14 rounded-xl px-8 text-lg" })}>
                  Set up calls for my parents
                </Link>
                <Link
                  href="/drill"
                  className={buttonVariants({
                    variant: "outline",
                    size: "lg",
                    className: "h-14 rounded-xl bg-card px-8 text-lg text-primary ring-2 ring-primary/50 ring-inset",
                  })}
                >
                  Try a practice call myself
                </Link>
              </div>
              <p className="text-base text-muted-foreground">
                In English, <span lang="hi">हिन्दी</span> or <span lang="kn">ಕನ್ನಡ</span>
              </p>
            </div>
          </div>
          <Enso draw className="mx-auto w-64 text-primary md:w-full md:max-w-sm" />
        </section>

        <p className="text-base text-muted-foreground">
          Idea brief · ForgeX 2026 by Pace Wisdom · Team Monolith · Lloyd Dsouza and Om Patkar · MITE, Mangaluru · 25
          November 2026 · Built with the Hey Koala voice API and AWS Bedrock
        </p>

        {/* 1. Idea */}
        <Section id="problem" eyebrow="1 · The idea in simple words" title="A safe practice run of a real scam call">
          <p className="max-w-[60ch] text-xl">
            Scamuraii lets families give their parents and grandparents a safe practice run of a real scam call, so that when a
            real scammer calls, they recognise it and hang up.
          </p>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            <Stat value="₹3,000 cr" label="estimated lost; the Supreme Court has called it a national crisis" />
            <Stat value="92,000+" label="digital arrest cases counted by I4C in the first ten months of 2024" />
            <Stat value="21 days" label="Google's ShieldUp! study (3,000 people, 2025): scam walk-throughs still helped after 21 days" />
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <Panel title="The problem">
              <p className="text-base">
                “Digital arrest” scammers pose as police or CBI officers, accuse the person of a crime, keep them on the line,
                tell them to keep it secret, and pressure them to “move money for verification”. Most victims have heard
                warnings before. They fall for it anyway, because in the moment the caller creates panic, authority and
                secrecy. Awareness talks and SMS warnings teach facts; they don&apos;t build the reflex to hang up under pressure.
              </p>
            </Panel>
            <Panel title="Our solution">
              <p className="text-base">
                A fire drill, but for scam calls. With the parent&apos;s consent, our AI places a realistic practice call in their
                language: a fake “Inspector Kumar from the Central Cyber Bureau”, a KYC expiry, a parcel “with drugs”, or “your
                son needs money now”. The moment the parent starts to give in, the AI stops, reveals it was a safety drill, and
                coaches them. The family sees a simple report: which tricks worked, how fast they hung up, and what to talk
                about.
              </p>
            </Panel>
            <Panel title="Why it has to be voice">
              <p className="text-base">
                Scams happen on calls, so the only real practice is a call that talks back, interrupts and pushes like a
                scammer does. That&apos;s exactly what a voice agent can do, and what a quiz or video can&apos;t. Research backs
                practice over lectures: the ShieldUp! improvement held 21 days later.
              </p>
            </Panel>
          </div>
        </Section>

        {/* 2. How it works */}
        <Section id="how" eyebrow="2 · How it works" title="One drill, from start to finish">
          <ol className="grid gap-4 md:grid-cols-3">
            {B.STEPS.map((s) => (
              <li key={s.n} className="rounded-2xl border border-border bg-card p-5">
                <span className="hanko text-lantern">{s.n}</span>
                <h3 className="mt-3 text-xl font-semibold">{s.title}</h3>
                <p className="mt-1 text-base text-muted-foreground">{s.body}</p>
              </li>
            ))}
          </ol>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <Panel title="What the parent experiences">
              <Bullets items={B.PARENT_SEES} />
            </Panel>
            <Panel title="What the family sees">
              <Bullets items={B.FAMILY_SEES} />
              <div className="mt-4 flex flex-wrap gap-2" aria-label="Belt levels, White to Black">
                {B.BELTS.map((b) => (
                  <span key={b.name} className={`rounded-md px-3 py-1 text-base font-semibold ${b.cls}`}>
                    {b.name}
                  </span>
                ))}
              </div>
            </Panel>
          </div>

          <h3 className="mb-3 mt-10 text-2xl font-semibold">Four drill scenarios</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {B.SCENARIOS.map((s) => (
              <Panel key={s.name}>
                <h4 className="font-heading text-xl font-semibold text-primary">{s.name}</h4>
                <p className="mt-2 text-base">
                  <span className="font-semibold">The “scammer” claims: </span>
                  {s.claims}
                </p>
                <p className="mt-1 text-base">
                  <span className="font-semibold text-safe">It trains: </span>
                  {s.trains}
                </p>
              </Panel>
            ))}
          </div>
        </Section>

        {/* 3. Features */}
        <Section id="features" eyebrow="3 · Features" title="Everything a family needs, in priority order">
          <ul className="grid gap-4 md:grid-cols-2">
            {B.FEATURES.map((f) => (
              <li key={f.name} className="rounded-2xl border border-border bg-card p-5">
                <p className={`hanko text-sm ${PRIORITY_STYLE[f.priority]}`}>{f.priority}</p>
                <h3 className="mt-3 text-xl font-semibold">{f.name}</h3>
                <p className="mt-1 text-base text-muted-foreground">{f.body}</p>
              </li>
            ))}
          </ul>
          <Panel title="Safety built in" className="mt-6 border-safe/50">
            <Bullets items={B.SAFETY} />
          </Panel>
        </Section>

        {/* 4. Tech */}
        <Section id="build" eyebrow="4 · Tech stack" title="Hey Koala runs the call, Sarvam hears and speaks, Claude thinks">
          <div className="grid gap-3">
            {B.STACK.map((r) => (
              <div key={r.layer} className="grid gap-1 rounded-xl border border-border bg-card px-5 py-3 md:grid-cols-[11rem_1fr_1.6fr] md:gap-4">
                <p className="font-semibold text-primary">{r.layer}</p>
                <p>{r.tool}</p>
                <p className="text-base text-muted-foreground">{r.why}</p>
              </div>
            ))}
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-[1.6fr_1fr]">
            <Panel title="How the pieces talk">
              <ol className="flex flex-col gap-3">
                {B.PIPELINE.map((t, i) => (
                  <li key={t} className="flex gap-3">
                    <span className="hanko size-8 shrink-0 text-lantern">{i + 1}</span>
                    <span className="text-base">{t}</span>
                  </li>
                ))}
              </ol>
            </Panel>
            <Panel title="Database tables">
              <ul className="flex flex-wrap gap-2">
                {B.TABLES.map((t) => (
                  <li key={t} className="rounded-md bg-secondary px-3 py-1 font-mono text-base">
                    {t}
                  </li>
                ))}
              </ul>
            </Panel>
          </div>
        </Section>

        {/* 5. Customers */}
        <Section id="business" eyebrow="5 · Who our customers are" title="Banks pay, families open the door">
          <div className="grid gap-4 md:grid-cols-2">
            {B.CUSTOMERS.map((c) => (
              <Panel key={c.who}>
                <h3 className="font-heading text-xl font-semibold text-primary">{c.who}</h3>
                <p className="mt-2 text-base">
                  <span className="font-semibold">Why they need it: </span>
                  {c.why}
                </p>
                <p className="mt-1 text-base">
                  <span className="font-semibold text-lantern">How they pay: </span>
                  {c.pay}
                </p>
              </Panel>
            ))}
          </div>

          <h3 className="mb-3 mt-10 text-2xl font-semibold">Go-to-market</h3>
          <ol className="grid gap-4 md:grid-cols-3">
            {B.GTM.map((g) => (
              <li key={g.when} className="rounded-2xl border border-border bg-card p-5">
                <p className="hanko text-lantern">{g.when}</p>
                <p className="mt-3 text-base">{g.plan}</p>
              </li>
            ))}
          </ol>
          <p className="mt-4 rounded-xl bg-secondary px-5 py-3 text-base font-medium">
            Success metric: the percentage of seniors who hang up correctly by their third drill, and the drop in their hang-up
            time.
          </p>

          <Panel title="Why we're different" className="mt-6">
            <Bullets items={B.DIFFERENT} />
          </Panel>
        </Section>

        {/* 6. Feasibility */}
        <Section id="feasibility" eyebrow="6 · Feasibility" title="Will it work? Yes, with two things to test in hour one">
          <p className="max-w-[62ch] text-muted-foreground">
            Everything Scamuraii needs from the required tools is confirmed by the Hey Koala guide or by the organiser&apos;s
            emails. Two things can only be checked by trying them.
          </p>
          <ul className="mt-5 grid gap-3">
            {B.FEASIBILITY.map((f) => (
              <li key={f.need} className="grid gap-1 rounded-xl border border-border bg-card px-5 py-3 md:grid-cols-[1fr_1.2fr] md:gap-4">
                <p className="font-semibold">{f.need}</p>
                <p className={f.ok ? "text-safe" : "text-lantern"}>
                  <span aria-hidden="true">{f.ok ? "✓ " : "◔ "}</span>
                  {f.status}
                </p>
              </li>
            ))}
          </ul>
          <h3 className="mb-3 mt-10 text-2xl font-semibold">Honest risks and our answers</h3>
          <div className="grid gap-3">
            {B.RISKS.map((r) => (
              <div key={r.risk} className="grid gap-1 rounded-xl border border-border bg-card px-5 py-3 md:grid-cols-2 md:gap-6">
                <p className="font-semibold text-risk">{r.risk}</p>
                <p className="text-base">{r.answer}</p>
              </div>
            ))}
          </div>
        </Section>

        {/* 7. Cost */}
        <Section id="cost" eyebrow="7 · Cost to build and run" title="Under ₹500 to build. About ₹15 a drill after launch.">
          <div className="grid gap-4 md:grid-cols-2">
            <Panel title="Hackathon build">
              <dl className="flex flex-col gap-2">
                {B.BUILD_COST.map((c) => (
                  <div key={c.item} className={`flex flex-wrap justify-between gap-x-4 ${c.item === "Total" ? "border-t border-border pt-2 font-semibold" : ""}`}>
                    <dt>
                      {c.item}
                      {c.note && <span className="block text-base font-normal text-muted-foreground">{c.note}</span>}
                    </dt>
                    <dd className="font-semibold text-primary">{c.cost}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
            <Panel title="Running cost after launch">
              <dl className="flex flex-col gap-2">
                {B.RUN_COST.map((c) => (
                  <div key={c.item} className="flex flex-wrap justify-between gap-x-4">
                    <dt>{c.item}</dt>
                    <dd className="font-semibold text-primary">{c.cost}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
          </div>
          <p className="mt-4 text-base text-muted-foreground">
            ₹4/min is a planning rate: comparable Indian voice platforms charge about ₹3–7 a minute. Hey Koala&apos;s own
            per-minute fee is not published yet. Dollar prices converted at ₹88 per US dollar, before GST.
          </p>
        </Section>

        {/* 8. Phases */}
        <Section id="phases" eyebrow="8 · Phases to build" title="From a blank repo to a live demo">
          <ol className="relative flex flex-col gap-4 border-l-2 border-border pl-6">
            {B.PHASES.map((p) => (
              <li key={p.phase} className="relative">
                <span aria-hidden="true" className="absolute -left-[1.95rem] top-2 size-3 rounded-full bg-lantern ring-4 ring-background" />
                <p className="font-semibold text-primary">
                  {p.phase} <span className="font-normal text-muted-foreground">· {p.when}</span>
                </p>
                <p className="text-base">{p.what}</p>
              </li>
            ))}
          </ol>

          <h3 className="mb-3 mt-10 text-2xl font-semibold">Team roles</h3>
          <div className="grid gap-4 md:grid-cols-2">
            {B.TEAM.map((t) => (
              <Panel key={t.name}>
                <h4 className="font-heading text-xl font-semibold text-primary">{t.name}</h4>
                <p className="mt-1 text-base">{t.role}</p>
              </Panel>
            ))}
          </div>

          <h3 className="mb-3 mt-10 text-2xl font-semibold">20-minute demo plan</h3>
          <ol className="grid gap-2">
            {B.DEMO.map((d) => (
              <li key={d.min} className="grid grid-cols-[5rem_1fr] items-baseline gap-3 rounded-xl border border-border bg-card px-5 py-3">
                <span className="font-mono font-semibold text-lantern">{d.min} min</span>
                <span className="text-base">{d.what}</span>
              </li>
            ))}
          </ol>
        </Section>

        {/* Sources + disclaimer */}
        <Section id="sources" eyebrow="Sources" title="Where the numbers come from">
          <ul className="flex flex-col gap-2 text-base text-muted-foreground">
            {B.SOURCES.map((s) => (
              <li key={s}>• {s}</li>
            ))}
          </ul>
          <p className="mt-4 text-base text-muted-foreground">
            Bank pricing (₹15–25 per customer per month) and the ₹4/min planning rate are our own estimates, to be confirmed
            during pilots and with Hey Koala.
          </p>
        </Section>

        <p className="border-t border-border pt-6 text-base text-muted-foreground">
          Every call is clearly marked as practice, parents agree first, and they can stop at any time. The caller and the
          organisations are fictional, and nothing is recorded. A real caller who asks for an OTP, PIN or password is a
          scammer: hang up.
        </p>
      </main>
    </>
  );
}
