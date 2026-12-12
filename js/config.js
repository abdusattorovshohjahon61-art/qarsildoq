/*
  Restoran sozlamalari.
  Nomi, telefon, manzil, narxlar va to‘lov tizimlari shu yerda o‘zgartiriladi.
*/
window.QD_CONFIG = {
  brand: 'Qarsildoq',
  // Server bilan ishlaydigan asosiy sayt manzili. Yozilsa, GitHub Pages'dagi nusxa shu manzilga o‘tkazadi.
  liveUrl: '',
  phone: '+998 71 000 00 00',          // o‘zingizning raqamingizni yozing
  phoneHref: '+998710000000',
  hours: '10:00–03:00',
  address: {
    uz: 'Toshkent, Chilonzor tumani, Bunyodkor shoh ko‘chasi, 12-uy',
    ru: 'Ташкент, Чиланзарский район, проспект Бунёдкор, 12',
    en: '12 Bunyodkor Ave, Chilonzor district, Tashkent'
  },
  social: {
    telegram: '#',
    instagram: '#'
  },

  // Narxlar so‘mda
  minOrder: 40000,          // yetkazib berish uchun minimal buyurtma
  deliveryFee: 10000,       // yetkazib berish narxi
  freeDeliveryFrom: 150000, // shu summadan boshlab yetkazish bepul
  etaMinutes: 35,           // yetkazishning taxminiy vaqti
  pickupMinutes: 20,        // olib ketish uchun tayyorlash vaqti

  // Xarita: mijoz yetkazish nuqtasini belgilaydi. Xarita shu joydan ochiladi.
  map: {
    center: [41.311151, 69.279737], // Toshkent markazi (kenglik, uzunlik)
    zoom: 12,
    requirePin: true                // yetkazib berishda pin majburiy
  },

  /*
    To‘lov tizimlari.
    Merchant ma’lumotlari bo‘sh bo‘lsa, sayt DEMO rejimda ishlaydi (pul yechilmaydi).
    Click:  business.click.uz kabinetidan service_id va merchant_id oling.
    Payme:  merchant.payme.uz kabinetidan merchant ID (kassa ID) oling.
    Uzum:   Uzum Bank checkout uchun o‘z serveringizda hisob-faktura yaratuvchi
            manzil kerak. U { redirectUrl } qaytarishi lozim.
    Eslatma: to‘lov tasdig‘ini (callback) qabul qilish uchun server kerak bo‘ladi.
  */
  payments: {
    cash:  { enabled: true },
    card:  { enabled: true },
    click: { enabled: true, serviceId: '', merchantId: '' },
    payme: { enabled: true, merchantId: '' },
    uzum:  { enabled: true, invoiceEndpoint: '' }
  }
};
