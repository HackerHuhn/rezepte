/* Portionen umrechnen:
   - Mengen am Zeilenanfang werden mit einem Faktor multipliziert (500g, 1 1/2 l, 2 bis 3 Eier, ½ TL …)
   - sinnvoll gerundet (Gramm in 5er-Schritten, Löffel in Vierteln, Stückzahlen in Hälften)
   - Einheiten wechseln bei Bedarf (1000g → 1kg, 0,5l → 500ml)
   - Mehrzahl und Einzahl passen sich an (1 Ei → 2 Eier, 2 Äpfel → 1 Apfel) */
(function (root) {
'use strict';

const GLYPH = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
const NUM = '(?:\\d+\\s*[½¼¾⅓⅔⅛]|\\d+\\s+\\d+\\/\\d+|\\d+[.,]\\d+|\\d+\\/\\d+|\\d+|[½¼¾⅓⅔⅛])';
const LINE = new RegExp('^((?:ca\\.?|circa|etwa|ungefähr|rund)\\s+)?(' + NUM + ')(?:(\\s*(?:bis|oder|-|–)\\s*)(' + NUM + '))?(\\s*)(.*)$', 'i');
const UNIT_RE = /^(kilogramm|milliliter|zentiliter|deziliter|esslöffel|teelöffel|gramm|liter|kilo|msp\.?|kg|mg|ml|cl|dl|el|tl|cm|mm|g|l)(?![A-Za-zÄÖÜäöüß])/i;

function parseNum(t) {
  t = t.trim();
  let m;
  if ((m = t.match(/^(\d+)\s*([½¼¾⅓⅔⅛])$/))) return +m[1] + GLYPH[m[2]];
  if ((m = t.match(/^(\d+)\s+(\d+)\/(\d+)$/))) return +m[3] ? +m[1] + (+m[2]) / (+m[3]) : NaN;
  if ((m = t.match(/^(\d+)\/(\d+)$/))) return +m[2] ? (+m[1]) / (+m[2]) : NaN;
  if (Object.prototype.hasOwnProperty.call(GLYPH, t)) return GLYPH[t];
  if (/^\d{1,3}\.\d{3}$/.test(t)) return +t.replace('.', '');          // 1.000 = tausend
  if (/^\d+[.,]\d+$/.test(t)) return parseFloat(t.replace(',', '.'));
  if (/^\d+$/.test(t)) return +t;
  return NaN;
}

/* ---------- Zahlen schön schreiben ---------- */
const roundTo = (v, step) => Math.round(v / step + 1e-9) * step;
function decFmt(v) {
  const r = Math.round(v * 100) / 100;
  return String(r).replace('.', ',');
}
function fracFmt(v) {
  let whole = Math.floor(v + 1e-9);
  const q = Math.round((v - whole) * 4) / 4;
  let g = '';
  if (q >= 1) whole += 1; else if (q === 0.25) g = '¼'; else if (q === 0.5) g = '½'; else if (q === 0.75) g = '¾';
  const w = whole ? String(whole) : '';
  return w + (w && g ? ' ' : '') + g || '0';
}
const stepSmall = (v) => (v < 10 ? 0.5 : v < 100 ? 1 : 5);   // Gramm / Milliliter
const clamp = (v, step) => (v < step ? step : v);

/* ---------- Hauptwörter (Einzahl ↔ Mehrzahl) ---------- */
// [Einzahl, Mehrzahl, Geschlecht]; gleiche Formen halten die Suche an (z. B. „1 Bund Frühlingszwiebeln“)
const NOUN_LIST = [
  ['Ei', 'Eier', 'n'], ['Eigelb', 'Eigelbe', 'n'], ['Eiweiß', 'Eiweiße', 'n'],
  ['Zwiebel', 'Zwiebeln', 'f'], ['Schalotte', 'Schalotten', 'f'], ['Frühlingszwiebel', 'Frühlingszwiebeln', 'f'],
  ['Knoblauchzehe', 'Knoblauchzehen', 'f'], ['Zehe', 'Zehen', 'f'],
  ['Karotte', 'Karotten', 'f'], ['Möhre', 'Möhren', 'f'], ['Kartoffel', 'Kartoffeln', 'f'], ['Süßkartoffel', 'Süßkartoffeln', 'f'],
  ['Tomate', 'Tomaten', 'f'], ['Gurke', 'Gurken', 'f'], ['Paprikaschote', 'Paprikaschoten', 'f'], ['Paprika', 'Paprikas', 'f'],
  ['Aubergine', 'Auberginen', 'f'], ['Chilischote', 'Chilischoten', 'f'], ['Rübe', 'Rüben', 'f'], ['Knolle', 'Knollen', 'f'],
  ['Zitrone', 'Zitronen', 'f'], ['Orange', 'Orangen', 'f'], ['Limette', 'Limetten', 'f'], ['Banane', 'Bananen', 'f'],
  ['Apfel', 'Äpfel', 'm'], ['Birne', 'Birnen', 'f'], ['Pfirsich', 'Pfirsiche', 'm'], ['Pflaume', 'Pflaumen', 'f'],
  ['Kirsche', 'Kirschen', 'f'], ['Feige', 'Feigen', 'f'], ['Dattel', 'Datteln', 'f'], ['Mandel', 'Mandeln', 'f'],
  ['Walnuss', 'Walnüsse', 'f'], ['Nuss', 'Nüsse', 'f'], ['Pilz', 'Pilze', 'm'], ['Champignon', 'Champignons', 'm'],
  ['Wurst', 'Würste', 'f'], ['Kugel', 'Kugeln', 'f'], ['Stange', 'Stangen', 'f'], ['Zweig', 'Zweige', 'm'],
  ['Zimtstange', 'Zimtstangen', 'f'], ['Vanilleschote', 'Vanilleschoten', 'f'], ['Nelke', 'Nelken', 'f'],
  ['Lorbeerblatt', 'Lorbeerblätter', 'n'], ['Schote', 'Schoten', 'f'],
  ['Prise', 'Prisen', 'f'], ['Messerspitze', 'Messerspitzen', 'f'], ['Dose', 'Dosen', 'f'], ['Packung', 'Packungen', 'f'],
  ['Tasse', 'Tassen', 'f'], ['Scheibe', 'Scheiben', 'f'], ['Glas', 'Gläser', 'n'], ['Tüte', 'Tüten', 'f'],
  ['Flasche', 'Flaschen', 'f'], ['Kapsel', 'Kapseln', 'f'], ['Platte', 'Platten', 'f'], ['Rolle', 'Rollen', 'f'],
  ['Bund', 'Bund', 'n'], ['Stück', 'Stück', 'n'], ['Becher', 'Becher', 'm'], ['Päckchen', 'Päckchen', 'n'],
  ['Handvoll', 'Handvoll', 'f'], ['Schuss', 'Schuss', 'm'], ['Würfel', 'Würfel', 'm'], ['Blatt', 'Blatt', 'n'],
  ['Bündel', 'Bündel', 'n'], ['Schälchen', 'Schälchen', 'n'], ['Portion', 'Portionen', 'f']
];
const SG = new Map(), PL = new Map();
NOUN_LIST.forEach(([sg, pl, g]) => { const e = { sg, pl, g }; SG.set(sg, e); if (!PL.has(pl)) PL.set(pl, e); });
const ADJ_STOP = new Set(['oder', 'und', 'aber', 'über', 'unter', 'etwa', 'circa', 'sehr', 'mehr', 'weder', 'sonder', 'außer']);

function adaptAdjective(tok, plural, gender) {
  if (!/^[a-zäöüß]{4,}$/.test(tok) || ADJ_STOP.has(tok)) return tok;
  if (plural) return /(er|es)$/.test(tok) ? tok.slice(0, -2) + 'e' : tok;
  if (!/e$/.test(tok)) return tok;
  return gender === 'm' ? tok + 'r' : gender === 'n' ? tok.slice(0, -1) + 'es' : tok;
}

/* Passt das erste Hauptwort hinter der Menge an (und davorstehende Adjektive). */
function adaptRest(rest, plural) {
  const parts = rest.split(/(\s+)/);
  let seen = 0;
  for (let i = 0; i < parts.length && seen < 4; i += 2) {
    const raw = parts[i];
    if (!raw) continue;
    seen++;
    if (raw.indexOf('(') >= 0) break;
    const m = raw.match(/^([„"]*)([^\s,;.()"“]+)([,;.)"“]*)$/);
    if (!m) continue;
    const e = SG.get(m[2]) || PL.get(m[2]);
    if (e) {
      parts[i] = m[1] + (plural ? e.pl : e.sg) + m[3];
      for (let k = i - 2; k >= 0; k -= 2) parts[k] = adaptAdjective(parts[k], plural, e.g);
      break;
    }
    if (/[,;]$/.test(raw)) break;
  }
  return parts.join('');
}

/* ---------- Einheiten ---------- */
const UNITS = {
  g: ['mass', 1, false], gramm: ['mass', 1, true], kg: ['mass', 1000, false], kilogramm: ['mass', 1000, true], kilo: ['mass', 1000, true],
  ml: ['vol', 1, false], milliliter: ['vol', 1, true], l: ['vol', 1000, false], liter: ['vol', 1000, true],
  cl: ['dec', 1, false], zentiliter: ['dec', 1, true], dl: ['dec', 1, false], deziliter: ['dec', 1, true],
  mg: ['dec', 1, false], cm: ['dec', 1, false], mm: ['dec', 1, false],
  el: ['spoon', 1, false], esslöffel: ['spoon', 1, true], tl: ['spoon', 1, false], teelöffel: ['spoon', 1, true],
  'msp.': ['pinch', 1, false], msp: ['pinch', 1, false]
};

function fmtMassVol(kind, wordStyle, key, aBase, bBase, hasB) {
  // aBase/bBase: Werte in g bzw. ml
  const top = Math.max(aBase, hasB ? bBase : 0);
  const small = kind === 'mass' ? 'g' : 'ml', big = kind === 'mass' ? 'kg' : 'l';
  const word = { g: 'Gramm', kg: key === 'kilo' ? 'Kilo' : 'Kilogramm', ml: 'Milliliter', l: 'Liter' };
  const one = (v, step) => decFmt(clamp(roundTo(v, step), step));
  let useBig = top >= 1000;
  if (!useBig) {
    const step = stepSmall(top);
    if (roundTo(top, step) >= 1000) useBig = true;
  }
  if (useBig) {
    return { a: one(aBase / 1000, 0.05), b: hasB ? one(bBase / 1000, 0.05) : null, unit: wordStyle ? word[big] : big, value: top / 1000 };
  }
  const step = stepSmall(top);
  return { a: one(aBase, step), b: hasB ? one(bBase, step) : null, unit: wordStyle ? word[small] : small, value: top };
}

/* ---------- Eine Zutatenzeile umrechnen ---------- */
function scaleLine(line, f) {
  if (!(f > 0) || Math.abs(f - 1) < 1e-9 || typeof line !== 'string') return line;
  const m = line.match(LINE);
  if (!m) return line;
  const mod = m[1] || '';
  const a = parseNum(m[2]);
  const sepRaw = m[3] || '';
  const hasB = m[4] != null;
  const b = hasB ? parseNum(m[4]) : null;
  const sp = m[5];
  const rest = m[6];
  if (!(a > 0) || (hasB && !(b > 0))) return line;
  if (/^[.):]/.test(rest)) return line;                                   // „1. Schritt“
  const um = rest.match(UNIT_RE);
  if (!um && sp === '' && /^[A-Za-zÄÖÜäöüß]/.test(rest)) return line;     // „405er Mehl“

  if (um) {
    const key = um[1].toLowerCase();
    const info = UNITS[key];
    const after = rest.slice(um[0].length);
    if (info[0] === 'mass' || info[0] === 'vol') {
      const r = fmtMassVol(info[0], info[2], key, a * info[1] * f, hasB ? b * info[1] * f : 0, hasB);
      return mod + r.a + (hasB ? sepRaw + r.b : '') + sp + r.unit + after;
    }
    if (info[0] === 'dec') {
      const A = a * f, B = hasB ? b * f : 0;
      const st = (v) => (v < 10 ? 0.5 : 1);
      const qa = decFmt(clamp(roundTo(A, st(A)), st(A)));
      const qb = hasB ? decFmt(clamp(roundTo(B, st(B)), st(B))) : '';
      return mod + qa + (hasB ? sepRaw + qb : '') + sp + um[1] + after;
    }
    // Löffel / Messerspitze
    const step = info[0] === 'pinch' ? 0.5 : 0.25;
    const st = (v) => (v >= 5 ? 0.5 : step);
    const A = a * f, B = hasB ? b * f : 0;
    const qa = fracFmt(clamp(roundTo(A, st(A)), st(A)));
    const qb = hasB ? fracFmt(clamp(roundTo(B, st(B)), st(B))) : '';
    return mod + qa + (hasB ? sepRaw + qb : '') + sp + um[1] + after;
  }

  // Stückzahlen und Packungen (Eier, Zwiebeln, 1 Dose …)
  const st = (v) => (v >= 10 ? 1 : v >= 1 ? 0.5 : 0.25);
  const A = clamp(roundTo(a * f, st(a * f)), 0.25);
  const B = hasB ? clamp(roundTo(b * f, st(b * f)), 0.25) : 0;
  const top = hasB ? Math.max(A, B) : A;
  const qty = fracFmt(A) + (hasB ? sepRaw + fracFmt(B) : '');
  return mod + qty + sp + adaptRest(rest, top > 1.0001);
}

/* ---------- Portionsangabe ---------- */
function parseServings(s) {
  s = String(s == null ? '' : s).trim();
  const m = s.match(/^(ca\.?\s*)?(\d{1,3})(?:\s*([A-Za-zÄÖÜäöüß.]+))?$/i);
  if (!m) return null;
  const n = +m[2];
  if (!n) return null;
  const word = m[3] || '';
  if (/^(cm|mm|zentimeter|l|ml|liter|kg|g|gramm|min\.?|minuten|std\.?|stunden?)$/i.test(word)) return null;
  if (/(form|formen|blech|bleche|laib|laibe|kasten|kästen|pfanne|pfannen|topf|töpfe)$/i.test(word)) return null;
  return { n, prefix: m[1] || '', word };
}
function servingsLabel(sv, n) {
  const w = sv.word;
  let word = w;
  if (!w || /^portion(en)?$/i.test(w)) word = n === 1 ? 'Portion' : 'Portionen';
  else if (/^person(en)?$/i.test(w)) word = n === 1 ? 'Person' : 'Personen';
  return sv.prefix + n + ' ' + word;
}

const api = { scaleLine, parseServings, servingsLabel, parseNum };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.RezeptScale = api;
})(typeof window !== 'undefined' ? window : globalThis);
