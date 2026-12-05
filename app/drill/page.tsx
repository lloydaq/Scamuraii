import type { Metadata } from "next";
import { DrillRunner } from "@/components/drill-runner";

export const metadata: Metadata = { title: "Practice call | Scamuraii" };

export default function DrillPage() {
  return (
    <main className="flex-1 py-6">
      <DrillRunner />
    </main>
  );
}
