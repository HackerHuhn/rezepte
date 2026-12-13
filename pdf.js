/* Rezept als PDF (A4): kleine, eigene PDF-Erzeugung ohne Bibliothek.
   Schriften: Helvetica, Helvetica-Bold, Times-Bold (in jedem PDF-Programm vorhanden),
   Foto als JPEG eingebettet. Gibt ein Uint8Array zurück. */
(function (root) {
'use strict';

const W = {
  F1: [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,556,0,222,556,333,1000,556,556,333,1000,667,333,1000,0,611,0,0,222,222,333,333,350,556,1000,333,1000,500,333,944,0,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],
  F2: [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,761,556,0,278,556,500,1000,556,556,333,1000,667,333,1000,0,611,0,0,278,278,500,500,350,556,1000,333,1000,556,333,944,0,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556],
  F3: [250,333,555,500,500,1000,833,278,333,333,500,570,250,333,250,278,500,500,500,500,500,500,500,500,500,500,333,333,570,570,570,500,930,722,667,722,722,667,611,778,778,389,500,778,667,944,722,778,611,778,722,556,667,722,722,1000,722,722,667,333,278,333,581,500,333,500,556,444,556,444,333,500,556,278,333,556,278,833,556,500,556,556,444,389,333,556,500,722,500,500,444,394,220,394,520,761,500,0,333,500,500,1000,500,500,333,1000,556,333,1000,0,667,0,0,333,333,500,500,350,500,1000,333,1000,389,333,722,0,444,722,250,333,500,500,500,500,220,500,333,747,300,500,570,333,747,333,400,570,300,300,333,556,540,250,333,300,330,500,750,750,750,500,722,722,722,722,722,722,1000,722,667,667,667,667,389,389,389,389,722,722,778,778,778,778,778,570,778,722,722,722,722,722,611,556,500,500,500,500,500,500,722,444,444,444,444,444,278,278,278,278,500,556,500,500,500,500,500,570,500,556,556,556,556,500,556,500]
};
// Helvetica-Oblique hat dieselben Breiten wie Helvetica
const FONT_W = { F1: W.F1, F2: W.F2, F3: W.F3, F4: W.F1 };

const PAGE_W = 595.28, PAGE_H = 841.89, M = 50, BOTTOM = 56;
const CONTENT_W = PAGE_W - 2 * M;
const INK = [0.18, 0.12, 0.15], MUTED = [0.49, 0.38, 0.42], PINK = [0.79, 0.23, 0.43], SOFT = [0.99, 0.89, 0.93], LINE = [0.93, 0.78, 0.84];

/* ---------- Zeichensatz: Unicode → WinAnsi (cp1252) ---------- */
const CP1252 = { '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86, '‡': 0x87, 'ˆ': 0x88, '‰': 0x89, 'Š': 0x8a, '‹': 0x8b, 'Œ': 0x8c, 'Ž': 0x8e,
  '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '˜': 0x98, '™': 0x99, 'š': 0x9a, '›': 0x9b, 'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f };
const REPLACE = { '⅓': '1/3', '⅔': '2/3', '⅛': '1/8', '→': '->', '←': '<-', '✓': '', '♥': '', ' ': ' ', ' ': ' ', '​': '', '️': '', '­': '' };

function toBytes(s) {
  const out = [];
  for (const ch of String(s)) {
    let c = ch;
    if (Object.prototype.hasOwnProperty.call(REPLACE, c)) c = REPLACE[c];
    for (const d of c) {
      const cp = d.codePointAt(0);
      if (cp === 9 || cp === 10 || cp === 13) out.push(32);
      else if (cp >= 32 && cp <= 126) out.push(cp);
      else if (cp >= 0xa0 && cp <= 0xff) out.push(cp);
      else if (Object.prototype.hasOwnProperty.call(CP1252, d)) out.push(CP1252[d]);
      else if (cp > 0xffff || (cp >= 0x2600 && cp <= 0x27bf) || (cp >= 0x1f000)) continue;   // Emojis weglassen
      else out.push(63);
    }
  }
  return out;
}
const clean = (s) => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();

function widthOf(bytes, font, size) {
  const t = FONT_W[font];
  let w = 0;
  for (const b of bytes) w += (b >= 32 ? t[b - 32] : t[0]) || t[0];
  return (w * size) / 1000;
}
const strWidth = (s, font, size) => widthOf(toBytes(s), font, size);

/* PDF-Zeichenkette: nur ASCII, alles andere als Oktal-Escape */
function pdfString(bytes) {
  let o = '(';
  for (const b of bytes) {
    if (b === 40 || b === 41 || b === 92) o += '\\' + String.fromCharCode(b);
    else if (b < 32 || b > 126) o += '\\' + ('00' + b.toString(8)).slice(-3);
    else o += String.fromCharCode(b);
  }
  return o + ')';
}

/* Zeilenumbruch nach Wörtern; zu lange Wörter werden zerlegt */
function wrap(text, font, size, maxW) {
  const words = clean(text).split(' ').filter(Boolean);
  const lines = [];
  let cur = '';
  const push = () => { if (cur) lines.push(cur); cur = ''; };
  for (let w of words) {
    while (strWidth(w, font, size) > maxW) {
      let k = w.length;
      while (k > 1 && strWidth(w.slice(0, k), font, size) > maxW) k--;
      if (cur) push();
      lines.push(w.slice(0, k));
      w = w.slice(k);
    }
    const t = cur ? cur + ' ' + w : w;
    if (!cur || strWidth(t, font, size) <= maxW) cur = t;
    else { push(); cur = w; }
  }
  push();
  return lines;
}

/* ---------- JPEG-Kopf lesen (Breite, Höhe, Farbkanäle) ---------- */
function jpegInfo(b) {
  if (!b || b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) { i++; continue; }
    const m = b[i + 1];
    if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7) || m === 0xff) { i += m === 0xff ? 1 : 2; continue; }
    const len = (b[i + 2] << 8) | b[i + 3];
    if ((m >= 0xc0 && m <= 0xcf) && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      return { h: (b[i + 5] << 8) | b[i + 6], w: (b[i + 7] << 8) | b[i + 8], comps: b[i + 9], progressive: m !== 0xc0 && m !== 0xc1 };
    }
    i += 2 + len;
  }
  return null;
}

const n2 = (x) => String(Math.round(x * 100) / 100);
const rg = (c) => `${n2(c[0])} ${n2(c[1])} ${n2(c[2])}`;

/* ---------- Seitenaufbau ---------- */
function build(rec) {
  const pages = [];
  let ops, y;                       // y: Abstand vom oberen Rand
  const newPage = () => { ops = []; pages.push(ops); y = M; };
  const Y = (v) => PAGE_H - v;      // in PDF-Koordinaten
  const ensure = (h) => { if (y + h > PAGE_H - BOTTOM) newPage(); };
  const text = (s, x, base, font, size, color) => {
    const b = toBytes(s);
    if (b.length) ops.push(`BT /${font} ${n2(size)} Tf ${rg(color)} rg ${n2(x)} ${n2(Y(base))} Td ${pdfString(b)} Tj ET`);
  };
  const rect = (x, top, w, h, color) => ops.push(`${rg(color)} rg ${n2(x)} ${n2(Y(top + h))} ${n2(w)} ${n2(h)} re f`);
  const hline = (top, color) => ops.push(`${rg(color)} RG 0.8 w ${n2(M)} ${n2(Y(top))} m ${n2(M + CONTENT_W)} ${n2(Y(top))} l S`);

  newPage();

  // Titel
  const title = clean(rec.title) || 'Rezept';
  for (const ln of wrap(title, 'F3', 27, CONTENT_W)) {
    ensure(33);
    text(ln, M, y + 24, 'F3', 27, INK);
    y += 33;
  }
  rect(M, y + 2, 38, 3, PINK);
  y += 16;

  // Eckdaten
  const metaLines = [clean(rec.meta), rec.books ? 'Rezeptbücher: ' + clean(rec.books) : ''].filter(Boolean);
  for (const m of metaLines) {
    for (const ln of wrap(m, 'F1', 10.5, CONTENT_W)) {
      ensure(15);
      text(ln, M, y + 10, 'F1', 10.5, MUTED);
      y += 15;
    }
  }
  if (metaLines.length) y += 8;

  // Foto (zugeschnitten auf ein Querformat mit runden Ecken)
  let image = null;
  if (rec.photo && rec.photo.bytes) {
    const info = jpegInfo(rec.photo.bytes);
    if (info && (info.comps === 3 || info.comps === 1) && info.w > 0 && info.h > 0) image = { bytes: rec.photo.bytes, ...info };
  }
  if (image) {
    const bw = CONTENT_W, bh = 170, r = 10;
    ensure(bh + 16);
    const s = Math.max(bw / image.w, bh / image.h);
    const dw = image.w * s, dh = image.h * s;
    const x0 = M, top = y, bx = M + (bw - dw) / 2, bt = top + (bh - dh) / 2;
    const k = 0.5523 * r;
    const L = x0, R = x0 + bw, T = Y(top), B = Y(top + bh);
    ops.push('q',
      `${n2(L + r)} ${n2(T)} m ${n2(R - r)} ${n2(T)} l ${n2(R - r + k)} ${n2(T)} ${n2(R)} ${n2(T - r + k)} ${n2(R)} ${n2(T - r)} c`,
      `${n2(R)} ${n2(B + r)} l ${n2(R)} ${n2(B + r - k)} ${n2(R - r + k)} ${n2(B)} ${n2(R - r)} ${n2(B)} c`,
      `${n2(L + r)} ${n2(B)} l ${n2(L + r - k)} ${n2(B)} ${n2(L)} ${n2(B + r - k)} ${n2(L)} ${n2(B + r)} c`,
      `${n2(L)} ${n2(T - r)} l ${n2(L)} ${n2(T - r + k)} ${n2(L + r - k)} ${n2(T)} ${n2(L + r)} ${n2(T)} c h W n`,
      `${n2(dw)} 0 0 ${n2(dh)} ${n2(bx)} ${n2(Y(bt + dh))} cm /Im1 Do`, 'Q');
    image.page = pages.length - 1;
    y += bh + 20;
  }

  const heading = (label) => {
    ensure(46);
    y += 4;
    text(label, M, y + 15, 'F3', 17, PINK);
    y += 22;
    hline(y, LINE);
    y += 12;
  };

  // Zutaten (zweispaltig, wenn alle Zeilen kurz genug sind)
  const ing = (rec.ingredients || []).filter((x) => x && clean(x.text));
  if (ing.length) {
    heading('Zutaten');
    const GAP = 26, colW = (CONTENT_W - GAP) / 2;
    const hOf = (it, w) => (it.head ? 6 + 17 : wrap(it.text, 'F1', 11.5, (w || colW) - 20).length * 16 + 2.5);
    const draw = (it, x, width, pageBreaks) => {
      if (it.head) {
        const label = clean(it.text).replace(/:$/, '');
        y += 6;
        for (const ln of wrap(label, 'F2', 11.5, width)) {
          if (pageBreaks) ensure(18);
          text(ln, x, y + 11.5, 'F2', 11.5, INK);
          y += 17;
        }
        return;
      }
      const lines = wrap(it.text, 'F1', 11.5, width - 20);
      if (pageBreaks) ensure(17);
      ops.push(`${rg(PINK)} RG 0.8 w ${n2(x + 1)} ${n2(Y(y + 11.2))} 8.6 8.6 re S`);
      lines.forEach((ln, i) => {
        if (i && pageBreaks) ensure(16);
        text(ln, x + 20, y + 11, 'F1', 11.5, INK);
        y += 16;
      });
      y += 2.5;
    };
    const short = ing.every((it) => it.head ? strWidth(clean(it.text).replace(/:$/, ''), 'F2', 11.5) <= colW : wrap(it.text, 'F1', 11.5, colW - 20).length <= 3);
    const total = ing.reduce((h, it) => h + hOf(it), 0);
    if (short && ing.length >= 6 && total / 2 < PAGE_H - 2 * M - 120) {
      // beste Trennstelle: möglichst gleich hohe Spalten, bevorzugt vor einer Zwischenüberschrift
      let best = 1, bestScore = Infinity, left = 0;
      for (let k = 1; k < ing.length; k++) {
        left += hOf(ing[k - 1]);
        const score = Math.max(left, total - left) - (ing[k].head ? 14 : 0) + (ing[k - 1].head ? 40 : 0);
        if (score < bestScore) { bestScore = score; best = k; }
      }
      const hs = (arr) => arr.reduce((h, it) => h + hOf(it), 0);
      const L = ing.slice(0, best), R = ing.slice(best);
      ensure(Math.max(hs(L), hs(R)));
      const top = y;
      L.forEach((it) => draw(it, M, colW, false));
      const endL = y;
      y = top;
      R.forEach((it) => draw(it, M + colW + GAP, colW, false));
      y = Math.max(endL, y);
    } else {
      ing.forEach((it) => draw(it, M, CONTENT_W, true));
    }
    y += 10;
  }

  // Zubereitung
  const steps = (rec.steps || []).map(clean).filter(Boolean);
  if (steps.length) {
    heading('Zubereitung');
    steps.forEach((st, idx) => {
      const lines = wrap(st, 'F1', 11.5, CONTENT_W - 26);
      ensure(18);
      text(String(idx + 1), M, y + 12, 'F3', 14, PINK);
      lines.forEach((ln, i) => {
        if (i) ensure(17);
        text(ln, M + 26, y + 11.5, 'F1', 11.5, INK);
        y += 16.5;
      });
      y += 7;
    });
    y += 6;
  }

  // Notizen
  const notes = clean(rec.notes);
  if (notes) {
    heading('Tipps & Notizen');
    for (const ln of wrap(notes, 'F4', 11, CONTENT_W - 14)) {
      ensure(16);
      rect(M, y - 1, 3, 16, SOFT);
      text(ln, M + 14, y + 11, 'F4', 11, MUTED);
      y += 15;
    }
  }

  // Fußzeile
  pages.forEach((p, i) => {
    ops = p;
    const base = PAGE_H - 30;
    text(clean(rec.footer) || 'Meine Rezepte', M, base, 'F1', 8, MUTED);
    if (pages.length > 1) {
      const t = `Seite ${i + 1} von ${pages.length}`;
      text(t, PAGE_W - M - strWidth(t, 'F1', 8), base, 'F1', 8, MUTED);
    }
  });

  return assemble(pages, image, title);
}

/* ---------- PDF-Datei zusammensetzen ---------- */
function assemble(pages, image, title) {
  const chunks = [];
  let size = 0;
  const offsets = [];
  const push = (data) => {
    const b = typeof data === 'string' ? Uint8Array.from(data, (c) => c.charCodeAt(0) & 255) : data;
    chunks.push(b);
    size += b.length;
  };
  const obj = (num, body) => { offsets[num] = size; push(`${num} 0 obj\n${body}\nendobj\n`); };

  const firstPageObj = image ? 9 : 8;          // 1 Katalog, 2 Seiten, 3–6 Schriften, 7 Info, (8 Bild)
  const pageObj = (i) => firstPageObj + i * 2;
  const total = firstPageObj - 1 + pages.length * 2;

  push('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Kids [${pages.map((_, i) => pageObj(i) + ' 0 R').join(' ')}] /Count ${pages.length} >>`);
  ['Helvetica', 'Helvetica-Bold', 'Times-Bold', 'Helvetica-Oblique'].forEach((f, i) => obj(3 + i, `<< /Type /Font /Subtype /Type1 /BaseFont /${f} /Encoding /WinAnsiEncoding >>`));
  const hex = 'FEFF' + Array.from(String(title)).map((ch) => ch.codePointAt(0) > 0xffff ? '003F' : ('0000' + ch.charCodeAt(0).toString(16)).slice(-4)).join('').toUpperCase();
  obj(7, `<< /Title <${hex}> /Producer (Meine Rezepte) >>`);

  if (image) {
    offsets[8] = size;
    push(`8 0 obj\n<< /Type /XObject /Subtype /Image /Width ${image.w} /Height ${image.h} /ColorSpace /${image.comps === 1 ? 'DeviceGray' : 'DeviceRGB'} /BitsPerComponent 8 /Filter /DCTDecode /Length ${image.bytes.length} >>\nstream\n`);
    push(image.bytes);
    push('\nendstream\nendobj\n');
  }
  pages.forEach((ops, i) => {
    const po = pageObj(i), co = po + 1;
    const content = ops.join('\n');
    const xo = image && image.page === i ? ' /XObject << /Im1 8 0 R >>' : '';
    obj(po, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R >>${xo} >> /Contents ${co} 0 R >>`);
    obj(co, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  });

  const xrefAt = size;
  let x = `xref\n0 ${total + 1}\n0000000000 65535 f \n`;
  for (let n = 1; n <= total; n++) x += ('0000000000' + offsets[n]).slice(-10) + ' 00000 n \n';
  push(x + `trailer\n<< /Size ${total + 1} /Root 1 0 R /Info 7 0 R >>\nstartxref\n${xrefAt}\n%%EOF\n`);

  const out = new Uint8Array(size);
  let p = 0;
  for (const c of chunks) { out.set(c, p); p += c.length; }
  return out;
}

const api = { build, jpegInfo, strWidth, wrap, toBytes };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.RezeptPdf = api;
})(typeof window !== 'undefined' ? window : globalThis);
