/* Meine Rezepte – eine kleine App zum Sammeln von Rezepten.
   Alles wird lokal auf dem Gerät gespeichert (IndexedDB), nichts wird hochgeladen. */
(() => {
'use strict';

/* ================= Hilfsfunktionen ================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
const norm = (s) => (s || '').toLocaleLowerCase('de').normalize('NFD').replace(/[̀-ͯ]/g, '');
const str = (v) => (typeof v === 'string' ? v : v == null ? '' : String(v));
const enc = encodeURIComponent;
const ls = {
  get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* ignorieren */ } }
};
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () => window.navigator.standalone === true || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);

const DEFAULT_CATS = ['Frühstück', 'Hauptgericht', 'Suppe & Eintopf', 'Salat', 'Beilage', 'Kuchen & Gebäck', 'Dessert', 'Getränk', 'Sonstiges'];

/* ================= Symbole ================= */
const P = {
  heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  edit: '<path d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"/>',
  share: '<path d="M12 15V3M8 7l4-4 4 4M5 11v8a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-8"/>',
  trash: '<path d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6"/>',
  camera: '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  search: '<circle cx="11" cy="11" r="7.5"/><path d="M21 21l-4.5-4.5"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  more: '<circle cx="5" cy="12" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="19" cy="12" r="1.7" fill="currentColor"/>',
  check: '<path d="M20 6L9 17l-5-5"/>',
  clock: '<circle cx="12" cy="12" r="9.5"/><path d="M12 7v5l3.5 2"/>',
  users: '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>'
};
const icon = (n, cls = '') => `<svg class="i ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;

/* ================= Datenbank (IndexedDB) ================= */
let dbp = null;
function db() {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error('IndexedDB nicht verfügbar'));
      const rq = indexedDB.open('meine-rezepte', 1);
      rq.onupgradeneeded = () => { rq.result.createObjectStore('recipes', { keyPath: 'id' }); };
      rq.onsuccess = () => resolve(rq.result);
      rq.onerror = () => reject(rq.error);
      rq.onblocked = () => reject(new Error('Datenbank blockiert'));
    });
  }
  return dbp;
}
function run(mode, fn) {
  return db().then((d) => new Promise((resolve, reject) => {
    const t = d.transaction('recipes', mode);
    const rq = fn(t.objectStore('recipes'));
    t.oncomplete = () => resolve(rq ? rq.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error || new Error('Abgebrochen'));
  }));
}
const getAll = () => run('readonly', (s) => s.getAll());
const getOne = (id) => run('readonly', (s) => s.get(id));
const putOne = (r) => { prepared = null; return run('readwrite', (s) => s.put(r)); };
const delOne = (id) => { prepared = null; return run('readwrite', (s) => s.delete(id)); };

/* ================= Bilder ================= */
function loadImage(blob) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Bild nicht lesbar')); };
    img.src = url;
  });
}
async function resizeBlob(blob, max, quality) {
  const { img, url } = await loadImage(blob);
  try {
    const w0 = img.naturalWidth, h0 = img.naturalHeight;
    const s = Math.min(1, max / Math.max(w0, h0));
    const w = Math.max(1, Math.round(w0 * s)), h = Math.max(1, Math.round(h0 * s));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, w, h);
    g.drawImage(img, 0, 0, w, h);
    return await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('Bild konnte nicht gespeichert werden'))), 'image/jpeg', quality));
  } finally {
    URL.revokeObjectURL(url);
  }
}
const makeThumb = (blob) => resizeBlob(blob, 480, 0.75).catch(() => null);
const blobToDataURL = (b) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.onerror = () => rej(fr.error); fr.readAsDataURL(b); });
function dataURLToBlob(u) {
  const i = u.indexOf(',');
  const mime = (u.slice(0, i).match(/:(.*?);/) || [])[1] || 'image/jpeg';
  const bin = atob(u.slice(i + 1));
  const arr = new Uint8Array(bin.length);
  for (let k = 0; k < bin.length; k++) arr[k] = bin.charCodeAt(k);
  return new Blob([arr], { type: mime });
}

/* ================= Zustand ================= */
const app = $('#app');
let cache = [];
let ui = { q: '', filter: 'all' };
let draft = null;
let current = null;       // aktuell angezeigtes Rezept
let currentView = '';
let listScroll = 0;
let navId = 0;
let prepared = null;      // fertig vorbereitete Sicherungsdatei
let urls = [];
const blobUrl = (b) => { const u = URL.createObjectURL(b); urls.push(u); return u; };
const freeUrls = () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls = []; };

/* ================= Textaufbereitung ================= */
const lines = (t) => str(t).split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
const parseIngredients = (t) => lines(t).map((l) => {
  const text = l.replace(/^[-•*–]\s+/, '');
  return { text, head: /:$/.test(text) };
});
const parseSteps = (t) => lines(t).map((l) => l.replace(/^(\d+[.)]\s+|[-•*–]\s+)/, ''));
const servingsText = (s) => { s = str(s).trim(); if (/^\d+$/.test(s)) return s === '1' ? '1 Portion' : s + ' Portionen'; return s; };
const timeText = (s) => { s = str(s).trim(); return /^\d+$/.test(s) ? s + ' Min.' : s; };
const initial = (t) => (str(t).trim()[0] || '?').toLocaleUpperCase('de');

function recipeText(r) {
  const meta = [r.category, servingsText(r.servings), timeText(r.time)].filter(Boolean).join(' · ');
  const out = [r.title];
  if (meta) out.push(meta);
  const ing = parseIngredients(r.ingredients);
  if (ing.length) out.push('', 'Zutaten', ...ing.map((x) => (x.head ? '\n' + x.text : '• ' + x.text)));
  const st = parseSteps(r.steps);
  if (st.length) out.push('', 'Zubereitung', ...st.map((x, i) => `${i + 1}. ${x}`));
  if (str(r.notes).trim()) out.push('', 'Tipps & Notizen', r.notes.trim());
  return out.join('\n');
}

/* ================= Kleine Oberflächen-Bausteine ================= */
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

function confirmSheet({ title, text, ok = 'OK', cancel = 'Abbrechen', danger = false }) {
  return new Promise((resolve) => {
    const bg = document.createElement('div');
    bg.className = 'sheet-bg';
    bg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true"><h3>${esc(title)}</h3><p>${esc(text)}</p>
      <div class="stack"><button class="btn ${danger ? 'solid-danger' : ''}" data-v="1">${esc(ok)}</button>
      <button class="btn ghost" data-v="0">${esc(cancel)}</button></div></div>`;
    bg.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (b || e.target === bg) { bg.remove(); resolve(b ? b.dataset.v === '1' : false); }
    });
    document.body.appendChild(bg);
  });
}

function openLightbox(src) {
  const lb = document.createElement('div');
  lb.className = 'lightbox';
  lb.innerHTML = `<img src="${src}" alt=""><button class="iconbtn" aria-label="Schließen">${icon('x')}</button>`;
  lb.addEventListener('click', () => lb.remove());
  document.body.appendChild(lb);
}
const closeOverlays = () => $$('.sheet-bg, .lightbox').forEach((n) => n.remove());

const tabbar = (on) => `<nav class="tabbar" aria-label="Hauptmenü"><div class="inner">
  <a class="tab ${on === 'list' ? 'on' : ''}" href="#/">${icon('book')}<span>Rezepte</span></a>
  <a class="tab add" href="#/neu"><span class="plus">${icon('plus')}</span><span>Neues Rezept</span></a>
  <a class="tab ${on === 'more' ? 'on' : ''}" href="#/mehr">${icon('more')}<span>Mehr</span></a>
</div></nav>`;

function showError(err) {
  console.error(err);
  currentView = 'error';
  app.innerHTML = `<div class="view no-tabs"><div class="empty">
    <div class="big">${icon('book')}</div>
    <h2>Hoppla, das hat nicht geklappt</h2>
    <p>Der Speicher der App konnte nicht geöffnet werden. Bitte öffne die App noch einmal. Falls du gerade im „Privaten Modus“ von Safari bist, wechsle bitte in den normalen Modus.</p>
    <button class="btn" data-act="reload">Neu laden</button></div></div>`;
}

/* ================= Navigation ================= */
function go(hash, replace) {
  if (replace) {
    history.replaceState(null, '', location.pathname + location.search + hash);
    route();
  } else {
    location.hash = hash;
  }
}

async function route() {
  if (currentView === 'list') listScroll = window.scrollY;
  const [name, rawId] = location.hash.replace(/^#\/?/, '').split('/');
  const id = rawId ? decodeURIComponent(rawId) : null;
  navId++;
  closeOverlays();
  try {
    if (name === 'neu') await showForm(null);
    else if (name === 'bearbeiten' && id) await showForm(id);
    else if (name === 'rezept' && id) await showDetail(id);
    else if (name === 'mehr') await showSettings();
    else { await showList(); window.scrollTo(0, listScroll); return; }
    window.scrollTo(0, 0);
  } catch (err) {
    showError(err);
  }
}

/* ================= Ansicht: Liste ================= */
async function showList() {
  const tok = navId;
  cache = await getAll();
  if (tok !== navId) return;
  currentView = 'list';
  const showHint = isIOS() && !isStandalone() && !ls.get('hintOff');
  app.innerHTML = `<div class="view">
    <div class="hero"><h1>Meine Rezepte</h1><p id="count"></p></div>
    ${showHint ? `<div class="hint"><div class="txt"><b>Tipp:</b> Tippe unten in Safari auf ${icon('share', 'inline')} und dann auf <b>„Zum Home-Bildschirm“</b>. Dann startet die App wie jede andere App.</div><button data-act="hintoff" aria-label="Hinweis schließen">${icon('x')}</button></div>` : ''}
    <div class="search" id="searchBox">${icon('search')}
      <input id="q" type="search" placeholder="Rezept suchen …" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search" value="${esc(ui.q)}" aria-label="Rezept suchen">
      <button class="clear" data-act="clearq" aria-label="Suche löschen">${icon('x')}</button></div>
    <div class="chips" id="chips"></div>
    <div id="grid"></div>
  </div>${tabbar('list')}`;
  drawList();
}

function drawList() {
  freeUrls();
  const cats = [...new Set(cache.map((r) => r.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'de'));
  const hasFav = cache.some((r) => r.favorite);
  if (ui.filter === 'fav' && !hasFav) ui.filter = 'all';
  if (ui.filter !== 'all' && ui.filter !== 'fav' && !cats.includes(ui.filter)) ui.filter = 'all';

  const chip = (v, label) => `<button class="chip ${ui.filter === v ? 'on' : ''}" data-act="filter" data-v="${esc(v)}">${esc(label)}</button>`;
  $('#chips').innerHTML = cache.length > 1 ? [chip('all', 'Alle'), hasFav ? chip('fav', '♥ Favoriten') : '', ...cats.map((c) => chip(c, c))].join('') : '';
  $('#chips').style.display = cache.length > 1 ? '' : 'none';
  $('#searchBox').classList.toggle('has-text', !!ui.q);
  $('#searchBox').style.display = cache.length ? '' : 'none';

  const q = norm(ui.q.trim());
  const list = cache
    .filter((r) => (ui.filter === 'all' || (ui.filter === 'fav' ? r.favorite : r.category === ui.filter)))
    .filter((r) => !q || norm([r.title, r.category, r.ingredients, r.notes].join(' ')).includes(q))
    .sort((a, b) => a.title.localeCompare(b.title, 'de'));

  $('#count').textContent = cache.length
    ? (list.length === cache.length ? `${cache.length} ${cache.length === 1 ? 'Rezept' : 'Rezepte'}` : `${list.length} von ${cache.length} Rezepten`)
    : 'Deine Sammlung ist noch leer';

  const grid = $('#grid');
  if (!cache.length) {
    grid.innerHTML = `<div class="empty"><div class="big">${icon('book')}</div>
      <h2>Das erste Rezept wartet</h2>
      <p>Lege Rezepte mit Foto, Zutaten und Zubereitung an – alles bleibt auf deinem iPhone.</p>
      <a class="btn" href="#/neu">${icon('plus')} Erstes Rezept anlegen</a></div>`;
  } else if (!list.length) {
    grid.innerHTML = `<div class="empty"><h2>Nichts gefunden</h2><p>Versuche es mit einem anderen Suchbegriff${ui.filter !== 'all' ? ' oder wähle oben „Alle“' : ''}.</p></div>`;
  } else {
    grid.innerHTML = `<div class="grid">${list.map(card).join('')}</div>`;
  }
}

function card(r) {
  const cover = r.thumb || (r.photos && r.photos[0]);
  const meta = [r.category, timeText(r.time)].filter(Boolean).join(' · ');
  return `<a class="card" href="#/rezept/${enc(r.id)}"><div class="thumb">
    ${cover ? `<img src="${blobUrl(cover)}" alt="" decoding="async">` : `<span class="ph">${esc(initial(r.title))}</span>`}
    ${r.favorite ? `<span class="fav">${icon('heart', 'filled')}</span>` : ''}</div>
    <div class="card-body"><h3>${esc(r.title)}</h3>${meta ? `<p>${esc(meta)}</p>` : ''}</div></a>`;
}

/* ================= Ansicht: Rezept ================= */
const favBtn = (r) => `<button class="iconbtn heart ${r.favorite ? 'on' : ''}" data-act="fav" aria-label="${r.favorite ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen'}" aria-pressed="${!!r.favorite}">${icon('heart', r.favorite ? 'filled' : '')}</button>`;

async function showDetail(id) {
  const tok = navId;
  const r = await getOne(id);
  if (tok !== navId) return;
  if (!r) { toast('Dieses Rezept gibt es nicht mehr.'); go('#/', true); return; }
  currentView = 'detail';
  current = r;
  freeUrls();
  const photos = (r.photos || []).map(blobUrl);
  const ing = parseIngredients(r.ingredients);
  const steps = parseSteps(r.steps);
  const pills = [
    r.category ? `<span class="pill">${esc(r.category)}</span>` : '',
    servingsText(r.servings) ? `<span class="pill">${icon('users')}${esc(servingsText(r.servings))}</span>` : '',
    timeText(r.time) ? `<span class="pill">${icon('clock')}${esc(timeText(r.time))}</span>` : ''
  ].join('');
  const empty = !ing.length && !steps.length && !str(r.notes).trim();

  app.innerHTML = `<div class="view detail">
    <div class="topbar">
      <div class="side"><a class="iconbtn" href="#/" aria-label="Zurück zu allen Rezepten">${icon('back')}<span class="lbl">Rezepte</span></a></div>
      <div class="side right"><span id="favSlot">${favBtn(r)}</span><a class="iconbtn" href="#/bearbeiten/${enc(r.id)}" aria-label="Rezept bearbeiten">${icon('edit')}</a></div>
    </div>
    ${photos.length ? `<div class="gallery-wrap"><div class="gallery" id="gallery">${photos.map((u, i) => `<img src="${u}" alt="Foto ${i + 1} von ${esc(r.title)}" data-act="zoom">`).join('')}</div>
      ${photos.length > 1 ? `<div class="dots" id="dots">${photos.map((_, i) => `<i class="${i === 0 ? 'on' : ''}"></i>`).join('')}</div>` : ''}</div>` : ''}
    <h1>${esc(r.title)}</h1>
    ${pills ? `<div class="pills">${pills}</div>` : ''}
    ${ing.length ? `<section class="sec"><h2>Zutaten</h2><ul class="ingr">${ing.map((x) => x.head
      ? `<li class="head"><span class="t">${esc(x.text.replace(/:$/, ''))}</span></li>`
      : `<li><label><input type="checkbox"><span class="box">${icon('check')}</span><span class="t">${esc(x.text)}</span></label></li>`).join('')}</ul></section>` : ''}
    ${steps.length ? `<section class="sec"><h2>Zubereitung</h2><ol class="steps">${steps.map((x) => `<li><span>${esc(x)}</span></li>`).join('')}</ol></section>` : ''}
    ${str(r.notes).trim() ? `<section class="sec"><h2>Tipps &amp; Notizen</h2><div class="note">${esc(r.notes.trim())}</div></section>` : ''}
    ${empty ? `<p class="small" style="margin-top:28px">Noch keine Zutaten oder Zubereitung eingetragen.<br>Tippe oben auf den Stift, um sie zu ergänzen.</p>` : ''}
    <div class="actions">
      <button class="btn secondary" data-act="share">${icon('share')} Teilen</button>
      <button class="btn danger" data-act="del">${icon('trash')} Löschen</button>
    </div>
  </div>${tabbar('list')}`;

  const g = $('#gallery');
  if (g && photos.length > 1) {
    g.addEventListener('scroll', () => {
      const i = Math.round(g.scrollLeft / g.clientWidth);
      $$('#dots i').forEach((d, k) => d.classList.toggle('on', k === i));
    }, { passive: true });
  }
}

async function toggleFav() {
  if (!current) return;
  current.favorite = !current.favorite;
  await putOne(current);
  $('#favSlot').innerHTML = favBtn(current);
  toast(current.favorite ? 'Zu Favoriten hinzugefügt' : 'Aus Favoriten entfernt');
}

function shareRecipe() {
  // Wichtig: navigator.share muss direkt beim Antippen aufgerufen werden.
  const r = current;
  if (!r) return;
  const data = { title: r.title, text: recipeText(r) };
  try {
    if (r.photos && r.photos[0]) {
      const f = new File([r.photos[0]], 'Rezept.jpg', { type: 'image/jpeg' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) data.files = [f];
    }
  } catch (e) { /* ohne Foto teilen */ }
  const fallback = () => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(data.text).then(() => toast('Rezept in die Zwischenablage kopiert'), () => toast('Teilen ist hier nicht möglich.'));
    } else toast('Teilen ist hier nicht möglich.');
  };
  if (navigator.share) {
    navigator.share(data).catch((e) => { if (e && e.name !== 'AbortError') fallback(); });
  } else fallback();
}

async function deleteRecipe() {
  const r = current;
  if (!r) return;
  const ok = await confirmSheet({ title: `„${r.title}“ löschen?`, text: 'Das Rezept und seine Fotos werden dauerhaft gelöscht.', ok: 'Löschen', danger: true });
  if (!ok) return;
  await delOne(r.id);
  current = null;
  toast('Rezept gelöscht');
  go('#/', true);
}

/* ================= Ansicht: Formular (die „Vorlage“) ================= */
const blank = () => ({ id: null, title: '', category: '', servings: '', time: '', ingredients: '', steps: '', notes: '', photos: [], favorite: false, createdAt: null, dirty: false, busy: 0 });
function fromRecord(r) {
  return {
    ...blank(), id: r.id, title: r.title, category: str(r.category), servings: str(r.servings), time: str(r.time),
    ingredients: str(r.ingredients), steps: str(r.steps), notes: str(r.notes), favorite: !!r.favorite, createdAt: r.createdAt,
    photos: (r.photos || []).map((b) => ({ blob: b, url: URL.createObjectURL(b) }))
  };
}
function clearDraft() {
  if (draft) draft.photos.forEach((p) => URL.revokeObjectURL(p.url));
  draft = null;
}
const grow = (t) => { t.style.height = 'auto'; t.style.height = Math.max(t.scrollHeight + 2, 120) + 'px'; };

async function showForm(id) {
  const tok = navId;
  cache = await getAll();
  if (tok !== navId) return;
  if (!draft || draft.id !== id) {
    clearDraft();
    if (id) {
      const r = cache.find((x) => x.id === id);
      if (!r) { toast('Dieses Rezept gibt es nicht mehr.'); go('#/', true); return; }
      draft = fromRecord(r);
    } else draft = blank();
  }
  currentView = 'form';
  freeUrls();
  const cats = [...new Set([...DEFAULT_CATS, ...cache.map((r) => r.category).filter(Boolean)])];
  const d = draft;
  app.innerHTML = `<div class="view form no-tabs">
    <div class="topbar">
      <div class="side" style="min-width:96px"><button class="iconbtn textbtn" data-act="cancel">Abbrechen</button></div>
      <div class="grow ttl">${d.id ? 'Rezept bearbeiten' : 'Neues Rezept'}</div>
      <div class="side right" style="min-width:96px"><button class="iconbtn textbtn" data-act="save">Speichern</button></div>
    </div>

    <div class="field"><label class="lab">Fotos</label>
      <div class="photos" id="photoStrip"></div><p class="sub" id="photoHint" style="margin:4px 2px 0"></p>
      <input type="file" id="fileIn" accept="image/*" multiple hidden></div>

    <div class="field"><label class="lab" for="f-title">Name des Rezepts</label>
      <input type="text" id="f-title" data-f="title" value="${esc(d.title)}" placeholder="z. B. Omas Apfelkuchen" autocomplete="off" enterkeyhint="next"></div>

    <div class="field"><label class="lab" for="f-category">Kategorie</label>
      <input type="text" id="f-category" data-f="category" value="${esc(d.category)}" placeholder="Wähle unten oder schreibe selbst" autocomplete="off">
      <div class="chips inline" id="catChips">${cats.map((c) => `<button type="button" class="chip ${c === d.category ? 'on' : ''}" data-act="cat" data-v="${esc(c)}">${esc(c)}</button>`).join('')}</div></div>

    <div class="row field">
      <div><label class="lab" for="f-servings">Portionen</label>
        <input type="text" id="f-servings" data-f="servings" value="${esc(d.servings)}" placeholder="z. B. 4" inputmode="numeric" autocomplete="off"></div>
      <div><label class="lab" for="f-time">Zeit</label>
        <input type="text" id="f-time" data-f="time" value="${esc(d.time)}" placeholder="z. B. 45 Min." autocomplete="off"></div>
    </div>

    <div class="field"><label class="lab" for="f-ingredients">Zutaten <span class="sub">– eine Zutat pro Zeile</span></label>
      <textarea id="f-ingredients" data-f="ingredients" placeholder="Für den Teig:&#10;250 g Mehl&#10;3 Eier&#10;1 Prise Salz" autocapitalize="sentences">${esc(d.ingredients)}</textarea>
      <p class="sub" style="margin:6px 2px 0">Tipp: Eine Zeile mit „:“ am Ende wird zur Überschrift.</p></div>

    <div class="field"><label class="lab" for="f-steps">Zubereitung <span class="sub">– ein Schritt pro Zeile</span></label>
      <textarea id="f-steps" data-f="steps" placeholder="Ofen auf 180 °C vorheizen.&#10;Mehl und Eier verrühren.&#10;45 Minuten backen." autocapitalize="sentences">${esc(d.steps)}</textarea></div>

    <div class="field"><label class="lab" for="f-notes">Tipps &amp; Notizen <span class="sub">– optional</span></label>
      <textarea id="f-notes" data-f="notes" style="min-height:90px" placeholder="z. B. Schmeckt am besten mit Vanillesoße." autocapitalize="sentences">${esc(d.notes)}</textarea></div>
  </div>
  <div class="savebar"><div class="inner"><button class="btn block" data-act="save">Rezept speichern</button></div></div>`;
  $$('textarea', app).forEach(grow);
  drawPhotos();
}

function drawPhotos() {
  const strip = $('#photoStrip');
  if (!strip || !draft) return;
  const d = draft;
  strip.innerHTML = d.photos.map((p, i) => `<div class="ph-tile" ${i > 0 ? `data-act="cover" data-i="${i}"` : ''}>
      <img src="${p.url}" alt="Foto ${i + 1}">${i === 0 ? '<span class="cover">Titelbild</span>' : ''}
      <button type="button" class="x" data-act="rmphoto" data-i="${i}" aria-label="Foto entfernen">${icon('x')}</button></div>`).join('')
    + (d.busy ? '<div class="ph-add" style="border-style:solid"><span class="spinner"></span></div>' : '')
    + `<button type="button" class="ph-add" data-act="addphoto">${icon('camera')}<span>${d.photos.length ? 'Weiteres Foto' : 'Foto hinzufügen'}</span></button>`;
  $('#photoHint').textContent = d.photos.length > 1 ? 'Tippe auf ein Foto, um es zum Titelbild zu machen.' : '';
}

async function addPhotos(files) {
  if (!draft) return;
  const d = draft;
  let failed = 0;
  d.busy += files.length;
  drawPhotos();
  for (const f of files) {
    try {
      const blob = await resizeBlob(f, 1400, 0.82);
      d.photos.push({ blob, url: URL.createObjectURL(blob) });
      d.dirty = true;
    } catch (e) { failed++; }
    d.busy--;
    if (draft === d) drawPhotos();
  }
  if (failed) toast(failed === 1 ? 'Ein Foto konnte nicht geladen werden.' : `${failed} Fotos konnten nicht geladen werden.`);
}

async function saveDraft() {
  const d = draft;
  if (!d) return;
  const title = d.title.trim();
  if (!title) {
    const el = $('#f-title');
    el.classList.add('err');
    el.focus();
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    toast('Bitte gib dem Rezept einen Namen.');
    return;
  }
  if (d.busy) { toast('Einen Moment – die Fotos werden noch verarbeitet.'); return; }
  $$('[data-act=save]').forEach((b) => { b.disabled = true; });
  try {
    const photos = d.photos.map((p) => p.blob);
    const thumb = photos[0] ? await makeThumb(photos[0]) : null;
    const now = Date.now();
    const rec = {
      id: d.id || uid(), title, category: d.category.trim(), servings: d.servings.trim(), time: d.time.trim(),
      ingredients: d.ingredients.trim(), steps: d.steps.trim(), notes: d.notes.trim(),
      photos, thumb, favorite: d.favorite, createdAt: d.createdAt || now, updatedAt: now
    };
    await putOne(rec);
    clearDraft();
    toast('Gespeichert ✓');
    go('#/rezept/' + enc(rec.id), true);
  } catch (e) {
    console.error(e);
    $$('[data-act=save]').forEach((b) => { b.disabled = false; });
    toast('Speichern hat nicht geklappt. Ist der Speicher voll?');
  }
}

async function cancelForm() {
  if (draft && draft.dirty) {
    const ok = await confirmSheet({ title: 'Änderungen verwerfen?', text: 'Deine Eingaben werden nicht gespeichert.', ok: 'Verwerfen', cancel: 'Weiter bearbeiten', danger: true });
    if (!ok) return;
  }
  const back = draft && draft.id ? '#/rezept/' + enc(draft.id) : '#/';
  clearDraft();
  go(back, true);
}

/* ================= Ansicht: Mehr (Sicherung & Hilfe) ================= */
const fmtAgo = (ts) => {
  const days = Math.floor((Date.now() - ts) / 86400000);
  return days <= 0 ? 'heute' : days === 1 ? 'gestern' : `vor ${days} Tagen`;
};
const fmtMB = (b) => (b / 1048576 >= 10 ? Math.round(b / 1048576) : (b / 1048576).toFixed(1).replace('.', ',')) + ' MB';

async function showSettings() {
  const tok = navId;
  cache = await getAll();
  if (tok !== navId) return;
  currentView = 'more';
  let usage = '';
  try {
    if (navigator.storage && navigator.storage.estimate) {
      const e = await navigator.storage.estimate();
      if (e.usage) usage = ` · ca. ${fmtMB(e.usage)} belegt`;
    }
  } catch (e) { /* egal */ }
  if (tok !== navId) return;
  const last = +ls.get('lastBackup') || 0;
  const stale = cache.length > 0 && (!last || Date.now() - last > 30 * 86400000);
  app.innerHTML = `<div class="view">
    <div class="hero"><h1>Mehr</h1><p>${cache.length} ${cache.length === 1 ? 'Rezept' : 'Rezepte'}${usage}</p></div>

    <div class="panel"><h2>Sicherung</h2>
      <p>Deine Rezepte liegen nur auf diesem iPhone. Mit einer Sicherung kannst du sie jederzeit wiederherstellen – zum Beispiel auf einem neuen Handy.</p>
      ${last ? `<p class="ok">Letzte Sicherung: ${fmtAgo(last)}</p>` : ''}
      ${stale ? `<p style="color:var(--accent-dark);font-weight:600">${last ? 'Es ist Zeit für eine neue Sicherung.' : 'Du hast noch keine Sicherung gemacht.'}</p>` : ''}
      <div class="stack" id="backupBtns">${backupButtons()}</div>
      <input type="file" id="importIn" accept=".json,application/json" hidden>
    </div>

    <div class="panel"><h2>Als App auf dem Home-Bildschirm</h2>
      <ol><li>Öffne diese Seite in <b>Safari</b>.</li>
      <li>Tippe unten auf das Teilen-Symbol ${icon('share', 'inline')}.</li>
      <li>Wähle <b>„Zum Home-Bildschirm“</b> und tippe auf <b>Hinzufügen</b>.</li></ol>
    </div>
    <p class="small">Meine Rezepte · Version 1.1</p>
  </div>${tabbar('more')}`;
}

function backupButtons() {
  if (!cache.length && !prepared) {
    return `<button class="btn secondary block" data-act="import">${icon('upload')} Sicherung laden</button>`;
  }
  if (prepared) {
    const canShare = navigator.canShare && navigator.canShare({ files: [prepared.file] });
    return `<p class="ok" style="margin:0">Sicherung ist bereit (${prepared.count} ${prepared.count === 1 ? 'Rezept' : 'Rezepte'}, ${fmtMB(prepared.file.size)}).</p>
      ${canShare ? `<button class="btn block" data-act="sharefile">${icon('share')} Speichern / Senden …</button>
      <button class="btn ghost block" data-act="download">${icon('download')} Als Datei laden</button>`
      : `<button class="btn block" data-act="download">${icon('download')} Datei speichern</button>`}
      <button class="btn secondary block" data-act="import">${icon('upload')} Sicherung laden</button>`;
  }
  return `<button class="btn block" data-act="prepare">${icon('download')} Sicherung erstellen</button>
    <button class="btn secondary block" data-act="import">${icon('upload')} Sicherung laden</button>`;
}
const refreshBackupButtons = () => { const b = $('#backupBtns'); if (b) b.innerHTML = backupButtons(); };

async function prepareBackup(btn) {
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner" style="border-color:rgba(255,255,255,.4);border-top-color:#fff"></span> Wird vorbereitet …';
  try {
    const list = await getAll();
    const out = [];
    for (const r of list) {
      const { thumb, ...rest } = r;
      out.push({ ...rest, photos: await Promise.all((r.photos || []).map(blobToDataURL)) });
    }
    const json = JSON.stringify({ app: 'meine-rezepte', version: 1, exportedAt: new Date().toISOString(), recipes: out });
    const day = new Date().toISOString().slice(0, 10);
    prepared = { file: new File([json], `Rezepte-Sicherung-${day}.json`, { type: 'application/json' }), count: out.length };
  } catch (e) {
    console.error(e);
    toast('Die Sicherung konnte nicht erstellt werden.');
  }
  refreshBackupButtons();
}

function shareBackup() {
  if (!prepared) return;
  navigator.share({ files: [prepared.file], title: 'Meine Rezepte – Sicherung' })
    .then(() => { ls.set('lastBackup', String(Date.now())); toast('Sicherung gespeichert ✓'); showSettings(); })
    .catch((e) => { if (e && e.name !== 'AbortError') toast('Das hat nicht geklappt. Versuche „Als Datei laden“.'); });
}

function downloadBackup() {
  if (!prepared) return;
  const u = URL.createObjectURL(prepared.file);
  const a = document.createElement('a');
  a.href = u; a.download = prepared.file.name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
  ls.set('lastBackup', String(Date.now()));
  toast('Sicherung wird gespeichert …');
}

async function importBackup(file) {
  let data;
  try { data = JSON.parse(await file.text()); } catch (e) { toast('Diese Datei ist keine gültige Sicherung.'); return; }
  const list = Array.isArray(data) ? data : data && data.recipes;
  if (!Array.isArray(list)) { toast('Diese Datei ist keine gültige Sicherung.'); return; }
  toast('Sicherung wird geladen …');
  let n = 0;
  try {
    for (const x of list) {
      if (!x || !str(x.title).trim()) continue;
      const photos = [];
      for (const p of x.photos || []) if (typeof p === 'string' && p.startsWith('data:')) photos.push(dataURLToBlob(p));
      const thumb = photos[0] ? await makeThumb(photos[0]) : null;
      await putOne({
        id: str(x.id) || uid(), title: str(x.title).trim(), category: str(x.category), servings: str(x.servings), time: str(x.time),
        ingredients: str(x.ingredients), steps: str(x.steps), notes: str(x.notes), photos, thumb, favorite: !!x.favorite,
        createdAt: +x.createdAt || Date.now(), updatedAt: +x.updatedAt || Date.now()
      });
      n++;
    }
  } catch (e) {
    console.error(e);
    toast('Beim Laden ist etwas schiefgegangen.');
    return;
  }
  toast(n ? `${n} ${n === 1 ? 'Rezept' : 'Rezepte'} geladen ✓` : 'In der Datei waren keine Rezepte.');
  if (currentView === 'more') showSettings();
}

/* ================= Ereignisse ================= */
const ACTIONS = {
  reload: () => location.reload(),
  hintoff: (el) => { ls.set('hintOff', '1'); el.closest('.hint').remove(); },
  clearq: () => { ui.q = ''; const q = $('#q'); q.value = ''; drawList(); q.focus(); },
  filter: (el) => { ui.filter = el.dataset.v; drawList(); },
  fav: () => toggleFav(),
  zoom: (el) => openLightbox(el.currentSrc || el.src),
  share: () => shareRecipe(),
  del: () => deleteRecipe(),
  cancel: () => cancelForm(),
  save: () => saveDraft(),
  addphoto: () => $('#fileIn').click(),
  rmphoto: (el) => {
    const [p] = draft.photos.splice(+el.dataset.i, 1);
    if (p) URL.revokeObjectURL(p.url);
    draft.dirty = true;
    drawPhotos();
  },
  cover: (el) => {
    const [p] = draft.photos.splice(+el.dataset.i, 1);
    draft.photos.unshift(p);
    draft.dirty = true;
    drawPhotos();
    toast('Neues Titelbild gesetzt');
  },
  cat: (el) => {
    const v = el.dataset.v;
    draft.category = draft.category === v ? '' : v;
    draft.dirty = true;
    $('#f-category').value = draft.category;
    syncCatChips();
  },
  prepare: (el) => prepareBackup(el),
  sharefile: () => shareBackup(),
  download: () => downloadBackup(),
  import: () => $('#importIn').click()
};

function syncCatChips() {
  $$('#catChips .chip').forEach((c) => c.classList.toggle('on', c.dataset.v === draft.category.trim()));
}

app.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el || !app.contains(el)) return;
  const fn = ACTIONS[el.dataset.act];
  if (fn) { e.preventDefault(); Promise.resolve(fn(el, e)).catch((err) => { console.error(err); toast('Hoppla, das hat nicht geklappt.'); }); }
});

app.addEventListener('input', (e) => {
  const t = e.target;
  if (t.id === 'q') {
    ui.q = t.value;
    $('#searchBox').classList.toggle('has-text', !!ui.q);
    drawList();
    return;
  }
  if (t.dataset && t.dataset.f && draft) {
    draft[t.dataset.f] = t.value;
    draft.dirty = true;
    if (t.tagName === 'TEXTAREA') grow(t);
    if (t.dataset.f === 'title') t.classList.remove('err');
    if (t.dataset.f === 'category') syncCatChips();
  }
});

app.addEventListener('change', async (e) => {
  const t = e.target;
  if (t.id === 'fileIn') {
    const files = [...t.files];
    t.value = '';
    if (files.length) addPhotos(files);
  } else if (t.id === 'importIn') {
    const f = t.files[0];
    t.value = '';
    if (f) await importBackup(f);
  }
});

// „Los“/„Suchen“ auf der Tastatur schließt die Tastatur
app.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'q') e.target.blur();
  if (e.key === 'Enter' && e.target.dataset && e.target.dataset.f === 'title') { e.preventDefault(); $('#f-category').focus(); }
});

function showUpdateBar() {
  if ($('.updatebar')) return;
  const bar = document.createElement('div');
  bar.className = 'updatebar';
  bar.innerHTML = '<span>Neue Version verfügbar</span><button type="button">Aktualisieren</button>';
  bar.querySelector('button').addEventListener('click', () => location.reload());
  document.body.appendChild(bar);
}

/* ================= Start ================= */
(async function init() {
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  try { await db(); } catch (e) { showError(e); return; }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  window.addEventListener('hashchange', route);
  route();
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then((reg) => {
      // Kommt die App aus dem Hintergrund zurück, nach einer neuen Version schauen.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    }).catch(() => {});
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) showUpdateBar(); });
  }
})();
})();
