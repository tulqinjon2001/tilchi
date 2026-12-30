import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@tilchi/db";
import { gradeItem, parsePrivatePayload, type ItemPrivate } from "@tilchi/content-schema";
import { A1_SLUG, buildCourse, importA1 } from "../../../packages/db/prisma/seed/a1";
import { checkPublishRules } from "../src/server/admin/publish-rules";
import { compareSpeech } from "../src/lib/speech/compare";

const lessons = buildCourse().flatMap((c) => c.lessons);
const itemsOf = (l: (typeof lessons)[number]) =>
  l.steps(["w"]).flatMap((s) => {
    const p = parsePrivatePayload(s.type, s.payload) as { item?: ItemPrivate; items?: ItemPrivate[] };
    return p.item ? [p.item] : (p.items ?? []);
  });

afterAll(async () => {
  await prisma.book.deleteMany({ where: { slug: A1_SLUG } });
});

describe("A1 course content", () => {
  it("has 12 lessons, each with practice, speaking and a six-question test", () => {
    expect(lessons).toHaveLength(12);
    for (const l of lessons) {
      const steps = l.steps(["w"]);
      const count = (t: string) => steps.filter((s) => s.type === t).length;
      expect([l.slug, count("exercise"), count("quiz")]).toEqual([l.slug, 4, 1]);
      expect(count("speak"), l.slug).toBeGreaterThan(0);
      expect((steps.at(-1)!.payload as { items: unknown[] }).items, l.slug).toHaveLength(6);
      expect(new Set(l.words.map((w) => `${w.lemma}|${w.pos}`)).size, l.slug).toBe(l.words.length);
    }
  });

  it("accepts its own answers and never shows a sentence already in order", () => {
    for (const item of lessons.flatMap(itemsOf)) {
      if (item.kind === "choice") {
        expect(new Set(item.options).size).toBe(item.options.length);
        expect(gradeItem(item, { kind: "choice", selected: item.answer })).toBe(true);
      } else if (item.kind === "order") {
        expect(item.tokens).not.toEqual(item.answer);
        expect(gradeItem(item, { kind: "order", sequence: item.answer })).toBe(true);
      } else if (item.kind === "match") {
        expect(new Set(item.right).size).toBe(item.right.length);
        expect(new Set(item.pairs.map(([, r]) => r)).size).toBe(item.left.length);
      }
    }
  });

  it("keeps stress marks out of everything that is spoken, typed or looked up", () => {
    const marked = /\u0301|[аеиоуыэюя]'/i;
    for (const l of lessons) {
      expect(JSON.stringify([l.words, itemsOf(l), l.guide])).not.toMatch(marked);
      for (const s of l.steps(["w"])) {
        expect(JSON.stringify(s.payload)).not.toMatch(/[аеиоуыэюя]'/i);
        if (s.type !== "speak") continue;
        const { targetText } = s.payload as { targetText: string };
        expect(targetText).not.toMatch(marked);
        expect(compareSpeech(targetText, targetText).passed).toBe(true);
      }
    }
  });
});

describe("importA1", () => {
  it("adds a draft that lacks only what an admin has to provide, and does not repeat itself", async () => {
    expect(await importA1(prisma)).toEqual({ created: true, lessons: 12 });
    expect(await importA1(prisma)).toEqual({ created: false, lessons: 0 });

    const book = await prisma.book.findUniqueOrThrow({
      where: { slug: A1_SLUG },
      include: {
        contributors: { include: { holder: true } },
        editions: {
          include: {
            licenses: true,
            chapters: { orderBy: { order: "asc" }, include: { lessons: { include: { steps: true, aiGuide: true, evalCases: true } } } },
          },
        },
      },
    });
    expect(book.status).toBe("DRAFT");
    const [edition] = book.editions;
    expect(edition!.chapters.map((c) => c.lessons.length)).toEqual([3, 3, 3, 3]);
    const codes = new Set(checkPublishRules({ book, licenses: edition!.licenses, chapters: edition!.chapters }).map((i) => i.code));
    expect([...codes].sort()).toEqual(["eval.count", "holder.author", "holder.owner", "license.missing"]);
  });
});
