import { icons, type IconName } from "./icons";

const SIZES = {
  sm: "size-9 rounded-[11px] [&_svg]:size-[18px]",
  md: "size-11 rounded-[14px] [&_svg]:size-[22px]",
  lg: "size-14 rounded-[18px] [&_svg]:size-7",
} as const;

/** An icon on a quiet square. One tone for every section: color is kept for actions and growth. */
export function IconTile({ icon, size = "md" }: { icon: IconName; size?: keyof typeof SIZES }) {
  const Icon = icons[icon];
  return (
    <span aria-hidden="true" className={`grid shrink-0 place-items-center bg-primary-soft text-primary-soft-fg ${SIZES[size]}`}>
      <Icon strokeWidth={2.2} />
    </span>
  );
}
