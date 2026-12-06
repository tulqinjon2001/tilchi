import type { SVGProps } from "react";

/** The Tilchi mark: speech bubble with three rising bars. `tile` draws it on the teal app-icon square. */
export function BrandMark({ tile = false, ...props }: SVGProps<SVGSVGElement> & { tile?: boolean }) {
  return (
    <svg viewBox="0 0 120 120" aria-hidden="true" {...props}>
      {tile && <rect width="120" height="120" rx="28" fill="#065e67" />}
      <g transform={tile ? "translate(12 13) scale(0.8)" : "translate(0 1) scale(1)"}>
        <path
          d="M34 12H86A24 24 0 0 1 110 36V66A24 24 0 0 1 86 90H52L26 110L34 90A24 24 0 0 1 10 66V36A24 24 0 0 1 34 12Z"
          fill="#ffffff"
        />
        <rect x="36" y="56" width="12" height="18" rx="6" fill="#065e67" />
        <rect x="54" y="46" width="12" height="28" rx="6" fill="#065e67" />
        <rect x="72" y="34" width="12" height="40" rx="6" fill="#f2a93b" />
      </g>
    </svg>
  );
}

/** Mark + wordmark. */
export function BrandLogo({ className = "", inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <BrandMark tile={!inverted} className="size-9 shrink-0" />
      <span className={`text-xl font-black tracking-tight ${inverted ? "text-white" : "text-primary"}`}>Tilchi</span>
    </span>
  );
}
