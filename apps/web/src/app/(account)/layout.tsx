import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { siteMetadata, siteViewport } from "../site-metadata";
import "../globals.css";

export const metadata = siteMetadata;
export const viewport = siteViewport;

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const messages = await getMessages();
  return (
    <html lang="uz">
      <body className="min-h-dvh bg-white text-neutral-900">
        <NextIntlClientProvider locale="uz-Latn" messages={messages}>
          <main className="mx-auto max-w-sm p-6">{children}</main>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
