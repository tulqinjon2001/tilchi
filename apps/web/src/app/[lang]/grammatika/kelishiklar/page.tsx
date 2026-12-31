import { notFound } from "next/navigation";
import { CasesView } from "@/components/grammar/cases-view";

export default async function CasesPage({ params }: { params: Promise<{ lang: string }> }) {
  if ((await params).lang !== "ru") notFound();
  return <CasesView />;
}
