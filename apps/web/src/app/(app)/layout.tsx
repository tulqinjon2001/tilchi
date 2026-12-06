import type { ReactNode } from "react";
import { prisma } from "@tilchi/db";
import { AppShell } from "@/components/app-shell";
import { RootDocument } from "@/components/root-document";
import { loadShellData } from "@/server/app-context";
import { siteMetadata, siteViewport } from "../site-metadata";
import "../globals.css";

export const metadata = siteMetadata;
export const viewport = siteViewport;

// Pages that are not tied to a learning language (e.g. /profil). Links use the profile's first language.
export default async function AppLayout({ children }: { children: ReactNode }) {
  const { profile, profiles } = await loadShellData();
  const first = await prisma.languageLearner.findFirst({
    where: { profileId: profile.id }, orderBy: { id: "asc" }, select: { languageCode: true },
  });
  return (
    <RootDocument>
      <AppShell lang={first?.languageCode ?? "en"} profiles={profiles} currentProfileId={profile.id}>
        {children}
      </AppShell>
    </RootDocument>
  );
}
