#!/usr/bin/env node
/*
  Qarsildoq server
  - saytni ochadi (index.html, admin.html, css/, js/)
  - buyurtmalarni qabul qiladi va data/orders.json ga saqlaydi
  - har bir buyurtmani Telegram guruhga yuboradi
  - guruhdagi tugmalar orqali buyurtma holatini o‘zgartirish mumkin

  Ishga tushirish:   node server.js
  Sozlamalar:        .env fayli (namuna: .env.example)
  Qo‘shimcha paket kerak emas, Node.js 18+ yetarli.
*/
'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const ROOT = __dirname;
loadEnvFile(path.join(ROOT, '.env'));

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const TIMEZONE = process.env.TIMEZONE || 'Asia/Tashkent';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
const TG = {
  token: (process.env.TELEGRAM_BOT_TOKEN || '').trim(),
  chatId: (process.env.TELEGRAM_CHAT_ID || '').trim(),
  api: (process.env.TELEGRAM_API_BASE || 'https://api.telegram.org').replace(/\/+$/, ''),
  lang: ['uz', 'ru', 'en'].includes(process.env.TELEGRAM_LANG) ? process.env.TELEGRAM_LANG : 'uz'
};
const tgReady = () => Boolean(TG.token && TG.chatId);

/*
  Internetdagi manzil (masalan, https://qarsildoq.onrender.com).
  Render uni RENDER_EXTERNAL_URL orqali o‘zi beradi.
  Manzil bo‘lsa Telegram webhook rejimida ishlaydi: Telegram tugma bosilganini serverga o‘zi yuboradi
  (server uxlab qolgan bo‘lsa ham uyg‘otadi). Kompyuterda esa polling rejimi ishlatiladi.
*/
const PUBLIC_URL = (process.env.PUBLIC_URL || process.env.RENDER_EXTERNAL_URL || '').trim().replace(/\/+$/, '');
const TG_MODE = ['webhook', 'polling'].includes(process.env.TELEGRAM_MODE)
  ? process.env.TELEGRAM_MODE
  : (PUBLIC_URL.startsWith('https://') ? 'webhook' : 'polling');
const hookSecret = () => crypto.createHash('sha256').update('qarsildoq-webhook:' + TG.token).digest('hex');
const hookPath = () => '/api/telegram/' + hookSecret().slice(0, 32);
const hookHeader = () => hookSecret().slice(32);

const DATA_DIR = path.join(ROOT, 'data');
const DATA_FILE = path.join(DATA_DIR, 'orders.json');
const STATUSES = ['new', 'cooking', 'onway', 'ready', 'done', 'cancelled'];
const ONLINE = ['click', 'payme', 'uzum'];

/* =========================================================
   .env fayli
   ========================================================= */
function loadEnvFile(file) {
  let text;
  try { text = fs.readFileSync(file, 'utf8').replace(/^﻿/, ''); } catch { return; }
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) val = val.slice(1, -1);
    if (!(key in process.env)) process.env[key] = val;
  }
}

/* =========================================================
   Menyu, sozlamalar va matnlar (saytdagi js/ fayllardan o‘qiladi)
   ========================================================= */
function loadCatalog() {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  for (const f of ['js/config.js', 'js/menu.js', 'js/i18n.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sandbox, { filename: f });
  }
  const { QD_CONFIG: config, QD_MENU: menu, QD_I18N: i18n } = sandbox.window;
  return { config, menu, i18n, byId: new Map(menu.items.map((i) => [i.id, i])) };
}
let catalog = loadCatalog();
function reloadCatalog() {
  try { catalog = loadCatalog(); } catch (e) { console.error('Menyuni o‘qishda xato, eskisi ishlatiladi:', e.message); }
}

function t(key, vars, lang = TG.lang) {
  let s = (catalog.i18n[lang] && catalog.i18n[lang][key]) ?? catalog.i18n.uz[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
  return s;
}
function money(n, lang = TG.lang) {
  const digits = Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, lang === 'en' ? ',' : ' ');
  return `${digits} ${t('currency', null, lang)}`;
}
const statusFlow = (type) => type === 'pickup' ? ['new', 'cooking', 'ready', 'done'] : ['new', 'cooking', 'onway', 'done'];
function statusLabel(status, type, lang = TG.lang) {
  if (status === 'done') return t(type === 'pickup' ? 'status.doneP' : 'status.done', null, lang);
  return t('status.' + status, null, lang);
}
const itemName = (id, lang = TG.lang) => {
  const it = catalog.byId.get(id);
  return it ? (it.name[lang] || it.name.uz) : id;
};
function isRealProvider(m) {
  const p = (catalog.config.payments || {})[m] || {};
  if (m === 'click') return Boolean(p.serviceId && p.merchantId);
  if (m === 'payme') return Boolean(p.merchantId);
  if (m === 'uzum') return Boolean(p.invoiceEndpoint);
  return false;
}

/* =========================================================
   Buyurtmalar ombori (data/orders.json)
   ========================================================= */
let orders = (() => {
  try {
    const list = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    return Array.isArray(list) ? list : [];
  } catch { return []; }
})();

function save() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(orders, null, 1));
  fs.renameSync(tmp, DATA_FILE);
}
/*
  Bepul hostingda disk vaqtinchalik: server yangilanganda data/orders.json tozalanadi.
  Shunda buyurtma raqamlari #1001 dan qayta boshlanib, Telegramdagi eski raqamlar bilan
  aralashib ketmasligi uchun raqam vaqtdan boshlanadi (2026-yildan beri o‘tgan daqiqalar).
*/
const ID_FLOOR = !orders.length && PUBLIC_URL
  ? Math.max(1000, Math.floor((Date.now() - Date.UTC(2026, 0, 1)) / 60000))
  : 1000;
const nextId = () => orders.reduce((m, o) => Math.max(m, o.id), ID_FLOOR) + 1;
const findOrder = (id) => orders.find((o) => o.id === id);

function publicOrder(o) {
  const { id, token, status, pay, demo, type, items, subtotal, deliveryFee, total, payment, when, time, createdAt, updatedAt } = o;
  return { id, token, status, pay, demo, type, items, subtotal, deliveryFee, total, payment, when, time, createdAt, updatedAt };
}
function adminOrder(o) {
  const copy = Object.assign({}, o, { tgSent: Boolean(o.tg) });
  delete copy.token;
  delete copy.tg;
  delete copy.tgVenue;
  return copy;
}

class HttpError extends Error {
  constructor(status, code) { super(code); this.status = status; this.code = code; }
}
const clean = (v, max) => typeof v === 'string' ? v.replace(/[\u0000-\u0008\u000B-\u001F\u007F]/g, ' ').trim().slice(0, max) : '';

function createOrder(body) {
  reloadCatalog();
  const C = catalog.config;

  // Taomlar: narx doim serverdagi menyudan olinadi
  const qty = new Map();
  for (const it of Array.isArray(body.items) ? body.items.slice(0, 60) : []) {
    const id = String(it && it.id);
    const q = Number(it && it.qty);
    if (!catalog.byId.has(id) || !Number.isInteger(q) || q < 1 || q > 99) throw new HttpError(400, 'bad_item');
    qty.set(id, Math.min(99, (qty.get(id) || 0) + q));
  }
  if (!qty.size) throw new HttpError(400, 'empty_cart');
  const items = [...qty].map(([id, q]) => ({ id, qty: q, price: catalog.byId.get(id).price }));

  const customer = body.customer || {};
  const name = clean(customer.name, 60);
  if (!name) throw new HttpError(400, 'name');
  let digits = String(customer.phone || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('998')) digits = digits.slice(3);
  if (digits.length !== 9) throw new HttpError(400, 'phone');
  const phone = `+998 ${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5, 7)} ${digits.slice(7, 9)}`;

  const type = body.type === 'pickup' ? 'pickup' : 'delivery';
  const address = type === 'delivery' ? clean(body.address, 200) : '';
  const landmark = type === 'delivery' ? clean(body.landmark, 200) : '';
  if (type === 'delivery' && !address) throw new HttpError(400, 'address');

  // Xaritada belgilangan yetkazish nuqtasi (ixtiyoriy: xarita yuklanmagan bo‘lishi mumkin)
  let location = null;
  if (type === 'delivery' && body.location != null) {
    const { lat, lng } = body.location;
    if (typeof lat !== 'number' || typeof lng !== 'number' || !Number.isFinite(lat) || !Number.isFinite(lng) ||
        Math.abs(lat) > 90 || Math.abs(lng) > 180) throw new HttpError(400, 'location');
    location = { lat: Math.round(lat * 1e6) / 1e6, lng: Math.round(lng * 1e6) / 1e6 };
  }

  const when = body.when === 'later' ? 'later' : 'asap';
  const time = when === 'later' ? String(body.time || '') : '';
  if (when === 'later' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new HttpError(400, 'time');

  const enabled = ['cash', 'card', 'click', 'payme', 'uzum'].filter((m) => C.payments[m] && C.payments[m].enabled);
  const payment = enabled.includes(body.payment) ? body.payment : null;
  if (!payment) throw new HttpError(400, 'payment');

  const subtotal = items.reduce((s, it) => s + it.price * it.qty, 0);
  if (type === 'delivery' && subtotal < C.minOrder) throw new HttpError(400, 'min_order');
  const deliveryFee = type === 'pickup' ? 0 : (subtotal >= C.freeDeliveryFrom ? 0 : C.deliveryFee);

  // To‘lov holati. Demo rejimda (merchant ulanmagan) "to‘langan" deb belgilanadi, lekin pul yechilmagan.
  let pay = 'due';
  let demo = false;
  if (ONLINE.includes(payment)) {
    if (!isRealProvider(payment) && body.demoPaid === true) { pay = 'paid'; demo = true; }
    else pay = 'pending';
  }

  const now = Date.now();
  const order = {
    id: nextId(),
    token: crypto.randomBytes(12).toString('hex'),
    status: 'new', pay, demo,
    items, subtotal, deliveryFee, total: subtotal + deliveryFee,
    customer: { name, phone },
    type, address, landmark, location, when, time, payment,
    comment: clean(body.comment, 500),
    lang: ['uz', 'ru', 'en'].includes(body.lang) ? body.lang : 'uz',
    createdAt: now, updatedAt: now
  };
  orders.unshift(order);
  save();
  sendOrderToTelegram(order);
  return order;
}

function changeOrder(order, patch, who) {
  let changed = false;
  if (patch.status !== undefined) {
    const allowed = statusFlow(order.type).concat('cancelled');
    if (!allowed.includes(patch.status)) throw new HttpError(400, 'status');
    if (order.status !== patch.status) { order.status = patch.status; changed = true; }
  }
  if (patch.pay !== undefined) {
    if (patch.pay !== 'paid') throw new HttpError(400, 'pay');
    if (order.pay !== 'paid') { order.pay = 'paid'; order.demo = false; changed = true; }
  }
  if (changed) {
    order.updatedAt = Date.now();
    order.lastBy = who || '';
    save();
    updateTelegramMessage(order);
  }
  return order;
}

/* =========================================================
   Telegram
   ========================================================= */
const TGS = {
  uz: {
    order: 'Buyurtma', delivery: 'Yetkazib berish', pickup: 'Olib ketish', landmark: 'Mo‘ljal',
    asap: 'Imkon qadar tez', at: 'Soat {time} ga', comment: 'Izoh', total: 'Jami', status: 'Holat',
    paid: 'to‘langan', paidDemo: 'to‘langan (DEMO: pul yechilmagan)', pending: 'to‘lov tasdig‘i kutilmoqda',
    due: 'qabul qilishda to‘lanadi', markPaid: '💰 To‘landi', cancel: '✖️ Bekor qilish', by: '{name} o‘zgartirdi',
    chatId: 'Bu chatning ID raqami: {id}\n\nUni Render’dagi Environment bo‘limiga (yoki kompyuterdagi .env fayliga) shunday yozing:\nTELEGRAM_CHAT_ID={id}\n\nSaqlang, server o‘zi qayta ishga tushadi.',
    done: 'Holat: {status}', notAllowed: 'Bu chatdan boshqarish mumkin emas', notFound: 'Buyurtma serverda topilmadi (server yangilangan bo‘lishi mumkin)', admin: 'Admin panel',
    onMap: 'Xaritada', yandex: '🗺 Yandex xarita', google: '🧭 Google Maps',
    noPin: '⚠️ Xaritada belgilanmagan: mijozga qo‘ng‘iroq qilib aniqlang'
  },
  ru: {
    order: 'Заказ', delivery: 'Доставка', pickup: 'Самовывоз', landmark: 'Ориентир',
    asap: 'Как можно скорее', at: 'К {time}', comment: 'Комментарий', total: 'Итого', status: 'Статус',
    paid: 'оплачен', paidDemo: 'оплачен (ДЕМО: деньги не списаны)', pending: 'ждём подтверждения оплаты',
    due: 'оплата при получении', markPaid: '💰 Оплачен', cancel: '✖️ Отменить', by: 'изменил(а) {name}',
    chatId: 'ID этого чата: {id}\n\nДобавьте в раздел Environment на Render (или в файл .env на компьютере):\nTELEGRAM_CHAT_ID={id}\n\nСохраните, сервер перезапустится сам.',
    done: 'Статус: {status}', notAllowed: 'Из этого чата управлять нельзя', notFound: 'Заказ не найден на сервере (возможно, сервер обновлялся)', admin: 'Панель заказов',
    onMap: 'На карте', yandex: '🗺 Яндекс Карты', google: '🧭 Google Maps',
    noPin: '⚠️ Точка на карте не отмечена: уточните у клиента по телефону'
  },
  en: {
    order: 'Order', delivery: 'Delivery', pickup: 'Pickup', landmark: 'Landmark',
    asap: 'As soon as possible', at: 'At {time}', comment: 'Note', total: 'Total', status: 'Status',
    paid: 'paid', paidDemo: 'paid (DEMO: no money charged)', pending: 'awaiting payment confirmation',
    due: 'pay on receipt', markPaid: '💰 Paid', cancel: '✖️ Cancel', by: 'changed by {name}',
    chatId: 'This chat ID is {id}\n\nAdd it in the Environment section on Render (or to the .env file on your computer):\nTELEGRAM_CHAT_ID={id}\n\nSave it and the server restarts by itself.',
    done: 'Status: {status}', notAllowed: 'This chat can’t manage orders', notFound: 'Order not found on the server (it may have restarted)', admin: 'Orders panel',
    onMap: 'On the map', yandex: '🗺 Yandex Maps', google: '🧭 Google Maps',
    noPin: '⚠️ No map pin: call the customer to confirm the address'
  }
};
const S = () => TGS[TG.lang];
const escHtml = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const STATUS_ICON = { new: '🆕', cooking: '👨‍🍳', onway: '🛵', ready: '📦', done: '✅', cancelled: '✖️' };

function fmtDateTime(ts) {
  try {
    return new Intl.DateTimeFormat('ru-RU', { timeZone: TIMEZONE, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(new Date(ts));
  } catch { return new Date(ts).toISOString(); }
}

function orderText(o) {
  const s = S();
  const L = TG.lang;
  const payText = o.pay === 'paid' ? (o.demo ? s.paidDemo : s.paid) : o.pay === 'pending' ? s.pending : s.due;
  const lines = [
    `${STATUS_ICON[o.status] || '🆕'} <b>${s.order} #${o.id}</b>  ·  ${o.type === 'pickup' ? '🛍 ' + s.pickup : '🛵 ' + s.delivery}`,
    '',
    `👤 ${escHtml(o.customer.name)}`,
    `📞 ${escHtml(o.customer.phone)}`
  ];
  if (o.type === 'delivery') {
    lines.push(`📍 ${escHtml(o.address)}`);
    if (o.landmark) lines.push(`🧭 ${s.landmark}: ${escHtml(o.landmark)}`);
    const ml = mapLinks(o.location);
    if (ml) lines.push(`🗺 ${s.onMap}: <a href="${escHtml(ml.yandex)}">Yandex</a> · <a href="${escHtml(ml.google)}">Google</a>`);
    else lines.push(s.noPin);
  }
  lines.push(`⏰ ${o.when === 'later' ? s.at.replace('{time}', o.time) : s.asap}`);
  if (o.comment) lines.push(`💬 ${s.comment}: ${escHtml(o.comment)}`);
  lines.push('');
  for (const it of o.items) lines.push(`${it.qty} × ${escHtml(itemName(it.id))} — ${money(it.price * it.qty)}`);
  if (o.deliveryFee) lines.push(`${s.delivery} — ${money(o.deliveryFee)}`);
  lines.push(`<b>${s.total}: ${money(o.total)}</b>`);
  lines.push(`💳 ${escHtml(t('pay.' + o.payment, null, L))}: ${payText}`);
  lines.push('');
  lines.push(`<b>${s.status}: ${escHtml(statusLabel(o.status, o.type))}</b>`);
  const meta = [fmtDateTime(o.createdAt)];
  if (o.lastBy) meta.push(s.by.replace('{name}', o.lastBy));
  lines.push(`<i>${escHtml(meta.join(' · '))}</i>`);
  return lines.join('\n');
}

function mapLinks(loc) {
  if (!loc || !Number.isFinite(loc.lat) || !Number.isFinite(loc.lng)) return null;
  return {
    yandex: `https://yandex.uz/maps/?pt=${loc.lng},${loc.lat}&z=17&l=map`,
    google: `https://www.google.com/maps/search/?api=1&query=${loc.lat},${loc.lng}`
  };
}

function orderKeyboard(o) {
  if (o.status === 'done' || o.status === 'cancelled') return { inline_keyboard: [] };
  const flow = statusFlow(o.type);
  const next = flow.slice(flow.indexOf(o.status) + 1);
  const rows = [];
  // Kuryer uchun: manzilni bir bosishda xaritada ochish
  const ml = o.type === 'delivery' ? mapLinks(o.location) : null;
  if (ml) rows.push([{ text: S().yandex, url: ml.yandex }, { text: S().google, url: ml.google }]);
  rows.push(...next.map((st) => [{ text: `${STATUS_ICON[st]} ${statusLabel(st, o.type)}`, callback_data: `st:${o.id}:${st}` }]));
  const last = [];
  if (o.pay !== 'paid') last.push({ text: S().markPaid, callback_data: `pay:${o.id}` });
  last.push({ text: S().cancel, callback_data: `st:${o.id}:cancelled` });
  rows.push(last);
  return { inline_keyboard: rows };
}

async function tg(method, payload, timeoutMs = 15000) {
  const res = await fetch(`${TG.api}/bot${TG.token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {}),
    signal: AbortSignal.timeout(timeoutMs)
  });
  const data = await res.json().catch(() => ({}));
  if (!data.ok) {
    const err = new Error(`Telegram ${method}: ${data.description || res.status}`);
    err.code = data.error_code || res.status;
    throw err;
  }
  return data.result;
}

const sending = new Set();
async function sendOrderToTelegram(order) {
  if (!tgReady() || order.tg || sending.has(order.id)) return;
  sending.add(order.id);
  try {
    const msg = await tg('sendMessage', {
      chat_id: TG.chatId,
      text: orderText(order),
      parse_mode: 'HTML',
      reply_markup: orderKeyboard(order),
      link_preview_options: { is_disabled: true }
    });
    order.tg = { chatId: msg.chat.id, messageId: msg.message_id };
    save();
  } catch (e) {
    console.error(`#${order.id} Telegramga yuborilmadi (1 daqiqadan so‘ng qayta urinadi):`, e.message);
  } finally {
    sending.delete(order.id);
  }
  if (order.tg) await sendVenueToTelegram(order);
}

/*
  Xaritadagi nuqtani buyurtma xabariga javob qilib yuborish.
  Telegram uni xarita sifatida ko‘rsatadi: kuryer bosib, yo‘nalish oladi.
*/
const sendingVenue = new Set();
async function sendVenueToTelegram(order) {
  if (!tgReady() || !order.tg || !order.location || order.tgVenue || sendingVenue.has(order.id)) return;
  sendingVenue.add(order.id);
  try {
    const place = [order.address, order.landmark].filter(Boolean).join(', ');
    const msg = await tg('sendVenue', {
      chat_id: order.tg.chatId,
      latitude: order.location.lat,
      longitude: order.location.lng,
      title: `${S().order} #${order.id} · ${order.customer.name}`.slice(0, 100),
      address: (place || order.customer.phone).slice(0, 200),
      reply_parameters: { message_id: order.tg.messageId, allow_sending_without_reply: true }
    });
    order.tgVenue = msg.message_id;
    save();
  } catch (e) {
    console.error(`#${order.id} xaritadagi nuqta Telegramga yuborilmadi (qayta urinadi):`, e.message);
  } finally {
    sendingVenue.delete(order.id);
  }
}

async function updateTelegramMessage(order) {
  if (!TG.token || !order.tg) return;
  try {
    await tg('editMessageText', {
      chat_id: order.tg.chatId,
      message_id: order.tg.messageId,
      text: orderText(order),
      parse_mode: 'HTML',
      reply_markup: orderKeyboard(order),
      link_preview_options: { is_disabled: true }
    });
  } catch (e) {
    if (!/not modified/i.test(e.message)) console.error(`#${order.id} Telegram xabarini yangilab bo‘lmadi:`, e.message);
  }
}

// Yuborilmay qolgan buyurtmalarni har daqiqada qayta yuborish (oxirgi 24 soat)
setInterval(() => {
  if (!tgReady()) return;
  const since = Date.now() - 24 * 3600 * 1000;
  orders.filter((o) => !o.tg && o.createdAt > since).forEach(sendOrderToTelegram);
  orders.filter((o) => o.tg && o.location && !o.tgVenue && o.createdAt > since).forEach(sendVenueToTelegram);
}, 60 * 1000).unref();

async function handleUpdate(u) {
  if (u.message && typeof u.message.text === 'string') {
    const chat = u.message.chat;
    if (/^\/(id|start)(@\w+)?$/i.test(u.message.text.trim())) {
      await tg('sendMessage', { chat_id: chat.id, text: S().chatId.replaceAll('{id}', chat.id) });
    }
    if (!TG.chatId) console.log(`Telegram: "${chat.title || chat.username || chat.first_name || ''}" chatidan xabar. Chat ID: ${chat.id}`);
    return;
  }

  const q = u.callback_query;
  if (!q) return;
  const answer = (text) => tg('answerCallbackQuery', { callback_query_id: q.id, text }).catch(() => {});
  const fromChat = q.message && q.message.chat ? String(q.message.chat.id) : '';
  if (!TG.chatId || fromChat !== String(TG.chatId)) return answer(S().notAllowed);

  const m = /^(st|pay):(\d+)(?::(\w+))?$/.exec(q.data || '');
  const order = m && findOrder(Number(m[2]));
  if (!order) return answer(S().notFound);

  const who = [q.from && q.from.first_name, q.from && q.from.last_name].filter(Boolean).join(' ') ||
    (q.from && q.from.username) || '';
  try {
    changeOrder(order, m[1] === 'pay' ? { pay: 'paid' } : { status: m[3] }, who);
    await answer(S().done.replace('{status}', statusLabel(order.status, order.type)));
  } catch {
    await answer(S().notFound);
  }
}

// Webhook rejimi: Telegram yangiliklarni o‘zi serverga yuboradi
async function startWebhook() {
  try {
    const me = await tg('getMe');
    console.log(`Telegram bot: @${me.username}`);
    await tg('setWebhook', {
      url: PUBLIC_URL + hookPath(),
      secret_token: hookHeader(),
      allowed_updates: ['message', 'callback_query'],
      drop_pending_updates: false
    });
    console.log('Telegram: webhook rejimi yoqildi.');
  } catch (e) {
    if (e.code === 401 || e.code === 404) {
      console.error('Telegram: token noto‘g‘ri. TELEGRAM_BOT_TOKEN ni tekshiring.');
      return;
    }
    console.error('Telegram webhookni o‘rnatib bo‘lmadi, 30 soniyadan so‘ng qayta urinadi:', e.message);
    setTimeout(startWebhook, 30000).unref();
  }
}

async function handleWebhook(req, res) {
  const given = Buffer.from(String(req.headers['x-telegram-bot-api-secret-token'] || ''));
  const real = Buffer.from(hookHeader());
  if (given.length !== real.length || !crypto.timingSafeEqual(given, real)) throw new HttpError(401, 'bad_secret');
  const update = await readJson(req, 256 * 1024);
  sendJson(res, 200, { ok: true });
  handleUpdate(update).catch((e) => console.error('Telegram xabarini qayta ishlashda xato:', e.message));
}

function startTelegram() {
  if (!TG.token) return;
  if (TG_MODE === 'webhook') startWebhook();
  else pollTelegram();
}

async function pollTelegram() {
  if (!TG.token) return;
  let offset = 0;
  try {
    const me = await tg('getMe');
    console.log(`Telegram bot: @${me.username}`);
    await tg('deleteWebhook', { drop_pending_updates: false });
  } catch (e) {
    if (e.code === 401 || e.code === 404) {
      console.error('Telegram: token noto‘g‘ri. .env dagi TELEGRAM_BOT_TOKEN ni tekshiring.');
      return;
    }
    console.error('Telegram bilan aloqa yo‘q:', e.message);
  }
  for (;;) {
    try {
      const updates = await tg('getUpdates', { offset, timeout: 50, allowed_updates: ['message', 'callback_query'] }, 65000);
      for (const u of updates) {
        offset = u.update_id + 1;
        await handleUpdate(u).catch((e) => console.error('Telegram xabarini qayta ishlashda xato:', e.message));
      }
    } catch (e) {
      if (e.code === 409) console.error('Telegram: bu bot boshqa joyda ham ishga tushirilgan. Faqat bitta server qoldiring.');
      else if (e.code === 401) { console.error('Telegram: token noto‘g‘ri.'); return; }
      else console.error('Telegram bilan aloqa uzildi, 5 soniyadan so‘ng qayta urinadi:', e.message);
      await new Promise((r) => setTimeout(r, 5000));
    }
  }
}

/* =========================================================
   HTTP
   ========================================================= */
const BASE_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'X-Frame-Options': 'SAMEORIGIN'
};
function sendJson(res, status, data) {
  res.writeHead(status, Object.assign({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, BASE_HEADERS));
  res.end(JSON.stringify(data));
}
function readJson(req, limit = 32 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) { reject(new HttpError(413, 'too_large')); req.destroy(); return; }
      chunks.push(c);
    });
    req.on('end', () => {
      try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); } catch { reject(new HttpError(400, 'bad_json')); }
    });
    req.on('error', reject);
  });
}

// Oddiy cheklov: bitta manzildan 10 daqiqada ko‘pi bilan N ta so‘rov
function limiter(max, windowMs) {
  const hits = new Map();
  return (key) => {
    const now = Date.now();
    const list = (hits.get(key) || []).filter((ts) => now - ts < windowMs);
    if (list.length >= max) { hits.set(key, list); return false; }
    list.push(now);
    hits.set(key, list);
    return true;
  };
}
const orderLimit = limiter(10, 10 * 60 * 1000);
const loginLimit = limiter(30, 10 * 60 * 1000);
const clientIp = (req) => (process.env.TRUST_PROXY === '1' && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || '';

function checkAdmin(req) {
  if (!ADMIN_PASSWORD) throw new HttpError(503, 'admin_not_configured');
  const given = String(req.headers['x-admin-password'] || '');
  const a = crypto.createHash('sha256').update(given).digest();
  const b = crypto.createHash('sha256').update(ADMIN_PASSWORD).digest();
  if (!crypto.timingSafeEqual(a, b)) {
    if (!loginLimit(clientIp(req))) throw new HttpError(429, 'rate_limited');
    throw new HttpError(401, 'wrong_password');
  }
}

async function handleApi(req, res, url) {
  const p = url.pathname;
  const method = req.method;

  if (TG_MODE === 'webhook' && TG.token && method === 'POST' && p === hookPath()) {
    return handleWebhook(req, res);
  }

  if (p === '/api/health' && method === 'GET') {
    return sendJson(res, 200, { ok: true, telegram: tgReady() });
  }

  if (p === '/api/orders' && method === 'POST') {
    if (!orderLimit(clientIp(req))) throw new HttpError(429, 'rate_limited');
    const order = createOrder(await readJson(req));
    console.log(`Yangi buyurtma #${order.id}: ${money(order.total, 'uz')}, ${order.payment}`);
    return sendJson(res, 201, publicOrder(order));
  }

  let m = /^\/api\/orders\/(\d+)$/.exec(p);
  if (m && method === 'GET') {
    const order = findOrder(Number(m[1]));
    const given = Buffer.from(String(url.searchParams.get('token') || ''));
    const real = order ? Buffer.from(order.token) : Buffer.alloc(0);
    const ok = order && given.length === real.length && crypto.timingSafeEqual(given, real);
    if (!ok) throw new HttpError(404, 'not_found');
    return sendJson(res, 200, publicOrder(order));
  }

  if (p === '/api/admin/orders' && method === 'GET') {
    checkAdmin(req);
    return sendJson(res, 200, { orders: orders.map(adminOrder), telegram: tgReady() });
  }

  m = /^\/api\/admin\/orders\/(\d+)$/.exec(p);
  if (m && method === 'PATCH') {
    checkAdmin(req);
    const order = findOrder(Number(m[1]));
    if (!order) throw new HttpError(404, 'not_found');
    const body = await readJson(req);
    changeOrder(order, { status: body.status, pay: body.pay }, S().admin);
    return sendJson(res, 200, adminOrder(order));
  }

  throw new HttpError(404, 'not_found');
}

// Faqat sayt fayllari ochiq. .env, data/, server.js tashqariga berilmaydi.
const PUBLIC = [/^\/(index|admin)\.html$/, /^\/(css|js|img)\/[\w.-]+(\/[\w.-]+)*$/, /^\/favicon\.ico$/];
const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2'
};
function serveStatic(req, res, pathname) {
  let p;
  try { p = decodeURIComponent(pathname); } catch { return sendJson(res, 400, { error: 'bad_path' }); }
  if (p === '/') p = '/index.html';
  if (p.includes('..') || !PUBLIC.some((r) => r.test(p))) return sendJson(res, 404, { error: 'not_found' });
  const file = path.join(ROOT, p);
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) return sendJson(res, 404, { error: 'not_found' });
    res.writeHead(200, Object.assign({
      'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Content-Length': st.size,
      'Cache-Control': 'no-cache'
    }, BASE_HEADERS));
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url);
    if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { error: 'method' });
    return serveStatic(req, res, url.pathname);
  } catch (e) {
    if (e instanceof HttpError) return sendJson(res, e.status, { error: e.code });
    console.error(e);
    return sendJson(res, 500, { error: 'server' });
  }
});

server.listen(PORT, HOST, () => {
  const shown = HOST === '0.0.0.0' || HOST === '127.0.0.1' ? 'localhost' : HOST;
  console.log(`\nQarsildoq ishga tushdi:  http://${shown}:${PORT}`);
  console.log(`Admin panel:            http://${shown}:${PORT}/admin.html`);
  if (!ADMIN_PASSWORD) console.log('Diqqat: ADMIN_PASSWORD yo‘q, admin panel ochilmaydi. .env fayliga yozing.');
  if (!TG.token) console.log('Telegram: ulanmagan (.env da TELEGRAM_BOT_TOKEN yo‘q). Buyurtmalar faqat admin panelda ko‘rinadi.');
  else if (!TG.chatId) console.log('Telegram: chat ID yo‘q. Botni guruhga qo‘shing va guruhga /id deb yozing.');
  else console.log(`Telegram: buyurtmalar ${TG.chatId} chatiga yuboriladi.`);
  if (PUBLIC_URL) console.log(`Internetdagi manzil: ${PUBLIC_URL}`);
  console.log('');
  startTelegram();
});

/*
  Bepul Render 15 daqiqa so‘rov bo‘lmasa serverni uxlatadi.
  KEEP_AWAKE=1 bo‘lsa server har 10 daqiqada o‘z manziliga murojaat qilib, uyg‘oq turadi
  (oyiga 750 bepul soat bitta server uchun yetadi).
*/
if (process.env.KEEP_AWAKE === '1' && PUBLIC_URL) {
  setInterval(() => {
    fetch(PUBLIC_URL + '/api/health', { signal: AbortSignal.timeout(20000) }).catch(() => {});
  }, 10 * 60 * 1000).unref();
}
