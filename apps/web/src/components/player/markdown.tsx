import type { ReactNode } from "react";
import { Stressed } from "./stressed";

/**
 * The small Markdown subset lesson explanations use: headings, lists, bold, italic, code.
 * Renders React elements only (no HTML injection).
 */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={i}><Stressed text={part.slice(2, -2)} /></strong>;
    if (part.startsWith("`") && part.endsWith("`")) return <code key={i} className="rounded bg-surface-sunken px-1">{part.slice(1, -1)}</code>;
    if (part.length > 2 && part.startsWith("*") && part.endsWith("*")) return <em key={i}><Stressed text={part.slice(1, -1)} /></em>;
    return <Stressed key={i} text={part} />;
  });
}

const BULLET = /^\s*[-*]\s+/;
const NUMBER = /^\s*\d+[.)]\s+/;
const HEADING = /^#{1,4}\s+/;

export function Markdown({ text, className = "text-lesson" }: { text: string; className?: string }) {
  const out: ReactNode[] = [];
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const plain = (l: string) => l.trim() !== "" && !BULLET.test(l) && !NUMBER.test(l) && !HEADING.test(l);
  for (let i = 0; i < lines.length; ) {
    const line = lines[i]!;
    const list = BULLET.test(line) ? BULLET : NUMBER.test(line) ? NUMBER : null;
    if (list) {
      const items: string[] = [];
      while (i < lines.length && list.test(lines[i]!)) items.push(lines[i++]!.replace(list, ""));
      const Tag = list === BULLET ? "ul" : "ol";
      out.push(
        <Tag key={i} className={`space-y-1 pl-5 ${list === BULLET ? "list-disc" : "list-decimal"}`}>
          {items.map((t, j) => <li key={j}>{inline(t)}</li>)}
        </Tag>,
      );
    } else if (HEADING.test(line)) {
      out.push(<h3 key={i} className="text-xl font-extrabold">{inline(line.replace(HEADING, ""))}</h3>);
      i++;
    } else if (line.trim() === "") {
      i++;
    } else {
      const para: string[] = [];
      while (i < lines.length && plain(lines[i]!)) para.push(lines[i++]!);
      out.push(<p key={i} className="whitespace-pre-line">{inline(para.join("\n"))}</p>);
    }
  }
  return <div className={`space-y-3 ${className}`}>{out}</div>;
}
