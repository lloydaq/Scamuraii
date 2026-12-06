import type { Metadata } from "next";
import { ProfilePage } from "@/components/profile-page";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = { title: "Profile | Scamuraii", robots: { index: false } };

export default function Profile() {
  return (
    <>
      <SiteHeader />
      <main className="flex-1">
        <ProfilePage />
      </main>
    </>
  );
}
