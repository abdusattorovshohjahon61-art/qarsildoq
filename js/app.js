/* Asosiy sayt: menyu, savat, buyurtma berish va to‘lov. */
(() => {
  'use strict';
  const { t, L, money, esc, ICON, PMARK } = QD;
  const C = window.QD_CONFIG;
  const MENU = window.QD_MENU;
  const byId = Object.fromEntries(MENU.items.map((i) => [i.id, i]));
  const ONLINE = ['click', 'payme', 'uzum'];
  const METHODS = ['cash', 'card', 'click', 'payme', 'uzum'].filter((m) => C.payments[m] && C.payments[m].enabled);
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CART_KEY = 'qd_cart';
  const CUSTOMER_KEY = 'qd_customer';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  const el = {
    topbar: $('.topbar'),
    menuBar: $('.menu__bar'),
    menuBody: $('#menuBody'),
    menuEmpty: $('#menuEmpty'),
    cats: $('#cats'),
    search: $('#search'),
    cartBtn: $('#cartOpen'),
    cartCount: $('#cartCount'),
    cartSum: $('#cartSum'),
    mbar: $('#mbar'),
    mbarCount: $('#mbarCount'),
    mbarSum: $('#mbarSum'),
    drawer: $('#drawer'),
    drawerPanel: $('.drawer__panel'),
    cartBody: $('#cartBody'),
    cartFoot: $('#cartFoot'),
    modal: $('#checkout'),
    coTitle: $('#coTitle'),
    coBody: $('#coBody'),
    orderBar: $('#orderBar'),
    toast: $('#toast')
  };
  el.coTitle.tabIndex = -1;

  /* =====================================================
     Savat
     ===================================================== */
  let cart = loadCart();

  function loadCart() {
    try {
      const c = JSON.parse(localStorage.getItem(CART_KEY)) || {};
      for (const k of Object.keys(c)) if (!byId[k] || !(c[k] > 0)) delete c[k];
      return c;
    } catch { return {}; }
  }
  const saveCart = () => QD.write(CART_KEY, JSON.stringify(cart));
  const cartCount = () => Object.values(cart).reduce((a, b) => a + b, 0);
  const subtotal = () => Object.entries(cart).reduce((s, [id, q]) => s + byId[id].price * q, 0);
  function deliveryFee(type, sub = subtotal()) {
    if (type === 'pickup') return 0;
    return sub >= C.freeDeliveryFrom ? 0 : C.deliveryFee;
  }
  function totals(type) {
    const sub = subtotal();
    const fee = deliveryFee(type, sub);
    return { sub, fee, total: sub + fee };
  }

  function setQty(id, q) {
    if (!byId[id]) return;
    if (q <= 0) delete cart[id];
    else cart[id] = Math.min(q, 99);
    saveCart();
    updateCtl(id);
    renderCartUI();
  }

  /* =====================================================
     Menyu
     ===================================================== */
  let query = '';
  let activeCat = null;

  const norm = (s) => String(s).toLowerCase().replace(/[‘’'ʻʼ`]/g, '').replace(/ё/g, 'е');
  function matches(item, q) {
    const hay = norm([...Object.values(item.name), ...Object.values(item.desc)].join(' '));
    return q.split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
  }

  function plateHtml(emoji, cls = '') {
    const arr = Array.isArray(emoji) ? emoji : [emoji];
    return `<div class="plate ${cls}" aria-hidden="true"><span class="plate__food${arr.length > 1 ? ' plate__food--multi' : ''}">${arr.map((e) => `<span>${e}</span>`).join('')}</span></div>`;
  }

  function ctlHtml(item) {
    const q = cart[item.id] || 0;
    const name = L(item.name);
    if (!q) {
      return `<button type="button" class="add" data-act="inc" data-id="${item.id}" aria-label="${esc(t('dish.addAria', { name }))}">${ICON.plus}<span>${esc(t('dish.add'))}</span></button>`;
    }
    return `<div class="stepper" role="group" aria-label="${esc(name)}">
      <button type="button" data-act="dec" data-id="${item.id}" aria-label="${esc(t('dish.dec'))}">−</button>
      <output aria-live="polite">${q}</output>
      <button type="button" data-act="inc" data-id="${item.id}" aria-label="${esc(t('dish.inc'))}">+</button>
    </div>`;
  }

  function dishHtml(i) {
    const tags = (i.tags || []).map((tg) => `<span class="tag tag--${tg}">${esc(t('tag.' + tg))}</span>`).join('');
    return `<article class="dish">
      ${tags ? `<div class="dish__tags">${tags}</div>` : ''}
      ${plateHtml(i.emoji, 'dish__plate')}
      <h3 class="dish__name">${esc(L(i.name))}</h3>
      <p class="dish__desc">${esc(L(i.desc))}</p>
      <div class="dish__foot">
        <span class="dish__price">${money(i.price)}</span>
        <div class="dish__ctl" data-ctl="${i.id}">${ctlHtml(i)}</div>
      </div>
    </article>`;
  }

  function renderMenu() {
    const q = norm(query.trim());
    const visible = [];
    el.menuBody.innerHTML = MENU.categories.map((cat) => {
      const items = MENU.items.filter((i) => i.cat === cat.id && (!q || matches(i, q)));
      if (!items.length) return '';
      visible.push(cat);
      return `<section class="cat-sec" id="cat-${cat.id}" data-cat="${cat.id}" aria-labelledby="h-${cat.id}">
        <h2 class="cat-sec__title" id="h-${cat.id}">${esc(L(cat.name))}</h2>
        <div class="grid">${items.map(dishHtml).join('')}</div>
      </section>`;
    }).join('');

    el.menuEmpty.hidden = visible.length > 0;
    if (!visible.length) el.menuEmpty.textContent = t('menu.empty', { q: query.trim() });

    el.cats.innerHTML = visible.map((c) => `<button type="button" data-cat-btn="${c.id}" aria-current="false">${esc(L(c.name))}</button>`).join('');
    const keep = visible.some((c) => c.id === activeCat) ? activeCat : (visible[0] && visible[0].id);
    activeCat = null;
    setActiveCat(keep, false);
  }

  function updateCtl(id) {
    const box = el.menuBody.querySelector(`[data-ctl="${id}"]`);
    if (!box) return;
    const focused = document.activeElement;
    const hadFocus = box.contains(focused);
    const act = hadFocus ? focused.dataset.act : null;
    box.innerHTML = ctlHtml(byId[id]);
    if (hadFocus) (box.querySelector(`[data-act="${act}"]`) || box.querySelector('[data-act="inc"]')).focus();
  }
  const syncCtls = () => $$('[data-ctl]', el.menuBody).forEach((b) => { b.innerHTML = ctlHtml(byId[b.dataset.ctl]); });

  function setActiveCat(id, scrollTabs = true) {
    if (!id || id === activeCat) return;
    activeCat = id;
    $$('[data-cat-btn]', el.cats).forEach((b) => {
      const on = b.dataset.catBtn === id;
      b.setAttribute('aria-current', on ? 'true' : 'false');
      if (on && scrollTabs) {
        const br = b.getBoundingClientRect();
        const cr = el.cats.getBoundingClientRect();
        const left = el.cats.scrollLeft + (br.left - cr.left) - (cr.width - br.width) / 2;
        el.cats.scrollTo({ left, behavior: reduceMotion ? 'auto' : 'smooth' });
      }
    });
  }

  function updateActiveFromScroll() {
    const secs = $$('.cat-sec', el.menuBody);
    if (!secs.length) return;
    const line = el.menuBar.getBoundingClientRect().bottom + 40;
    let cur = secs[0].dataset.cat;
    for (const s of secs) {
      if (s.getBoundingClientRect().top <= line) cur = s.dataset.cat;
      else break;
    }
    setActiveCat(cur);
  }
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; updateActiveFromScroll(); });
  }, { passive: true });

  el.search.addEventListener('input', () => {
    query = el.search.value;
    renderMenu();
  });

  /* =====================================================
     Savat paneli (chek)
     ===================================================== */
  function renderCartUI() {
    const n = cartCount();
    const sub = subtotal();
    el.cartCount.textContent = n;
    el.cartSum.hidden = !n;
    el.cartSum.textContent = n ? money(sub) : '';
    el.mbar.hidden = !n;
    document.body.classList.toggle('has-mbar', n > 0);
    el.mbarCount.textContent = t('cart.items', { n });
    el.mbarSum.textContent = money(sub + (n ? deliveryFee('delivery', sub) : 0));
    if (!el.drawer.hidden) renderDrawer();
    if (el.modal.open && co.view === 'form') updateSummary();
  }

  function fmtDate(d) {
    const p = (x) => String(x).padStart(2, '0');
    return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function renderDrawer(fresh = false) {
    const focused = document.activeElement;
    const fid = el.drawer.contains(focused) ? focused.dataset.id : null;
    const fact = fid ? focused.dataset.act : null;
    const ids = Object.keys(cart);

    if (!ids.length) {
      el.cartBody.innerHTML = `<div class="empty">
        ${plateHtml('🍽️', 'empty__plate')}
        <h3>${esc(t('cart.empty'))}</h3>
        <p>${esc(t('cart.emptyText'))}</p>
        <button type="button" class="btn btn--accent" data-close data-goto="#menu">${esc(t('cart.toMenu'))}</button>
      </div>`;
      el.cartFoot.hidden = true;
      el.cartFoot.innerHTML = '';
    } else {
      const { sub, fee, total } = totals('delivery');
      let note;
      if (sub < C.minOrder) note = `<p class="receipt__note is-warn">${esc(t('cart.minLeft', { min: money(C.minOrder), left: money(C.minOrder - sub) }))}</p>`;
      else if (fee > 0) note = `<p class="receipt__note">${esc(t('cart.freeLeft', { left: money(C.freeDeliveryFrom - sub) }))}</p>`;
      else note = `<p class="receipt__note">${esc(t('cart.freeOk'))}</p>`;

      const rows = ids.map((id) => {
        const i = byId[id];
        const q = cart[id];
        return `<li class="ri">
          <div class="ri__name">${esc(L(i.name))}</div>
          <div class="ri__row">
            <div class="stepper stepper--sm" role="group" aria-label="${esc(L(i.name))}">
              <button type="button" data-act="dec" data-id="${id}" aria-label="${esc(t('dish.dec'))}">−</button>
              <output>${q}</output>
              <button type="button" data-act="inc" data-id="${id}" aria-label="${esc(t('dish.inc'))}">+</button>
            </div>
            <span class="ri__unit">× ${money(i.price)}</span>
            <span class="ri__sum">${money(i.price * q)}</span>
          </div>
        </li>`;
      }).join('');

      el.cartBody.innerHTML = `<div class="receipt-wrap"><div class="receipt${fresh ? ' is-new' : ''}">
        <div class="receipt__head">
          <div class="receipt__brand">${esc(C.brand)}</div>
          <div class="receipt__meta">${esc(t('cart.receipt'))}</div>
          <div class="receipt__meta">${fmtDate(new Date())}</div>
        </div>
        <ul class="receipt__items">${rows}</ul>
        <div class="receipt__totals">
          <div class="rt"><span>${esc(t('cart.subtotal'))}</span><span>${money(sub)}</span></div>
          <div class="rt"><span>${esc(t('cart.delivery'))}</span><span>${fee ? money(fee) : esc(t('cart.free'))}</span></div>
          <div class="rt rt--total"><span>${esc(t('cart.total'))}</span><span>${money(total)}</span></div>
        </div>
        ${note}
      </div></div>`;
      el.cartFoot.hidden = false;
      el.cartFoot.innerHTML = `
        <button type="button" class="btn btn--accent btn--block btn--split" data-checkout><span>${esc(t('cart.checkout'))}</span><span>${money(total)}</span></button>
        <button type="button" class="link-btn" data-clear>${esc(t('cart.clear'))}</button>`;
    }

    if (fid) {
      const target = el.cartBody.querySelector(`[data-id="${fid}"][data-act="${fact}"]`) ||
        el.cartBody.querySelector('[data-act]') || el.drawer.querySelector('.drawer__head [data-close]');
      target.focus();
    }
  }

  let lastFocus = null;
  function openDrawer() {
    lastFocus = document.activeElement;
    el.drawer.hidden = false;
    document.body.classList.add('is-locked');
    renderDrawer(true);
    el.drawer.querySelector('.drawer__head [data-close]').focus();
  }
  function closeDrawer(restoreFocus = true) {
    if (el.drawer.hidden) return;
    el.drawer.hidden = true;
    if (!el.modal.open) document.body.classList.remove('is-locked');
    if (restoreFocus && lastFocus && document.contains(lastFocus)) lastFocus.focus();
  }

  el.drawer.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closeDrawer(); return; }
    if (e.key !== 'Tab') return;
    const f = $$('button:not([disabled]), a[href], input', el.drawerPanel).filter((x) => x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0];
    const last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === el.drawerPanel)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* =====================================================
     Buyurtma berish oynasi
     ===================================================== */
  function loadCustomer() {
    try { return JSON.parse(localStorage.getItem(CUSTOMER_KEY)) || {}; } catch { return {}; }
  }
  const co = {
    view: 'form',
    data: Object.assign({
      name: '', phone: '+998 ', type: 'delivery', address: '', landmark: '', location: null,
      when: 'asap', time: '', payment: METHODS[0] || 'cash', comment: ''
    }, loadCustomer()),
    draft: null,
    orderId: null,
    busy: false,
    error: ''
  };
  if (!METHODS.includes(co.data.payment)) co.data.payment = METHODS[0] || 'cash';

  function saveCustomer() {
    const { name, phone, address, landmark, location, type, payment } = co.data;
    QD.write(CUSTOMER_KEY, JSON.stringify({ name, phone, address, landmark, location, type, payment }));
  }

  /* ---------- Xaritada yetkazish nuqtasi ---------- */
  const MAPCFG = Object.assign({ center: [41.311151, 69.279737], zoom: 12, requirePin: true }, C.map);
  const validLoc = (l) => l && Number.isFinite(l.lat) && Number.isFinite(l.lng);
  if (!validLoc(co.data.location)) co.data.location = null;
  let mapInst = null;
  let mapState = 'idle'; // idle | loading | ready | failed

  function unmountMap() {
    if (mapInst) mapInst.destroy();
    mapInst = null;
    mapState = 'idle';
  }
  function mountMap() {
    const box = el.coBody.querySelector('#mapBox');
    if (!box || !window.QDMap) return;
    unmountMap();
    mapInst = QDMap.mount(box, {
      value: co.data.location,
      center: MAPCFG.center,
      zoom: MAPCFG.zoom,
      onChange: (loc) => {
        co.data.location = loc;
        clearFieldError('location');
        updateMapUI();
      },
      onState: (s) => { mapState = s; updateMapUI(); }
    });
  }
  function updateMapUI() {
    const box = el.coBody.querySelector('#mapBox');
    if (!box) return;
    const set = Boolean(co.data.location);
    const failed = mapState === 'failed';
    box.classList.toggle('is-set', set);
    box.classList.toggle('is-failed', failed);
    const msg = el.coBody.querySelector('#mapMsg');
    msg.hidden = mapState === 'ready';
    msg.textContent = t(failed ? 'co.mapFail' : 'co.mapLoading');
    el.coBody.querySelector('#mapHint').hidden = failed;
    el.coBody.querySelector('#mapLocate').hidden = mapState !== 'ready' || !('geolocation' in navigator);
    const status = el.coBody.querySelector('#mapStatus');
    status.textContent = failed ? '' : t(set ? 'co.mapSet' : 'co.mapNone');
    status.classList.toggle('is-set', set);
  }
  function clearFieldError(name) {
    const input = el.coBody.querySelector(`#f-${name}`);
    const p = el.coBody.querySelector(`#e-${name}`);
    if (input) input.removeAttribute('aria-invalid');
    if (p) p.hidden = true;
  }
  function showFieldError(name, msg) {
    const p = el.coBody.querySelector(`#e-${name}`);
    if (!p) return;
    p.textContent = msg;
    p.hidden = false;
  }
  const mapField = (d) => `
    <div class="field field--map">
      <span class="field__label" id="l-location">${esc(t('co.map'))}</span>
      <div class="map${d.location ? ' is-set' : ''}" id="mapBox">
        <div class="map__canvas" id="f-location" tabindex="-1" aria-labelledby="l-location" aria-describedby="mapHint e-location"></div>
        <span class="map__dot" aria-hidden="true"></span>
        <svg class="map__pin" viewBox="0 0 34 44" aria-hidden="true"><path d="M17 42.5S3.5 27.4 3.5 17a13.5 13.5 0 1 1 27 0c0 10.4-13.5 25.5-13.5 25.5z"/><circle cx="17" cy="17" r="5.5"/></svg>
        <p class="map__msg" id="mapMsg">${esc(t('co.mapLoading'))}</p>
      </div>
      <p class="map__hint" id="mapHint">${esc(t('co.mapHint'))}</p>
      <div class="map__bar">
        <span class="map__status" id="mapStatus" aria-live="polite"></span>
        <button type="button" class="btn btn--quiet map__locate" id="mapLocate" hidden>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.5"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/></svg>
          <span>${esc(t('co.locate'))}</span>
        </button>
      </div>
      <p class="err" id="e-location" hidden></p>
    </div>`;

  el.coBody.addEventListener('click', (e) => {
    const b = e.target.closest('#mapLocate');
    if (!b || !navigator.geolocation) return;
    const status = el.coBody.querySelector('#mapStatus');
    b.disabled = true;
    status.textContent = t('co.locating');
    clearFieldError('location');
    navigator.geolocation.getCurrentPosition((pos) => {
      b.disabled = false;
      if (mapInst) mapInst.goTo(pos.coords.latitude, pos.coords.longitude);
    }, (err) => {
      b.disabled = false;
      updateMapUI();
      showFieldError('location', t(err.code === 1 ? 'err.geoDenied' : 'err.geoFail'));
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
  });

  function phoneDigits(v) {
    let d = String(v).replace(/\D/g, '');
    if (d.startsWith('998')) d = d.slice(3);
    return d.slice(0, 9);
  }
  function formatPhone(v) {
    const d = phoneDigits(v);
    const parts = [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7, 9)].filter(Boolean);
    return '+998 ' + parts.join(' ');
  }

  const field = (name, label, control) =>
    `<div class="field"><label for="f-${name}">${esc(label)}</label>${control}<p class="err" id="e-${name}" hidden></p></div>`;
  const radio = (name, value, label, cur) =>
    `<input type="radio" id="r-${name}-${value}" name="${name}" value="${value}"${cur === value ? ' checked' : ''}><label for="r-${name}-${value}">${esc(label)}</label>`;
  const payOpt = (m, cur) =>
    `<div class="payopt"><input type="radio" id="p-${m}" name="payment" value="${m}"${cur === m ? ' checked' : ''}>
      <label for="p-${m}"><span class="pmark pmark--${m}" aria-hidden="true">${PMARK[m]}</span>
      <span><span class="pname">${esc(t('pay.' + m))}</span><span class="pdesc">${esc(t('pay.' + m + 'D'))}</span></span></label></div>`;

  function renderForm() {
    const d = co.data;
    el.coTitle.textContent = t('co.title');
    el.coBody.innerHTML = `<form id="coForm" novalidate>
      <fieldset>
        <legend>${esc(t('co.contact'))}</legend>
        <div class="row2">
          ${field('name', t('co.name'), `<input class="input" id="f-name" name="name" autocomplete="name" value="${esc(d.name)}" required>`)}
          ${field('phone', t('co.phone'), `<input class="input" id="f-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+998 90 123 45 67" value="${esc(d.phone)}" required>`)}
        </div>
      </fieldset>
      <fieldset>
        <legend>${esc(t('co.how'))}</legend>
        <div class="seg">${radio('type', 'delivery', t('co.delivery'), d.type)}${radio('type', 'pickup', t('co.pickup'), d.type)}</div>
        <div class="when-delivery"${d.type === 'pickup' ? ' hidden' : ''}>
          ${mapField(d)}
          ${field('address', t('co.address'), `<input class="input" id="f-address" name="address" autocomplete="street-address" placeholder="${esc(t('co.addressPh'))}" value="${esc(d.address)}">`)}
          ${field('landmark', t('co.landmark'), `<input class="input" id="f-landmark" name="landmark" placeholder="${esc(t('co.landmarkPh'))}" value="${esc(d.landmark)}">`)}
        </div>
        <p class="pickup-note"${d.type === 'pickup' ? '' : ' hidden'}>${esc(t('co.pickupAt', { address: L(C.address) }))}</p>
      </fieldset>
      <fieldset>
        <legend>${esc(t('co.when'))}</legend>
        <div class="seg">${radio('when', 'asap', t('co.asap'), d.when)}${radio('when', 'later', t('co.later'), d.when)}</div>
        <div class="when-later"${d.when === 'later' ? '' : ' hidden'}>
          ${field('time', t('co.time'), `<input class="input" id="f-time" name="time" type="time" value="${esc(d.time)}">`)}
        </div>
      </fieldset>
      <fieldset>
        <legend>${esc(t('co.payment'))}</legend>
        <div class="paygrid">${METHODS.map((m) => payOpt(m, d.payment)).join('')}</div>
      </fieldset>
      ${field('comment', t('co.comment'), `<textarea class="input" id="f-comment" name="comment" rows="2" placeholder="${esc(t('co.commentPh'))}">${esc(d.comment)}</textarea>`)}
      <div class="summary" id="coSummary"></div>
      ${serverOn === false ? `<p class="pay__demo">${esc(t('co.demo'))}</p>` : ''}
      <p class="err form-err" id="coErr" role="alert" hidden></p>
      <button class="btn btn--accent btn--block btn--split" type="submit" id="coSubmit"></button>
    </form>`;
    updateSummary();
    updateMapUI();
    if (d.type === 'delivery') mountMap();
  }

  function globalError() {
    const sub = subtotal();
    if (!sub) return t('err.empty');
    if (co.data.type === 'delivery' && sub < C.minOrder) {
      return t('err.min', { min: money(C.minOrder), left: money(C.minOrder - sub) });
    }
    return '';
  }

  function updateSummary() {
    const box = el.coBody.querySelector('#coSummary');
    if (!box) return;
    const d = co.data;
    const { sub, fee, total } = totals(d.type);
    box.innerHTML = `
      <div class="rt"><span>${esc(t('cart.subtotal'))}</span><span>${money(sub)}</span></div>
      <div class="rt"><span>${esc(t('cart.delivery'))}</span><span>${fee ? money(fee) : esc(t('cart.free'))}</span></div>
      <div class="rt rt--total"><span>${esc(t('cart.total'))}</span><span>${money(total)}</span></div>`;
    const online = ONLINE.includes(d.payment);
    el.coBody.querySelector('#coSubmit').innerHTML = `<span>${esc(t(online ? 'co.toPay' : 'co.submit'))}</span><span>${money(total)}</span>`;
    const errBox = el.coBody.querySelector('#coErr');
    const msg = globalError();
    errBox.textContent = msg;
    errBox.hidden = !msg;
  }

  function onFormInput(e) {
    const f = e.target;
    if (co.view !== 'form' || !f.name) return;
    if (f.type === 'radio' && !f.checked) return;
    if (f.name === 'phone' && e.type === 'input') f.value = formatPhone(f.value);
    co.data[f.name] = f.value;

    if (f.name === 'type') {
      el.coBody.querySelector('.when-delivery').hidden = f.value === 'pickup';
      el.coBody.querySelector('.pickup-note').hidden = f.value !== 'pickup';
      if (f.value === 'delivery' && !mapInst) mountMap();
    }
    if (f.name === 'when') el.coBody.querySelector('.when-later').hidden = f.value !== 'later';
    if (f.getAttribute('aria-invalid') === 'true') {
      f.removeAttribute('aria-invalid');
      const p = el.coBody.querySelector(`#e-${f.name}`);
      if (p) p.hidden = true;
    }
    updateSummary();
  }
  el.coBody.addEventListener('input', onFormInput);
  el.coBody.addEventListener('change', onFormInput);
  el.coBody.addEventListener('focusin', (e) => {
    if (e.target.id === 'f-phone' && !e.target.value) { e.target.value = '+998 '; co.data.phone = '+998 '; }
  });

  function validate() {
    const d = co.data;
    const errs = {};
    if (!d.name.trim()) errs.name = t('err.required');
    if (phoneDigits(d.phone).length !== 9) errs.phone = t('err.phone');
    // Xarita yuklanmasa (internet sekin, bloklangan) pin talab qilinmaydi: matnli manzil yetarli
    if (d.type === 'delivery' && MAPCFG.requirePin !== false && mapState !== 'failed' && !d.location) errs.location = t('err.location');
    if (d.type === 'delivery' && !d.address.trim()) errs.address = t('err.required');
    if (d.when === 'later' && !d.time) errs.time = t('err.time');
    ['name', 'phone', 'location', 'address', 'time'].forEach((k) => {
      const input = el.coBody.querySelector(`#f-${k}`);
      const p = el.coBody.querySelector(`#e-${k}`);
      if (!input || !p) return;
      if (errs[k]) {
        input.setAttribute('aria-invalid', 'true');
        input.setAttribute('aria-describedby', `e-${k}`);
        p.textContent = errs[k];
        p.hidden = false;
      } else {
        input.removeAttribute('aria-invalid');
        p.hidden = true;
      }
    });
    return errs;
  }

  function showFormError(msg) {
    const box = el.coBody.querySelector('#coErr');
    if (!box) return;
    box.innerHTML = msg;
    box.hidden = false;
    box.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
  }

  el.coBody.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (co.busy) return;
    const errs = validate();
    const first = Object.keys(errs)[0];
    if (first) {
      const bad = el.coBody.querySelector(`#f-${first}`);
      bad.focus({ preventScroll: true });
      bad.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' });
      return;
    }
    const gErr = globalError();
    if (gErr) { updateSummary(); el.coBody.querySelector('#coErr').scrollIntoView({ block: 'center' }); return; }

    saveCustomer();
    const draft = buildDraft();
    if (ONLINE.includes(draft.payment)) {
      co.draft = draft;
      co.error = '';
      setView('pay');
      return;
    }

    const btn = el.coBody.querySelector('#coSubmit');
    co.busy = true;
    btn.disabled = true;
    btn.classList.remove('btn--split');
    btn.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${esc(t('co.sending'))}</span>`;
    try {
      const order = await placeOrder(draft, 'due');
      co.busy = false;
      co.orderId = order.id;
      setView('done');
    } catch (err) {
      co.busy = false;
      btn.disabled = false;
      btn.classList.add('btn--split');
      updateSummary();
      showFormError(orderErrorText(err));
    }
  });

  function orderErrorText(err) {
    const phone = `<a href="tel:${esc(C.phoneHref)}">${esc(C.phone)}</a>`;
    if (err && err.code === 'min_order') {
      return esc(t('err.min', { min: money(C.minOrder), left: money(Math.max(0, C.minOrder - subtotal())) }));
    }
    if (err && err.code === 'rate_limited') return t('err.rate', { phone });
    return t('err.server', { phone });
  }

  function buildDraft() {
    const d = co.data;
    const { sub, fee, total } = totals(d.type);
    return {
      items: Object.entries(cart).map(([id, qty]) => ({ id, qty, price: byId[id].price })),
      subtotal: sub,
      deliveryFee: fee,
      total,
      customer: { name: d.name.trim(), phone: formatPhone(d.phone) },
      type: d.type,
      address: d.type === 'delivery' ? d.address.trim() : '',
      landmark: d.type === 'delivery' ? d.landmark.trim() : '',
      location: d.type === 'delivery' && d.location ? { lat: d.location.lat, lng: d.location.lng } : null,
      when: d.when,
      time: d.when === 'later' ? d.time : '',
      payment: d.payment,
      comment: d.comment.trim(),
      lang: QD.getLang()
    };
  }

  /*
    Buyurtmani joylashtirish.
    Server bor bo‘lsa (node server.js) — serverga yuboriladi, server uni Telegram guruhga jo‘natadi.
    Server yo‘q bo‘lsa (faylni to‘g‘ridan-to‘g‘ri ochganda) — demo: faqat shu brauzerda saqlanadi.
  */
  async function placeOrder(draft, pay) {
    const server = await QD.detectServer();
    let order;
    if (server.on) {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign({}, draft, { demoPaid: pay === 'paid' }))
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.id) {
        const err = new Error(data.error || 'server');
        err.code = data.error;
        throw err;
      }
      order = Object.assign({}, draft, data);
    } else {
      const now = Date.now();
      order = Object.assign({}, draft, { id: QD.takeId(), pay, status: 'new', createdAt: now, updatedAt: now });
    }
    const list = QD.getOrders();
    list.unshift(order);
    QD.saveOrders(list);
    QD.write(QD.KEYS.active, String(order.id));
    cart = {};
    saveCart();
    syncCtls();
    renderCartUI();
    renderOrderBar();
    startTracking();
    return order;
  }

  /* ---------- Server rejimida buyurtma holatini kuzatish ---------- */
  let trackTimer = null;
  let serverOn = null; // null: hali tekshirilmoqda, false: demo (masalan, GitHub Pages)
  async function startTracking() {
    const server = await QD.detectServer();
    if (!server.on || trackTimer) return;
    trackTimer = setInterval(pollActiveOrder, 8000);
    pollActiveOrder();
  }
  async function pollActiveOrder() {
    const id = parseInt(QD.read(QD.KEYS.active), 10);
    const local = id ? QD.getOrders().find((o) => o.id === id) : null;
    if (!local || !local.token || local.status === 'done' || local.status === 'cancelled') {
      clearInterval(trackTimer);
      trackTimer = null;
      return;
    }
    if (document.hidden) return;
    try {
      const r = await fetch(`/api/orders/${id}?token=${encodeURIComponent(local.token)}`, { cache: 'no-store' });
      if (!r.ok) return;
      const fresh = await r.json();
      if (fresh.status !== local.status || fresh.pay !== local.pay) {
        QD.updateOrder(id, { status: fresh.status, pay: fresh.pay, demo: fresh.demo });
        renderOrderBar();
        if (el.modal.open && co.view === 'done' && co.orderId === id) renderDone();
      }
    } catch { /* internet yo‘q — keyingi safar qayta urinadi */ }
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && trackTimer) pollActiveOrder(); });

  /* ---------- To‘lov ---------- */
  function isRealProvider(m) {
    const p = C.payments[m] || {};
    if (m === 'click') return Boolean(p.serviceId && p.merchantId);
    if (m === 'payme') return Boolean(p.merchantId);
    if (m === 'uzum') return Boolean(p.invoiceEndpoint);
    return false;
  }

  async function providerUrl(m, order) {
    const back = `${location.origin}${location.pathname}?order=${order.id}`;
    if (m === 'payme') {
      const p = C.payments.payme;
      // Payme summani tiyinda qabul qiladi
      return 'https://checkout.paycom.uz/' + btoa(`m=${p.merchantId};ac.order_id=${order.id};a=${order.total * 100};c=${back}`);
    }
    if (m === 'click') {
      const p = C.payments.click;
      const q = new URLSearchParams({
        service_id: p.serviceId, merchant_id: p.merchantId,
        amount: String(order.total), transaction_param: String(order.id), return_url: back
      });
      return 'https://my.click.uz/services/pay?' + q.toString();
    }
    if (m === 'uzum') {
      const res = await fetch(C.payments.uzum.invoiceEndpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: order.id, amount: order.total, returnUrl: back })
      });
      if (!res.ok) throw new Error('Uzum: ' + res.status);
      const data = await res.json();
      if (!data.redirectUrl) throw new Error('Uzum: redirectUrl yo‘q');
      return data.redirectUrl;
    }
    throw new Error('Noma’lum to‘lov usuli');
  }

  function renderPay() {
    const d = co.draft;
    const m = d.payment;
    const provider = t('pay.' + m);
    const real = isRealProvider(m);
    const busyText = real ? t('pay.redirect', { provider }) : t('pay.processing');
    el.coTitle.textContent = t('pay.title', { provider });
    el.coBody.innerHTML = `<div class="pay">
      <div class="pay__card">
        <span class="pmark pmark--${m} pmark--lg" aria-hidden="true">${PMARK[m]}</span>
        <div>
          <div class="pay__label">${esc(t('pay.amount'))}</div>
          <div class="pay__amount">${money(d.total)}</div>
          <div class="pay__for">${esc(C.brand)}</div>
        </div>
      </div>
      ${real ? '' : `<p class="pay__demo">${esc(t('pay.demo', { provider }))}</p>`}
      ${co.error ? `<p class="err form-err" role="alert">${co.error}</p>` : ''}
      <p class="sr-only" role="status">${co.busy ? esc(busyText) : ''}</p>
      <button type="button" class="btn btn--accent btn--block" data-pay-go${co.busy ? ' disabled' : ''}>
        ${co.busy ? `<span class="spinner" aria-hidden="true"></span><span>${esc(busyText)}</span>`
                  : `<span>${esc(real ? t('pay.goTo', { provider }) : t('pay.confirm'))}</span>`}
      </button>
      <button type="button" class="btn btn--quiet btn--block" data-pay-back${co.busy ? ' disabled' : ''}>${esc(t('pay.other'))}</button>
    </div>`;
  }

  async function startPayment() {
    if (co.busy || !co.draft) return;
    const d = co.draft;
    const m = d.payment;
    co.busy = true;
    co.error = '';
    renderPay();

    if (!isRealProvider(m)) {
      await wait(1400);
      try {
        const order = await placeOrder(d, 'paid');
        co.busy = false;
        co.draft = null;
        co.orderId = order.id;
        setView('done');
      } catch (err) {
        co.busy = false;
        co.error = orderErrorText(err);
        renderPay();
      }
      return;
    }

    let order;
    try {
      order = await placeOrder(d, 'pending');
    } catch (err) {
      co.busy = false;
      co.error = orderErrorText(err);
      renderPay();
      return;
    }
    try {
      location.href = await providerUrl(m, order);
    } catch (err) {
      // Buyurtma qabul qilingan, lekin to‘lov sahifasi ochilmadi: holat oynasini ko‘rsatamiz
      console.error(err);
      co.busy = false;
      co.draft = null;
      co.orderId = order.id;
      setView('done');
      toast(t('pay.error', { provider: t('pay.' + m) }));
    }
  }

  /* ---------- Buyurtma holati ---------- */
  function renderDone() {
    const o = QD.getOrders().find((x) => x.id === co.orderId);
    if (!o) { closeModal(); return; }
    const flow = QD.statusFlow(o.type);
    const idx = flow.indexOf(o.status);
    const cancelled = o.status === 'cancelled';
    const finished = o.status === 'done';
    const method = t('pay.' + o.payment);
    const payLine = o.pay === 'paid' ? t('done.paid', { method })
      : o.pay === 'pending' ? t('done.pending', { method })
      : t('done.due', { method });
    const phoneLink = `<a href="tel:${esc(C.phoneHref)}">${esc(C.phone)}</a>`;
    const eta = o.type === 'pickup'
      ? t('done.etaPickup', { min: C.pickupMinutes })
      : t('done.eta', { min: C.etaMinutes });

    el.coTitle.textContent = t('done.title');
    el.coBody.innerHTML = `<div class="done">
      <div class="done__head">
        ${plateHtml(o.type === 'pickup' ? '🛍️' : '🛵', 'done__plate')}
        <div>
          <div class="done__label">${esc(t('done.number'))}</div>
          <div class="done__num">#${o.id}</div>
          ${!cancelled && !finished ? `<p class="done__eta">${esc(eta)}</p>` : ''}
        </div>
      </div>
      ${cancelled
        ? `<p class="done__cancel">${t('done.cancelled', { phone: phoneLink })}</p>`
        : `<ol class="track">${flow.map((s, k) => {
            const isDone = finished || k < idx;
            const cls = isDone ? 'is-done' : k === idx ? 'is-current' : '';
            return `<li class="${cls}"${k === idx && !finished ? ' aria-current="step"' : ''}>
              <span class="dot" aria-hidden="true">${isDone ? '✓' : k + 1}</span>
              <span>${esc(QD.statusLabel(s, o.type))}</span></li>`;
          }).join('')}</ol>`}
      <div class="summary">
        ${o.items.map((it) => `<div class="rt"><span>${it.qty} × ${esc(byId[it.id] ? L(byId[it.id].name) : it.id)}</span><span>${money(it.price * it.qty)}</span></div>`).join('')}
        ${o.deliveryFee ? `<div class="rt"><span>${esc(t('cart.delivery'))}</span><span>${money(o.deliveryFee)}</span></div>` : ''}
        <div class="rt rt--total"><span>${esc(t('cart.total'))}</span><span>${money(o.total)}</span></div>
        <div class="rt"><span>${esc(payLine)}</span></div>
      </div>
      ${!o.token ? `<p class="pay__demo done__demo">${esc(t('done.demo'))}</p>` : ''}
      ${!cancelled && !finished && o.token ? `<p class="done__note">${esc(t('done.live'))}</p>` : ''}
      <button type="button" class="btn btn--accent btn--block" data-modal-close>${esc(t('done.close'))}</button>
      ${cancelled ? '' : `<p class="done__call">${t('done.call', { phone: phoneLink })}</p>`}
    </div>`;
  }

  function renderModal() {
    unmountMap();
    if (co.view === 'pay' && co.draft) renderPay();
    else if (co.view === 'done') renderDone();
    else { co.view = 'form'; renderForm(); }
  }
  function setView(view) {
    co.view = view;
    renderModal();
    el.modal.scrollTop = 0;
    el.coTitle.focus();
  }
  function openModal(view, orderId) {
    if (orderId) co.orderId = orderId;
    co.error = '';
    if (!el.modal.open) el.modal.showModal();
    document.body.classList.add('is-locked');
    setView(view);
  }
  function closeModal() { if (el.modal.open) el.modal.close(); }

  el.modal.addEventListener('close', () => {
    unmountMap();
    if (el.drawer.hidden) document.body.classList.remove('is-locked');
    if (co.view === 'pay' && !co.busy) co.view = 'form';
  });
  el.modal.addEventListener('cancel', (e) => { if (co.busy) e.preventDefault(); });
  el.modal.addEventListener('click', (e) => { if (e.target === el.modal && !co.busy) closeModal(); });

  /* ---------- Faol buyurtma qatori ---------- */
  function renderOrderBar() {
    const id = parseInt(QD.read(QD.KEYS.active), 10);
    const o = id ? QD.getOrders().find((x) => x.id === id) : null;
    if (!o || o.status === 'done' || o.status === 'cancelled') {
      el.orderBar.hidden = true;
      el.orderBar.innerHTML = '';
      return;
    }
    el.orderBar.hidden = false;
    el.orderBar.innerHTML = `<div class="wrap orderbar__in">
      <span class="orderbar__dot" aria-hidden="true"></span>
      <span>${esc(t('bar.active', { id: o.id }))}: <b>${esc(QD.statusLabel(o.status, o.type))}</b></span>
      <button type="button" data-track="${o.id}">${esc(t('bar.track'))}</button>
    </div>`;
  }

  /* =====================================================
     Umumiy hodisalar
     ===================================================== */
  let toastTimer;
  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('is-on'), 2200);
  }
  function bumpCart() {
    el.cartBtn.classList.remove('is-bump');
    void el.cartBtn.offsetWidth;
    el.cartBtn.classList.add('is-bump');
  }

  document.addEventListener('click', (e) => {
    const target = e.target;
    const act = target.closest('[data-act]');
    if (act) {
      const id = act.dataset.id;
      const q = cart[id] || 0;
      if (act.dataset.act === 'inc') {
        setQty(id, q + 1);
        if (!q && !el.drawer.contains(act)) {
          toast(t('toast.added', { name: L(byId[id].name) }));
          bumpCart();
        }
      } else {
        setQty(id, q - 1);
      }
      return;
    }
    if (target.closest('#cartOpen') || target.closest('#mbar')) { openDrawer(); return; }

    const closer = target.closest('[data-close]');
    if (closer) {
      const goto = closer.dataset.goto;
      closeDrawer(!goto);
      if (goto) document.querySelector(goto).scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
      return;
    }
    if (target.closest('[data-checkout]')) { closeDrawer(false); openModal('form'); return; }
    if (target.closest('[data-clear]')) {
      cart = {};
      saveCart();
      syncCtls();
      renderCartUI();
      return;
    }
    const track = target.closest('[data-track]');
    if (track) { openModal('done', parseInt(track.dataset.track, 10)); return; }
    if (target.closest('#coClose') || target.closest('[data-modal-close]')) { if (!co.busy) closeModal(); return; }
    if (target.closest('[data-pay-go]')) { startPayment(); return; }
    if (target.closest('[data-pay-back]')) { co.error = ''; setView('form'); return; }

    const catBtn = target.closest('[data-cat-btn]');
    if (catBtn) {
      const sec = document.getElementById('cat-' + catBtn.dataset.catBtn);
      if (sec) sec.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      setActiveCat(catBtn.dataset.catBtn);
    }
  });

  // Boshqa oynadagi o‘zgarishlar (masalan, admin panel holatni yangilaganda)
  window.addEventListener('storage', (e) => {
    if (e.key === QD.KEYS.orders || e.key === QD.KEYS.active) {
      renderOrderBar();
      if (el.modal.open && co.view === 'done') renderDone();
    }
    if (e.key === CART_KEY) {
      cart = loadCart();
      syncCtls();
      renderCartUI();
    }
    if (e.key === QD.KEYS.lang && e.newValue) QD.setLang(e.newValue);
  });

  // Sarlavha va menyu paneli balandligini CSS ga berish (yopishqoq panel uchun)
  const setHeights = () => {
    const root = document.documentElement.style;
    root.setProperty('--header-h', el.topbar.offsetHeight + 'px');
    root.setProperty('--menubar-h', el.menuBar.offsetHeight + 'px');
  };
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver(setHeights);
    ro.observe(el.topbar);
    ro.observe(el.menuBar);
  }
  window.addEventListener('resize', setHeights);

  /* ---------- Statik matnlar ---------- */
  function renderStatic() {
    document.title = t('meta.title', { brand: C.brand });
    $$('.logo__word').forEach((w) => { w.textContent = C.brand; });
    $('#factMin').textContent = money(C.minOrder);
    $('#factHours').textContent = t('fact.hoursV', { hours: C.hours });
    $('#delPrice').textContent = t('del.priceV', { fee: money(C.deliveryFee), free: money(C.freeDeliveryFrom) });
    $('#delMin').textContent = money(C.minOrder);
    $('#delPickup').textContent = L(C.address);
    $('#payList').innerHTML = METHODS.map((m) => `<li><span class="pmark pmark--${m}" aria-hidden="true">${PMARK[m]}</span>${esc(t('pay.' + m))}</li>`).join('');
    $('#footAddress').textContent = L(C.address);
    const ph = $('#footPhone');
    ph.textContent = C.phone;
    ph.href = 'tel:' + C.phoneHref;
    $('#heroCall').href = 'tel:' + C.phoneHref;
    $('#footHours').textContent = t('fact.hoursV', { hours: C.hours });
    $('#footRights').textContent = t('foot.rights', { year: new Date().getFullYear(), brand: C.brand });
    $('#tgLink').href = C.social.telegram;
    $('#igLink').href = C.social.instagram;
  }

  /* ---------- Ishga tushirish ---------- */
  QD.initChrome();
  renderStatic();
  renderMenu();
  renderCartUI();
  renderOrderBar();
  setHeights();
  QD.detectServer().then((s) => {
    serverOn = s.on;
    if (!s.on && el.modal.open && co.view === 'form') {
      const sum = el.coBody.querySelector('#coSummary');
      if (sum && !el.coBody.querySelector('.pay__demo')) sum.insertAdjacentHTML('afterend', `<p class="pay__demo">${esc(t('co.demo'))}</p>`);
    }
  });
  startTracking();

  QD.onLang(() => {
    renderStatic();
    renderMenu();
    renderCartUI();
    renderOrderBar();
    if (el.modal.open) renderModal();
  });

  // To‘lov sahifasidan qaytganda buyurtma holatini ochish
  const back = parseInt(new URLSearchParams(location.search).get('order'), 10);
  if (back && QD.getOrders().some((o) => o.id === back)) {
    history.replaceState(null, '', location.pathname + location.hash);
    openModal('done', back);
  }
})();
