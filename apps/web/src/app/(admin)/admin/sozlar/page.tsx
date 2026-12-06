import { requireStaff } from "@/server/admin/guard";

export default async function WordsPage() {
  await requireStaff();
  return <h1 className="text-2xl font-semibold">So‘zlar</h1>;
}
