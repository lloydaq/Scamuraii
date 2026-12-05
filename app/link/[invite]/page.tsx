import type { Metadata } from "next";
import { Suspense } from "react";
import { ParentLink } from "@/components/parent-link";

export const metadata: Metadata = { title: "Link your phone | Scamuraii", robots: { index: false } };

async function Link({ params }: { params: Promise<{ invite: string }> }) {
  const { invite } = await params;
  return <ParentLink invite={invite} />;
}

export default function LinkPage({ params }: { params: Promise<{ invite: string }> }) {
  return (
    <main className="flex flex-1 items-center">
      <Suspense fallback={<p className="mx-auto text-muted-foreground">Loading…</p>}>
        <Link params={params} />
      </Suspense>
    </main>
  );
}
