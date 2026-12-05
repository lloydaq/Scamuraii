import type { Metadata } from "next";
import { Suspense } from "react";
import { FamilyDashboard } from "@/components/family-dashboard";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = { title: "Family dashboard | Scamuraii", robots: { index: false } };

async function Dashboard({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <FamilyDashboard token={token} />;
}

export default function DashboardPage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <>
      <SiteHeader />
      <main className="flex-1 pt-2">
        <Suspense fallback={<p className="mx-auto max-w-3xl px-6 text-muted-foreground">Loading…</p>}>
          <Dashboard params={params} />
        </Suspense>
      </main>
    </>
  );
}
