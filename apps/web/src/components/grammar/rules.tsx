import type { Rule } from "@tilchi/lang-ru/rules";
import { Stressed } from "@/components/player/stressed";

/** A phrase of several Russian words is set in one font, also where only some of them carry a stress mark. */
const CYRILLIC = /[а-яё]/i;

export function FormTable({ head, rows, caption }: { head: string[]; rows: string[][]; caption?: string }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        {caption && <caption className="pb-1 text-left font-extrabold">{caption}</caption>}
        <thead><tr>{head.map((h) => <th key={h} scope="col" className="py-2 pr-4 text-sm font-semibold text-fg-muted">{h}</th>)}</tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r[0]} className="border-t border-line">
              {r.map((cell, i) => i
                ? <td key={i} className={`py-2 pr-4 font-semibold ${CYRILLIC.test(cell) ? "font-stress" : ""}`}><Stressed text={cell} /></td>
                : <th key={i} scope="row" className="py-2 pr-4 font-semibold whitespace-nowrap text-fg-muted"><Stressed text={cell} /></th>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Rules folded to their titles, so that the word list is never far away. */
export function Rules({ rules }: { rules: Rule[] }) {
  return (
    <div className="card divide-y divide-line">
      {rules.map((r) => (
        <details key={r.title} className="group p-4">
          <summary className="flex min-h-8 cursor-pointer list-none items-center justify-between gap-3 font-extrabold [&::-webkit-details-marker]:hidden">
            {r.title}<Fold />
          </summary>
          <div className="mt-2 space-y-3">
            <p className="text-fg-muted"><Stressed text={r.text} /></p>
            {r.table && <FormTable head={r.table.head} rows={r.table.rows} />}
            {r.tip && <p className="rounded-card bg-accent-soft p-3.5 text-sm font-semibold text-accent-text"><Stressed text={r.tip} /></p>}
          </div>
        </details>
      ))}
    </div>
  );
}

export const Fold = () => <span aria-hidden="true" className="shrink-0 text-xl leading-none text-fg-subtle transition-transform duration-300 ease-spring group-open:rotate-45">+</span>;
