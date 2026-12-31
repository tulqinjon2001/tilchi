/** Three dots while the answer is on its way. */
export function Typing({ label }: { label: string }) {
  return (
    <p role="status" className="from-left flex w-fit gap-1.5 rounded-[1.35rem] rounded-bl-md bg-surface-sunken px-4 py-4">
      <span className="sr-only">{label}</span>
      {[0, 1, 2].map((i) => <span key={i} aria-hidden="true" className="size-2 animate-[typing_0.45s_ease-in-out_infinite_alternate] rounded-full bg-fg-subtle" style={{ animationDelay: `${i * 150}ms` }} />)}
    </p>
  );
}
