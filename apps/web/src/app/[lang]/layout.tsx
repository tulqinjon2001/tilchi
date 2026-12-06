import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { LEARN_LANGS, type LearnLang } from "@/i18n/routing";
import { requireProfile } from "@/server/auth/session";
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
  await requireProfile(); // signed in + a profile selected, else redirect
  const messages = await getMessages();
  return (
    <html lang="uz">
      <body className="min-h-dvh bg-white text-neutral-900">
        <NextIntlClientProvider locale="uz-Latn" messages={messages}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
