# Qarsildoq — fast food uchun onlayn buyurtma sayti

## Imkoniyatlar

- **3 til**: o‘zbek, rus, ingliz (O‘zb / Рус / Eng tugmalari). Tanlov eslab qolinadi.
- **Kun / tun rejimi**: oy/quyosh tugmasi.
- **Menyu**: 9 bo‘lim, 33 taom, qidiruv.
- **Savat**: chek ko‘rinishida, yetkazish narxi, minimal buyurtma, bepul yetkazish chegarasi.
- **Buyurtma berish**: ism, telefon (+998), yetkazib berish yoki olib ketish, vaqt, izoh.
- **To‘lov**: naqd, karta (kuryer terminali), Click, Payme, Uzum Bank.
- **Telegram**: har bir buyurtma guruhga keladi. Holatni guruhdagi tugmalar bilan o‘zgartirasiz,
  mijoz esa uni saytda ko‘rib turadi.
- **Admin panel** (`admin.html`): buyurtmalar ro‘yxati, holat, to‘lov, bugungi statistika. Parol bilan.

## Ikki xil ishlatish

| Qanday ochilgan | Buyurtmalar qayerga boradi |
|---|---|
| `index.html` ni ikki marta bosib ochilsa | Faqat shu brauzer xotirasiga (demo) |
| `node server.js` orqali ochilsa | Serverga (`data/orders.json`) va Telegram guruhga |

## Telegramni ulash (10 daqiqa)

Kerak: kompyuterda [Node.js](https://nodejs.org) (18 yoki undan yangi).

1. **Bot yarating.** Telegramda `@BotFather` ga `/newbot` yozing, botga nom bering.
   U bergan **token**ni (masalan `123456789:AA...`) saqlab qo‘ying.
2. **Guruh yarating** (masalan, "Qarsildoq buyurtmalar"), oshpaz va kassirlarni qo‘shing,
   keyin botni ham guruhga qo‘shing.
3. **`.env` faylini yarating.** `.env.example` faylidan nusxa olib, nomini `.env` qiling. Ichiga yozing:
   - `TELEGRAM_BOT_TOKEN=` ga 1-qadamdagi token
   - `ADMIN_PASSWORD=` ga admin panel uchun o‘zingiz o‘ylagan parol
4. **Serverni ishga tushiring** (shu papkada):

   ```powershell
   node server.js
   ```

5. **Guruh ID sini bilib oling.** Guruhga `/id` deb yozing. Bot raqamni javob qiladi
   (masalan `-1001234567890`). Uni `.env` ga `TELEGRAM_CHAT_ID=` qilib yozing.
6. Serverni to‘xtating (`Ctrl+C`) va qayta ishga tushiring.
7. Brauzerda `http://localhost:3000` ni ochib, sinov buyurtma bering. Guruhga xabar keladi:

   ```
   🆕 Buyurtma #1001 · 🛵 Yetkazib berish
   👤 Aziz
   📞 +998 90 123 45 67
   📍 Chilonzor 9-kvartal, 14-uy
   ⏰ Imkon qadar tez

   1 × Lavash kombo — 52 000 so‘m
   2 × Klassik lavash — 64 000 so‘m
   Jami: 126 000 so‘m
   💳 Naqd pul: qabul qilishda to‘lanadi

   Holat: Qabul qilindi
   [👨‍🍳 Tayyorlanmoqda] [🛵 Kuryer yo‘lda] [✅ Yetkazildi]
   [💰 To‘landi] [✖️ Bekor qilish]
   ```

   Tugma bosilganda xabar yangilanadi, mijoz saytida holat o‘zgaradi.

Admin panel: `http://localhost:3000/admin.html` (`.env` dagi parol bilan).

### Buyurtmalar rahbarning (CEO) shaxsiy chatiga kelsin desangiz

Guruh o‘rniga botning o‘zini oching va **Start** ni bosing (yoki `/id` yozing). Bot shu chatning ID sini
beradi. Uni `TELEGRAM_CHAT_ID=` ga yozing. Shunda buyurtmalar va holat tugmalari faqat rahbarga keladi.
Rahbar, oshpaz va kuryerlar birga ko‘rishi uchun esa guruhdan foydalaning.

### Xaritadagi manzil

Mijoz yetkazib berishni tanlasa, buyurtma oynasida xarita chiqadi. U xaritani surib yoki joyni bosib
qizil pinni o‘z eshigiga qo‘yadi, yoki **Mening joylashuvim** tugmasini bosadi.
Telegramga buyurtma bilan birga quyidagilar keladi:

- buyurtma xabariga javob tariqasida **xaritadagi nuqta**. Uni bosgan kuryer Telegramning o‘zida yo‘nalish oladi;
- **🗺 Yandex xarita** va **🧭 Google Maps** tugmalari, ular nuqtani navigatorda ochadi.

Xarita yuklanmasa (internet sekin bo‘lsa), mijoz manzilni matn bilan yozadi. Shunda xabarda
"⚠️ Xaritada belgilanmagan" deb yoziladi. Pinni majburiy qilmaslik uchun `js/config.js` da
`requirePin: false` qiling, xarita ochiladigan shaharni o‘zgartirish uchun `center` ni o‘zgartiring.
Xarita OpenStreetMap asosida ishlaydi, kalit yoki to‘lov kerak emas.

## Xavfsizlik

- Bot tokeni faqat `.env` da, serverda turadi. Uni `js/` fayllariga **yozmang**, aks holda
  saytga kirgan har kim botingizni boshqara oladi.
- Narxlar serverda menyudan qayta hisoblanadi, mijoz brauzerda narxni o‘zgartira olmaydi.
- Bitta manzildan 10 daqiqada 10 tadan ortiq buyurtma qabul qilinmaydi (spamdan himoya).
- Guruhdagi tugmalar faqat `TELEGRAM_CHAT_ID` dagi guruhdan ishlaydi.

## Internetga chiqarish (Render, bepul)

Repozitoriyda `render.yaml` bor, Render hammasini shu fayldan o‘zi sozlaydi.

1. [render.com](https://render.com) ga **GitHub orqali** kiring.
2. **New → Blueprint** ni bosing va `qarsildoq` repozitoriyini tanlang.
3. Render uchta qiymatni so‘raydi:
   - `TELEGRAM_BOT_TOKEN`: @BotFather bergan token;
   - `ADMIN_PASSWORD`: admin panel uchun o‘zingiz o‘ylagan parol;
   - `TELEGRAM_CHAT_ID`: hozircha bo‘sh qoldiring.
4. **Apply** ni bosing. 2–3 daqiqada sayt `https://qarsildoq....onrender.com` manzilida ochiladi.
5. Botni guruhga qo‘shing (yoki botning o‘zida **Start** ni bosing) va `/id` deb yozing.
   Bot bergan raqamni Render'da **Environment → TELEGRAM_CHAT_ID** ga yozib, **Save** bosing.
6. Saytdan sinov buyurtma bering, u Telegramga kelishi kerak.

Render'da Telegram **webhook** rejimida ishlaydi: tugma bosilganda Telegram serverni o‘zi chaqiradi.
Shuning uchun bitta botni bir vaqtda kompyuterda (`node server.js`) va Render'da ishlatmang.

**Bepul tarif cheklovlari:**
- Server 15 daqiqa so‘rovsiz qolsa uxlaydi. `KEEP_AWAKE=1` uni har 10 daqiqada uyg‘otib turadi.
  Oyiga 750 bepul soat bitta server uchun yetadi.
- Disk vaqtinchalik: kodni yangilaganda yoki server qayta ishga tushganda admin paneldagi buyurtmalar
  tarixi tozalanadi. Telegramdagi xabarlar esa qoladi. Tarixni saqlash uchun Render'ning pullik
  tarifi va diski (Disk, `/opt/render/project/src/data`) kerak.

Boshqa hosting yoki VPS'da `.env` ga `HOST=0.0.0.0`, `PUBLIC_URL=https://sizning-domen` yozing
va HTTPS yoqing (masalan, Caddy yoki nginx orqali).

## Sozlash

| Fayl | Nima o‘zgartiriladi |
|---|---|
| `js/config.js` | Restoran nomi, telefon, manzil, ish vaqti, yetkazish narxi, to‘lov tizimlari |
| `js/menu.js` | Taomlar, narxlar, tavsiflar (3 tilda) |
| `js/i18n.js` | Saytdagi matnlar (3 tilda) |
| `css/style.css` | Ranglar va dizayn |
| `.env` | Telegram token, guruh ID, admin paroli (Render'da: Environment bo‘limi) |
| `render.yaml` | Render sozlamalari |

Menyu yoki narx o‘zgarsa, serverni qayta ishga tushirish shart emas: yangi buyurtmada o‘zi o‘qiydi.

## Hali qilinmagan

- **Click / Payme / Uzum** merchant ma’lumotlari kiritilmagan, to‘lov demo rejimda (pul yechilmaydi).
  Telegram xabarida bu "DEMO" deb ko‘rinadi. Haqiqiy to‘lov uchun merchant shartnomasi va
  to‘lov tasdig‘ini (callback) qabul qiluvchi qism kerak.
- Telefon raqam va manzil namuna. O‘zingiznikini `js/config.js` da yozing.
