import type { Metadata } from "next";
import { FamilySignup } from "@/components/family-signup";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = { title: "Family set-up | Scamuraii" };

export default function FamilyPage() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1 pt-2">
        <FamilySignup />
      </main>
    </>
  );
}
