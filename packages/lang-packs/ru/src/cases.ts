// Russian nouns, adjectives and the six cases. Stress is marked with U+0301 after the vowel.

export type CaseId = "nom" | "gen" | "dat" | "acc" | "ins" | "prep";
export type Gender = "m" | "f" | "n";
export type Num = "sg" | "pl";
export type Kind = "person" | "thing" | "place" | "time";

export const CASES: {
  id: CaseId;
  ru: string;
  short: string;
  q: string;
  uz: string;
  uzQ: string;
  use: string;
  rule: string;
}[] = [
  {
    id: "nom",
    ru: "Имени́тельный",
    short: "И.п.",
    q: "кто? что?",
    uz: "Bosh kelishik",
    uzQ: "kim? nima?",
    use: "Gapning egasi va lugʻat shakli: «Э́то дом», «Ма́ма до́ма».",
    rule: "Bosh kelishik: lugʻatdagi shakl. Koʻplikda erkak va ayol rod -ы/-и, oʻrta rod -а/-я oladi.",
  },
  {
    id: "gen",
    ru: "Роди́тельный",
    short: "Р.п.",
    q: "кого́? чего́?",
    uz: "Qaratqich / chiqish",
    uzQ: "kimning? nimaning? nima yoʻq?",
    use: "Egalik, yoʻqlik (нет), miqdor va у, из, от, для, без, до, по́сле predloglaridan keyin.",
    rule: "Qaratqich: birlikda erkak va oʻrta rod -а/-я, ayol rod -ы/-и. Koʻplikda erkak rod -ов/-ев/-ей, ayol va oʻrta rod koʻpincha qoʻshimchasiz (книг, мест). «нет», «у», «для», «без» undan keyin keladi.",
  },
  {
    id: "dat",
    ru: "Да́тельный",
    short: "Д.п.",
    q: "кому́? чему́?",
    uz: "Joʻnalish kelishigi",
    uzQ: "kimga? nimaga?",
    use: "Kimgadir berish, aytish, yordam berish; к (tomon) va по predloglari bilan.",
    rule: "Joʻnalish: birlikda erkak va oʻrta rod -у/-ю, ayol rod -е (ь bilan tugaganlar -и). Koʻplikda hammasi -ам/-ям. «к» (tomon) va «по» dan keyin keladi.",
  },
  {
    id: "acc",
    ru: "Вини́тельный",
    short: "В.п.",
    q: "кого́? что?",
    uz: "Tushum kelishigi",
    uzQ: "kimni? nimani?",
    use: "Toʻgʻri toʻldiruvchi (вижу, люблю́, чита́ю …) va в, на + qayerga?",
    rule: "Tushum: ayol rodda -а → -у, -я → -ю. Jonsiz erkak va oʻrta rod oʻzgarmaydi. Jonli (odam, hayvon) erkak rod va jonli koʻplikda shakl qaratqichga teng: бра́та, друзе́й, мам.",
  },
  {
    id: "ins",
    ru: "Твори́тельный",
    short: "Т.п.",
    q: "кем? чем?",
    uz: "Vosita (bilan)",
    uzQ: "kim bilan? nima bilan?",
    use: "Birgalik va vosita: с (bilan), ря́дом с, над, под, пе́ред, за; «Он рабо́тает врачо́м».",
    rule: "Vosita: birlikda erkak va oʻrta rod -ом/-ем, ayol rod -ой/-ей, ь bilan tugagan ayol rod -ью. Koʻplikda -ами/-ями. «с» (bilan) dan keyin keladi; с + ст-, сл-… → «со».",
  },
  {
    id: "prep",
    ru: "Предло́жный",
    short: "П.п.",
    q: "о ком? о чём? где?",
    uz: "Oʻrin / haqida",
    uzQ: "kim haqida? qayerda?",
    use: "Faqat predlog bilan: о/об (haqida), в, на (qayerda?).",
    rule: "Predlogli: birlikda asosan -е; -ие → -ии (зда́нии), ь bilan tugagan ayol rod -и (две́ри). Koʻplikda -ах/-ях. Unli bilan boshlangan soʻzdan oldin «о» oʻrniga «об» deyiladi.",
  },
];

export const CASE_BY_ID = Object.fromEntries(CASES.map((c) => [c.id, c])) as Record<CaseId, (typeof CASES)[number]>;
export const CASE_INDEX: Record<CaseId, number> = { nom: 0, gen: 1, dat: 2, acc: 3, ins: 4, prep: 5 };

export type Noun = {
  id: string;
  gender: Gender;
  animate: boolean;
  kind: Kind;
  uz: string;
  sg: string[]; // in the order of CASES
  pl: string[];
  note?: string;
};

const n = (id: string, gender: Gender, animate: boolean, kind: Kind, uz: string, sg: string, pl: string, note?: string): Noun => ({
  id,
  gender,
  animate,
  kind,
  uz,
  sg: sg.split(" "),
  pl: pl.split(" "),
  note,
});

export const NOUNS: Noun[] = [
  // masculine
  n("dom", "m", false, "place", "uy", "дом до́ма до́му дом до́мом до́ме", "дома́ домо́в дома́м дома́ дома́ми дома́х", "Koʻplikda urgʻu oxiriga koʻchadi: дома́."),
  n("stol", "m", false, "thing", "stol", "стол стола́ столу́ стол столо́м столе́", "столы́ столо́в стола́м столы́ стола́ми стола́х"),
  n("gorod", "m", false, "place", "shahar", "го́род го́рода го́роду го́род го́родом го́роде", "города́ городо́в города́м города́ города́ми города́х", "Koʻplik -а bilan: города́."),
  n("magazin", "m", false, "place", "doʻkon", "магази́н магази́на магази́ну магази́н магази́ном магази́не", "магази́ны магази́нов магази́нам магази́ны магази́нами магази́нах"),
  n("brat", "m", true, "person", "aka", "брат бра́та бра́ту бра́та бра́том бра́те", "бра́тья бра́тьев бра́тьям бра́тьев бра́тьями бра́тьях", "Koʻpligi notoʻgʻri: бра́тья."),
  n("student", "m", true, "person", "talaba", "студе́нт студе́нта студе́нту студе́нта студе́нтом студе́нте", "студе́нты студе́нтов студе́нтам студе́нтов студе́нтами студе́нтах"),
  n("vrach", "m", true, "person", "shifokor", "врач врача́ врачу́ врача́ врачо́м враче́", "врачи́ враче́й врача́м враче́й врача́ми врача́х", "ч dan keyin qaratqich koʻpligi -ей: враче́й."),
  n("drug", "m", true, "person", "doʻst", "друг дру́га дру́гу дру́га дру́гом дру́ге", "друзья́ друзе́й друзья́м друзе́й друзья́ми друзья́х", "Koʻpligi butunlay boshqa: друзья́."),
  n("otets", "m", true, "person", "ota", "оте́ц отца́ отцу́ отца́ отцо́м отце́", "отцы́ отцо́в отца́м отцо́в отца́ми отца́х", "«е» tushib qoladi: оте́ц → отца́."),
  n("den", "m", false, "time", "kun", "день дня дню день днём дне", "дни дней дням дни дня́ми днях", "«е» tushib qoladi: день → дня."),
  n("muzey", "m", false, "place", "muzey", "музе́й музе́я музе́ю музе́й музе́ем музе́е", "музе́и музе́ев музе́ям музе́и музе́ями музе́ях"),
  n("uchitel", "m", true, "person", "oʻqituvchi", "учи́тель учи́теля учи́телю учи́теля учи́телем учи́теле", "учителя́ учителе́й учителя́м учителе́й учителя́ми учителя́х", "ь bilan tugagan erkak rod: yumshoq qoʻshimchalar (-я, -ю, -ем)."),
  // feminine
  n("mama", "f", true, "person", "ona", "ма́ма ма́мы ма́ме ма́му ма́мой ма́ме", "ма́мы мам ма́мам мам ма́мами ма́мах"),
  n("kniga", "f", false, "thing", "kitob", "кни́га кни́ги кни́ге кни́гу кни́гой кни́ге", "кни́ги книг кни́гам кни́ги кни́гами кни́гах", "г dan keyin «ы» emas «и»: кни́ги."),
  n("shkola", "f", false, "place", "maktab", "шко́ла шко́лы шко́ле шко́лу шко́лой шко́ле", "шко́лы школ шко́лам шко́лы шко́лами шко́лах"),
  n("sestra", "f", true, "person", "opa", "сестра́ сестры́ сестре́ сестру́ сестро́й сестре́", "сёстры сестёр сёстрам сестёр сёстрами сёстрах", "Koʻplikda «ё» paydo boʻladi: сёстры, сестёр."),
  n("ulitsa", "f", false, "place", "koʻcha", "у́лица у́лицы у́лице у́лицу у́лицей у́лице", "у́лицы у́лиц у́лицам у́лицы у́лицами у́лицах", "ц dan keyin urgʻusiz «о» oʻrniga «е»: у́лицей."),
  n("nedelya", "f", false, "time", "hafta", "неде́ля неде́ли неде́ле неде́лю неде́лей неде́ле", "неде́ли неде́ль неде́лям неде́ли неде́лями неде́лях"),
  n("kukhnya", "f", false, "place", "oshxona", "ку́хня ку́хни ку́хне ку́хню ку́хней ку́хне", "ку́хни ку́хонь ку́хням ку́хни ку́хнями ку́хнях", "Qaratqich koʻpligida «о» qoʻshiladi: ку́хонь."),
  n("dver", "f", false, "thing", "eshik", "дверь две́ри две́ри дверь две́рью две́ри", "две́ри двере́й дверя́м две́ри дверя́ми дверя́х", "ь bilan tugagan ayol rod: Д, П birlikda -и, Т -ью."),
  n("noch", "f", false, "time", "tun", "ночь но́чи но́чи ночь но́чью но́чи", "но́чи ноче́й ноча́м но́чи ноча́ми ноча́х"),
  n("tetrad", "f", false, "thing", "daftar", "тетра́дь тетра́ди тетра́ди тетра́дь тетра́дью тетра́ди", "тетра́ди тетра́дей тетра́дям тетра́ди тетра́дями тетра́дях"),
  n("zhena", "f", true, "person", "rafiqa", "жена́ жены́ жене́ жену́ жено́й жене́", "жёны жён жёнам жён жёнами жёнах"),
  // neuter
  n("okno", "n", false, "thing", "deraza", "окно́ окна́ окну́ окно́ окно́м окне́", "о́кна о́кон о́кнам о́кна о́кнами о́кнах", "Qaratqich koʻpligida «о» qoʻshiladi: о́кон."),
  n("slovo", "n", false, "thing", "soʻz", "сло́во сло́ва сло́ву сло́во сло́вом сло́ве", "слова́ слов слова́м слова́ слова́ми слова́х"),
  n("mesto", "n", false, "place", "joy", "ме́сто ме́ста ме́сту ме́сто ме́стом ме́сте", "места́ мест места́м места́ места́ми места́х"),
  n("more", "n", false, "place", "dengiz", "мо́ре мо́ря мо́рю мо́ре мо́рем мо́ре", "моря́ море́й моря́м моря́ моря́ми моря́х"),
  n("zdanie", "n", false, "place", "bino", "зда́ние зда́ния зда́нию зда́ние зда́нием зда́нии", "зда́ния зда́ний зда́ниям зда́ния зда́ниями зда́ниях", "-ие bilan tugaganlar predlogli kelishikda -ии: зда́нии."),
  n("vremya", "n", false, "time", "vaqt", "вре́мя вре́мени вре́мени вре́мя вре́менем вре́мени", "времена́ времён времена́м времена́ времена́ми времена́х", "-мя bilan tugagan notoʻgʻri ot: вре́мени, вре́менем."),
  n("pismo", "n", false, "thing", "xat", "письмо́ письма́ письму́ письмо́ письмо́м письме́", "пи́сьма пи́сем пи́сьмам пи́сьма пи́сьмами пи́сьмах"),
];

type AdjType = "hard" | "velar" | "soft" | "sibilant" | "end" | "endHush";

export type Adjective = {
  id: string;
  stem: string; // urgʻu bilan (end turida urgʻusiz)
  type: AdjType;
  uz: string; // two meanings: of things, of people
  kinds: Kind[];
};

/** Endings in the order of CASES; the accusative is the inanimate one. */
const ENDINGS: Record<AdjType, Record<"m" | "n" | "f" | "pl", string[]>> = {
  hard: {
    m: ["ый", "ого", "ому", "ый", "ым", "ом"],
    n: ["ое", "ого", "ому", "ое", "ым", "ом"],
    f: ["ая", "ой", "ой", "ую", "ой", "ой"],
    pl: ["ые", "ых", "ым", "ые", "ыми", "ых"],
  },
  velar: {
    m: ["ий", "ого", "ому", "ий", "им", "ом"],
    n: ["ое", "ого", "ому", "ое", "им", "ом"],
    f: ["ая", "ой", "ой", "ую", "ой", "ой"],
    pl: ["ие", "их", "им", "ие", "ими", "их"],
  },
  soft: {
    m: ["ий", "его", "ему", "ий", "им", "ем"],
    n: ["ее", "его", "ему", "ее", "им", "ем"],
    f: ["яя", "ей", "ей", "юю", "ей", "ей"],
    pl: ["ие", "их", "им", "ие", "ими", "их"],
  },
  sibilant: {
    m: ["ий", "его", "ему", "ий", "им", "ем"],
    n: ["ее", "его", "ему", "ее", "им", "ем"],
    f: ["ая", "ей", "ей", "ую", "ей", "ей"],
    pl: ["ие", "их", "им", "ие", "ими", "их"],
  },
  end: {
    m: ["о́й", "о́го", "о́му", "о́й", "ы́м", "о́м"],
    n: ["о́е", "о́го", "о́му", "о́е", "ы́м", "о́м"],
    f: ["а́я", "о́й", "о́й", "у́ю", "о́й", "о́й"],
    pl: ["ы́е", "ы́х", "ы́м", "ы́е", "ы́ми", "ы́х"],
  },
  // stressed ending after к/г/х or ж/ш: дорого́й, большо́й
  endHush: {
    m: ["о́й", "о́го", "о́му", "о́й", "и́м", "о́м"],
    n: ["о́е", "о́го", "о́му", "о́е", "и́м", "о́м"],
    f: ["а́я", "о́й", "о́й", "у́ю", "о́й", "о́й"],
    pl: ["и́е", "и́х", "и́м", "и́е", "и́ми", "и́х"],
  },
};

const a = (id: string, stem: string, type: AdjType, uz: string, kinds: Kind[]): Adjective => ({ id, stem, type, uz, kinds });

export const ADJECTIVES: Adjective[] = [
  a("novyy", "но́в", "hard", "yangi", ["person", "thing", "place", "time"]),
  a("staryy", "ста́р", "hard", "eski", ["person", "thing", "place"]),
  a("krasivyy", "краси́в", "hard", "chiroyli", ["person", "thing", "place"]),
  a("interesnyy", "интере́сн", "hard", "qiziqarli", ["person", "thing", "place", "time"]),
  a("umnyy", "у́мн", "hard", "aqlli", ["person"]),
  a("dobryy", "до́бр", "hard", "mehribon", ["person"]),
  a("belyy", "бе́л", "hard", "oq", ["thing", "place"]),
  a("chistyy", "чи́ст", "hard", "toza", ["thing", "place"]),
  a("molodoy", "молод", "end", "yosh", ["person"]),
  a("bolshoy", "больш", "endHush", "katta", ["thing", "place"]),
  a("dorogoy", "дорог", "endHush", "qimmat, aziz", ["person", "thing"]),
  a("siniy", "си́н", "soft", "koʻk", ["thing", "place"]),
  a("posledniy", "после́дн", "soft", "oxirgi", ["thing", "time"]),
  a("russkiy", "ру́сск", "velar", "rus", ["person", "thing", "place"]),
  a("malenkiy", "ма́леньк", "velar", "kichik", ["person", "thing", "place"]),
  a("khoroshiy", "хоро́ш", "sibilant", "yaxshi", ["person", "thing", "place", "time"]),
  a("sleduyushchiy", "сле́дующ", "sibilant", "keyingi", ["thing", "place", "time"]),
];

export const ADJ_TYPE_LABEL: Record<AdjType, string> = {
  hard: "Qattiq (-ый)",
  velar: "к, г, х + -ий",
  soft: "Yumshoq (-ний)",
  sibilant: "ж, ш, ч, щ + -ий",
  end: "Urgʻuli (-о́й)",
  endHush: "Urgʻuli (-о́й), к/г/ш",
};

/** Adjective form for a gender (or the plural), a case and animacy. */
export function adjForm(adj: Adjective, g: Gender | "pl", c: CaseId, animate = false): string {
  const e = ENDINGS[adj.type][g];
  let i = CASE_INDEX[c];
  // animate masculine and animate plural: accusative = genitive
  if (c === "acc" && animate && (g === "m" || g === "pl")) i = 1;
  return adj.stem + e[i];
}

export function adjLemma(adj: Adjective): string {
  return adjForm(adj, "m", "nom");
}

export function nounForm(noun: Noun, num: Num, c: CaseId): string {
  return (num === "sg" ? noun.sg : noun.pl)[CASE_INDEX[c]]!;
}

export const NOUN_BY_ID = Object.fromEntries(NOUNS.map((x) => [x.id, x])) as Record<string, Noun>;
export const ADJ_BY_ID = Object.fromEntries(ADJECTIVES.map((x) => [x.id, x])) as Record<string, Adjective>;

export const GENDER_LABEL: Record<Gender, string> = { m: "Erkak rod", f: "Ayol rod", n: "Oʻrta rod" };

/** Adjectives that make sense with this noun. */
export function adjectivesFor(noun: Noun): Adjective[] {
  return ADJECTIVES.filter((x) => x.kinds.includes(noun.kind));
}

/** The Uzbek phrase: "yangi uy", "yangi uylar" */
export function uzPhrase(noun: Noun, num: Num, adj?: Adjective): string {
  const base = num === "pl" ? `${noun.uz}lar` : noun.uz;
  return adj ? `${adj.uz.split(", ").at(noun.kind === "person" ? -1 : 0)} ${base}` : base;
}
