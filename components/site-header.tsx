import Link from "next/link";
import { Enso } from "@/components/enso";
import { ThemeToggle } from "@/components/theme-toggle";

const NAV = [
  { href: "/#problem", label: "Problem" },
  { href: "/#how", label: "How it works" },
  { href: "/#features", label: "Features" },
  { href: "/#business", label: "Business" },
  { href: "/#build", label: "Build" },
];

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-border bg-background/90 backdrop-blur">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-6 py-3">
        <Link href="/" className="flex items-center gap-2 rounded-md font-heading text-xl font-semibold text-primary">
          <Enso className="size-7" />
          Scamuraii
        </Link>
        <nav aria-label="Sections" className="hidden items-center gap-5 text-base md:flex">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} className="text-muted-foreground hover:text-foreground">
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="inline-flex h-11 items-center rounded-xl border border-border px-4 text-base font-medium hover:bg-secondary"
          >
            Log in
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
