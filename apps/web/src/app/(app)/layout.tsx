import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { RootDocument } from "@/components/root-document";
import { currentLang, loadShellData } from "@/server/app-context";
import { siteMetadata, siteViewport } from "../site-metadata";
import "../globals.css";

export const metadata = siteMetadata;
export const viewport = siteViewport;

// Pages that are not tied to a learning language (e.g. /profil). Links use the language last studied.
export default async function AppLayout({ children }: { children: ReactNode }) {
  const { profile, profiles } = await loadShellData();
  const lang = await currentLang(profile.id);
  return (
    <RootDocument>
      <AppShell lang={lang} profiles={profiles} currentProfileId={profile.id}>
        {children}
      </AppShell>
    </RootDocument>
  );
}
