# Tilchi

Darslik asosida, oflayn ishlaydigan, AI yordamchili til o'rganish ilovasi (o'zbek tilida so'zlashuvchilar uchun ingliz va rus tili). PWA, UI doim o'zbekcha (lotin), URL prefiksi esa o'rganilayotgan til (`/en/...`, `/ru/...`).

## Tuzilma

```
apps/web                 Next.js 15 (App Router), foydalanuvchi ilovasi + admin panel + API
packages/db              Prisma 6 sxema, migratsiyalar, seed, set-role skripti
packages/content-schema  Dars bosqichlari va savollar sxemalari (Zod), javob tekshirish
packages/srs             FSRS (ts-fsrs) asosida takrorlash mantig'i
packages/lang-packs      Tilga xos ma'lumot (en, ru): xato mavzulari ro'yxati
```

Asosiy g'oyalar:

- **Oflayn birinchi.** Qurilmada Dexie (IndexedDB) nusxasi va navbat (outbox); `/api/sync` bitta so'rovda push + pull qiladi. Serwist service worker (faqat production) ilova qobig'i va audioni keshlaydi.
- **Server haqiqat manbai.** Test javoblarini tekshirish, dars ochilishi, tugatilgani server tomonda. Javob kalitlari mijozga hech qachon yuborilmaydi.
- **Nashr qoidalari.** Nashr faqat shartlar bajarilganda ochiladi (quyida "Kitob qo'shish").

## O'quvchi sahifalari

| Manzil | Vazifasi | Internetsiz |
| --- | --- | --- |
| `/{til}` | Bugun: keyingi dars, takrorlash, oxirgi 7 kun | ha |
| `/{til}/kitoblar`, `/{til}/kitoblar/{slug}` | Katalog, kitobni boshlash va yuklab olish | yo'q |
| `/{til}/daraja` | Daraja testi | yo'q |
| `/{til}/oqish` | Dars | ha (yuklab olingan kitob) |
| `/{til}/takrorlash` | Kartochkalar | ha |
| `/{til}/suhbat` | AI bilan suhbat | yo'q |
| `/{til}/lugat` | Lug'at | ha (qo'shish va o'chirish yo'q) |
| `/{til}/progress` | Natijalar va yutuqlar | ha (zaif mavzular yo'q) |
| `/profil` | Sozlamalar, profil yoki hisobni o'chirish (xodim hisobi o'zini o'chira olmaydi) | yo'q |
| `/rozilik` | Maxfiylik shartlariga rozilik (birinchi kirishda va shartlar o'zgarsa) | yo'q |
| `/maxfiylik` | Maxfiylik shartlari, kirmasdan ham ochiladi | yo'q |

Menyuda beshta joy bor: Bugun, Kitoblar, So'zlar (`/lugat`, `/takrorlash`), Suhbat, Men (`/progress`, `/profil`). Dars va takrorlash to'liq ekranda, menyusiz ochiladi. Muqovasi yo'q kitobga muqova nomidan chiziladi (`lib/book-cover.ts`). Animatsiyalar tizimdagi "harakatni kamaytirish" sozlamasiga va `/profil` dagi "Ekrandagi harakatlar" tugmasiga bo'ysunadi.

"Internetsiz" sahifalar production build'da, ilova bir marta internet bilan ochilgandan keyin ishlaydi.

## Talablar

- Node.js 22, pnpm 10 (`corepack enable`)
- PostgreSQL 17+ (lokal yoki Docker)

## Ishga tushirish

```bash
pnpm install
cp .env.example packages/db/.env        # DATABASE_URL ni to'ldiring
cp .env.example apps/web/.env.local     # quyidagi o'zgaruvchilarni to'ldiring
pnpm --filter @tilchi/db exec prisma generate
pnpm --filter @tilchi/db exec prisma migrate deploy
pnpm --filter @tilchi/db seed           # ixtiyoriy: demo kitoblar (qoralama holatida)
pnpm dev                                # http://localhost:3000
```

Haqiqiy parol va kalitlar faqat `packages/db/.env` va `apps/web/.env.local` ga yoziladi (ikkalasi gitignore'da). `.env.example` ga hech qachon haqiqiy qiymat yozmang.

### Muhit o'zgaruvchilari

| O'zgaruvchi | Qayerda | Izoh |
| --- | --- | --- |
| `DATABASE_URL` | db, web | PostgreSQL manzili |
| `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` | web | Sessiya kaliti (uzun tasodifiy qator) va sayt manzili |
| `SMS_PROVIDER` | web | `console` (kod server logiga chiqadi) yoki `eskiz` |
| `ESKIZ_EMAIL`, `ESKIZ_PASSWORD`, `ESKIZ_FROM` | web | `SMS_PROVIDER=eskiz` bo'lsa |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | web | Ixtiyoriy; bo'lmasa Google tugmasi yashirinadi |
| `STORAGE_DRIVER` | web | `local` (standart, `apps/web/.storage`) yoki `r2` |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | web | `STORAGE_DRIVER=r2` bo'lsa. Bucket **yopiq** bo'lsin: fayllar ilova orqali uzatiladi |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | web | AI qoralama, AI sinovi, dars yordamchisi, mashqlar, zaif mavzular va suhbat uchun (standart model `gemini-3.5-flash-lite`) |
| `GEMINI_IMPORT_MODEL` | web | PDF sahifalaridan dars tuzish uchun (standart `gemini-3.5-flash`) |
| `GROQ_API_KEY`, `STT_MODEL` | web | Gapirish mashqi va suhbatdagi ovoz uchun (standart model `whisper-large-v3`) |
| `AI_LIMIT_MESSAGE`, `AI_LIMIT_PRACTICE`, `AI_LIMIT_VOICE`, `AI_LIMIT_TAGGING` | web | Ixtiyoriy kunlik chegaralar (quyida "AI limitlari") |
| `PRIVACY_OPERATOR`, `PRIVACY_CONTACT` | web | `/maxfiylik` da ko'rinadigan javobgar va aloqa |
| `BACKUP_DIR`, `BACKUP_KEEP_DAYS`, `PG_DUMP` | db | Ixtiyoriy, zaxira nusxa sozlamalari |

Telefon raqami faqat `+998` bilan qabul qilinadi. Dev rejimida (`pnpm dev`) SMS kodi server konsolida chiqadi. Production rejimida (`next start`) `SMS_PROVIDER=console` ataylab taqiqlangan: kod so'rash xato beradi, avval kirilgan sessiya esa ishlayveradi. Kompyuterda qayta kirish kerak bo'lsa, vaqtincha `pnpm dev` ni ishga tushiring.

### Birinchi admin

Avval ilovada telefon orqali bir marta kiring, keyin:

```bash
pnpm --filter @tilchi/db set-role +998901234567 ADMIN
```

Rollar: `USER`, `EDITOR`, `ADMIN`. Admin panel: `/admin` (ruxsati yo'q foydalanuvchi 404 ko'radi).

- **EDITOR**: kitob, bob, dars, so'z, bosqich, AI qo'llanma va sinovni tahrirlaydi.
- **ADMIN**: bundan tashqari ruxsatlar (litsenziya), manba PDF, huquq egalari, tillar, nashr qilish, arxivlash va o'chirish.

## Serverga joylash

1. Server: Node.js 22, PostgreSQL 17+ va **HTTPS** domen (mikrofon va ilovani telefonga o'rnatish HTTPS'siz ishlamaydi).
2. Muhit o'zgaruvchilari: `DATABASE_URL`, yangi uzun `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` (domen manzili), `SMS_PROVIDER=eskiz` va Eskiz ma'lumotlari, `GEMINI_API_KEY`, `GROQ_API_KEY`, `PRIVACY_OPERATOR`, `PRIVACY_CONTACT`.
3. Fayllar: `STORAGE_DRIVER=r2` yoki o'chib ketmaydigan diskda `local` (`apps/web/.storage`). Fayl tizimi vaqtinchalik bo'lgan hostingda `local` ishlatmang.
4. O'rnatish va ishga tushirish:

```bash
pnpm install --frozen-lockfile
pnpm --filter @tilchi/db exec prisma generate
pnpm --filter @tilchi/db exec prisma migrate deploy
pnpm --filter @tilchi/web build
pnpm --filter @tilchi/web start
```

5. Ilovaga bir marta kirib, `set-role` bilan o'zingizga ADMIN bering. `seed` va `publish-demo` ni serverda ishlatmang.
6. Zaxira nusxani har kuni avtomatik qiling (quyida "Zaxira nusxa").
7. Foydalanuvchilarni chaqirishdan oldin haqiqiy telefonda sinang: SMS kelishi, mikrofon, rus tili ovozi, internetsiz dars va fayl yuklash.

## Testlar

```bash
pnpm typecheck
pnpm test
```

Integratsion testlar `DATABASE_URL` (muhit yoki `apps/web/.env.local`) dagi bazada vaqtinchalik schema yaratadi va oxirida o'chiradi, mavjud ma'lumotga tegmaydi. CI (`.github/workflows/ci.yml`) Postgres xizmati bilan ishlaydi.

### AI sifat sinovi

```bash
pnpm --filter @tilchi/web eval            # hammasi, 5–8 daqiqa
pnpm --filter @tilchi/web eval safety     # bitta to'plam: safety, conversation, practice, topics
```

Haqiqiy Gemini'ga murojaat qiladi (kvota sarflaydi), shuning uchun `test` va CI ichida emas. Xavfsizlik va so'z tanlash 100%, suhbat, mashq va xato mavzusi kamida 80% o'tishi kerak; natija `apps/web/evals/last-report.md` ga yoziladi. **AI ko'rsatmasi (`server/ai/prompts.ts`) yoki model o'zgarsa, qayta ishga tushiring.**

Model javobi har safar har xil, bitta yurish kafolat emas. Mashq sifatini ham model baholaydi (kuchliroq baholovchi: `EVAL_JUDGE_MODEL`), shuning uchun u odam tekshiruvining o'rnini bosmaydi. Dars yordamchisining dars bo'yicha sifati admin paneldagi "AI sinovi" bilan tekshiriladi.

## Yangi kitob qo'shish

Hammasi `/admin` dan:

1. **Huquq egalari**: muallif va nashriyotni qo'shing (qisqa tavsif (bio) majburiy).
2. **Kitoblar → Yangi kitob**: til, slug, nom, tavsif, muqova (yuklanadi), daraja oralig'i. Kitobga kamida bitta **muallif** va bitta **nashriyot yoki huquq egasi** biriktiring.
3. **Nashr** yarating (masalan "1-nashr"). Admin: **Ruxsat** qo'shadi (huquq egasi, qamrov, muddat va imzolangan hujjat yuklanadi) hamda ixtiyoriy **manba PDF** yuklaydi. Ikkalasi yopiq, foydalanuvchilarga hech qachon ko'rsatilmaydi.
4. **Tuzilma**: boblar va darslarni qo'shing, sudrab yoki ↑↓ bilan tartiblang.
5. **So'zlar** bo'limida so'z yarating (talaffuz audiosi bilan) va darsga biriktiring.
6. Har darsda **bosqichlar**: kamida `material` (asl matn), `explain` (o'zbekcha tushuntirish) va `quiz` (yakuniy test). Bosqichlar forma yoki JSON orqali tahrirlanadi.
7. Har darsda **AI qo'llanma va sinov**: "AI qoralama" tugmasi qo'llanma va 20–30 ta oltin savol taklif qiladi (siz tekshirib saqlaysiz), keyin "Sinovni o'tkazish". Natija kamida **90%** bo'lishi kerak. Dars yoki qo'llanma o'zgarsa sinov eskirgan hisoblanadi va qayta o'tkaziladi.
8. **Tekshiruvga yuborish** → admin **Nashr qilish**. Nashr sahifasida yetishmayotgan shartlar ro'yxati ko'rinadi (ruxsat va hujjat, muallif, bio, har dars uchun bosqichlar, AI qo'llanma, sinov).

Nashr qilingan nashrni tahrirlab bo'lmaydi: **Yangi versiya yaratish** tugmasi nusxa ochadi (sinov natijalari saqlanadi), foydalanuvchilar esa eski nashrda davom etadi.

O'quvchilarga ko'rinadigan joylar: `/{til}/kitoblar` (katalog) va `/{til}/kitoblar/{slug}` ("Kitob egasi" bloki bilan). Faqat nashr qilingan kitoblar chiqadi. Litsenziya, hujjat, manba fayl, AI qo'llanma va javob kalitlari ommaviy API'da yo'q (testlar bilan tekshiriladi).

### PDF sahifalaridan dars qoralamasi

Darsni qo'lda kiritish o'rniga (4–6-qadamlar) uni manba PDF'dan tuzdirish mumkin. Faqat **ADMIN**, nashr qoralama yoki tekshiruvda bo'lsin.

1. Nashrga manba PDF yuklab saqlang va **Tuzilma** da bob qo'shing.
2. Nashr sahifasida **PDF'dan dars tuzish**: bob va bitta darsning sahifalari (ko'pi bilan 10 ta; raqam PDF ko'ruvchidagidek).
3. Bob oxiriga qoralama dars qo'shiladi: matn, o'zbekcha tushuntirish, yangi so'zlar, grammatika, gapirish, mashqlar va test. Lug'atda bor so'zning tarjimasi o'zgartirilmaydi.
4. **Hammasini tekshiring.** Model tarjimada va savol tuzishda xato qiladi. Audio va rasmlar olinmaydi, kitob sahifasi (`pageRef`) bo'sh qoladi. Keyin AI qo'llanma va sinov odatdagidek.

Faqat tanlangan sahifalar Google'ga (Gemini) yuboriladi; bepul kalitda Google ulardan o'z xizmatini yaxshilash uchun foydalanishi mumkin. Huquq egasining ruxsatisiz kitobni nashr qilmang.

Sifat bitta rus tili darsligining bitta darsida sinab ko'rilgan.

### Tayyor A1 kursi (rus tili)

```bash
pnpm --filter @tilchi/db import-a1
```

12 ta darsli "Rus tili: A1" kitobini **qoralama** holatida qo'shadi: dialog, tushuntirish, so'zlar, grammatika, gapirish, mashqlar, yakuniy test va AI qo'llanma. Qayta ishga tushirilsa, mavjud kitobga tegmaydi. Matnlar `packages/db/prisma/seed/a1-data.ts` da. Nashr qilishdan oldin admin panelda muallif, huquq egasi va ruxsatni qo'shing hamda AI sinovini o'tkazing. Lokal bazada sinash uchun `publish-demo` bu kitobni ham ochadi.

### Grammatika mashqlari (rus tili)

`/ru/grammatika`: 49 ta fe'l (hozirgi, o'tgan, kelasi zamon, buyruq mayli) va 6 ta kelishik (30 ta ot, 17 ta sifat) jadvallari, qoidalari va mashqlari. So'zlar, qoidalar va savol generatori `packages/lang-packs/ru/src` da, kitob yoki bazaga bog'liq emas va oflayn ishlaydi. Tugagan mashq javoblarini server o'zi qayta tekshiradi: har bir to'g'ri javob 1 XP, kuniga ko'pi bilan 20 XP (`DRILL_XP_PER_DAY`), shu bilan seriya ham davom etadi. Zaif fe'l va kelishiklar ro'yxati har bir qurilmada alohida.

## Yangi til qo'shish

1. `/admin/tillar` da tilni qo'shing (kod, nom, TTS ovozi, faol).
2. `apps/web/src/i18n/routing.ts` dagi `LEARN_LANGS` ga kodni qo'shing (URL prefiksi va til almashtirgich shundan olinadi).
3. `apps/web/src/components/language-switcher.tsx` dagi `FLAG` ga qisqa belgi qo'shing.
4. AI qismlari uchun: `packages/lang-packs/{kod}` (xato mavzulari) yarating va `apps/web/src/server/ai/mistakes.ts` ga ulang; `server/ai/hear.ts` dagi `LANGUAGES`, `components/ai/conversation.tsx` dagi `OPENERS` va `lib/speak.ts` dagi `VOICE` ga kodni qo'shing.
5. Shu tilda kitob qo'shing (yuqoridagi tartibda). UI matni o'zgarmaydi, doim o'zbekcha.

## O'quv xonasi

`/{til}/oqish?nashr={id}&dars={id}`: dars bosqichlari, mundarija, mashq va yakuniy test. Dars tanlovi manzil parametrida turadi, shunda keshlangan bitta sahifa hamma darsni internetsiz ochadi.

`/{til}/takrorlash`: FSRS kartochkalari. Darsning "Yangi so'zlar" bosqichiga yetilganda (yoki dars tugatilganda) server so'zlarni kartochkaga aylantiradi; kunlik yangi so'z limiti profil sozlamasidan olinadi (standart 10). Internetsiz ham ishlaydi. Yo'nalishni almashtirish mumkin (so'zdan tarjimaga yoki aksincha).

`/{til}/lugat`: o'quvchining so'zlari, holati, qidiruv va talaffuz (internetsiz ham). Qo'lda so'z qo'shish va o'chirish `/api/cards` orqali, faqat internet borida: `/api/sync` ning yozish yuzasi ataylab kengaytirilmagan.

Bosh sahifa va `/{til}/progress` sonlarni qurilmadagi bazadan oladi (internetsiz ham). Kunlik maqsad, yangi so'z limiti va avtotalaffuz `/profil` da sozlanadi. Internet qaytganda sahifa qayta yuklanmaydi (`reloadOnOnline: false`), sinxron o'zi davom etadi.

Dev bazada ekranlarni sinash uchun demo kitoblarni nashr qilish (nashr shartlarini chetlab o'tadi, faqat lokal bazada ishlaydi):

```bash
pnpm --filter @tilchi/db publish-demo          # nashr qilish
pnpm --filter @tilchi/db publish-demo --undo   # qoralamaga qaytarish
```

## Daraja testi

`/{til}/daraja`: moslashuvchan test (A0–B2). A1 dan boshlanadi, har darajada 3 tagacha savol; o'tsa yuqoriga, o'tmasa pastga. Javoblarni server baholaydi (kalitlar klientga yuborilmaydi), natija o'quvchi darajasiga yoziladi va mos kitob tavsiya qilinadi. Test uchun internet kerak. Savollar `/admin/daraja-testi` da tahrirlanadi; har darajada kamida 3 ta savol bo'lsin.

## Gapirish mashqi

Darsning "Gapirish" bosqichida o'quvchi ovozini yozadi (ko'pi bilan 30 soniya). Server yozuvni Groq'dagi Whisper orqali matnga aylantirib, bosqichdagi gap bilan so'zma-so'z solishtiradi (80% dan o'tsa to'g'ri). Yozuv saqlanmaydi; matn va natija `AttemptLog` ga yoziladi. Xizmat limiti cheklangan (yoki pullik), shuning uchun bir akkauntga kuniga 100 ta. Yozish va qayta eshitish internetsiz ham ishlaydi, tekshirish uchun internet kerak.

## AI dars yordamchisi

`/api/ai/chat`: ochilgan dars bo'yicha savol-javob, javob oqim bilan keladi va `AiSession`/`AiMessage` ga saqlanadi. Modelga dars matni, so'zlar, AI qo'llanma, o'quvchi darajasi va oxirgi mashq xatolari beriladi. **Javob kalitlari va yakuniy test savollari berilmaydi.** AI baho va dars ochilishiga ta'sir qilmaydi. O'quv xonasida panel keng ekranda o'ngda, kichik ekranda alohida tabda; yakuniy test bosqichida o'chiriladi. O'quvchi yozgan matn Google'ga yuboriladi.

**Qo'shimcha mashqlar** (panelning "Mashqlar" qismi): AI darsning ochiq matni va o'quvchining xatolari asosida 5 tagacha mashq tuzadi. Javob kalitlari serverda qoladi, tekshirish ham serverda; urinishdan keyin to'g'ri javob ko'rsatiladi. XP va dars progressiga ta'sir qilmaydi. AI tuzgan savolni hech kim oldindan tekshirmaydi, xato bo'lishi mumkin.

**Zaif mavzular** (progress sahifasi): oxirgi 30 kundagi xato javoblar grammatika mavzulariga ajratiladi va eng ko'p xato qilingan 5 tasi darsga havola bilan ko'rsatiladi. Mavzular ro'yxati `packages/lang-packs/{en,ru}` da; teg nomi bazada saqlanadi, shuning uchun uni o'zgartirmang. Belgilash sahifa ochilganda bajariladi (bir ochilishda 20 tagacha xato). Faqat mashq va tinglash qadamlari hisoblanadi, quiz va AI tuzgan mashqlar emas.

**AI suhbat** (`/{til}/suhbat`): o'quvchi darajasi va ochilgan darslaridagi so'zlarga mos erkin suhbat, matn yoki mikrofon orqali. Shu tilda boshlangan kitob kerak. Aytilgan gap avval yozuv maydoniga tushadi, o'quvchi ko'rib yuboradi. Javobni brauzer ovozida tinglash va undagi so'zlarni lug'atga qo'shish mumkin (manba `ai`). Ovoz Groq'ga, matn Gemini'ga yuboriladi; ovoz saqlanmaydi, yozishma saqlanadi.

**Qo'lsiz suhbat** (shu sahifadagi tugma): gapirib bo'lgach 3 soniya jim tursangiz, gap o'zi yuboriladi, javob brauzer ovozida o'qiladi va yana tinglanadi. Jimlik brauzerda ovoz balandligi bo'yicha aniqlanadi (`apps/web/src/lib/voice`); ovoz serverga faqat gap eshitilganda yuboriladi. AI gapirayotganda mikrofon tinglamaydi (gapini bo'lib bo'lmaydi). Taxminan 30 soniya hech narsa eshitilmasa yoki sahifa yashirilsa, rejim to'xtaydi. Shovqinli joyda va ba'zi telefonlarda sezgirlikni sozlash kerak bo'lishi mumkin.

## Statistika

`/admin/statistika` (faqat ADMIN), 7 yoki 30 kun: faol va yangi profillar, kunlik faollik, tugatilgan darslar, to'g'ri javoblar ulushi, har bir dars bo'yicha ochgan/boshlagan/tugatganlar va o'rtacha test balli, AI ishlatilishi. Faqat sonlar ko'rsatiladi (ism, telefon, javob matni va yozishmalar yo'q), xodim hisoblari hisobga olinmaydi. "Faol" degani shu kuni dars, mashq yoki takrorlash qilgan profil.

## Maxfiylik, rozilik va fikr-mulohaza

- `/maxfiylik` hammaga ochiq. Javobgar va aloqa `apps/web/.env.local` dagi `PRIVACY_OPERATOR`, `PRIVACY_CONTACT` dan olinadi; bo'sh bo'lsa sahifada "hali ko'rsatilmagan" chiqadi. **Matnni pilotdan oldin huquqshunosga ko'rsating.**
- Hisob egasi `/rozilik` da rozi bo'lmaguncha profil yaratilmaydi va ochilmaydi, matn va ovoz AI xizmatlariga yuborilmaydi. Maxfiylik shartlari mazmunan o'zgarsa, `apps/web/src/lib/privacy.ts` dagi `PRIVACY_VERSION` ni yangilang: hammadan qayta so'raladi.
- Fikr bildirish profil sahifasida (kuniga 10 tagacha), admin uchun `/admin/fikrlar`.

## Zaxira nusxa

```bash
pnpm --filter @tilchi/db backup
```

Bazani (va `STORAGE_DRIVER=local` bo'lsa yuklangan fayllarni) `~/tilchi-backups` ga saqlaydi (`BACKUP_DIR`); 14 kundan eski nusxalarni o'chiradi (`BACKUP_KEEP_DAYS`). Papkada shaxsiy ma'lumot bor: uni bulut bilan sinxronlanadigan joyga qo'ymang. Serverda buni **har kuni** avtomatik ishga tushiring (cron yoki Task Scheduler) va nusxani boshqa diskka ham ko'chiring.

Tiklash (avval bo'sh bazada sinab ko'ring):

```bash
pg_restore --clean --if-exists --no-owner -h <host> -p <port> -U <user> -d <baza> tilchi-....dump
```

## AI limitlari

Bir akkauntga bir kunda (Toshkent vaqti, barcha profillar birga): 100 ta AI xabari (dars yordamchisi, suhbat, so'z tanlash), 20 ta mashq to'plami, 100 ta ovozli xabar, 50 ta xato belgilash so'rovi. Gapirish mashqining 100 talik chegarasi alohida. Xato bilan tugagan so'rov sanalmaydi. O'zgartirish: `AI_LIMIT_MESSAGE`, `AI_LIMIT_PRACTICE`, `AI_LIMIT_VOICE`, `AI_LIMIT_TAGGING`. Admin paneldagi AI qoralama va sinovga chegara yo'q.

## Fayllar

- Ochiq (muqova, audio): `/api/media/...`, o'zgarmas va keshlanadi, Range qo'llab-quvvatlanadi.
- Yopiq (manba PDF, ruxsat hujjati): faqat admin uchun `/api/admin/files?key=...`.
- Yuklash `/api/admin/upload`: fayl turi **baytlari** bo'yicha aniqlanadi (kengaytma va MIME'ga ishonilmaydi), nom tasodifiy UUID bilan almashtiriladi. Chegaralar: muqova 5 MB, audio 25 MB, ruxsat hujjati 20 MB, manba PDF 80 MB.
- Production uchun `STORAGE_DRIVER=r2` tavsiya etiladi. R2 drayveri testlarda soxta `fetch` bilan tekshirilgan, haqiqiy R2 bilan hali sinalmagan: birinchi deployda bitta fayl yuklab ko'ring.

## Oflayn rejim

Kitob sahifasida (kitob boshlangach) **Oflayn yuklab olish**: dars matnlari IndexedDB'ga, audio Cache Storage'ga tushadi. Javob kalitlari qurilmaga yuborilmaydi. Yangilanish bor bo'lsa tugma ko'rinadi. Yuklab olingan darslar internetsiz ham ochiladi; mashq va test javoblari saqlanadi, natija va keyingi darsning ochilishi internetga ulanganda keladi. Service worker faqat production build'da ishlaydi (`pnpm --filter @tilchi/web build && pnpm --filter @tilchi/web start`).

## Hozircha cheklovlar

- Internetsiz paytda seriya (streak) oxirgi sinxrondagi qiymatni ko'rsatadi.
- Kunlik yangi so'z limiti har qurilmada alohida sanaladi.
- Mashq va test savollari admin panelda faqat JSON ko'rinishida tahrirlanadi.
- Kitobning yangi versiyasi chiqsa, o'quvchi eski nashrda qoladi (ko'chirish yo'q).
- Demo kitoblarda haqiqiy audio yo'q.
- Admin paneldagi "AI sinovi" faqat dars yordamchisini tekshiradi; mashq, mavzu belgilash va suhbat sifati avtomatik sinalmaydi.

## Muammolar

- **Production rejimida kirish kodi kelmaydi (500 xato)**: `SMS_PROVIDER=console` faqat `pnpm dev` da ishlaydi; serverda `eskiz` sozlang.
- **Windows'da `prisma generate` EPERM beradi**: ishlab turgan server faylni band qilgan. Serverni to'xtatib, buyruqni qayta bering.
- **Dev server birinchi so'rovda sekin**: har bir yangi marshrut birinchi ochilganda kompilyatsiya qilinadi (Windows va OneDrive papkasida bir necha daqiqagacha). Kuting yoki production build ishlating.
- **`magic-string` xatosi**: `package.json` dagi `pnpm.overrides` shuni hal qiladi, olib tashlamang.
- **"AI sozlanmagan" yoki AI javob bermaydi**: `apps/web/.env.local` da `GEMINI_API_KEY` (ovoz uchun `GROQ_API_KEY`) borligini tekshiring.
