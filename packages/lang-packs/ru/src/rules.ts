import { ADJ_BY_ID, adjForm, CASES, NOUN_BY_ID, nounForm } from "./cases";

/** Short grammar rules in Uzbek, shown above the tables. */
export type Rule = { title: string; text: string; table?: { head: string[]; rows: string[][] }; tip?: string };

export const VERB_RULES: Rule[] = [
  {
    title: "Hozirgi zamon: ikki xil tuslanish",
    text: "Feʼl shaxsga qarab qoʻshimcha oladi. Qaysi tuslanishga kirishini «ты» shaklidan bilish oson: -ешь boʻlsa 1-tuslanish, -ишь boʻlsa 2-tuslanish.",
    table: {
      head: ["Shaxs", "1-tuslanish", "2-tuslanish"],
      rows: [
        ["я (men)", "чита́ю", "говорю́"], ["ты (sen)", "чита́ешь", "говори́шь"], ["он, она́ (u)", "чита́ет", "говори́т"],
        ["мы (biz)", "чита́ем", "говори́м"], ["вы (siz)", "чита́ете", "говори́те"], ["они́ (ular)", "чита́ют", "говоря́т"],
      ],
    },
    tip: "Hozirgi zamonda «он», «она́», «оно́» uchun shakl bir xil: он чита́ет, она́ чита́ет.",
  },
  {
    title: "Oʻtgan zamon: rod muhim",
    text: "Infinitivdagi -ть oʻrniga -л qoʻyiladi va feʼl egasining rodiga qarab oʻzgaradi. Oʻzbek tilida bunday farq yoʻq, shuning uchun bunga alohida eʼtibor bering.",
    table: {
      head: ["Kim", "Qoʻshimcha", "Misol"],
      rows: [["Erkak", "-л", "он чита́л"], ["Ayol", "-ла", "она́ чита́ла"], ["Oʻrta rod", "-ло", "оно́ чита́ло"], ["Koʻplik", "-ли", "они́ чита́ли"]],
    },
    tip: "Ayol kishi oʻzi haqida «Я чита́ла», erkak kishi «Я чита́л» deydi. «Вы» hurmat shakli boʻlsa ham doim koʻplikda: «Вы чита́ли?»",
  },
  {
    title: "Kelasi zamon",
    text: "Tugallanmagan feʼl jarayonni bildiradi: бу́ду, бу́дешь, бу́дет … + infinitiv. Tugallangan feʼl natijani bildiradi: qoʻshimchalari hozirgi zamonnikidek, maʼnosi kelasi zamon.",
    table: {
      head: ["Ruscha", "Oʻzbekcha"],
      rows: [["За́втра я бу́ду чита́ть.", "Ertaga men oʻqiyman (oʻqish bilan band boʻlaman)."], ["За́втра я прочита́ю кни́гу.", "Ertaga kitobni oʻqib boʻlaman."]],
    },
  },
  {
    title: "Feʼl turlari: tugallanmagan va tugallangan",
    text: "Koʻp rus feʼllari juft boʻladi. Biri jarayonni, ikkinchisi natijani bildiradi.",
    table: {
      head: ["Tugallanmagan", "Tugallangan", "Maʼnosi"],
      rows: [
        ["де́лать", "сде́лать", "qilmoq / qilib qoʻymoq"], ["чита́ть", "прочита́ть", "oʻqimoq / oʻqib chiqmoq"],
        ["покупа́ть", "купи́ть", "sotib olmoq / sotib olib boʻlmoq"], ["говори́ть", "сказа́ть", "gapirmoq / aytmoq"],
      ],
    },
    tip: "Jarayon, odat yoki takror: «Я ка́ждый день чита́ю». Bir martalik natija: «Я прочита́л кни́гу».",
  },
];

const nouns = ["stol", "kniga", "okno", "brat"].map((id) => NOUN_BY_ID[id]!);
const noviy = ADJ_BY_ID.novyy!;

export const CASE_RULES: Rule[] = [
  {
    title: "Otlar: birlikdagi shakllar",
    text: "Oʻzbek tilida qoʻshimcha soʻz oxiriga qoʻshiladi (-ning, -ga, -ni, -da). Rus tilida esa ot va sifatning oxiri oʻzgaradi, koʻpincha oldidan predlog ham keladi.",
    table: {
      head: ["Kelishik", ...nouns.map((n) => n.uz)],
      rows: CASES.map((c) => [c.short, ...nouns.map((n) => nounForm(n, "sg", c.id))]),
    },
    tip: "Jonli erkak rodda tushum qaratqichga teng (ви́жу бра́та), jonsizda esa bosh kelishikka teng (ви́жу стол).",
  },
  {
    title: "Sifatlar otga moslashadi",
    text: "Sifat otning rodi, soni va kelishigiga qarab oʻzgaradi.",
    table: {
      head: ["Kelishik", "Erkak rod", "Oʻrta rod", "Ayol rod", "Koʻplik"],
      rows: CASES.map((c) => [c.short, ...(["m", "n", "f", "pl"] as const).map((g) => adjForm(noviy, g, c.id))]),
    },
    tip: "к, г, х, ж, ш, ч, щ dan keyin «ы» emas «и» yoziladi (ру́сский, хоро́ший). Urgʻusiz «о» oʻrniga ж, ш, ч, щ, ц dan keyin «е» yoziladi (хоро́шего).",
  },
];
