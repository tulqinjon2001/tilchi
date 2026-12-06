import { prisma } from "@tilchi/db";

/**
 * Learner-facing catalog. Everything here is built from explicit field lists: ContentLicense,
 * documents, source files and unpublished content are never selected, so they cannot leak by
 * accident. A book is visible only when the book AND one of its editions are published.
 */
const PUBLIC_EDITION = { status: "PUBLISHED", publishedAt: { not: null } } as const;

export type PublicHolder = { name: string; kind: "owner" | "author" | "other"; roles: string[]; type: string; bio: string | null; websiteUrl: string | null; logoUrl: string | null; country: string | null };
export type PublicBookCard = {
  slug: string; title: string; subtitle: string | null; description: string; coverUrl: string | null;
  levelFrom: string; levelTo: string; authors: string[]; owner: string | null; lessonCount: number;
};
export type PublicBook = PublicBookCard & {
  editionId: string; editionName: string; year: number | null;
  holders: PublicHolder[];
  chapters: { id: string; title: string; lessons: { id: string; title: string; slug: string; pageRef: string | null }[] }[];
};

const KIND: Record<string, PublicHolder["kind"]> = { PUBLISHER: "owner", RIGHTS_HOLDER: "owner", AUTHOR: "author", CO_AUTHOR: "author" };
const KIND_ORDER = { owner: 0, author: 1, other: 2 } as const;

const holderSelect = { name: true, type: true, bio: true, websiteUrl: true, logoUrl: true, country: true } as const;

/** Merge a person/organisation that appears under several roles into one entry. */
export function groupHolders(rows: { role: string; order: number; holder: { name: string; type: string; bio: string | null; websiteUrl: string | null; logoUrl: string | null; country: string | null } }[]): PublicHolder[] {
  const byName = new Map<string, PublicHolder & { rank: number }>();
  for (const r of [...rows].sort((a, b) => a.order - b.order)) {
    const kind = KIND[r.role] ?? "other";
    const cur = byName.get(r.holder.name);
    if (cur) {
      if (!cur.roles.includes(r.role)) cur.roles.push(r.role);
      if (KIND_ORDER[kind] < cur.rank) { cur.rank = KIND_ORDER[kind]; cur.kind = kind; }
    } else byName.set(r.holder.name, { ...r.holder, kind, roles: [r.role], rank: KIND_ORDER[kind] });
  }
  return [...byName.values()].sort((a, b) => a.rank - b.rank).map(({ rank: _rank, ...h }) => h);
}

const cardOf = (b: { slug: string; title: string; subtitle: string | null; description: string; coverUrl: string | null; levelFrom: string; levelTo: string; contributors: { role: string; order: number; holder: { name: string; type: string; bio: string | null; websiteUrl: string | null; logoUrl: string | null; country: string | null } }[] }, lessonCount: number): PublicBookCard => {
  const holders = groupHolders(b.contributors);
  return {
    slug: b.slug, title: b.title, subtitle: b.subtitle, description: b.description, coverUrl: b.coverUrl,
    levelFrom: b.levelFrom, levelTo: b.levelTo, lessonCount,
    authors: holders.filter((h) => h.kind === "author").map((h) => h.name),
    owner: holders.find((h) => h.kind === "owner")?.name ?? null,
  };
};

export async function listPublishedBooks(languageCode: string): Promise<PublicBookCard[]> {
  const books = await prisma.book.findMany({
    where: { languageCode, status: "PUBLISHED", editions: { some: PUBLIC_EDITION } },
    orderBy: [{ order: "asc" }, { title: "asc" }],
    select: {
      slug: true, title: true, subtitle: true, description: true, coverUrl: true, levelFrom: true, levelTo: true,
      contributors: { select: { role: true, order: true, holder: { select: holderSelect } } },
      editions: { where: PUBLIC_EDITION, orderBy: { version: "desc" }, take: 1, select: { chapters: { select: { lessons: { where: { status: "PUBLISHED" }, select: { id: true } } } } } },
    },
  });
  return books.map((b) => cardOf(b, b.editions[0]!.chapters.reduce((n, c) => n + c.lessons.length, 0)));
}

/** The book with its newest published edition, or null when it isn't (or is no longer) public. */
export async function getPublishedBook(languageCode: string, slug: string): Promise<PublicBook | null> {
  const b = await prisma.book.findFirst({
    where: { slug, languageCode, status: "PUBLISHED", editions: { some: PUBLIC_EDITION } },
    select: {
      slug: true, title: true, subtitle: true, description: true, coverUrl: true, levelFrom: true, levelTo: true,
      contributors: { select: { role: true, order: true, holder: { select: holderSelect } } },
      editions: {
        where: PUBLIC_EDITION, orderBy: { version: "desc" }, take: 1,
        select: {
          id: true, name: true, year: true,
          chapters: { orderBy: { order: "asc" }, select: { id: true, title: true, lessons: { where: { status: "PUBLISHED" }, orderBy: { order: "asc" }, select: { id: true, title: true, slug: true, pageRef: true } } } },
        },
      },
    },
  });
  const e = b?.editions[0];
  if (!b || !e) return null;
  const chapters = e.chapters.filter((c) => c.lessons.length > 0);
  return {
    ...cardOf(b, chapters.reduce((n, c) => n + c.lessons.length, 0)),
    editionId: e.id, editionName: e.name, year: e.year, holders: groupHolders(b.contributors), chapters,
  };
}
