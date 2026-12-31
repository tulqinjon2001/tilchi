import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import { inter, rubik, onest } from "@/app/fonts";

/** <html>/<body> + i18n provider shared by every root layout. */
export async function RootDocument({ children }: { children: ReactNode }) {
  const messages = await getMessages();
  return (
    <html lang="uz" className={`${onest.variable} ${inter.variable} ${rubik.variable}`}>
      <body className="min-h-dvh bg-bg font-sans text-fg antialiased">
        <NextIntlClientProvider locale="uz-Latn" messages={messages}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
