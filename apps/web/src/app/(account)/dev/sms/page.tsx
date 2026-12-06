import Link from "next/link";
import { notFound } from "next/navigation";
import { devSmsEnabled, listDevSms } from "@/server/auth/dev-sms";
import { AutoRefresh, CopyCode } from "./client";

export const dynamic = "force-dynamic";
export const metadata = { title: "SMS qutisi (dev)", robots: { index: false, follow: false } };

/** Dev-only inbox for SMS the console provider "sent". 404 in production or with a real provider. */
export default function DevSmsPage() {
  if (!devSmsEnabled()) notFound();
  const items = listDevSms();

  return (
    <div className="bg-app min-h-dvh px-4 py-8 sm:px-6">
      <AutoRefresh seconds={3} />
      <div className="mx-auto max-w-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="inline-flex rounded-full bg-accent-soft px-2.5 py-0.5 text-caption font-black text-accent-text">
              FAQAT DEV REJIM
            </p>
            <h1 className="mt-2 text-3xl font-black">SMS qutisi</h1>
            <p className="mt-1 text-sm text-fg-muted">
              Serverdan “yuborilgan” SMSlar shu yerda koʻrinadi. Har 3 soniyada yangilanadi. Server qayta ishga tushsa, roʻyxat tozalanadi.
            </p>
          </div>
          <Link href="/kirish" className="btn btn-secondary">
            Kirish sahifasi
          </Link>
        </div>

        {items.length === 0 ? (
          <div className="mt-8 rounded-card border-2 border-dashed border-brand-200 bg-surface/70 p-8 text-center">
            <p className="text-lg font-extrabold">Hali SMS yoʻq</p>
            <p className="mt-1 text-sm text-fg-muted">Kirish sahifasida raqam kiritib “Kod olish”ni bosing — kod shu yerda paydo boʻladi.</p>
          </div>
        ) : (
          <ul className="mt-6 space-y-3">
            {items.map((m) => {
              const code = m.text.match(/\b(\d{4,8})\b/)?.[1];
              return (
                <li key={m.id} className="card flex items-center gap-4 p-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-3">
                      <p className="font-extrabold">{formatPhone(m.phone)}</p>
                      <time className="text-caption text-fg-subtle" dateTime={new Date(m.at).toISOString()}>
                        {new Date(m.at).toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
                      </time>
                    </div>
                    <p className="mt-0.5 truncate text-sm text-fg-muted">{m.text}</p>
                  </div>
                  {code && <CopyCode code={code} />}
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}

function formatPhone(p: string) {
  const d = p.replace(/\D/g, "");
  return d.length === 12 ? `+${d.slice(0, 3)} ${d.slice(3, 5)} ${d.slice(5, 8)} ${d.slice(8, 10)} ${d.slice(10)}` : p;
}
