import { notFound } from "next/navigation";
import { VerbsView } from "@/components/grammar/verbs-view";

export default async function VerbsPage({ params }: { params: Promise<{ lang: string }> }) {
  if ((await params).lang !== "ru") notFound();
  return <VerbsView />;
}
