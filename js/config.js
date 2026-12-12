/*
  Restoran sozlamalari.
  Nomi, telefon, manzil, narxlar va to‘lov tizimlari shu yerda o‘zgartiriladi.
*/
window.QD_CONFIG = {
  brand: 'Qarsildoq',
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
