const COLORS = [
  "bg-avatar-1", "bg-avatar-2", "bg-avatar-3", "bg-avatar-4", "bg-avatar-5", "bg-avatar-6", "bg-avatar-7",
] as const;

/** Stable color per profile id; every color keeps white initials ≥ 5.6:1. */
export function avatarColor(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length];
}

export function Avatar({ id, name, className = "size-9 text-base" }: { id: string; name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full font-black text-white ${avatarColor(id)} ${className}`}
    >
      {(name.trim()[0] ?? "?").toLocaleUpperCase("uz")}
    </span>
  );
}
