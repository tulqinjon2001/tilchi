import Link from "next/link";
import { stagger } from "@/lib/stagger";
import { icons, type IconName } from "./icons";
import { IconTile } from "./icon-tile";

/** A card that leads to another page. */
export function LinkRow({ i, href, icon, title, hint }: { i: number; href: string; icon: IconName; title: string; hint: string }) {
  return (
    <Link href={href} style={stagger(i)} className="card rise group flex items-center gap-4 p-4 transition-colors last:odd:sm:col-span-2 hover:border-primary">
      <IconTile icon={icon} />
      <span className="min-w-0 flex-1">
        <span className="block font-extrabold">{title}</span>
        <span className="block text-sm text-fg-muted">{hint}</span>
      </span>
      <icons.arrowRight width={20} height={20} className="shrink-0 text-fg-subtle transition-transform duration-300 ease-spring group-hover:translate-x-1" />
    </Link>
  );
}
