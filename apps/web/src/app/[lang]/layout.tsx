import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { LEARN_LANGS, type LearnLang } from "@/i18n/routing";
import { AppShell } from "@/components/app-shell";
import { RootDocument } from "@/components/root-document";
import { ensureLearner, loadShellData } from "@/server/app-context";
import { siteMetadata, siteViewport } from "../site-metadata";
import "../globals.css";

export const metadata = siteMetadata;
export const viewport = siteViewport;

export default async function LangLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!LEARN_LANGS.includes(lang as LearnLang)) notFound();
  const { profile, profiles } = await loadShellData(); // signed in + profile selected, else redirect
  await ensureLearner(profile.id, lang);
  return (
    <RootDocument>
      <AppShell lang={lang} profiles={profiles} currentProfileId={profile.id}>
        {children}
      </AppShell>
    </RootDocument>
  );
}
