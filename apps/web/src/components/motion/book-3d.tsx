import type { CSSProperties } from "react";
import { COVERS, coverLetter, coverOf } from "@/lib/book-cover";

export type BookFace = { title: string; lang: string; coverUrl?: string | null };

/** A hardcover book in CSS 3D. Decorative: the title is always written beside it. Size it with --w. */
export function Book3D({ book, page, className = "", style }: { book: BookFace; page?: string; className?: string; style?: CSSProperties }) {
  const c = coverOf(book.title);
  return (
    <div aria-hidden="true" className={`book ${className}`} style={{ "--cover": c.cover, ...style } as CSSProperties}>
      <div className="book-body">
        <span className="book-back" /><span className="book-spine" /><span className="book-edge" /><span className="book-top" /><span className="book-bottom" />
        <span className="book-page">{page ?? book.title}<i /><i style={{ width: "80%" }} /><i /><i style={{ width: "60%" }} /></span>
        <span className="book-front">
          <span className="book-cover">
            {book.coverUrl
              // eslint-disable-next-line @next/next/no-img-element
              ? <img src={book.coverUrl} alt="" draggable={false} />
              : <><Art kind={c.art} letter={coverLetter(book.title, book.lang)} /><b className="book-title" style={{ color: c.ink }}>{book.title}</b></>}
          </span>
          <span className="book-lining" />
        </span>
      </div>
    </div>
  );
}

function Art({ kind, letter }: { kind: (typeof COVERS)[number]["art"]; letter: string }) {
  const glyph = (x: number, y: number, size: number, fill: string) => (
    <text x={x} y={y} textAnchor="middle" fontWeight="800" fontSize={size} fill={fill} fontFamily="inherit">{letter}</text>
  );
  return (
    <svg viewBox="0 0 100 136" preserveAspectRatio="xMidYMid slice">
      {kind === "bubble" && <><path d="M20 12H80A13 13 0 0 1 93 25V76A13 13 0 0 1 80 89H42L24 102L27 89H20A13 13 0 0 1 7 76V25A13 13 0 0 1 20 12Z" fill="#065e67" />{glyph(50, 74, 64, "#fff7e8")}</>}
      {kind === "sun" && <><circle cx="72" cy="34" r="46" fill="#f2a93b" />{glyph(50, 88, 80, "#fff")}</>}
      {kind === "waves" && <><path d="M0 84Q25 62 50 84T100 84V136H0Z" fill="#2f7fc1" /><path d="M0 100Q25 80 50 100T100 100V136H0Z" fill="#0b3d6b" />{glyph(50, 66, 60, "#ffd98f")}</>}
      {kind === "arch" && <><path d="M14 98V54a36 36 0 0 1 72 0V98Z" fill="#b8431c" /><path d="M30 98V58a20 20 0 0 1 40 0V98Z" fill="#fff1d6" />{glyph(50, 91, 34, "#b8431c")}</>}
      {kind === "shapes" && <><circle cx="28" cy="30" r="17" fill="#ffc6d9" /><rect x="55" y="13" width="34" height="34" rx="8" fill="#f2a93b" /><path d="M11 91 28 58 45 91Z" fill="#8fe0cf" />{glyph(72, 91, 40, "#fff")}</>}
      {kind === "bars" && <>{[18, 40, 62].map((x, i) => <rect key={x} x={x - 8} y={76 - i * 18} width="16" height={26 + i * 18} rx="8" fill={i === 2 ? "#f2a93b" : "#8fe0cf"} />)}{glyph(26, 48, 44, "#fff")}</>}
    </svg>
  );
}
