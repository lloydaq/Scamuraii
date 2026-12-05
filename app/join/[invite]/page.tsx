import type { Metadata } from "next";
import { Suspense } from "react";
import { DrillRunner } from "@/components/drill-runner";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = { title: "Your practice call | Scamuraii" };

async function Join({ params }: { params: Promise<{ invite: string }> }) {
  const { invite } = await params;
  return <DrillRunner invite={invite} />;
}

export default function JoinPage({ params }: { params: Promise<{ invite: string }> }) {
  return (
    <>
      <SiteHeader />
      <main className="flex-1 pt-2">
        <Suspense fallback={<p className="mx-auto max-w-2xl px-6 text-muted-foreground">Loading…</p>}>
          <Join params={params} />
        </Suspense>
      </main>
    </>
  );
}
