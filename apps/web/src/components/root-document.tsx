import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";

/** <html>/<body> + i18n provider shared by every root layout. */
export async function RootDocument({ children }: { children: ReactNode }) {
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
