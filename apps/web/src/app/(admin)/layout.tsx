import type { ReactNode } from "react";
import Link from "next/link";
import { RootDocument } from "@/components/root-document";
import { requireStaff } from "@/server/admin/guard";
import { canAccess } from "@/server/admin/roles";
import "../globals.css";

export const metadata = { title: "Tilchi admin", robots: { index: false, follow: false } };

const LINKS = [
  { href: "/admin", label: "Kitoblar", admin: false },
  { href: "/admin/huquq-egalari", label: "Huquq egalari", admin: true },
  { href: "/admin/daraja-testi", label: "Daraja testi", admin: false },
  { href: "/admin/sozlar", label: "So‘zlar", admin: false },
  { href: "/admin/tillar", label: "Tillar", admin: true },
  { href: "/admin/statistika", label: "Statistika", admin: true },
  { href: "/admin/fikrlar", label: "Fikrlar", admin: true },
];

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const session = await requireStaff();
  const role = (session.user as { role?: string }).role;
  return (
    <RootDocument>
      <div className="min-h-dvh font-ui">
        <header className="flex flex-wrap items-center gap-4 border-b px-4 py-3">
          <Link href="/admin" className="font-semibold text-[#065e67]">Tilchi admin</Link>
          <nav aria-label="Admin menyu" className="flex flex-wrap gap-3 text-sm">
            {LINKS.filter((l) => !l.admin || canAccess(role, "admin")).map((l) => (
              <Link key={l.href} href={l.href} className="text-neutral-700 hover:underline">{l.label}</Link>
            ))}
          </nav>
          <span className="ml-auto text-sm text-neutral-500">{role}</span>
          <Link href="/en" className="text-sm underline">Ilovaga qaytish</Link>
        </header>
        <main className="mx-auto max-w-6xl p-4 lg:p-8">{children}</main>
      </div>
    </RootDocument>
  );
}
