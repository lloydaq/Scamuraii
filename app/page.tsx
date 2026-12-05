import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { Enso } from "@/components/enso";
import { SiteHeader } from "@/components/site-header";

const STEPS = [
  { title: "Listen", body: "Your parent gets a fictional scam call in their own language, clearly marked as practice." },
  { title: "Reply", body: "They tap how they would answer. You see each slip on your dashboard as it happens." },
  { title: "Learn", body: "They get kind coaching. You get a report: the weak spot, hang-up time and what to talk about." },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-6 pb-16">
        <section className="relative grid items-center gap-8 py-10 md:grid-cols-[1.2fr_1fr] md:py-20">
          <div className="relative z-10 flex flex-col items-start gap-6">
            <h1 className="max-w-[18ch] text-balance text-5xl font-semibold leading-[1.1] text-primary md:text-6xl">
              Practise the call before a scammer makes it.
            </h1>
            <p className="max-w-[44ch] text-xl text-muted-foreground">
              Give your parents a safe, agreed practice run of a real scam call. You see which tricks worked, how
              fast they hung up, and what to talk about next.
            </p>
            <div className="flex flex-col items-start gap-3">
              <div className="flex flex-wrap gap-3">
                <Link href="/family" className={buttonVariants({ size: "lg", className: "h-14 rounded-xl px-8 text-lg" })}>
                  Set up calls for my parents
                </Link>
                <Link
                  href="/drill"
                  className={buttonVariants({ variant: "outline", size: "lg", className: "h-14 rounded-xl px-8 text-lg" })}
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

        <section aria-label="How it works" className="grid gap-8 border-t border-border pt-8 md:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.title}>
              <h2 className="text-2xl font-semibold">{s.title}</h2>
              <p className="mt-2 max-w-[34ch] text-muted-foreground">{s.body}</p>
            </div>
          ))}
        </section>

        <p className="mt-12 max-w-[60ch] border-t border-border pt-6 text-base text-muted-foreground">
          Every call is clearly marked as practice, parents agree first, and they can stop at any time. The caller and
          the organisations are fictional, and nothing is recorded. A real caller who asks for an OTP, PIN or
          password is a scammer: hang up. Next up: banks and insurers running the same drills for their senior
          customers, with results shown only as anonymous group totals.
        </p>
      </main>
    </>
  );
}
