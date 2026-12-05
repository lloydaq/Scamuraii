import type { Metadata } from "next";
import { ChildHome } from "@/components/child-home";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = { title: "Your family | Scamuraii", robots: { index: false } };

export default function HomePage() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <ChildHome />
      </main>
    </>
  );
}
