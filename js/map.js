/*
  Yetkazish nuqtasini xaritada tanlash.
  Pin xarita markazida turadi: mijoz xaritani suradi yoki kerakli joyni bosadi.
  Xarita kutubxonasi (Leaflet) va OpenStreetMap faqat kerak bo‘lganda yuklanadi.
*/
(() => {
  'use strict';

  const LEAFLET = {
    css: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css',
    cssSri: 'sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=',
    js: 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
    jsSri: 'sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo='
  };

  let loading = null;
  function loadLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (loading) return loading;
    loading = new Promise((resolve, reject) => {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = LEAFLET.css;
      css.integrity = LEAFLET.cssSri;
      css.crossOrigin = '';
      document.head.appendChild(css);

      const js = document.createElement('script');
      js.src = LEAFLET.js;
      js.integrity = LEAFLET.jsSri;
      js.crossOrigin = '';
      js.onload = () => (window.L ? resolve(window.L) : reject(new Error('leaflet')));
      js.onerror = () => reject(new Error('leaflet'));
      document.head.appendChild(js);
      setTimeout(() => reject(new Error('timeout')), 15000);
    }).catch((e) => { loading = null; throw e; });
    return loading;
  }

  const round = (n) => Math.round(n * 1e6) / 1e6;

  /*
    mount(el, { value, center, zoom, onChange, onState })
    value:    oldingi nuqta { lat, lng } yoki null
    onChange: nuqta tanlanganda { lat, lng }
    onState:  'loading' | 'ready' | 'failed'
  */
  function mount(el, opts) {
    let map = null;
    let ro = null;
    let destroyed = false;

    opts.onState('loading');
    loadLeaflet().then((L) => {
      if (destroyed) return;
      const start = opts.value ? [opts.value.lat, opts.value.lng] : opts.center;
      map = L.map(el.querySelector('.map__canvas'), {
        center: start,
        zoom: opts.value ? 17 : opts.zoom,
        zoomControl: true,
        attributionControl: false,
        keyboard: true,
        tap: true
      });
      L.control.attribution({ prefix: false }).addAttribution('© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>').addTo(map);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, crossOrigin: true }).addTo(map);

      map.on('movestart', () => el.classList.add('is-moving'));
      map.on('moveend', () => {
        el.classList.remove('is-moving');
        const c = map.getCenter();
        opts.onChange({ lat: round(c.lat), lng: round(c.lng) });
      });
      // Bosilgan joyga pinni olib borish
      map.on('click', (e) => map.panTo(e.latlng));

      ro = new ResizeObserver(() => map && map.invalidateSize());
      ro.observe(el);
      opts.onState('ready');
    }).catch(() => { if (!destroyed) opts.onState('failed'); });

    return {
      // Tashqaridan nuqtani o‘rnatish (masalan, "Mening joylashuvim")
      goTo(lat, lng) {
        if (!map) return;
        map.setView([lat, lng], 17);
        opts.onChange({ lat: round(lat), lng: round(lng) });
      },
      destroy() {
        destroyed = true;
        if (ro) ro.disconnect();
        if (map) map.remove();
        map = null;
      }
    };
  }

  // Yandex va Google xaritalari havolalari
  function links(loc) {
    if (!loc) return null;
    return {
      yandex: `https://yandex.uz/maps/?pt=${loc.lng},${loc.lat}&z=17&l=map`,
      google: `https://www.google.com/maps/search/?api=1&query=${loc.lat},${loc.lng}`
    };
  }

  window.QDMap = { mount, links, preload: () => loadLeaflet().catch(() => {}) };
})();
