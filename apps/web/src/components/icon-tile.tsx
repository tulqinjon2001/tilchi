import { icons, type IconName } from "./icons";

/**
 * Colored gradient square with a white glyph. One fixed tone per meaning, used everywhere:
 * books = violet, review = orange, dictionary = green, chat = blue, progress = rose, account = teal.
 */
export const TONES = {
  violet: "from-[#a855f7] to-[#d946ef] shadow-[#c026d3]/30",
  orange: "from-[#f97316] to-[#fb923c] shadow-[#ea580c]/30",
  green: "from-[#10b981] to-[#34d399] shadow-[#059669]/30",
  blue: "from-[#3b82f6] to-[#6366f1] shadow-[#4f46e5]/30",
  rose: "from-[#f43f5e] to-[#fb7185] shadow-[#e11d48]/30",
  teal: "from-[#0e7c86] to-[#22a6b3] shadow-[#065e67]/30",
  amber: "from-[#f59e0b] to-[#fbbf24] shadow-[#d97706]/30",
} as const;
export type Tone = keyof typeof TONES;

const SIZES = {
  sm: "size-9 rounded-[11px] [&_svg]:size-[18px]",
  md: "size-11 rounded-[14px] [&_svg]:size-[22px]",
  lg: "size-14 rounded-[18px] [&_svg]:size-7",
} as const;

export function IconTile({ icon, tone, size = "md" }: { icon: IconName; tone: Tone; size?: keyof typeof SIZES }) {
  const Icon = icons[icon];
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center bg-linear-to-br text-white shadow-md ${TONES[tone]} ${SIZES[size]}`}
    >
      <Icon strokeWidth={2.2} />
    </span>
  );
}
