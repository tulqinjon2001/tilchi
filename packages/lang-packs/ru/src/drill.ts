import {
  ADJ_BY_ID, adjectivesFor, adjForm, CASE_BY_ID, CASES, NOUN_BY_ID, nounForm, NOUNS, uzPhrase,
  type Adjective, type CaseId, type Kind, type Noun, type Num,
} from "./cases";
import { future, group, PERSONS, present, uzPast, uzPresent, VERB_BY_ID, VERBS, type Tense, type Verb } from "./verbs";

/**
 * Generated verb and case drills. A question is fully described by its small `ref`, so the device
 * can make and check questions with no network, and the server can check the same answers again.
 */
export type VerbRef = { k: "verb"; verb: string; tense: Tense; subject: number; ask: "type" | "choice" | "pronoun" };
export type CaseRef = { k: "case"; noun: string; adj?: string; case: CaseId; num: Num; sentence: number; ask: "type" | "choice" | "which" };
export type DrillRef = VerbRef | CaseRef;

export type DrillQuestion = {
  ref: DrillRef;
  /** The sentence around the gap. A question about a form alone has only `form`. */
  before: string;
  after: string;
  form?: string;
  /** Who is speaking, where the past tense needs it. */
  note?: string;
  /** The dictionary form(s) shown as a hint, with their meaning. */
  base: string;
  meaning: string;
  /** Tense, or singular/plural. */
  label: string;
  answer: string;
  options?: string[];
  /** The right form in its sentence, to show and say afterwards. */
  full: string;
  uz: string;
  rule: string;
};

type Subject = { ru: string; uz: string; note?: string; person: number; gender: number };

// person: index in PERSONS; gender: index in Verb.past. Refs hold the index: only add at the end.
const SUBJECTS: Subject[] = [
  { ru: "я", uz: "men", note: "erkak", person: 0, gender: 0 },
  { ru: "я", uz: "men", note: "ayol", person: 0, gender: 1 },
  { ru: "ты", uz: "sen", note: "erkak", person: 1, gender: 0 },
  { ru: "ты", uz: "sen", note: "ayol", person: 1, gender: 1 },
  { ru: "он", uz: "u", person: 2, gender: 0 },
  { ru: "она́", uz: "u", person: 2, gender: 1 },
  { ru: "оно́", uz: "u", person: 2, gender: 2 },
  { ru: "Ази́з", uz: "Aziz", person: 2, gender: 0 },
  { ru: "А́нна", uz: "Anna", person: 2, gender: 1 },
  { ru: "брат", uz: "akam", person: 2, gender: 0 },
  { ru: "ма́ма", uz: "oyim", person: 2, gender: 1 },
  { ru: "мы", uz: "biz", person: 3, gender: 3 },
  { ru: "вы", uz: "siz", person: 4, gender: 3 },
  { ru: "они́", uz: "ular", person: 5, gender: 3 },
  { ru: "друзья́", uz: "doʻstlar", person: 5, gender: 3 },
  { ru: "де́ти", uz: "bolalar", person: 5, gender: 3 },
];
const PRONOUNS = ["я", "ты", "он / она́", "мы", "вы", "они́"];

export const TENSE_LABEL: Record<Tense, string> = { present: "Hozirgi zamon", past: "Oʻtgan zamon", future: "Kelasi zamon" };

type Sentence = { ru: string; uz: string; kinds?: Kind[] };

// {X}: the gap; {o}: о/об; {s}: с/со. Refs hold the index: only add at the end.
const SENTENCES: Record<CaseId, Sentence[]> = {
  nom: [
    { ru: "Э́то {X}.", uz: "Bu — {X}." },
    { ru: "Где {X}?", uz: "{X} qayerda?" },
  ],
  gen: [
    { ru: "У меня́ нет {X}.", uz: "Menda {X} yoʻq." },
    { ru: "Э́то пода́рок для {X}.", uz: "Bu {X} uchun sovgʻa.", kinds: ["person"] },
  ],
  dat: [
    { ru: "Я иду́ к {X}.", uz: "Men {X} tomon ketyapman.", kinds: ["person", "place", "thing"] },
    { ru: "Мы подхо́дим к {X}.", uz: "Biz {X} yoniga yaqinlashyapmiz.", kinds: ["person", "place", "thing"] },
    { ru: "Я скуча́ю по {X}.", uz: "Men {X}ni sogʻindim.", kinds: ["person", "place", "time"] },
  ],
  acc: [
    { ru: "Я ви́жу {X}.", uz: "Men {X}ni koʻryapman." },
    { ru: "Я люблю́ {X}.", uz: "Men {X}ni yaxshi koʻraman." },
  ],
  ins: [
    { ru: "Я ря́дом {s} {X}.", uz: "Men {X} yonidaman.", kinds: ["person", "place", "thing"] },
    { ru: "Мы гуля́ем {s} {X}.", uz: "Biz {X} bilan sayr qilyapmiz.", kinds: ["person"] },
    { ru: "Мы дово́льны {X}.", uz: "Biz {X}dan mamnunmiz." },
  ],
  prep: [
    { ru: "Я ду́маю {o} {X}.", uz: "Men {X} haqida oʻylayman." },
    { ru: "Мы говори́м {o} {X}.", uz: "Biz {X} haqida gapiryapmiz." },
  ],
};

export const plain = (s: string) => s.replace(/\u0301/g, "");

/** Stress marks, ё/е, capitals and punctuation never make an answer wrong. */
export const sameForm = (a: string, b: string) => fold(a) === fold(b);
const fold = (s: string) =>
  plain(s.normalize("NFC")).toLowerCase().replace(/ё/g, "е").replace(/[.,!?;:«»"()]/g, "").replace(/\s+/g, " ").trim();

const withO = (next: string) => (/^[аоуэи]/i.test(next) ? "об" : "о");
const withS = (next: string) => (/^[сзшж][бвгджзклмнпрстфхцчшщ]/i.test(next) ? "со" : "с");
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const caseName = (c: CaseId) => `${CASE_BY_ID[c].uz} (${plain(CASE_BY_ID[c].ru).toLowerCase()})`;

const phrase = (noun: Noun, num: Num, c: CaseId, adj?: Adjective) =>
  `${adj ? `${adjForm(adj, num === "pl" ? "pl" : noun.gender, c, noun.animate)} ` : ""}${nounForm(noun, num, c)}`;

type Rng = () => number;
const pick = <T,>(a: readonly T[], rng: Rng): T => a[Math.floor(rng() * a.length)]!;
function shuffled<T>(a: readonly T[], rng: Rng): T[] {
  const r = [...a];
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [r[i], r[j]] = [r[j]!, r[i]!];
  }
  return r;
}

/** The answer among up to three other forms, none of which would also be accepted. */
function choices(answer: string, forms: readonly string[], rng: Rng) {
  const others = shuffled(forms, rng).filter((f, i, all) => !sameForm(f, answer) && all.findIndex((x) => sameForm(x, f)) === i);
  return shuffled([answer, ...others.slice(0, 3)], rng);
}

function verbRule(v: Verb, tense: Tense): string {
  if (tense === "past") {
    const base = "Oʻtgan zamonda feʼl shaxsga emas, rodga qarab oʻzgaradi: -л (erkak), -ла (ayol), -ло (oʻrta rod), -ли (koʻplik).";
    return ["idti", "poyti", "moch"].includes(v.id) && v.note ? `${base} ${v.note}` : base;
  }
  if (tense === "future") {
    if (v.id === "byt") return "быть feʼlining kelasi zamoni: бу́ду, бу́дешь, бу́дет, бу́дем, бу́дете, бу́дут.";
    if (v.aspect === "ipf") return "Tugallanmagan feʼlning kelasi zamoni: бу́ду, бу́дешь, бу́дет … + infinitiv. Masalan: я бу́ду чита́ть.";
    return "Tugallangan feʼlning hozirgi zamoni yoʻq: bu shakllar kelasi zamonni bildiradi. Masalan: я сде́лаю.";
  }
  const g = group(v);
  const base = g === "1" ? "1-tuslanish qoʻshimchalari: -ю/-у, -ешь, -ет, -ем, -ете, -ют/-ут."
    : g === "2" ? "2-tuslanish qoʻshimchalari: -ю/-у, -ишь, -ит, -им, -ите, -ят/-ат."
    : "Bu feʼl notoʻgʻri tuslanadi, shakllarini yodlab olish kerak.";
  return v.note ? `${base} ${v.note}` : base;
}

function verbQuestion(ref: VerbRef, rng: Rng): DrillQuestion | null {
  const v = VERB_BY_ID[ref.verb], s = SUBJECTS[ref.subject];
  const table = v && (ref.tense === "past" ? v.past : ref.tense === "present" ? present(v) : future(v));
  if (!v || !s || !table) return null;
  const form = table[ref.tense === "past" ? s.gender : s.person]!;
  const past = ref.tense === "past";
  const asksPerson = ref.ask === "pronoun";
  if (asksPerson && past) return null; // a past form does not tell the person
  const subject = asksPerson ? { ru: PRONOUNS[s.person]!, uz: PERSONS[s.person]!.uz } : s;
  return {
    ref, before: asksPerson ? "" : `${capital(s.ru)} `, after: "", form: asksPerson ? form : undefined,
    note: past ? s.note : undefined,
    base: v.inf, meaning: v.uz, label: TENSE_LABEL[ref.tense],
    answer: asksPerson ? PRONOUNS[s.person]! : form,
    options: asksPerson ? PRONOUNS : ref.ask === "choice" ? choices(form, table, rng) : undefined,
    full: `${asksPerson ? subject.ru : capital(subject.ru)} ${form}`,
    uz: capital(`${subject.uz} ${past ? uzPast(v.stem, s.person) : uzPresent(v.stem, s.person)}`),
    rule: verbRule(v, ref.tense),
  };
}

function caseQuestion(ref: CaseRef, rng: Rng): DrillQuestion | null {
  const noun = NOUN_BY_ID[ref.noun], adj = ref.adj ? ADJ_BY_ID[ref.adj] : undefined, s = SENTENCES[ref.case]?.[ref.sentence];
  if (!noun || !s || (ref.adj && !adj)) return null;
  const form = phrase(noun, ref.num, ref.case, adj);
  const [before, after] = s.ru.replace("{o}", withO(form)).replace("{s}", withS(plain(form))).split("{X}") as [string, string];
  const which = ref.ask === "which";
  const c = CASE_BY_ID[ref.case];
  const full = `${before}${form}${after}`;
  return {
    ref, before: which ? "" : before, after: which ? "" : after, form: which ? full : undefined,
    base: phrase(noun, ref.num, "nom", adj), meaning: uzPhrase(noun, ref.num, adj), label: ref.num === "pl" ? "Koʻplik" : "Birlik",
    answer: which ? caseName(ref.case) : form,
    options: which ? CASES.map((x) => caseName(x.id))
      : ref.ask === "choice" ? choices(form, CASES.map((x) => phrase(noun, ref.num, x.id, adj)), rng) : undefined,
    full,
    uz: capital(s.uz.replace("{X}", uzPhrase(noun, ref.num, adj))),
    rule: [c.rule, noun.note, adj && "Sifat ot bilan rod, son va kelishikda moslashadi."].filter(Boolean).join(" "),
  };
}

/** The question a ref stands for, or null when there is no such question. */
export const drillQuestion = (ref: DrillRef, rng: Rng = Math.random): DrillQuestion | null =>
  ref.k === "verb" ? verbQuestion(ref, rng) : caseQuestion(ref, rng);

export function checkDrill(ref: DrillRef, answer: string): boolean {
  const q = drillQuestion(ref);
  return !!q && sameForm(q.answer, answer);
}

export type VerbDrill = { tenses: readonly Tense[]; verbs?: readonly string[] };
export type CaseDrill = { cases: readonly CaseId[]; numbers: readonly Num[]; adjectives: boolean; nouns?: readonly string[] };

function build(count: number, rng: Rng, next: () => DrillRef | null, topic: (r: DrillRef) => string): DrillQuestion[] {
  const out: DrillQuestion[] = [], seen = new Set<string>();
  // A small choice (one verb, one tense) has fewer questions than asked for: then the drill is shorter.
  for (let tries = 0; out.length < count && tries < count * 40; tries++) {
    const ref = next();
    if (!ref) continue;
    const key = JSON.stringify(ref), last = out.at(-1);
    // Not the same word twice in a row, unless there is hardly another one.
    if (seen.has(key) || (last && topic(last.ref) === topic(ref) && tries % 8 !== 7)) continue;
    const q = drillQuestion(ref, rng);
    if (!q) continue;
    seen.add(key);
    out.push(q);
  }
  return out;
}

export function buildVerbDrill({ tenses, verbs }: VerbDrill, count: number, rng: Rng = Math.random): DrillQuestion[] {
  const pool = verbs?.length ? VERBS.filter((v) => verbs.includes(v.id)) : VERBS;
  return build(count, rng, () => {
    const v = pick(pool, rng);
    const fits = tenses.filter((t) => t !== "present" || present(v));
    if (!fits.length) return null;
    const tense = pick(fits, rng), subject = Math.floor(rng() * SUBJECTS.length), s = SUBJECTS[subject]!;
    if (tense !== "past" && s.person < 2 && s.gender === 1) return null; // gender only matters in the past
    const r = rng();
    const ask = tense === "present" && r < 0.2 ? "pronoun" : r < 0.6 ? "type" : "choice";
    return { k: "verb", verb: v.id, tense, subject, ask };
  }, (r) => (r as VerbRef).verb);
}

export function buildCaseDrill({ cases, numbers, adjectives, nouns }: CaseDrill, count: number, rng: Rng = Math.random): DrillQuestion[] {
  const pool = nouns?.length ? NOUNS.filter((n) => nouns.includes(n.id)) : NOUNS;
  if (!cases.length || !numbers.length) return [];
  return build(count, rng, () => {
    const noun = pick(pool, rng), c = pick(cases, rng);
    const sentence = Math.floor(rng() * SENTENCES[c].length), { kinds } = SENTENCES[c][sentence]!;
    if (kinds && !kinds.includes(noun.kind)) return null;
    const adj = adjectives ? pick(adjectivesFor(noun), rng).id : undefined;
    const r = rng();
    return { k: "case", noun: noun.id, ...(adj ? { adj } : {}), case: c, num: pick(numbers, rng), sentence, ask: r < 0.2 ? "which" : r < 0.6 ? "type" : "choice" };
  }, (r) => (r as CaseRef).noun);
}
