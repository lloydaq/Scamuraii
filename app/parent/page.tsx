import type { Metadata } from "next";
import { ParentHome } from "@/components/parent-home";

export const metadata: Metadata = { title: "Practice calls | Scamuraii", robots: { index: false } };

export default function ParentPage() {
  return (
    <main className="flex flex-1 items-center">
      <ParentHome />
    </main>
  );
}
