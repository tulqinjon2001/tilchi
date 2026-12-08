import Link from "next/link";
import type { ReactNode } from "react";
import { PRIVACY_VERSION } from "@/lib/privacy";

export const metadata = { title: "Maxfiylik shartlari — Tilchi" };
/** The operator's name and contact come from the server's settings, read when the page is opened. */
export const dynamic = "force-dynamic";

const NOT_SET = "[hali koʻrsatilmagan]";

/** Describes what the code does today. When data handling changes, change this text and PRIVACY_VERSION. */
export default function PrivacyPage() {
  const operator = process.env.PRIVACY_OPERATOR || NOT_SET;
  const contact = process.env.PRIVACY_CONTACT || NOT_SET;
  return (
    <article className="mx-auto w-full max-w-2xl space-y-5 px-4 py-8 leading-relaxed">
      <header>
        <h1 className="text-title font-black">Maxfiylik shartlari</h1>
        <p className="text-sm text-fg-muted">Sana: {PRIVACY_VERSION}</p>
      </header>
      <p>Tilchi — chet tilini darslik asosida oʻrganish ilovasi. Maʼlumotlar uchun javobgar: <b>{operator}</b>. Aloqa: <b>{contact}</b>.</p>

      <Part title="Qanday maʼlumot saqlanadi">
        <li>Telefon raqami (Google orqali kirilsa: Google hisobidagi ism va email).</li>
        <li>Profil nomi. Bola uchun toʻliq ism-familiya shart emas, laqab yoki ismning oʻzi yetarli.</li>
        <li>Oʻqish maʼlumoti: darslardagi progress, mashq va test javoblari, soʻz kartochkalari, kunlik faollik, daraja.</li>
        <li>AI yordamchi va AI suhbatdagi yozishmalar.</li>
        <li>Siz yuborgan fikr-mulohazalar.</li>
        <li>Qurilmangizda: kirish va tanlangan profil uchun cookie hamda internetsiz ishlash uchun darslar nusxasi.</li>
      </Part>

      <Part title="Boshqa xizmatlarga nima yuboriladi">
        <li><b>Google (Gemini):</b> AI yordamchi va suhbatda yozilgan matn, tegishli dars matni, oʻquvchi darajasi va mashqdagi xatolar. Google ularni oʻz shartlariga muvofiq qayta ishlaydi.</li>
        <li><b>Groq:</b> mikrofon orqali yozilgan ovoz, uni matnga aylantirish uchun. Ovozni Tilchi saqlamaydi; matn va natija saqlanadi.</li>
        <li><b>SMS xizmati:</b> kirish kodini yuborish uchun telefon raqami.</li>
        <li>Bu xizmatlar Oʻzbekistondan tashqarida joylashgan boʻlishi mumkin.</li>
        <li>Telefon raqami va profil nomi AI xizmatlariga yuborilmaydi. Ammo oʻquvchi oʻzi yozgan yoki aytgan narsa yuboriladi, shuning uchun shaxsiy maʼlumot yozmang.</li>
      </Part>

      <Part title="Kim koʻradi">
        <li>Maʼlumot reklama uchun ishlatilmaydi va sotilmaydi.</li>
        <li>Boshqaruv paneli oʻquvchilar boʻyicha faqat umumiy sonlarni va yuborilgan fikrlarni koʻrsatadi; yozishmalar unda koʻrsatilmaydi.</li>
        <li>Serverga texnik xizmat koʻrsatuvchi shaxs maʼlumotlar bazasiga kira oladi.</li>
      </Part>

      <Part title="Bolalar">
        <li>Hisobni 18 yoshdan katta kishi (ota-ona, vasiy yoki oʻquvchining oʻzi, agar katta boʻlsa) ochadi va rozilik beradi.</li>
        <li>AI — dastur, odam emas. Uning javobi xato boʻlishi mumkin.</li>
      </Part>

      <Part title="Oʻchirish">
        <li>Profil sahifasida bitta profilni yoki butun hisobni istalgan vaqtda oʻchirishingiz mumkin. Maʼlumot asosiy bazadan darhol oʻchadi.</li>
        <li>Zaxira nusxalarda u 14 kungacha qolishi mumkin.</li>
        <li>AI xizmatlariga avval yuborilgan matn va ovoz ularning oʻz muddatlari boʻyicha saqlanadi.</li>
      </Part>

      <p><Link href="/kirish" className="font-bold text-primary underline">← Ilovaga qaytish</Link></p>
    </article>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-xl font-extrabold">{title}</h2>
      <ul className="list-disc space-y-1 pl-5">{children}</ul>
    </section>
  );
}
