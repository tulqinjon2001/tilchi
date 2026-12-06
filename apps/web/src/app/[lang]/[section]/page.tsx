import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ComingSoon } from "@/components/coming-soon";
import { SECTIONS, type Section } from "@/components/nav";

// Placeholder for sections built in later stages. Real pages (static segments) take precedence.
export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  if (!SECTIONS.includes(section as Section)) notFound();
  const t = await getTranslations("nav");
  return <ComingSoon title={t(section as Section)} />;
}
