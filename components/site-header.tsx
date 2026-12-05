import Link from "next/link";
import { Enso } from "@/components/enso";

export function SiteHeader() {
  return (
    <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-5">
      <Link href="/" className="flex items-center gap-2 rounded-md font-heading text-xl font-semibold text-primary">
        <Enso className="size-7" />
        Scamuraii
      </Link>
    </header>
  );
}
