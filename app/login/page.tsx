import type { Metadata } from "next";
import { LoginPanel } from "@/components/login-panel";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = { title: "Log in | Scamuraii", robots: { index: false } };

export default function LoginPage() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1 pt-8">
        <LoginPanel />
      </main>
    </>
  );
}
