import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-8 text-center">
      <h1 className="text-3xl font-semibold">Scamuraii: fire drills for scam calls</h1>
      <p className="max-w-xl text-lg text-muted-foreground">
        Practise spotting scam calls in a safe way, in English, Hindi or Kannada. Every call is a
        clearly marked practice call, and you can stop at any time.
      </p>
      <Link href="/drill" className={buttonVariants({ size: "lg", className: "h-14 text-lg" })}>
        Try a practice call
      </Link>
    </main>
  );
}
