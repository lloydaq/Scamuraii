import type { Metadata } from "next";
import { LoginForm } from "@/components/login-form";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = { title: "Log in | Scamuraii" };

export default function LoginPage() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <LoginForm />
      </main>
    </>
  );
}
