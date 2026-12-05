import type { Metadata } from "next";
import { LoginForm } from "@/components/login-form";
import { LoginPanel } from "@/components/login-panel";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = { title: "Log in | Scamuraii", robots: { index: false } };

// Two ways in: a family account (email and password), and private links already opened on this device.
export default function LoginPage() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <LoginForm />
        <section aria-label="Private links" className="border-t border-border pt-8 pb-12">
          <LoginPanel />
        </section>
      </main>
    </>
  );
}
