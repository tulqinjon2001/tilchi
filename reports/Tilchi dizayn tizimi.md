# Tilchi: tinch kitob, bitta aniq qadam

Tilchi uchun eng toʻgʻri yoʻnalish **"tinch kitob + bitta aniq keyingi qadam"**. Bu bitta brend rangi (teal `#065e67`) va neytral ranglarga qurilgan, qogʻozga oʻxshash iliq fonli, yumaloq va "bosiladigan" tugmali interfeys. Gamifikatsiya esa yengil boʻladi: Duolingodagi liga, "yurak" va qoʻrqituvchi streak bildirishnomalari boʻlmaydi. Har bir yordamchi rang faqat bitta maʼnoni bildiradi. Amber `#f2a93b` (logotipdagi eng baland ustun) faqat **oʻsish va yutuq** uchun ishlatiladi, hech qachon oq fon ustida matn sifatida ishlatilmaydi, chunki kontrasti atigi **2.0:1**. Asosiy shrift sifatida **Nunito** tavsiya etiladi. U Oʻ/Gʻ uchun zarur boʻlgan ʻ (U+02BB) belgisini ham, oʻzbek kirill harflarini ham (ў қ ғ ҳ) toʻliq qamraydi. Mashhur Golos Text, Rubik, Manrope va Open Sans esa bu sinovdan oʻtmaydi. Bosh sahifa bitta "Bugun" kartasidan iborat: kitobni davom ettirish va FSRS takrorlash soni. Kitob mundarijasining oʻzi yoʻl (path) vazifasini bajaradi. Kirish ekrani `+998` prefiksli bitta telefon maydonidan va paste/autofill bilan ishlaydigan bitta OTP maydonidan iborat. Hammasi quyida Tailwind CSS v4 `@theme` tokenlari sifatida berilgan. Barcha kontrast koʻrsatkichlari WCAG 2.2 AA talabiga tekshirilgan.

## Bozor ikki oilaga boʻlinadi, Tilchi esa "bitta rang + neytral" oilasiga tegishli

Yetakchi ilovalarning vizual tizimlari ikki guruhga boʻlinadi. Birinchisi Duolingoning toʻyingan, koʻp rangli "oʻyin" palitrasi. Unda **Feather Green `#58CC02`**, Macaw koʻki `#1CB0F6` va har bir mexanikaga bogʻlangan rang bor: streak uchun toʻq sariq `#FF9600`, yurak uchun qizil `#FF4B4B`, XP uchun oltin `#FFC800` ([webdesignhot DESIGN.md](https://www.webdesignhot.com/design.md/duolingo/); [Mobbin](https://mobbin.com/colors/brand/duolingo)). Ikkinchisi "bitta brend rangi + neytral" oilasi. Busuu koʻk `#116EEE` bilan deyarli qora `#252B2F` dan foydalanadi ([Busuu B2B brand guidelines](https://business.busuu.com/hubfs/B2B%20_brand%20guidelines%20%26%20design%20assets.pdf)). Babbel 2024-yilgi rebrendida "premium" his berish uchun oʻzining toʻq sarigʻini yangiladi va Feature Text shriftiga oʻtdi ([Babbel press](https://babbel.com/press/en-us/releases/babbel-unveils-a-bold-new-chapter-a-transformational-rebranding)). Memrise sariq `#FDC010` rangini **iliq oq "linen" `#FAF8F0`** foni bilan birga ishlatadi ([Mobbin Memrise](https://mobbin.com/colors/brand/memrise)). Kitobga asoslangan, oilaviy va oflayn ishlaydigan Tilchi uchun ikkinchi oila mos keladi. Teal logotip allaqachon shu yoʻnalishda, Memrisening qogʻozsimon foni esa kitob oʻqish yuzasi uchun tayyor namuna.

Duolingodan ikki narsani olish kerak. Birinchisi **"bitta rang = bitta maʼno"** qoidasi. Ikkinchisi taktil tugma: toʻq soyasi **4px pastga siljigan, blur'siz** boʻladi, bosilganda tugma 2px pastga tushadi va soya qisqaradi ([webdesignhot](https://www.webdesignhot.com/design.md/duolingo/)). Bunday tugma arzon Android qurilmalarida ham "bosiladigan" koʻrinadi va animatsiya talab qilmaydi. Duolingoning oʻzi ham tinchlanish tomon ketmoqda. 2026-yil fevralidagi "core tabs" yangilanishida u kamroq shrift uslubi, tekisroq kartalar va konteynerlar oʻrniga boʻsh joy (whitespace) tanladi. Oʻrganish koʻrsatkichlari shunda ham oʻzgarmadi ([Duolingo blog](https://blog.duolingo.com/core-tabs-redesign/)).

Nimadan qochish kerakligi ham hujjatlashtirilgan. Duolingo forumlaridagi toʻqqiz yillik postlar tahlili gamifikatsiyaning **"dark nudges"**, majburiyat va "podaga ergashish" (herding) kabi suiisteʼmollarini aniqlagan ([arXiv 2203.16175](https://arxiv.org/pdf/2203.16175)). "Streak creep" tadqiqoti foydalanuvchilar oʻrganishdan koʻra seriyani saqlashni afzal koʻra boshlashini koʻrsatadi ([The Decision Lab](https://thedecisionlab.com/insights/consumer-insights/streak-creep-the-perils-of-too-much-gamification)). Shuning uchun Tilchida liga, oʻrganishni toʻsib qoʻyadigan "yurak", bir nechta valyuta va yoʻqotish bilan qoʻrqitadigan bildirishnomalar boʻlmaydi. Uning oʻrniga "bu hafta 4 kun oʻqidingiz" kabi kechirimli hisoblagich ishlatiladi. Bayram animatsiyalarining kuchi profil turiga qarab oʻzgaradi: bola profilida baland, kattalarnikida vazmin. Asosiy tokenlar esa oʻzgarmaydi.

## Teal harakatni, amber oʻsishni bildiradi: palitra va kontrast

Palitra uchta brend shkalasidan (OKLCH, 50–950) va semantik tokenlardan iborat. Komponentlar faqat semantik tokenlardan foydalanadi. OKLCH tanlanishiga sabab shuki, undagi L perseptiv yorugʻlikni bildiradi, shuning uchun bir xil L qadami har xil rang tonlarida bir xil yorugʻlik beradi ([Evil Martians](https://evilmartians.com/chronicles/oklch-in-css-why-quit-rgb-hsl)). Tailwind v4 ham standart palitrasini OKLCH da, 50–950 qadamlarda belgilaydi ([Tailwind Colors](https://tailwindcss.com/docs/colors)). Brend rangi `#065e67` OKLCH da **`oklch(44.1% 0.074 206.4)`** ga teng va `brand-700` qadamiga aniq joylashtirilgan. Neytral shkala (`ink`) shu 206.4° tonga ozgina (C ≈ 0.004–0.018) tortilgan, shuning uchun kulrang ranglar brend bilan bir oilaga oʻxshab turadi. Quyidagi barcha hex qiymatlar va kontrast nisbatlari men OKLab→sRGB konvertatsiyasi va WCAG nisbiy yorugʻlik formulasi asosida hisoblagan qiymatlar. Ishlab chiqarishdan oldin ularni brauzerdagi kontrast tekshiruvchisida tasdiqlash kerak.

| Shkala | 50 | 100 | 200 | 300 | 400 | 500 | 600 | **700** | 800 | 900 | 950 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `brand` (teal, H 206.4) | `#edfbfd` | `#d7f3f7` | `#b7e6ed` | `#8bd6e0` | `#57bcc9` | `#239aa7` | `#007a86` | **`#065e67`** | `#004f57` | `#003b41` | `#002529` |
| `sun` (amber, H 73) | `#fff9f2` | `#ffefdc` | `#ffdfb7` | `#ffca84` | **`#f2a93b`** (400) | `#dc9311` | `#b57809` | `#926009` | `#734c0d` | `#5a3b0a` | `#392404` |
| `ink` (neytral) | `#f7fbfb` | `#eff5f5` | `#e0e8e9` | `#cdd6d7` | `#99a4a5` | `#636e70` | `#4e5b5c` | `#374547` | `#212e30` | `#121d1e` | `#081112` |

Fon sifatida sof oq emas, **iliq qogʻoz** `paper` `#fdfaf4` (`oklch(98.5% 0.008 85)`) ishlatiladi. Kartalar oq `#ffffff`, botiq maydonlar `paper-2` `#f7f3eb`. Bu Memrise "linen" yondashuvining Tilchi varianti. Iliq fon amber bilan uygʻunlashadi, sovuq teal esa uning ustida aniq ajralib turadi. Asosiy kontrast natijalari: **oq matn `brand-700` ustida 7.49:1**, yaʼni AAA. Asosiy tugma shuning uchun brendning aynan oʻz rangida boʻladi. `brand-600` `#007a86` oq bilan 5.09:1 beradi va qogʻoz ustida 4.88:1 kontrastli fokus halqasi sifatida xizmat qiladi. **Amber `#f2a93b` oq ustida atigi 2.0:1** beradi, shuning uchun u faqat fon yoki toʻldiruvchi sifatida ishlatiladi va ustiga `ink-900` matn yoziladi (**8.62:1**). Amber rangidagi matn kerak boʻlsa, `sun-800` `#734c0d` olinadi (qogʻoz ustida 7.28:1). Ikkilamchi matn uchun `ink-600` `#4e5b5c` (qogʻozda 6.78:1). `ink-500` `#636e70` faqat placeholder va yordamchi matn uchun, uning kontrasti 4.83:1 boʻlib, chegaradan biroz yuqori. Input chegaralari uchun SC 1.4.11 kamida 3:1 talab qiladi, shuning uchun `ink-500` ishlatiladi. Dekorativ `ink-300` (1.48:1) yoki `ink-400` (2.56:1) bu vazifa uchun yaramaydi. WCAG 2.2 normal matn uchun 4.5:1 ni talab qiladi va **yaxlitlashni taqiqlaydi**: 4.499:1 oʻtmaydi ([W3C SC 1.4.3](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)).

Semantik ranglar Duolingo qoidasi boʻyicha qatʼiy bitta maʼnoga bogʻlanadi. **Teal** harakat va navigatsiyani bildiradi (tugmalar, havolalar, tanlangan holat). **Amber** foydalanuvchining oʻsishini bildiradi (kunlar seriyasi, "oʻrganilayotgan" soʻzlar, yutuq). Bu logotipdagi eng baland amber ustun maʼnosining toʻgʻridan-toʻgʻri davomi. **Koʻk `info` `#006ebe`** (oq bilan 5.28:1) yangi, hali notanish soʻzni bildiradi. Bu LingQ konvensiyasi: u yerda yangi soʻzlar koʻk, oʻrganilayotganlar esa sariq va tobora xiralashib boradi ([LingQ forum](https://forum.lingq.com/t/visible-lingq-status-update/3644)). **Yashil `success` `#196632`** (7.03:1) toʻgʻri javobni, **qizil `danger` `#c51d28`** (5.87:1) xato javobni bildiradi. Yengil fonli variantlar ham AA dan oʻtadi: yashil-100 ustida yashil-800 7.98:1, qizil-100 ustida qizil-800 8.62:1, koʻk-100 ustida koʻk-800 8.17:1. Toʻgʻri va notoʻgʻri javob hech qachon faqat rang bilan berilmaydi: har doim ikonka va "Toʻgʻri" / "Notoʻgʻri" matni qoʻshiladi (WCAG 1.4.1). Oq matnli yashil tugma uchun Tailwind `emerald-600` yaramaydi (taxminan 3.7:1), shuning uchun 700-qadam ishlatiladi.

Qorongʻi rejim shkalani mexanik ravishda teskari aylantirmaydi. Fon `ink-950` `#081112`, sirt `oklch(22% 0.016 206.4)`, matn `ink-50` (18.3:1). Ikkilamchi matn `ink-400`: fonda 7.47:1, sirtda 6.73:1. Asosiy rang `brand-300` `#8bd6e0` boʻladi va ustidagi matn toʻq `ink-950` (11.64:1). Amber oʻzgarmaydi, chunki u qorongʻi fonda 9.56:1 beradi. Yashil va qizil 400-qadamga koʻtariladi (8.81:1 va 7.74:1). Evil Martians qorongʻi rejim uchun aynan shunday tavsiya beradi: ochroq 300–400 tonlar va biroz pasaytirilgan xroma ([Evil Martians dynamic themes](https://evilmartians.com/chronicles/better-dynamic-themes-in-tailwind-with-oklch-color-magic)). Profil avatarlari uchun yettita rang belgilangan, hammasi L 50%, C 0.13 da: teal `#03717b`, koʻk `#1666aa`, binafsha `#6a51a4`, atirgul `#9c3e60`, toʻq sariq `#9b4805`, yashil `#137738`, olxoʻri `#8b4486`. Ularning hammasida oq bosh harf 5.6–6.4:1 kontrast beradi, shuning uchun avtomatik tayinlash xavfsiz.

## Nunito oʻzbek okinasidan oʻtadi, mashhur shriftlarning yarmi oʻtmaydi

Oʻzbek lotin yozuvida Oʻ va Gʻ asosiy harfdan keyin **U+02BB (modifier letter turned comma)** yozish orqali hosil qilinadi. U+2018/2019 qoʻshtirnoq belgilari, apostrof esa xato almashtirish ([Wikipedia: Oʻ](https://en.wikipedia.org/wiki/O%CA%BB)). Type Today okina harfga juda boʻsh joylashtirilmasligi kerakligini alohida taʼkidlaydi ([type.today](https://type.today/en/journal/uzbek)). Tadqiqot jamoasi Google Fonts CSS2 API'dan har bir shrift uchun faqat sinov belgilaridan iborat subset yuklab oldi va uning `cmap` jadvalini tekshirdi ([Google Fonts CSS2 API](https://fonts.googleapis.com/css2?family=Nunito&text=%CA%BB)). Natija kutilmagan boʻldi. **Golos Text, Rubik, PT Sans, Open Sans, Roboto va Geologica'da ʻ U+02BB yoʻq. Manrope va Jost'da esa na ʻ, na ʼ, na ғ/қ/ҳ bor.** Figtree, Plus Jakarta Sans va DM Sans umuman kirillni qoʻllamaydi. Bunday shriftda ʻ belgisi zaxira shriftdan chiziladi, natijada "oʻzbek", "togʻ", "oʻqish" kabi deyarli har bir soʻzda okina boshqa qalinlik va oʻlchamda chiqadi.

Toʻliq qamrovli va variable boʻlgan shriftlar: Nunito, Onest, Inter, Mulish va Noto Sans. Tilchi uchun **Nunito** asosiy shrift sifatida tavsiya etiladi. Uning yumaloq uchlari ilova ikonkasining yumaloq kvadrati va nutq pufagi bilan uygʻunlashadi, `wght 200..1000` diapazoni esa sarlavha va raqamlar uchun 800–900 qalinlikni beradi. **Inter** admin/CMS ekranlari uchun ikkinchi shrift boʻladi: u zich jadvallarda neytral va oʻqishli, `opsz` oʻqiga ham ega. Noto Sans zaxira stekka qoʻyiladi. next/font shriftlarni build vaqtida oʻzi xostlaydi, shuning uchun brauzer Google'ga soʻrov yubormaydi. `adjustFontFallback` esa sekin tarmoqda layout siljishini kamaytiradi ([Next.js Font API](https://nextjs.org/docs/app/api-reference/components/font)). Subsetlar `['latin', 'cyrillic']` boʻladi, chunki ʻ/ʼ `latin` subsetiga kiradi. Oʻzbek kirill matni koʻrsatilsa, `'cyrillic-ext'` qoʻshiladi, chunki ғ қ ҳ U+0460–052F oraligʻida joylashgan.

Kontent bilan bogʻliq bir qoida ham majburiy. Foydalanuvchi va CMS kiritgan matnda `o'`, `o‘`, `o’`, `` o` `` kabi variantlar U+02BB ga normallashtiriladi. Bu nafaqat chiroyli koʻrinish, balki mashqlardagi javoblarni aniq solishtirish uchun ham kerak. Oʻlchamlar shkalasi Material'ning uzun matn uchun 16/24 qiymatidan boshlanadi ([Android Compose Typography](https://developer.android.com/reference/kotlin/androidx/compose/material/Typography)), lekin oʻqish va mashq matni kattaroq qilinadi.

| Token (`--text-*`) | Oʻlcham / qator balandligi | Qayerda |
|---|---|---|
| `caption` | 12 / 16 px, 600 | belgilar, badge, vaqt |
| `sm` (standart) | 14 / 22 px | ikkilamchi UI |
| `base` (standart) | 16 / 24 px | asosiy UI matni |
| `lesson` | 18 / 28 px | kitob oʻquvchisi matni |
| `prompt` | 20 / 30 px | mashq gaplari, savollar |
| `title` | 24 / 32 px, 800 | ekran sarlavhalari |
| `flashcard` | 32 / 38 px, 800 | FSRS kartasidagi soʻz |

Asosiy matnda tracking 0 boʻladi. Material'dagi +0.5 sp qiymat Roboto uchun moʻljallangan, Nunito'da esa okina boʻshligʻini kengaytirib yuboradi. Ijobiy tracking faqat kichik katta harfli yorliqlarga qoʻyiladi. Oʻqish bloklari planshetda `max-w-prose` (≈65 belgi) bilan cheklanadi. Okina shaklini haqiqiy Android qurilmada 14–16 px oʻlchamda "Oʻzbekiston", "togʻ", "maʼno" soʻzlari bilan vizual tekshirish hali qilinmagan. Bu ochiq vazifa.

## Uch ekran, bitta qolip: kirish, profil tanlash, "Bugun"

### Kirish ekrani brend lahzasi boʻlib xizmat qiladi, karusel boʻlmaydi

NN/g onboarding karusellaridan voz kechishni maslahat beradi, chunki ular vazifani bajarishni ishonchli yaxshilamagan. Faqat ilova uchun zarur maʼlumotni soʻrash kerak: til, daraja, kunlik maqsad. Bu qadamlar qisqa, izohlangan va oʻtkazib yuboriladigan boʻlishi kerak ([NN/g onboarding](https://www.nngroup.com/articles/mobile-app-onboarding/)). Ekranning yuqori ~40% qismida `brand-700` fonida logotip va bitta qatorli qiymat taklifi joylashadi: "Kitoblar orqali til oʻrganing". Bu yengil SVG ustunlar motivi boʻlib, katta rastr rasm ishlatilmaydi. Pastki ~60% oq varaq (`rounded-t-sheet`) boʻlib, unda "Telefon raqamingiz" maydoni turadi. Maydon ichida oʻzgarmas **`+998`** chipi bor, foydalanuvchi faqat 9 raqam kiritadi va ular jonli ravishda `90 123 45 67` koʻrinishiga keltiriladi. Oʻzbek raqami +998 dan keyin 9 milliy raqamdan iborat va trunk prefiksi yoʻq ([Wikipedia: Uzbekistan numbers](https://en.wikipedia.org/wiki/Telephone_numbers_in_Uzbekistan)). Baymard mobil qurilmada raqamni bir nechta maydonga boʻlmaslikni va mask fokusda darhol koʻrinishini tavsiya qiladi ([Baymard](https://baymard.com/blog/input-masking-form-field)). Maydon atributlari: `type="tel" inputmode="numeric" autocomplete="tel-national"`. Autofill yoki paste orqali kelgan `+998`/`998` olib tashlanadi. "Kod olish" tugmasi 9 raqam kiritilgandagina faollashadi. Shartlar haqidagi matn tugma ostida kichik shriftda beriladi. Operatorlar roʻyxati boʻyicha qatʼiy tekshiruv qilinmaydi, chunki manbadagi jadvalda xatolar bor. Yakuniy tekshiruv serverda boʻladi.

OTP ekranida **bitta haqiqiy input** ishlatiladi: `type="text" inputmode="numeric" autocomplete="one-time-code" pattern="\d{6}" maxlength="6"`. U letter-spacing yoki overlay yordamida 6 ta katak koʻrinishida chiziladi. web.dev `type="number"` ni taqiqlaydi, chunki u spinner qoʻshadi va boshidagi nollarni yoʻqotadi. Android Chrome uchun WebOTP progressiv yaxshilanish sifatida qoʻshiladi, bunda SMS ning oxirgi qatori `@tilchi.uz #123456` koʻrinishida boʻladi ([web.dev SMS OTP](https://web.dev/articles/sms-otp-form)). Bu yechimni WCAG 2.2 talab qiladi: **SC 3.3.8 kodni kamida paste qilish imkonini talab qiladi**, paste faqat birinchi katakni toʻldiradigan alohida kataklar esa standartdan oʻtmaydi ([W3C 3.3.8](https://www.w3.org/WAI/WCAG22/Understanding/accessible-authentication-minimum.html)). Kod ekranida raqam koʻrsatiladi va yonida "Raqamni oʻzgartirish" havolasi bor. Qayta yuborish uchun teskari sanoq "Kodni qayta yuborish — 0:42" koʻrinishida beriladi. 60 soniya sanoat amaliyoti, manbada tasdiqlanmagan. Xato matnlari aniq boʻladi, masalan "Kod 6 ta raqamdan iborat boʻlishi kerak". Ular ekranda yashirin "Xato:" prefiksi bilan va `aria-describedby` orqali bogʻlanadi ([GOV.UK pattern](https://design-system.service.gov.uk/patterns/confirm-a-phone-number/)). Foydalanuvchiga "OTP" soʻzi koʻrsatilmaydi, oʻrniga "SMS kod" yoziladi.

### Profil tanlash Netflix qolipida, lekin bolalarga PIN qoʻyilmaydi

"Kim oʻrganadi?" ekrani telefonda 2 ustunli katta tugma-plitkalardan iborat. Har bir plitkada 80 px yumaloq avatar (rangli doira ichida bosh harf yoki hayvon rasmi) va ostida ism bor. Butun plitka `<button>` element boʻlib, accessible name'i "Malika profili, bola profili" kabi boʻladi. Bola profilida kichik "Bola" badge'i turadi. Oxirida shtrixli "+ Profil qoʻshish" plitkasi joylashadi va u limitga (4–6) yetganda yashiriladi. Bu Netflix qolipi: u yerda PIN ixtiyoriy, qulf ikonkasi bilan koʻrsatiladi va bolalar profili sozlamalarga kira olmaydi ([Netflix Help](https://help.netflix.com/en/node/114277); [Netflix Tudum](https://www.netflix.com/tudum/articles/guide-to-netflix-parental-controls)). Bolalar ilovalari profillar sonini 3–4 bilan cheklaydi: SplashLearn'da 3 tagacha ([SplashLearn help](https://support.splashlearn.com/hc/en-us/articles/32872622832274-How-can-parents-switch-child-profiles)). Tilchida PIN faqat ota-ona yoki egasi profiliga ixtiyoriy ravishda qoʻyiladi va sozlamalar, obuna hamda profil tahrirlashni himoya qiladi. Agar faqat bitta profil boʻlsa, tanlash ekrani oʻtkazib yuboriladi. Profil almashtirish har doim sarlavhadagi avatar orqali bitta bosish bilan bajariladi. Avatar rangi hech qachon profilni yagona identifikatori boʻlmaydi, ism doim yonida koʻrsatiladi.

### "Bugun" bosh sahifasi: bitta CTA, yoʻl esa kitob mundarijasi

2022–2026-yillarda ustunlik qilgan qolip bitta vertikal yoʻl va unda ajratib koʻrsatilgan keyingi qadam. Duolingo bu qolipga oʻtishini oʻquvchilar ilovadan "toʻgʻri" foydalanayotganiga ishonchsiz ekani bilan izohlagan ([Duolingo blog](https://blog.duolingo.com/new-duolingo-home-screen-design)). Speak keyingi darsni pulsatsiyalanuvchi koʻk pufak bilan ajratadi ([Speak help](https://help.speak.com/en/articles/11430473-explore-your-new-home-screen)). Ammo Duolingo'ning yoʻli tanlov erkinligini olib qoʻygani uchun tanqidga uchragan ([Piunika Web](https://piunikaweb.com/2022/12/16/duolingo-app-update-with-path-ui-faces-backlash-from-users/)). Tilchida bu muammo tabiiy ravishda hal boʻladi, chunki yoʻl kitob mundarijasining oʻzi va har qanday bobni ochish mumkin. Ekran yuqorisida profil avatari va "Oflayn rejim" chipi joylashadi. Ulardan keyin `brand-700` fonli **"Bugun" kartasi** keladi: "Bugun: 5 ta yangi soʻz + 12 ta takrorlash · ~7 daqiqa" va bitta katta "Boshlash" tugmasi. Bu tugma Tilchida yagona amber toʻldiruvchili tugma boʻlib, ustidagi matn `ink-900`. Karta ostida Anki modelidagi uchta raqam turadi: yangi (koʻk), oʻrganilmoqda (amber), takrorlash (teal). Anki shu uchta guruhni va bitta "Study Now" tugmasini koʻrsatadi ([Anki manual](https://docs.ankiweb.net/studying.html)). Undan pastda bob tugunlari kitob yoʻli sifatida joylashadi va har bir tugunda toʻladigan progress halqasi bor. Bu yerda Memrise'ning "My Words / My Journey" gʻoyasi qoʻllanadi: progress XP ochkolari bilan emas, "tanilgan soʻzlar" soni bilan oʻlchanadi ([Memrise blog](https://www.memrise.com/blog/team-update-full-walkthrough)). Agar kitob hali tanlanmagan boʻlsa, illyustratsiya, "Hali kitob tanlanmagan" matni, "Kitob tanlash" tugmasi va 2–3 ta tavsiya koʻrsatiladi. Yuklanish paytida skelet kartalar chiqadi, "Hech narsa yoʻq" yozuvi hech qachon chiqmaydi ([NN/g empty states](https://www.nngroup.com/articles/empty-state-interface-design/)).

### Takrorlash va oʻquvchi ekranlari Anki va LingQ'dan oʻrganadi

FSRS kartasida soʻz `text-flashcard` oʻlchamida yoziladi. Ostida toʻrtta baholash tugmasi bor va ularning har birida keyingi interval yozilgan, masalan "Yaxshi · 3 kun". Anki aynan shunday qiladi va "Good" eng koʻp bosiladigan tugma boʻlishi kerakligini taʼkidlaydi ([Anki manual](https://docs.ankiweb.net/studying.html)). Shuning uchun "Yaxshi" tugmasi `primary` rangda va eng keng. "Qayta" `danger-soft`, "Qiyin" `sun-100`, "Oson" `info-soft` ranglarida. Bola profillari uchun ikki tugmali rejim ("Qayta" / "Bildim") ishlatiladi. Kitob oʻquvchisida LingQ shkalasi qoʻllanadi. Yangi soʻz `info-soft` fonda koʻrsatiladi. Oʻrganilayotgan soʻz FSRS barqarorligiga qarab `sun-200` → `sun-100` → nuqtali tagchiziq tartibida xiralashib boradi. Bilingan soʻz oddiy matn boʻladi. Natijada progress kitobning ichida, ochko va nishonlarsiz koʻrinadi.

## Mobil birinchi: 48 px nishon, xavfsiz zona, klaviatura ostida qolmaydigan CTA

Tilchining barcha ekranlari 360 px kenglikdan boshlab loyihalanadi. Auth ekranlari `max-w-sm`, ilova ekranlari esa `max-w-screen-sm` bilan markazlashtiriladi. Pastki navigatsiyada beshta tab bor: Bugun, Kitoblar, Takrorlash, Lugʻat, Suhbat. `lg:` breakpoint'da u chap tomondagi relsga aylanadi. Bosish nishonlari kamida **48×48 px** boʻladi. WCAG 2.5.8 minimal 24×24 CSS px talab qiladi, Apple 44 pt, Material esa 48 dp tavsiya qiladi ([W3C 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html); [Android touch targets](https://support.google.com/accessibility/android/answer/7101858)). Asosiy CTA toʻliq kenglikda, 52 px balandlikda boʻladi va ekran pastiga `pb-[env(safe-area-inset-bottom)]` bilan yopishadi. Android klaviaturasi ochilganda u VisualViewport yordamida klaviatura ustiga koʻtariladi va fokusdagi maydonni yopmaydi (WCAG 2.4.11). Fokus halqasi 3 px `brand-600` rangida va 2 px offset bilan chiziladi. Barcha oʻlchamlar `rem` da beriladi va Android'ning 130% hamda 200% shrift masshtabida sinovdan oʻtkaziladi (WCAG 1.4.4). Oʻtish va bayram animatsiyalari `motion-safe:` ichida yoziladi, bosilgan tugmaning 2px siljishi esa `prefers-reduced-motion` holatida ham qoladi, chunki u animatsiya emas, holat. Qayta yuborish sanogʻi `aria-live="polite"` orqali faqat havola faollashganda eʼlon qilinadi, har soniyada emas. Yuborish xatolari `role="alert"` bilan beriladi.

Oflayn ishlash ham vizual tilning bir qismi. Sinxronlanmagan oʻzgarishlar boʻlsa, sarlavhada kichik "Sinxronlanmoqda…" yoki "Oflayn rejim" chipi koʻrinadi (`ink-100` fon, `ink-700` matn, ikonka bilan). Keshda yoʻq kontent kulrang qilinadi va "Internet kerak" belgisi bilan koʻrsatiladi, lekin yashirilmaydi. Katta rastr rasmlar ishlatilmaydi, illyustratsiyalar inline SVG boʻladi va logotipdagi uch ustun motivini takrorlaydi.

## Tailwind v4 tokenlari: Next.js 15 uchun tayyor fayl

Tailwind v4'da `tailwind.config.js` kerak emas. Tokenlar `@theme` ichida rezervlangan namespace'larga yoziladi (`--color-*`, `--text-*`, `--radius-*`, `--shadow-*`). Boshqa oʻzgaruvchiga murojaat qiladigan tokenlar, masalan next/font'ning `--font-nunito` oʻzgaruvchisi yoki qorongʻi rejimda almashadigan semantik ranglar, `@theme inline` ichiga yoziladi. Aks holda ular `sans-serif` ga tushib qoladi ([Tailwind Theme variables](https://tailwindcss.com/docs/theme)). Qorongʻi rejim `@custom-variant dark` va `<head>` ichidagi inline skript orqali FOUC'siz ishlaydi ([Tailwind Dark mode](https://tailwindcss.com/docs/dark-mode)). Muhim qaror: Tailwind'ning standart `teal`, `amber`, `neutral` palitralari va `rounded-lg` kabi radius nomlari **ustidan yozilmaydi**. Brend shkalalari `brand`, `sun`, `ink` deb, radiuslar `control`, `button`, `card`, `sheet` deb nomlanadi. Shu tufayli mavjud admin CMS kodi (`--color-neutral-200` chegara va boshqalar) buzilmaydi.

`apps/web/src/app/fonts.ts`:

```ts
import { Nunito, Inter } from 'next/font/google'

export const nunito = Nunito({
  subsets: ['latin', 'cyrillic'], // oʻzbek kirill (ғ қ ҳ) kerak boʻlsa: 'cyrillic-ext'
  variable: '--font-nunito',
  display: 'swap',
  fallback: ['system-ui', 'Roboto', 'Noto Sans', 'Arial', 'sans-serif'],
})

export const inter = Inter({ // faqat admin/CMS uchun
  subsets: ['latin', 'cyrillic'],
  variable: '--font-inter',
  display: 'swap',
  preload: false,
})
```

`<html lang={locale} className={`${nunito.variable} ${inter.variable}`} suppressHydrationWarning>` va `<head>` ichidagi qorongʻi rejim skripti Tailwind hujjatidagi variant asosida yoziladi. `<meta name="theme-color">` yorugʻ rejimda `#065e67`, qorongʻida `#081112` boʻladi.

`apps/web/src/app/globals.css`:

```css
@import "tailwindcss";
@custom-variant dark (&:where(.dark, .dark *));

/* 1) Primitiv tokenlar */
@theme {
  /* brand: teal, H 206.4 — 700 = #065e67 (aniq brend) */
  --color-brand-50:  oklch(97.8% 0.015 206.4);
  --color-brand-100: oklch(94.5% 0.030 206.4);
  --color-brand-200: oklch(89.5% 0.050 206.4);
  --color-brand-300: oklch(83.0% 0.075 206.4);
  --color-brand-400: oklch(74.0% 0.095 206.4);
  --color-brand-500: oklch(63.0% 0.100 206.4);
  --color-brand-600: oklch(53.0% 0.091 206.4);
  --color-brand-700: oklch(44.1% 0.074 206.4); /* #065e67 */
  --color-brand-800: oklch(39.0% 0.067 206.4);
  --color-brand-900: oklch(32.0% 0.055 206.4);
  --color-brand-950: oklch(24.0% 0.042 206.4);

  /* sun: amber, H 73 — 400 = #f2a93b (aniq brend). Oq ustida matn EMAS */
  --color-sun-50:  oklch(98.5% 0.011 73);
  --color-sun-100: oklch(96.0% 0.031 73);
  --color-sun-200: oklch(92.0% 0.063 73);
  --color-sun-300: oklch(87.0% 0.106 73);
  --color-sun-400: oklch(78.7% 0.147 73);   /* #f2a93b */
  --color-sun-500: oklch(72.0% 0.150 73);
  --color-sun-600: oklch(62.0% 0.130 73);
  --color-sun-700: oklch(53.0% 0.110 73);
  --color-sun-800: oklch(45.0% 0.090 73);   /* amber matn */
  --color-sun-900: oklch(38.0% 0.075 73);

  /* ink: brendga tortilgan neytral */
  --color-ink-50:  oklch(98.5% 0.004 206.4);
  --color-ink-100: oklch(96.5% 0.006 206.4);
  --color-ink-200: oklch(92.5% 0.008 206.4);
  --color-ink-300: oklch(87.0% 0.010 206.4);
  --color-ink-400: oklch(71.0% 0.012 206.4);
  --color-ink-500: oklch(53.0% 0.014 206.4); /* placeholder, input chegarasi */
  --color-ink-600: oklch(46.0% 0.016 206.4); /* ikkilamchi matn */
  --color-ink-700: oklch(38.0% 0.018 206.4);
  --color-ink-800: oklch(29.0% 0.018 206.4);
  --color-ink-900: oklch(22.0% 0.016 206.4); /* asosiy matn */
  --color-ink-950: oklch(17.0% 0.014 206.4);

  --color-paper:   oklch(98.5% 0.008 85);   /* #fdfaf4 */
  --color-paper-2: oklch(96.5% 0.012 85);   /* #f7f3eb */

  /* radiuslar: ikonkadagi yumaloq kvadrat ruhida, standart nomlarga tegmaydi */
  --radius-control: 0.75rem;  /* input, OTP */
  --radius-button:  1rem;
  --radius-card:    1.25rem;
  --radius-sheet:   1.75rem;

  /* qoʻshimcha matn oʻlchamlari (standart xs..3xl oʻzgarmaydi) */
  --text-caption: 0.75rem;   --text-caption--line-height: 1rem;
  --text-lesson: 1.125rem;   --text-lesson--line-height: 1.75rem;
  --text-prompt: 1.25rem;    --text-prompt--line-height: 1.875rem;
  --text-title: 1.5rem;      --text-title--line-height: 2rem;
  --text-flashcard: 2rem;    --text-flashcard--line-height: 2.375rem;

  --shadow-card: 0 1px 2px 0 oklch(0.2 0.02 206 / 0.06), 0 4px 12px -2px oklch(0.2 0.02 206 / 0.08);
}

/* 2) Semantik tokenlar (qorongʻi rejimda almashadi) */
:root {
  --bg: var(--color-paper);
  --surface: oklch(100% 0 0);
  --surface-sunken: var(--color-paper-2);
  --fg: var(--color-ink-900);            /* oqda 17.2:1 */
  --fg-muted: var(--color-ink-600);      /* qogʻozda 6.78:1 */
  --fg-subtle: var(--color-ink-500);     /* qogʻozda ~4.8:1 */
  --line: oklch(91% 0.012 85);           /* dekorativ */
  --line-strong: var(--color-ink-500);   /* input chegarasi ≥3:1 */
  --primary: var(--color-brand-700);     /* oq matn 7.49:1 */
  --primary-hover: var(--color-brand-800);
  --primary-edge: var(--color-brand-900);/* 3D tugma soyasi */
  --primary-fg: oklch(100% 0 0);
  --primary-soft: var(--color-brand-50);
  --primary-soft-fg: var(--color-brand-800);
  --accent: var(--color-sun-400);        /* faqat fon; ustida ink-900 8.62:1 */
  --accent-edge: var(--color-sun-600);
  --accent-fg: var(--color-ink-900);
  --accent-soft: var(--color-sun-100);
  --accent-text: var(--color-sun-800);   /* 7.28:1 */
  --success: oklch(45% 0.110 150);       /* #196632, oq 7.03:1 */
  --success-soft: oklch(94.5% 0.045 150);
  --success-soft-fg: oklch(39% 0.090 150);
  --danger: oklch(53% 0.200 25);         /* #c51d28, oq 5.87:1 */
  --danger-soft: oklch(94.5% 0.027 25);
  --danger-soft-fg: oklch(39% 0.130 25);
  --info: oklch(53% 0.150 250);          /* yangi soʻz, #006ebe */
  --info-soft: oklch(94.5% 0.027 250);
  --info-soft-fg: oklch(39% 0.110 250);
  --focus: var(--color-brand-600);       /* qogʻozda 4.88:1 */
}
.dark {
  --bg: var(--color-ink-950);
  --surface: oklch(22% 0.016 206.4);
  --surface-sunken: oklch(14% 0.012 206.4);
  --fg: var(--color-ink-50);             /* 18.3:1 */
  --fg-muted: var(--color-ink-400);      /* 7.47:1 */
  --fg-subtle: oklch(62% 0.012 206.4);
  --line: oklch(29% 0.018 206.4);
  --line-strong: oklch(56% 0.014 206.4);
  --primary: var(--color-brand-300);     /* ustida ink-950 11.6:1 */
  --primary-hover: var(--color-brand-200);
  --primary-edge: var(--color-brand-500);
  --primary-fg: var(--color-ink-950);
  --primary-soft: oklch(28% 0.040 206.4);
  --primary-soft-fg: var(--color-brand-200);
  --accent-soft: oklch(30% 0.050 73);
  --accent-text: var(--color-sun-300);
  --success: oklch(74% 0.150 150);
  --success-soft: oklch(28% 0.055 150);
  --success-soft-fg: oklch(89.5% 0.080 150);
  --danger: oklch(74% 0.158 25);
  --danger-soft: oklch(28% 0.070 25);
  --danger-soft-fg: oklch(89.5% 0.054 25);
  --info: oklch(74% 0.139 250);
  --info-soft: oklch(28% 0.060 250);
  --info-soft-fg: oklch(89.5% 0.053 250);
  --focus: var(--color-brand-300);
}

/* 3) Utilita sifatida ochish */
@theme inline {
  --font-sans: var(--font-nunito), "Noto Sans", ui-sans-serif, system-ui, sans-serif;
  --font-ui: var(--font-inter), ui-sans-serif, system-ui, sans-serif;

  --color-bg: var(--bg);
  --color-surface: var(--surface);
  --color-surface-sunken: var(--surface-sunken);
  --color-fg: var(--fg);
  --color-fg-muted: var(--fg-muted);
  --color-fg-subtle: var(--fg-subtle);
  --color-line: var(--line);
  --color-line-strong: var(--line-strong);
  --color-primary: var(--primary);
  --color-primary-hover: var(--primary-hover);
  --color-primary-fg: var(--primary-fg);
  --color-primary-soft: var(--primary-soft);
  --color-primary-soft-fg: var(--primary-soft-fg);
  --color-accent: var(--accent);
  --color-accent-fg: var(--accent-fg);
  --color-accent-soft: var(--accent-soft);
  --color-accent-text: var(--accent-text);
  --color-success: var(--success);
  --color-success-soft: var(--success-soft);
  --color-success-soft-fg: var(--success-soft-fg);
  --color-danger: var(--danger);
  --color-danger-soft: var(--danger-soft);
  --color-danger-soft-fg: var(--danger-soft-fg);
  --color-info: var(--info);
  --color-info-soft: var(--info-soft);
  --color-info-soft-fg: var(--info-soft-fg);
  --color-focus: var(--focus);

  --shadow-button: 0 4px 0 0 var(--primary-edge);
  --shadow-button-accent: 0 4px 0 0 var(--accent-edge);
  --shadow-button-pressed: 0 2px 0 0 var(--primary-edge);
}

@layer base {
  html { background: var(--bg); color: var(--fg); }
  :focus-visible { outline: 3px solid var(--focus); outline-offset: 2px; }
}
```

Komponentlar shu tokenlardan quyidagi klass reseptlari bilan yigʻiladi. **Asosiy tugma:** `h-13 w-full rounded-button bg-primary text-primary-fg font-extrabold text-base shadow-button active:translate-y-0.5 active:shadow-button-pressed disabled:bg-ink-200 disabled:text-ink-500 disabled:shadow-none`. **"Boshlash" tugmasi:** `bg-accent text-accent-fg shadow-button-accent`, butun ekranda faqat bitta. **Ikkilamchi tugma:** `bg-surface border-2 border-line text-primary`. **Input:** `h-13 rounded-control bg-surface border-2 border-line-strong text-base focus:border-primary`. **OTP:** shu input ustiga `font-mono tracking-[0.6em] text-center text-title` qoʻshiladi yoki 6 katakli overlay beriladi. **Karta:** `rounded-card bg-surface shadow-card p-5`. **"Bugun" kartasi:** `rounded-card bg-primary text-primary-fg p-6`. **Profil plitkasi:** `min-h-36 rounded-card bg-surface border-2 border-line focus-visible:border-primary` + `size-20 rounded-full` avatar. **Javob tasdigʻi:** `bg-success-soft text-success-soft-fg` + ikonka + "Toʻgʻri". Bularning hammasi qorongʻi rejimda `dark:` prefikssiz ishlaydi, chunki semantik oʻzgaruvchilar avtomatik almashadi. Ikki narsani kodda tekshirish kerak. Birinchisi, `--text-*--line-height` sintaksisi va `@theme inline` ichidagi koʻp shriftli stek. Bu Tailwind v4 konvensiyalari, lekin tadqiqot ularni hujjatdan bevosita iqtibos qilmagan. Ikkinchisi, `h-13` kabi qiymatlar `--spacing: 0.25rem` asosida 52 px beradi.

## Xulosa

Tilchi brendi oʻzida tayyor dizayn tizimini olib yuradi, chunki logotip allaqachon maʼno grammatikasini belgilab qoʻygan. Teal bu platforma va harakat, amber ustun esa oʻsish. Bu ajratish Duolingoning "bitta rang, bitta mexanika" intizomini gamifikatsiyasiz amalga oshirish imkonini beradi. Kitob oʻquvchisidagi amber rangli "oʻrganilayotgan soʻz" belgisi, streak hisoblagichi va "Boshlash" tugmasi bir xil rangda boʻlgani uchun foydalanuvchi ularni bitta tushuncha sifatida oʻqiydi: "bu mening oʻsishim". Tadqiqotdagi eng kutilmagan xavf rangda emas, shriftda topildi. Rossiya va MDH loyihalarida keng ishlatiladigan Golos Text yoki Manrope tanlansa, ilovadagi deyarli har bir oʻzbekcha soʻz zaxira shriftdan olingan okina bilan buzuq koʻrinadi. Shuning uchun Nunito tanlovi va U+02BB normallashtirish quvuri birinchi PR'da kiritilishi kerak.

Hali ochiq qolgan ishlar: okinani haqiqiy Android qurilmalarda vizual tekshirish, yuqoridagi hisoblangan kontrast qiymatlarini brauzer tekshiruvchisida tasdiqlash va 3D tugma soyasining past sifatli ekranlarda qanday koʻrinishini sinash. Shuningdek, "+998 90 123 45 67" va ruscha "+998 (90) 123-45-67" maskalaridan qaysi biri oʻzbek foydalanuvchilariga tanishroq ekani hujjatlashtirilmagan. Buni ishga tushirishdan oldin 5–8 kishilik qisqa sinov bilan aniqlash mumkin.
