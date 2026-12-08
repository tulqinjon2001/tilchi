import Link from "next/link";
import { getStats, type Stats } from "@/server/analytics/stats";
import { requireAdmin } from "@/server/admin/guard";
import { Section } from "@/components/admin/fields";

const PERIODS = [7, 30] as const;
const AI_LABEL = { message: "AI xabarlari", practice: "Mashq to‘plamlari", voice: "Ovozli xabarlar", tagging: "Xato mavzusini belgilash" };

const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "—");
const dayLabel = (day: string) => `${day.slice(8)}.${day.slice(5, 7)}`;

export default async function StatsPage({ searchParams }: { searchParams: Promise<{ kun?: string }> }) {
  await requireAdmin();
  const asked = Number((await searchParams).kun);
  const days = PERIODS.find((p) => p === asked) ?? 7;
  const s = await getStats(days);

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Statistika</h1>
        <p className="text-sm text-neutral-500">Faqat sonlar: ism, javob matni va yozishmalar ko‘rsatilmaydi. Xodim (admin, muharrir) hisoblari hisobga olinmaydi.</p>
      </div>

      <nav aria-label="Davr" className="flex gap-2 text-sm">
        {PERIODS.map((p) => (
          <Link key={p} href={`/admin/statistika?kun=${p}`} aria-current={p === days ? "page" : undefined}
            className={`rounded border px-3 py-1.5 ${p === days ? "border-[#065e67] bg-[#065e67] text-white" : ""}`}>
            {p} kun
          </Link>
        ))}
      </nav>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Tile label="Bugun faol" value={s.activeToday} />
        <Tile label={`${days} kunda faol`} value={s.activeInPeriod} />
        <Tile label={`${days} kunda yangi profil`} value={s.newProfiles} />
        <Tile label="Jami profil" value={s.profiles} note={`${s.accounts} ta hisob`} />
        <Tile label={`${days} kunda tugatilgan dars`} value={s.completedInPeriod} />
        <Tile label="To‘g‘ri javoblar" value={percent(s.answers.correct, s.answers.total)} note={`${s.answers.total} ta tekshirilgan javobdan`} />
      </dl>

      <Section title="Kunlik faol o‘quvchilar" hint="Faol: shu kuni dars, mashq yoki takrorlash qilgan profil (faqat AI suhbat qilgani hisoblanmaydi).">
        <DailyBars daily={s.daily} />
        <details>
          <summary className="cursor-pointer text-sm">Jadval ko‘rinishi</summary>
          <Table head={["Kun", "Faol", "Daqiqa", "Takrorlangan kartochka"]} rows={[...s.daily].reverse().map((d) => [dayLabel(d.day), d.active, d.minutes, d.cards])} />
        </details>
      </Section>

      <Section title="Darslar" hint="Boshidan beri. “O‘rtacha ball” yakuniy testni topshirganlarning eng yaxshi natijasi.">
        {s.lessons.length === 0 ? <p className="text-sm text-neutral-500">Hali hech kim dars ochmagan.</p> : (
          <Table head={["Dars", "Ochilgan", "Boshlagan", "Tugatgan", "O‘rtacha ball"]}
            rows={s.lessons.map((l) => [
              <span key={l.id}><Link href={`/admin/darslar/${l.id}`} className="underline">{l.title}</Link><span className="block text-xs text-neutral-500">{l.book}</span></span>,
              l.opened, l.started, `${l.completed} (${percent(l.completed, l.started)})`,
              l.avgScore === null ? "—" : percent(l.avgScore, 1),
            ])} />
        )}
      </Section>

      <Section title="AI ishlatilishi" hint={`${days} kunda AI’dan foydalangan hisoblar: ${s.aiAccounts}. Xato bilan tugagan so‘rovlar sanalmaydi.`}>
        <Table head={["Tur", `${days} kunda`, "Bugun", "Bugun chegaraga yetgan hisob"]}
          rows={s.ai.map((a) => [AI_LABEL[a.kind], a.inPeriod, a.today, a.atLimitToday])} />
      </Section>
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: number | string; note?: string }) {
  return (
    <div className="rounded-lg border p-4">
      <dt className="text-sm text-neutral-600">{label}</dt>
      <dd className="mt-1 text-3xl font-semibold">{value}</dd>
      {note && <dd className="text-xs text-neutral-500">{note}</dd>}
    </div>
  );
}

/** One series, so no legend: the section title names it. The table below carries the same numbers. */
function DailyBars({ daily }: { daily: Stats["daily"] }) {
  const max = Math.max(1, ...daily.map((d) => d.active));
  const every = daily.length > 10 ? 5 : 1;
  return (
    <div>
      <p className="text-xs text-neutral-500">Eng ko‘pi: {Math.max(0, ...daily.map((d) => d.active))}</p>
      <div className="flex h-32 items-end gap-0.5 border-b" aria-hidden="true">
        {daily.map((d) => (
          <div key={d.day} title={`${dayLabel(d.day)}: ${d.active} ta faol`} className="flex h-full flex-1 items-end justify-center">
            <div className="w-full max-w-6 rounded-t bg-[#065e67]" style={{ height: `${(d.active / max) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="flex gap-0.5 text-center text-xs text-neutral-500" aria-hidden="true">
        {daily.map((d, i) => <span key={d.day} className="flex-1">{(daily.length - 1 - i) % every === 0 ? dayLabel(d.day) : ""}</span>)}
      </div>
    </div>
  );
}

function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="mt-2 overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr>{head.map((h, i) => <th key={h} scope="col" className={`border-b py-2 pr-3 font-medium ${i ? "text-right" : "text-left"}`}>{h}</th>)}</tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r} className="border-b last:border-0">
              {row.map((cell, i) => <td key={i} className={`py-2 pr-3 align-top tabular-nums ${i ? "text-right" : "text-left"}`}>{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
