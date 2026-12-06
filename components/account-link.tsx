"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { browserSupabase } from "@/lib/supabase-browser";

/** "Log in" for visitors; once the family member is logged in, their profile (the family page). */
export function AccountLink() {
  const [email, setEmail] = useState<string | null>(null);

  useEffect(() => {
    const supabase = browserSupabase("child");
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => setEmail(data.session?.user.email ?? null));
    // Keep the header in step when logging in or out on this device.
    const { data } = supabase.auth.onAuthStateChange((_event, session) => setEmail(session?.user.email ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  if (email) {
    return (
      <Link
        href="/profile"
        title={email}
        className="inline-flex h-11 items-center gap-2 rounded-xl border border-border pl-1.5 pr-4 text-base font-medium hover:bg-secondary"
      >
        <span
          aria-hidden="true"
          className="flex size-8 items-center justify-center rounded-full bg-primary font-semibold text-primary-foreground"
        >
          {email[0]?.toUpperCase()}
        </span>
        Profile
      </Link>
    );
  }
  return (
    <Link
      href="/login"
      className="inline-flex h-11 items-center rounded-xl border border-border px-4 text-base font-medium hover:bg-secondary"
    >
      Log in
    </Link>
  );
}
