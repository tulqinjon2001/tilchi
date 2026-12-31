"use client";
const ROWS = ["йцукенгшщзхъ", "фывапролджэё", "ячсмитьбю"];

/** On-screen Cyrillic keys for a device without a Russian keyboard. */
export function Keyboard({ label, erase, space, onKey, onErase }: { label: string; erase: string; space: string; onKey: (c: string) => void; onErase: () => void }) {
  const key = "grid h-11 min-w-0 flex-1 place-items-center rounded-lg border border-line bg-surface font-semibold select-none active:bg-primary-soft";
  // Keep the caret in the answer field.
  const hold = (e: { preventDefault: () => void }) => e.preventDefault();
  return (
    <div role="group" aria-label={label} className="space-y-1.5 rounded-card bg-surface-sunken p-2">
      {ROWS.map((row, i) => (
        <div key={row} className="flex gap-1">
          {[...row].map((c) => <button key={c} type="button" className={key} onPointerDown={hold} onMouseDown={hold} onClick={() => onKey(c)}>{c}</button>)}
          {i === 2 && <button type="button" aria-label={erase} className={`${key} flex-2`} onPointerDown={hold} onMouseDown={hold} onClick={onErase}>⌫</button>}
        </div>
      ))}
      <button type="button" className={`${key} w-full text-sm text-fg-muted`} onPointerDown={hold} onMouseDown={hold} onClick={() => onKey(" ")}>{space}</button>
    </div>
  );
}
