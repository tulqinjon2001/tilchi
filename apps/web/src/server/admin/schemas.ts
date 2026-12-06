import { z } from "zod";
import { PRIVATE_KEY, PUBLIC_MEDIA } from "../storage/kinds";

/** HTML forms send "" for empty fields; treat that as "not provided". */
const emptyToUndef = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const opt = <T extends z.ZodTypeAny>(s: T) => z.preprocess(emptyToUndef, s.optional());
const privateKey = (kind: "source" | "license") => z.string().trim().max(120).regex(PRIVATE_KEY, "Fayl noto‘g‘ri, qayta yuklang").refine((k) => k.startsWith(`private/${kind}/`), "Fayl turi mos emas");
const mediaUrl = () => z.string().trim().max(500).regex(PUBLIC_MEDIA, "Havola noto‘g‘ri, faylni yuklang yoki https havola kiriting");
const text = (max = 200) => z.string().trim().min(1, "Majburiy maydon").max(max, "Juda uzun");
const url = z.string().trim().url("To‘g‘ri havola kiriting").max(500);
const dateStr = z.coerce.date({ errorMap: () => ({ message: "Sana noto‘g‘ri" }) });

export const CEFR = ["A0", "A1", "A2", "B1", "B2", "C1"] as const;
export const HOLDER_TYPES = ["AUTHOR", "PUBLISHER", "ORGANIZATION"] as const;
export const CONTRIBUTOR_ROLES = ["AUTHOR", "CO_AUTHOR", "PUBLISHER", "RIGHTS_HOLDER", "ILLUSTRATOR", "NARRATOR"] as const;

export const languageInput = z.object({
  code: z.string().trim().regex(/^[a-z]{2,3}$/, "2-3 ta kichik lotin harfi (masalan: en)"),
  name: text(60),
  ttsVoice: opt(z.string().trim().max(40)),
  isActive: z.coerce.boolean().default(false),
});

export const holderInput = z.object({
  name: text(120),
  type: z.enum(HOLDER_TYPES),
  bio: opt(z.string().trim().max(1000)),
  websiteUrl: opt(url),
  logoUrl: opt(z.string().trim().max(500)),
  country: opt(z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, "2 harfli kod (masalan: UZ)")),
});

export const bookInput = z
  .object({
    languageCode: z.string().trim().min(1, "Til tanlang"),
    slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Faqat kichik lotin harflari, raqamlar va tire"),
    title: text(160),
    subtitle: opt(z.string().trim().max(200)),
    description: text(4000),
    coverUrl: opt(mediaUrl()),
    levelFrom: z.enum(CEFR),
    levelTo: z.enum(CEFR),
    order: z.coerce.number().int().min(0).max(10_000).default(0),
  })
  .refine((b) => CEFR.indexOf(b.levelFrom) <= CEFR.indexOf(b.levelTo), { path: ["levelTo"], message: "Yakuniy daraja boshlang‘ichdan past bo‘lmasin" });

export const contributorInput = z.object({
  holderId: z.string().min(1, "Huquq egasini tanlang"),
  role: z.enum(CONTRIBUTOR_ROLES),
  order: z.coerce.number().int().min(0).max(100).default(0),
});

export const editionInput = z.object({
  name: text(80),
  year: opt(z.coerce.number().int().min(1900).max(2100)),
  isbn: opt(z.string().trim().regex(/^[0-9Xx-]{10,17}$/, "ISBN noto‘g‘ri")),
});

export const licenseInput = z
  .object({
    holderId: z.string().min(1, "Huquq egasini tanlang"),
    scope: text(200), // matn, audio, rasm, AI uchun foydalanish...
    grantedAt: dateStr,
    expiresAt: opt(dateStr),
    documentUrl: opt(privateKey("license")),
    notes: opt(z.string().trim().max(2000)),
  })
  .refine((l) => !l.expiresAt || l.expiresAt.getTime() > l.grantedAt.getTime(), { path: ["expiresAt"], message: "Tugash sanasi berilgan sanadan keyin bo‘lsin" });

export type LanguageInput = z.infer<typeof languageInput>;
export type HolderInput = z.infer<typeof holderInput>;
export type BookInput = z.infer<typeof bookInput>;
export type ContributorInput = z.infer<typeof contributorInput>;
export type EditionInput = z.infer<typeof editionInput>;
export type LicenseInput = z.infer<typeof licenseInput>;

// ===== structure & words =====
export const POS = ["noun", "verb", "adj", "adv", "pron", "prep", "conj", "interj", "part", "num", "phrase"] as const;

export const chapterInput = z.object({ title: text(160) });

export const lessonInput = z.object({
  title: text(160),
  slug: z.string().trim().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Faqat kichik lotin harflari, raqamlar va tire"),
  pageRef: opt(z.string().trim().max(40)),
  passScore: z.coerce.number().gt(0, "0 dan katta bo‘lsin").max(1, "1 dan oshmasin").default(0.7),
  xpReward: z.coerce.number().int().min(0).max(1000).default(20),
});

export const wordInput = z.object({
  languageCode: z.string().trim().min(1, "Tilni tanlang"),
  lemma: text(120),
  pos: z.enum(POS, { errorMap: () => ({ message: "So‘z turkumini tanlang" }) }),
  translation: text(200),
  example: opt(z.string().trim().max(400)),
  audioUrl: opt(mediaUrl()),
});

/** Chapters in order, each with its lessons in order. */
export const layoutInput = z.array(z.object({ chapterId: z.string().min(1), lessonIds: z.array(z.string().min(1)) }));
export type Layout = z.infer<typeof layoutInput>;
