// Russian verbs with their full conjugation tables. Stress is marked with U+0301 after the vowel.

export type Aspect = "ipf" | "pf"; // imperfective / perfective

type Six = [string, string, string, string, string, string];

export type Verb = {
  id: string;
  inf: string;
  uz: string; // meaning (infinitive)
  stem: string; // Uzbek stem, from which the translation of each form is built
  aspect: Aspect;
  pair?: string; // partner of the other aspect
  /** ipf: present; pf: simple future. Order: я, ты, он/она/оно, мы, вы, они */
  conj: Six;
  past: [string, string, string, string]; // masculine, feminine, neuter, plural
  imp: [string, string] | null; // ты, вы
  irregular?: boolean;
  noPresent?: boolean; // быть: not used in the present
  note?: string;
};

/** Regular first-conjugation verbs in -ать / -ять (чита́ть → чита́ю, чита́ешь …) */
function aj(id: string, stem: string, uz: string, uzStem: string, aspect: Aspect, pair?: string): Verb {
  return {
    id,
    inf: `${stem}ть`,
    uz,
    stem: uzStem,
    aspect,
    pair,
    conj: [`${stem}ю`, `${stem}ешь`, `${stem}ет`, `${stem}ем`, `${stem}ете`, `${stem}ют`],
    past: [`${stem}л`, `${stem}ла`, `${stem}ло`, `${stem}ли`],
    imp: [`${stem}й`, `${stem}йте`],
  };
}

export const VERBS: Verb[] = [
  { id: "byt", inf: "быть", uz: "boʻlmoq", stem: "boʻl", aspect: "ipf", noPresent: true, irregular: true,
    conj: ["бу́ду", "бу́дешь", "бу́дет", "бу́дем", "бу́дете", "бу́дут"], past: ["был", "была́", "бы́ло", "бы́ли"], imp: ["будь", "бу́дьте"],
    note: "Hozirgi zamonda odatda tushib qoladi: «Я студе́нт» (Men talabaman). Kelasi zamon shakllari (бу́ду…) boshqa feʼllarning kelasi zamonini yasashda ham ishlatiladi." },
  { id: "govorit", inf: "говори́ть", uz: "gapirmoq", stem: "gapir", aspect: "ipf", pair: "сказа́ть",
    conj: ["говорю́", "говори́шь", "говори́т", "говори́м", "говори́те", "говоря́т"], past: ["говори́л", "говори́ла", "говори́ло", "говори́ли"], imp: ["говори́", "говори́те"] },
  { id: "skazat", inf: "сказа́ть", uz: "aytmoq", stem: "ayt", aspect: "pf", pair: "говори́ть",
    conj: ["скажу́", "ска́жешь", "ска́жет", "ска́жем", "ска́жете", "ска́жут"], past: ["сказа́л", "сказа́ла", "сказа́ло", "сказа́ли"], imp: ["скажи́", "скажи́те"],
    note: "з → ж almashinuvi: сказа́ть → скажу́." },
  aj("chitat", "чита́", "oʻqimoq", "oʻqi", "ipf", "прочита́ть"),
  { id: "pisat", inf: "писа́ть", uz: "yozmoq", stem: "yoz", aspect: "ipf", pair: "написа́ть",
    conj: ["пишу́", "пи́шешь", "пи́шет", "пи́шем", "пи́шете", "пи́шут"], past: ["писа́л", "писа́ла", "писа́ло", "писа́ли"], imp: ["пиши́", "пиши́те"],
    note: "с → ш almashinuvi: писа́ть → пишу́." },
  { id: "znat", inf: "знать", uz: "bilmoq", stem: "bil", aspect: "ipf",
    conj: ["зна́ю", "зна́ешь", "зна́ет", "зна́ем", "зна́ете", "зна́ют"], past: ["знал", "зна́ла", "зна́ло", "зна́ли"], imp: ["знай", "зна́йте"] },
  aj("ponimat", "понима́", "tushunmoq", "tushun", "ipf", "поня́ть"),
  { id: "ponyat", inf: "поня́ть", uz: "tushunib olmoq", stem: "tushun", aspect: "pf", pair: "понима́ть", irregular: true,
    conj: ["пойму́", "поймёшь", "поймёт", "поймём", "поймёте", "пойму́т"], past: ["по́нял", "поняла́", "по́няло", "по́няли"], imp: ["пойми́", "пойми́те"] },
  aj("rabotat", "рабо́та", "ishlamoq", "ishla", "ipf"),
  { id: "zhit", inf: "жить", uz: "yashamoq", stem: "yasha", aspect: "ipf",
    conj: ["живу́", "живёшь", "живёт", "живём", "живёте", "живу́т"], past: ["жил", "жила́", "жи́ло", "жи́ли"], imp: ["живи́", "живи́те"],
    note: "Hozirgi zamonda «в» qoʻshiladi: жить → живу́." },
  { id: "lyubit", inf: "люби́ть", uz: "sevmoq, yaxshi koʻrmoq", stem: "sev", aspect: "ipf",
    conj: ["люблю́", "лю́бишь", "лю́бит", "лю́бим", "лю́бите", "лю́бят"], past: ["люби́л", "люби́ла", "люби́ло", "люби́ли"], imp: ["люби́", "люби́те"],
    note: "«я» shaklida «л» qoʻshiladi: люблю́." },
  { id: "khotet", inf: "хоте́ть", uz: "xohlamoq", stem: "xohla", aspect: "ipf", irregular: true,
    conj: ["хочу́", "хо́чешь", "хо́чет", "хоти́м", "хоти́те", "хотя́т"], past: ["хоте́л", "хоте́ла", "хоте́ло", "хоте́ли"], imp: null,
    note: "Aralash tuslanish: birlikda 1-tuslanish (хо́чешь), koʻplikda 2-tuslanish (хоти́м)." },
  { id: "moch", inf: "мочь", uz: "qila olmoq", stem: "qila ol", aspect: "ipf", irregular: true,
    conj: ["могу́", "мо́жешь", "мо́жет", "мо́жем", "мо́жете", "мо́гут"], past: ["мог", "могла́", "могло́", "могли́"], imp: null,
    note: "г ↔ ж almashinuvi: могу́, мо́жешь … мо́гут." },
  { id: "est", inf: "есть", uz: "yemoq", stem: "ye", aspect: "ipf", pair: "съесть", irregular: true,
    conj: ["ем", "ешь", "ест", "еди́м", "еди́те", "едя́т"], past: ["ел", "е́ла", "е́ло", "е́ли"], imp: ["ешь", "е́шьте"] },
  { id: "pit", inf: "пить", uz: "ichmoq", stem: "ich", aspect: "ipf", pair: "вы́пить",
    conj: ["пью", "пьёшь", "пьёт", "пьём", "пьёте", "пьют"], past: ["пил", "пила́", "пи́ло", "пи́ли"], imp: ["пей", "пе́йте"] },
  { id: "idti", inf: "идти́", uz: "(piyoda) bormoq", stem: "bor", aspect: "ipf", pair: "пойти́", irregular: true,
    conj: ["иду́", "идёшь", "идёт", "идём", "идёте", "иду́т"], past: ["шёл", "шла", "шло", "шли"], imp: ["иди́", "иди́те"],
    note: "Hozir, bir yoʻnalishda borish. Oʻtgan zamoni butunlay boshqacha: шёл, шла." },
  { id: "poyti", inf: "пойти́", uz: "borib kelmoq, yoʻlga chiqmoq", stem: "bor", aspect: "pf", pair: "идти́", irregular: true,
    conj: ["пойду́", "пойдёшь", "пойдёт", "пойдём", "пойдёте", "пойду́т"], past: ["пошёл", "пошла́", "пошло́", "пошли́"], imp: ["пойди́", "пойди́те"] },
  { id: "ekhat", inf: "е́хать", uz: "(ulovda) bormoq", stem: "(ulovda) bor", aspect: "ipf", pair: "пое́хать", irregular: true,
    conj: ["е́ду", "е́дешь", "е́дет", "е́дем", "е́дете", "е́дут"], past: ["е́хал", "е́хала", "е́хало", "е́хали"], imp: ["поезжа́й", "поезжа́йте"],
    note: "Hozirgi zamon oʻzagi: ед-. Buyruq maylida поезжа́й ishlatiladi." },
  { id: "khodit", inf: "ходи́ть", uz: "qatnamoq, yurmoq", stem: "qatna", aspect: "ipf",
    conj: ["хожу́", "хо́дишь", "хо́дит", "хо́дим", "хо́дите", "хо́дят"], past: ["ходи́л", "ходи́ла", "ходи́ло", "ходи́ли"], imp: ["ходи́", "ходи́те"],
    note: "Muntazam borib-kelish: «Я хожу́ в шко́лу». д → ж: хожу́." },
  { id: "videt", inf: "ви́деть", uz: "koʻrmoq", stem: "koʻr", aspect: "ipf", pair: "уви́деть",
    conj: ["ви́жу", "ви́дишь", "ви́дит", "ви́дим", "ви́дите", "ви́дят"], past: ["ви́дел", "ви́дела", "ви́дело", "ви́дели"], imp: null,
    note: "д → ж: ви́жу." },
  { id: "smotret", inf: "смотре́ть", uz: "qaramoq, tomosha qilmoq", stem: "qara", aspect: "ipf", pair: "посмотре́ть",
    conj: ["смотрю́", "смо́тришь", "смо́трит", "смо́трим", "смо́трите", "смо́трят"], past: ["смотре́л", "смотре́ла", "смотре́ло", "смотре́ли"], imp: ["смотри́", "смотри́те"] },
  aj("slushat", "слу́ша", "tinglamoq", "tingla", "ipf", "послу́шать"),
  aj("delat", "де́ла", "qilmoq", "qil", "ipf", "сде́лать"),
  aj("sdelat", "сде́ла", "qilib qoʻymoq, bajarmoq", "qil", "pf", "де́лать"),
  { id: "spat", inf: "спать", uz: "uxlamoq", stem: "uxla", aspect: "ipf",
    conj: ["сплю", "спишь", "спит", "спим", "спи́те", "спят"], past: ["спал", "спала́", "спа́ло", "спа́ли"], imp: ["спи", "спи́те"] },
  { id: "sidet", inf: "сиде́ть", uz: "oʻtirmoq", stem: "oʻtir", aspect: "ipf",
    conj: ["сижу́", "сиди́шь", "сиди́т", "сиди́м", "сиди́те", "сидя́т"], past: ["сиде́л", "сиде́ла", "сиде́ло", "сиде́ли"], imp: ["сиди́", "сиди́те"] },
  { id: "stoyat", inf: "стоя́ть", uz: "turmoq", stem: "tur", aspect: "ipf",
    conj: ["стою́", "стои́шь", "стои́т", "стои́м", "стои́те", "стоя́т"], past: ["стоя́л", "стоя́ла", "стоя́ло", "стоя́ли"], imp: ["стой", "сто́йте"] },
  { id: "davat", inf: "дава́ть", uz: "bermoq", stem: "ber", aspect: "ipf", pair: "дать",
    conj: ["даю́", "даёшь", "даёт", "даём", "даёте", "даю́т"], past: ["дава́л", "дава́ла", "дава́ло", "дава́ли"], imp: ["дава́й", "дава́йте"],
    note: "Hozirgi zamonda «ва» tushib qoladi: дава́ть → даю́." },
  { id: "dat", inf: "дать", uz: "berib qoʻymoq", stem: "ber", aspect: "pf", pair: "дава́ть", irregular: true,
    conj: ["дам", "дашь", "даст", "дади́м", "дади́те", "даду́т"], past: ["дал", "дала́", "да́ло", "да́ли"], imp: ["дай", "да́йте"] },
  { id: "brat", inf: "брать", uz: "olmoq", stem: "ol", aspect: "ipf", pair: "взять",
    conj: ["беру́", "берёшь", "берёт", "берём", "берёте", "беру́т"], past: ["брал", "брала́", "бра́ло", "бра́ли"], imp: ["бери́", "бери́те"] },
  { id: "vzyat", inf: "взять", uz: "olib qoʻymoq", stem: "ol", aspect: "pf", pair: "брать", irregular: true,
    conj: ["возьму́", "возьмёшь", "возьмёт", "возьмём", "возьмёте", "возьму́т"], past: ["взял", "взяла́", "взя́ло", "взя́ли"], imp: ["возьми́", "возьми́те"] },
  aj("pokupat", "покупа́", "sotib olmoq", "sotib ol", "ipf", "купи́ть"),
  { id: "kupit", inf: "купи́ть", uz: "sotib olib qoʻymoq", stem: "sotib ol", aspect: "pf", pair: "покупа́ть",
    conj: ["куплю́", "ку́пишь", "ку́пит", "ку́пим", "ку́пите", "ку́пят"], past: ["купи́л", "купи́ла", "купи́ло", "купи́ли"], imp: ["купи́", "купи́те"],
    note: "«я» shaklida «л» qoʻshiladi: куплю́." },
  { id: "uchit", inf: "учи́ть", uz: "oʻrganmoq, yodlamoq", stem: "oʻrgan", aspect: "ipf", pair: "вы́учить",
    conj: ["учу́", "у́чишь", "у́чит", "у́чим", "у́чите", "у́чат"], past: ["учи́л", "учи́ла", "учи́ло", "учи́ли"], imp: ["учи́", "учи́те"],
    note: "ч dan keyin «а» yoziladi: у́чат (учят emas)." },
  { id: "uchitsya", inf: "учи́ться", uz: "oʻqimoq (taʼlim olmoq)", stem: "oʻqi", aspect: "ipf",
    conj: ["учу́сь", "у́чишься", "у́чится", "у́чимся", "у́читесь", "у́чатся"], past: ["учи́лся", "учи́лась", "учи́лось", "учи́лись"], imp: ["учи́сь", "учи́тесь"],
    note: "-ся qaytim qoʻshimchasi: unlidan keyin -сь, undoshdan keyin -ся." },
  { id: "zvonit", inf: "звони́ть", uz: "qoʻngʻiroq qilmoq", stem: "qoʻngʻiroq qil", aspect: "ipf", pair: "позвони́ть",
    conj: ["звоню́", "звони́шь", "звони́т", "звони́м", "звони́те", "звоня́т"], past: ["звони́л", "звони́ла", "звони́ло", "звони́ли"], imp: ["звони́", "звони́те"] },
  { id: "zhdat", inf: "ждать", uz: "kutmoq", stem: "kut", aspect: "ipf", pair: "подожда́ть",
    conj: ["жду", "ждёшь", "ждёт", "ждём", "ждёте", "ждут"], past: ["ждал", "ждала́", "жда́ло", "жда́ли"], imp: ["жди", "жди́те"] },
  aj("pomogat", "помога́", "yordam bermoq", "yordam ber", "ipf", "помо́чь"),
  aj("otkryvat", "открыва́", "ochmoq", "och", "ipf", "откры́ть"),
  { id: "otkryt", inf: "откры́ть", uz: "ochib qoʻymoq", stem: "och", aspect: "pf", pair: "открыва́ть",
    conj: ["откро́ю", "откро́ешь", "откро́ет", "откро́ем", "откро́ете", "откро́ют"], past: ["откры́л", "откры́ла", "откры́ло", "откры́ли"], imp: ["откро́й", "откро́йте"] },
  aj("nachinat", "начина́", "boshlamoq", "boshla", "ipf", "нача́ть"),
  { id: "nachat", inf: "нача́ть", uz: "boshlab yubormoq", stem: "boshla", aspect: "pf", pair: "начина́ть", irregular: true,
    conj: ["начну́", "начнёшь", "начнёт", "начнём", "начнёте", "начну́т"], past: ["на́чал", "начала́", "на́чало", "на́чали"], imp: ["начни́", "начни́те"] },
  aj("dumat", "ду́ма", "oʻylamoq", "oʻyla", "ipf", "поду́мать"),
  aj("sprashivat", "спра́шива", "soʻramoq", "soʻra", "ipf", "спроси́ть"),
  { id: "gotovit", inf: "гото́вить", uz: "tayyorlamoq (ovqat pishirmoq)", stem: "tayyorla", aspect: "ipf", pair: "пригото́вить",
    conj: ["гото́влю", "гото́вишь", "гото́вит", "гото́вим", "гото́вите", "гото́вят"], past: ["гото́вил", "гото́вила", "гото́вило", "гото́вили"], imp: ["гото́вь", "гото́вьте"],
    note: "«я» shaklida «л» qoʻshiladi: гото́влю." },
  aj("igrat", "игра́", "oʻynamoq", "oʻyna", "ipf"),
  aj("otdykhat", "отдыха́", "dam olmoq", "dam ol", "ipf", "отдохну́ть"),
  { id: "zabyt", inf: "забы́ть", uz: "unutmoq", stem: "unut", aspect: "pf", pair: "забыва́ть",
    conj: ["забу́ду", "забу́дешь", "забу́дет", "забу́дем", "забу́дете", "забу́дут"], past: ["забы́л", "забы́ла", "забы́ло", "забы́ли"], imp: ["забу́дь", "забу́дьте"] },
  { id: "pomnit", inf: "по́мнить", uz: "eslamoq, yodda tutmoq", stem: "esla", aspect: "ipf",
    conj: ["по́мню", "по́мнишь", "по́мнит", "по́мним", "по́мните", "по́мнят"], past: ["по́мнил", "по́мнила", "по́мнило", "по́мнили"], imp: ["по́мни", "по́мните"] },
];

export const VERB_BY_ID: Record<string, Verb> = Object.fromEntries(VERBS.map((v) => [v.id, v]));

export const PERSONS = [
  { ru: "я", uz: "men" },
  { ru: "ты", uz: "sen" },
  { ru: "он / она́ / оно́", uz: "u" },
  { ru: "мы", uz: "biz" },
  { ru: "вы", uz: "siz" },
  { ru: "они́", uz: "ular" },
] as const;

export const GENDERS = [
  { key: "m", ru: "он", label: "erkak", uz: "u (erkak)" },
  { key: "f", ru: "она́", label: "ayol", uz: "u (ayol)" },
  { key: "n", ru: "оно́", label: "oʻrta rod", uz: "u (narsa)" },
  { key: "pl", ru: "они́", label: "koʻplik", uz: "ular" },
] as const;

export type Tense = "present" | "past" | "future";
export const TENSES: { id: Tense; label: string }[] = [
  { id: "present", label: "Hozirgi" },
  { id: "past", label: "Oʻtgan" },
  { id: "future", label: "Kelasi" },
];

export type Group = "1" | "2" | "irr";

export function group(v: Verb): Group {
  if (v.irregular) return "irr";
  const ty = v.conj[1].replace(/\u0301/g, "");
  return /ишь(ся)?$/.test(ty) ? "2" : "1";
}

export const GROUP_LABEL: Record<Group, string> = { "1": "1-tuslanish", "2": "2-tuslanish", irr: "Notoʻgʻri" };
export const ASPECT_LABEL: Record<Aspect, string> = { ipf: "Tugallanmagan", pf: "Tugallangan" };

/** Present forms; a perfective verb has none. */
export function present(v: Verb): Six | null {
  if (v.aspect === "pf" || v.noPresent) return null;
  return v.conj;
}

/** Future: «бу́ду + infinitive» for imperfective verbs, the plain forms for perfective ones. */
export function future(v: Verb): Six {
  if (v.aspect === "pf" || v.id === "byt") return v.conj;
  const BUDU = ["бу́ду", "бу́дешь", "бу́дет", "бу́дем", "бу́дете", "бу́дут"];
  return BUDU.map((b) => `${b} ${v.inf}`) as Six;
}

const UZ_VOWELS = "aeiouAEIOU";
const endsWithVowel = (s: string) => UZ_VOWELS.includes(s.trim().slice(-1));

const PRES_SUFFIX = ["man", "san", "di", "miz", "siz", "dilar"];
const PAST_SUFFIX = ["dim", "ding", "di", "dik", "dingiz", "dilar"];

/** "gapir" → "gapiraman", "oʻqi" → "oʻqiyman" */
export function uzPresent(stem: string, person: number): string {
  return stem + (endsWithVowel(stem) ? "y" : "a") + PRES_SUFFIX[person];
}

export function uzPast(stem: string, person: number): string {
  return stem + PAST_SUFFIX[person];
}

/** The person an entry of Verb.past is translated with. */
export const GENDER_TO_PERSON = [2, 2, 2, 5] as const;
