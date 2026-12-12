/*
  Restoran uchun buyurtmalar paneli.
  - node server.js orqali ochilsa: buyurtmalar serverdan olinadi, parol bilan kiriladi.
  - fayl to‘g‘ridan-to‘g‘ri ochilsa: demo, shu brauzer xotirasidan o‘qiladi.
*/
(() => {
  'use strict';
  const { t, L, money, esc } = QD;
  const C = window.QD_CONFIG;
  const byId = Object.fromEntries(window.QD_MENU.items.map((i) => [i.id, i]));
  const $ = (s) => document.querySelector(s);
  const KEY_STORE = 'qd_admin_key';
  const mapLinks = (loc) => (window.QDMap && loc && Number.isFinite(loc.lat) && Number.isFinite(loc.lng) ? QDMap.links(loc) : null);

  const FILTERS = ['all', 'new', 'cooking', 'onway', 'done', 'cancelled'];
  const state = {
    mode: 'local',          // 'local' | 'server'
    telegram: false,
    key: sessionStorage.getItem(KEY_STORE) || '',
    authed: false,
    noPass: false,
    loginError: '',
    alert: '',
    orders: [],
    filter: 'all'
  };

  /* ---------- Ma’lumot manbai ---------- */
  async function api(method, url, body) {
    const r = await fetch(url, {
      method,
      cache: 'no-store',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Password': state.key },
      body: body ? JSON.stringify(body) : undefined
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const err = new Error(data.error || String(r.status));
      err.status = r.status;
      throw err;
    }
    return data;
  }

  function handleApiError(err) {
    if (err.status === 401) {
      state.key = '';
      state.authed = false;
      sessionStorage.removeItem(KEY_STORE);
      state.loginError = t('adm.loginErr');
    } else if (err.status === 503) {
      state.authed = false;
      state.noPass = true;
      state.alert = t('adm.noPass');
    } else if (err.status === 429) {
      state.loginError = t('adm.loginErr');
    } else {
      state.alert = t('adm.offline');
    }
  }

  async function load() {
    if (state.mode === 'local') {
      state.orders = QD.getOrders();
      state.authed = true;
      return;
    }
    if (!state.key) { state.authed = false; return; }
    try {
      const data = await api('GET', '/api/admin/orders');
      state.orders = data.orders;
      state.telegram = data.telegram;
      state.authed = true;
      state.alert = '';
      state.loginError = '';
    } catch (err) {
      handleApiError(err);
    }
  }

  async function update(id, patch) {
    if (state.mode === 'local') {
      QD.updateOrder(id, patch);
      return;
    }
    try { await api('PATCH', `/api/admin/orders/${id}`, patch); } catch (err) { handleApiError(err); }
  }

  async function refresh() {
    await load();
    render();
  }

  /* ---------- Ko‘rinish ---------- */
  const inFilter = (o, f) => f === 'all' || o.status === f || (f === 'onway' && o.status === 'ready');
  const filterLabel = (f) => f === 'all' ? t('adm.all') : f === 'onway' ? t('adm.fOnway') : t('status.' + f);
  const p2 = (x) => String(x).padStart(2, '0');
  function fmtTime(ts) {
    const d = new Date(ts);
    const hm = `${p2(d.getHours())}:${p2(d.getMinutes())}`;
    return new Date().toDateString() === d.toDateString() ? hm : `${p2(d.getDate())}.${p2(d.getMonth() + 1)} ${hm}`;
  }

  function render() {
    const server = state.mode === 'server';
    $('#admNote').textContent = t(server ? 'adm.noteServer' : 'adm.note');
    $('#admTg').hidden = !server || !state.authed;
    $('#admTg').textContent = t(state.telegram ? 'adm.tgOn' : 'adm.tgOff');
    $('#admTg').classList.toggle('is-off', !state.telegram);
    $('#logout').hidden = !server || !state.authed;
    $('#clearWrap').hidden = server;

    $('#admAlert').hidden = !state.alert;
    $('#admAlert').textContent = state.alert;

    const showLogin = server && !state.authed && !state.noPass;
    $('#login').hidden = !showLogin;
    $('#loginErr').hidden = !state.loginError;
    $('#loginErr').textContent = state.loginError;
    $('#board').hidden = !state.authed;
    if (!state.authed) { document.title = t('adm.title') + ' · ' + C.brand; return; }

    const orders = state.orders;
    const todayStr = new Date().toDateString();
    const today = orders.filter((o) => new Date(o.createdAt).toDateString() === todayStr && o.status !== 'cancelled');
    $('#stToday').textContent = today.length;
    $('#stRevenue').textContent = money(today.reduce((s, o) => s + o.total, 0));
    $('#stActive').textContent = orders.filter((o) => o.status !== 'done' && o.status !== 'cancelled').length;
    const fresh = orders.filter((o) => o.status === 'new').length;
    document.title = (fresh ? `(${fresh}) ` : '') + t('adm.title') + ' · ' + C.brand;

    $('#filters').innerHTML = FILTERS.map((f) => {
      const n = orders.filter((o) => inFilter(o, f)).length;
      return `<button type="button" data-filter="${f}" aria-pressed="${f === state.filter}">${esc(filterLabel(f))}<span class="count">${n}</span></button>`;
    }).join('');

    const list = orders.filter((o) => inFilter(o, state.filter));
    if (!orders.length) { $('#list').innerHTML = `<p class="adm-empty">${esc(t('adm.empty'))}</p>`; return; }
    if (!list.length) { $('#list').innerHTML = `<p class="adm-empty">${esc(t('adm.emptyFilter'))}</p>`; return; }
    $('#list').innerHTML = list.map(orderHtml).join('');
  }

  function orderHtml(o) {
    const flow = QD.statusFlow(o.type).concat('cancelled');
    const payChip = o.pay === 'paid'
      ? `<span class="chip chip--paid">${esc(t('adm.paid'))}${o.demo ? ' · ' + esc(t('adm.demo')) : ''}</span>`
      : o.pay === 'pending' ? `<span class="chip chip--pending">${esc(t('adm.pending'))}</span>`
      : `<span class="chip chip--due">${esc(t('adm.due'))}</span>`;
    const tgChip = state.mode === 'server' && state.telegram && o.tgSent === false
      ? `<span class="chip chip--due">${esc(t('adm.tgFail'))}</span>` : '';
    const when = o.when === 'later' && o.time ? t('adm.at', { time: o.time }) : t('adm.asap');
    const tel = String(o.customer.phone).replace(/[^\d+]/g, '');

    return `<article class="ord ord--${o.status}" aria-label="#${o.id}">
      <div>
        <div class="ord__top">
          <span class="ord__id">#${o.id}</span>
          <span class="ord__time">${fmtTime(o.createdAt)}</span>
          <span class="chip">${esc(t(o.type === 'pickup' ? 'adm.pickup' : 'adm.delivery'))}</span>
          ${payChip}${tgChip}
        </div>
        <div class="ord__name">${esc(o.customer.name)}</div>
        <p class="ord__line"><a href="tel:${esc(tel)}">${esc(o.customer.phone)}</a></p>
        ${o.type === 'delivery' ? `<p class="ord__line">${esc(o.address)}</p>` : ''}
        ${o.type === 'delivery' && mapLinks(o.location) ? `<p class="ord__line ord__map">${esc(t('adm.map'))}
          <a href="${esc(mapLinks(o.location).yandex)}" target="_blank" rel="noopener">Yandex</a>
          <a href="${esc(mapLinks(o.location).google)}" target="_blank" rel="noopener">Google</a></p>` : ''}
        ${o.landmark ? `<p class="ord__line">${esc(t('adm.landmark'))}: ${esc(o.landmark)}</p>` : ''}
        <p class="ord__line">${esc(when)}</p>
        ${o.comment ? `<p class="ord__line">${esc(t('adm.comment'))}: ${esc(o.comment)}</p>` : ''}
      </div>
      <ul class="ord__items">
        ${o.items.map((it) => `<li><span>${it.qty} × ${esc(byId[it.id] ? L(byId[it.id].name) : it.id)}</span><span>${money(it.price * it.qty)}</span></li>`).join('')}
        ${o.deliveryFee ? `<li><span>${esc(t('cart.delivery'))}</span><span>${money(o.deliveryFee)}</span></li>` : ''}
      </ul>
      <div class="ord__side">
        <div>
          <div class="ord__total">${money(o.total)}</div>
          <div class="ord__line">${esc(t('pay.' + o.payment))}</div>
        </div>
        <label>${esc(t('adm.status'))}
          <select data-status="${o.id}">
            ${flow.map((s) => `<option value="${s}"${s === o.status ? ' selected' : ''}>${esc(QD.statusLabel(s, o.type))}</option>`).join('')}
          </select>
        </label>
        ${o.pay !== 'paid' && o.status !== 'cancelled' ? `<button type="button" class="btn btn--quiet" data-paid="${o.id}">${esc(t('adm.markPaid'))}</button>` : ''}
      </div>
    </article>`;
  }

  /* ---------- Hodisalar ---------- */
  document.addEventListener('change', async (e) => {
    const sel = e.target.closest('[data-status]');
    if (!sel) return;
    const id = sel.dataset.status;
    await update(parseInt(id, 10), { status: sel.value });
    await refresh();
    const again = document.querySelector(`[data-status="${id}"]`);
    if (again) again.focus();
  });

  document.addEventListener('click', async (e) => {
    const f = e.target.closest('[data-filter]');
    if (f) {
      state.filter = f.dataset.filter;
      render();
      document.querySelector(`[data-filter="${state.filter}"]`).focus();
      return;
    }
    const paid = e.target.closest('[data-paid]');
    if (paid) { await update(parseInt(paid.dataset.paid, 10), { pay: 'paid' }); await refresh(); return; }
    if (e.target.closest('#clearAll') && state.mode === 'local') {
      if (window.confirm(t('adm.clearConfirm'))) { QD.saveOrders([]); await refresh(); }
      return;
    }
    if (e.target.closest('#logout')) {
      state.key = '';
      state.authed = false;
      state.orders = [];
      sessionStorage.removeItem(KEY_STORE);
      render();
      $('#admPass').focus();
    }
  });

  $('#login').addEventListener('submit', async (e) => {
    e.preventDefault();
    state.key = $('#admPass').value;
    state.loginError = '';
    await refresh();
    $('#admPass').value = '';
    if (state.authed) sessionStorage.setItem(KEY_STORE, state.key);
    else $('#admPass').focus();
  });

  // Demo rejimda: boshqa oynada berilgan buyurtmani darhol ko‘rsatish
  window.addEventListener('storage', (e) => {
    if (state.mode === 'local' && e.key === QD.KEYS.orders) refresh();
    if (e.key === QD.KEYS.lang && e.newValue) QD.setLang(e.newValue);
  });

  const busySelect = () => document.activeElement && document.activeElement.tagName === 'SELECT';

  /* ---------- Ishga tushirish ---------- */
  QD.initChrome();
  document.querySelectorAll('.logo__word').forEach((w) => { w.textContent = C.brand; });
  QD.onLang(render);

  QD.detectServer().then(async (info) => {
    state.mode = info.on ? 'server' : 'local';
    state.telegram = Boolean(info.telegram);
    await refresh();
    if (state.mode === 'server' && !state.authed && !$('#login').hidden) $('#admPass').focus();
    // Serverdan yangi buyurtmalarni har 5 soniyada, demo rejimda har daqiqada tekshirish
    setInterval(() => {
      if (busySelect() || (state.mode === 'server' && !state.authed)) return;
      refresh();
    }, state.mode === 'server' ? 5000 : 60000);
  });
})();
