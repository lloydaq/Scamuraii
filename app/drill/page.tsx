import type { Metadata } from "next";
import { DrillRunner } from "@/components/drill-runner";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = { title: "Practice call | Scamuraii" };

export default function DrillPage() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1 pt-2">
        <DrillRunner />
      </main>
    </>
  );
}
