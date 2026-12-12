/* Sayt va admin panel uchun umumiy yordamchilar: til, mavzu, narx formati, buyurtmalar. */

// GitHub Pages'dagi demo nusxadan haqiqiy (server bilan ishlaydigan) saytga o‘tkazish
(() => {
  const live = String((window.QD_CONFIG && window.QD_CONFIG.liveUrl) || '').replace(/\/+$/, '');
  if (!/^https:\/\//.test(live) || !/\.github\.io$/.test(location.hostname)) return;
  const page = /admin\.html$/.test(location.pathname) ? '/admin.html' : '/';
  location.replace(live + page + location.search + location.hash);
})();

window.QD = (() => {
  'use strict';
  const I18N = window.QD_I18N;
  const LANGS = ['uz', 'ru', 'en'];
  const KEYS = { lang: 'qd_lang', theme: 'qd_theme', orders: 'qd_orders', seq: 'qd_seq', active: 'qd_active' };

  const read = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
  const write = (k, v) => { try { localStorage.setItem(k, v); } catch { /* xotira yopiq */ } };

  let lang = read(KEYS.lang);
  if (!LANGS.includes(lang)) {
    const nav = (navigator.language || 'uz').slice(0, 2).toLowerCase();
    lang = nav === 'ru' ? 'ru' : 'uz';
  }

  function t(key, vars) {
    let s = (I18N[lang] && I18N[lang][key]) ?? I18N.uz[key] ?? key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
    return s;
  }
  const L = (obj) => (obj && (obj[lang] ?? obj.uz)) || '';

  function money(n) {
    const digits = Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, lang === 'en' ? ',' : ' ');
    return `${digits} ${t('currency')}`;
  }

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Til ---------- */
  const langListeners = [];
  function applyI18n(root = document) {
    root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    root.querySelectorAll('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    root.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    updateThemeBtn();
  }
  function setLang(l) {
    if (!LANGS.includes(l) || l === lang) return;
    lang = l;
    write(KEYS.lang, l);
    applyI18n();
    langListeners.forEach((f) => f(l));
  }

  /* ---------- Kun / tun rejimi ---------- */
  const theme = () => document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  function setTheme(th) {
    document.documentElement.dataset.theme = th;
    write(KEYS.theme, th);
    updateThemeBtn();
  }
  function updateThemeBtn() {
    const b = document.getElementById('themeToggle');
    if (!b) return;
    const dark = theme() === 'dark';
    const label = t(dark ? 'theme.toLight' : 'theme.toDark');
    b.setAttribute('aria-pressed', String(dark));
    b.setAttribute('aria-label', label);
    b.title = label;
  }

  /* ---------- Buyurtmalar (demo: localStorage) ---------- */
  function getOrders() {
    try { return JSON.parse(read(KEYS.orders)) || []; } catch { return []; }
  }
  function saveOrders(list) { write(KEYS.orders, JSON.stringify(list)); }
  function updateOrder(id, patch) {
    const list = getOrders();
    const o = list.find((x) => x.id === id);
    if (!o) return null;
    Object.assign(o, patch, { updatedAt: Date.now() });
    saveOrders(list);
    return o;
  }
  function takeId() {
    const next = (parseInt(read(KEYS.seq), 10) || 1000) + 1;
    write(KEYS.seq, String(next));
    return next;
  }
  const statusFlow = (type) => type === 'pickup' ? ['new', 'cooking', 'ready', 'done'] : ['new', 'cooking', 'onway', 'done'];
  function statusLabel(status, type) {
    if (status === 'done') return t(type === 'pickup' ? 'status.doneP' : 'status.done');
    return t('status.' + status);
  }

  /* ---------- Ikonkalar ---------- */
  const ICON = {
    plus: '<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    cash: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="2" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="2.6" stroke="currentColor" stroke-width="1.8"/></svg>',
    card: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2.5" stroke="currentColor" stroke-width="1.8"/><path d="M2.5 9.5h19M6 15h4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>'
  };
  const PMARK = { cash: ICON.cash, card: ICON.card, click: 'C', payme: 'P', uzum: 'U' };

  /* ---------- Server bormi? (node server.js orqali ochilganda) ---------- */
  let serverInfo = null;
  function detectServer() {
    if (!serverInfo) {
      serverInfo = (async () => {
        if (!/^https?:$/.test(location.protocol)) return { on: false };
        try {
          const r = await fetch('/api/health', { cache: 'no-store', signal: AbortSignal.timeout(2500) });
          if (!r.ok) return { on: false };
          const j = await r.json();
          return { on: j && j.ok === true, telegram: Boolean(j && j.telegram) };
        } catch { return { on: false }; }
      })();
    }
    return serverInfo;
  }

  function initChrome() {
    document.querySelectorAll('[data-lang]').forEach((b) => b.addEventListener('click', () => setLang(b.dataset.lang)));
    const tb = document.getElementById('themeToggle');
    if (tb) tb.addEventListener('click', () => setTheme(theme() === 'dark' ? 'light' : 'dark'));
    window.addEventListener('storage', (e) => {
      if (e.key === KEYS.theme && (e.newValue === 'dark' || e.newValue === 'light')) {
        document.documentElement.dataset.theme = e.newValue;
        updateThemeBtn();
      }
    });
    applyI18n();
  }

  return {
    KEYS, t, L, money, esc, read, write,
    getLang: () => lang, setLang, onLang: (f) => langListeners.push(f), applyI18n,
    getOrders, saveOrders, updateOrder, takeId, statusFlow, statusLabel,
    ICON, PMARK, initChrome, detectServer
  };
})();
