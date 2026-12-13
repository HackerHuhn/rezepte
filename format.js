/* Formatierung diktierter Rezepte:
   - eine Zutat pro Zeile
   - Zahlwörter (zweihundertfünfzig, anderthalb, ein halber …) werden zu Ziffern
   - gängige Einheiten werden abgekürzt (Gramm → g, Esslöffel → EL)
   - Zubereitung: ein Satz pro Zeile, Zeit-/Mengenangaben als Ziffern */
(function (root) {
'use strict';

const ONES = {
  ein: 1, eins: 1, eine: 1, einen: 1, einem: 1, einer: 1, eines: 1,
  zwei: 2, zwo: 2, drei: 3, vier: 4, 'fünf': 5, fuenf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9,
  zehn: 10, elf: 11, 'zwölf': 12, zwoelf: 12, dreizehn: 13, vierzehn: 14, 'fünfzehn': 15, fuenfzehn: 15,
  sechzehn: 16, siebzehn: 17, achtzehn: 18, neunzehn: 19
};
const TENS = {
  zwanzig: 20, 'dreißig': 30, dreissig: 30, vierzig: 40, 'fünfzig': 50, fuenfzig: 50,
  sechzig: 60, siebzig: 70, achtzig: 80, neunzig: 90
};
const ARTICLE = new Set(['ein', 'eine', 'einen', 'einem', 'einer', 'eines']);
const FR = { viertel: 4, drittel: 3, achtel: 8, zehntel: 10 };
const HALF = /^halb(e|er|es|en|em)?$/;
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

const UNITS = {
  gramm: 'g', gramme: 'g', gr: 'g', kilogramm: 'kg', kilo: 'kg', kilos: 'kg',
  milliliter: 'ml', liter: 'l', zentiliter: 'cl', deziliter: 'dl',
  'esslöffel': 'EL', 'esslöffeln': 'EL', 'eßlöffel': 'EL', essloeffel: 'EL', el: 'EL',
  'teelöffel': 'TL', 'teelöffeln': 'TL', teeloeffel: 'TL', tl: 'TL',
  messerspitze: 'Msp.', messerspitzen: 'Msp.', msp: 'Msp.'
};
/* Diese Einheiten werden direkt an die Zahl geschrieben: 500g, 250ml */
const NOSPACE = new Set(['g', 'kg', 'ml', 'l', 'cl', 'dl']);
const STEP_UNITS = new Set([
  'minute', 'minuten', 'min', 'sekunde', 'sekunden', 'stunde', 'stunden', 'std', 'tag', 'tage', 'tagen',
  'grad', '°c', 'prozent', 'gramm', 'g', 'kilo', 'kilogramm', 'kg', 'milliliter', 'ml', 'liter', 'l',
  'esslöffel', 'teelöffel', 'el', 'tl', 'prise', 'prisen', 'zentimeter', 'cm', 'millimeter', 'mm',
  'stück', 'stücke', 'tasse', 'tassen', 'becher', 'päckchen', 'dose', 'dosen', 'scheibe', 'scheiben',
  'zehe', 'zehen', 'bund', 'handvoll', 'schuss', 'messerspitze', 'messerspitzen', 'würfel'
]);

const cap = (s) => (s ? s.charAt(0).toLocaleUpperCase('de') + s.slice(1) : s);
const fmtNum = (n) => (Number.isInteger(n) ? String(n) : String(n).replace('.', ','));
const coreOf = (t) => t.toLowerCase().replace(/^[(„"“]+/, '').replace(/[.,;:!?)“"]+$/, '');

/* ---------- Zahlwörter ---------- */
function parseWord(w) {
  if (!w) return null;
  if (has(ONES, w)) return ONES[w];
  if (has(TENS, w)) return TENS[w];
  if (w === 'anderthalb') return 1.5;
  let m = w.match(/^(.+)einhalb$/);
  if (m) { const a = parseWord(m[1]); return a != null && Number.isInteger(a) ? a + 0.5 : null; }
  let i = w.indexOf('tausend');
  if (i >= 0) {
    const L = i === 0 ? 1 : parseWord(w.slice(0, i));
    let r = w.slice(i + 7);
    if (r.indexOf('und') === 0) r = r.slice(3);
    const R = r ? parseWord(r) : 0;
    if (!Number.isInteger(L) || !Number.isInteger(R) || L < 1 || L >= 1000 || R < 0 || R >= 1000) return null;
    return L * 1000 + R;
  }
  i = w.indexOf('hundert');
  if (i >= 0) {
    const L = i === 0 ? 1 : parseWord(w.slice(0, i));
    let r = w.slice(i + 7);
    if (r.indexOf('und') === 0) r = r.slice(3);
    const R = r ? parseWord(r) : 0;
    if (!Number.isInteger(L) || !Number.isInteger(R) || L < 1 || L > 9 || R < 0 || R >= 100) return null;
    return L * 100 + R;
  }
  for (let k = 1; k < w.length - 3; k++) {
    if (w.substr(k, 3) === 'und') {
      const a = has(ONES, w.slice(0, k)) ? ONES[w.slice(0, k)] : null;
      const b = has(TENS, w.slice(k + 3)) ? TENS[w.slice(k + 3)] : null;
      if (a >= 1 && a <= 9 && b) return a + b;
    }
  }
  return null;
}

const DIGITS = /^(\d+([.,]\d+)?(\/\d+)?|\d+[-–]\d+|[½¼¾⅓⅔])$/;

/* Liest ab Position i eine Mengenangabe. Gibt {text, next} oder null zurück. */
function parseNumberAt(tokens, i) {
  const t0 = tokens[i];
  if (t0 == null) return null;
  const lc = t0.toLowerCase();
  let text, j;
  if (DIGITS.test(t0)) {
    text = t0; j = i + 1;
  } else {
    const fm = lc.match(/^(ein|zwei|drei|vier|fünf)?(viertel|drittel|achtel)$/);
    if (fm) {
      text = (fm[1] ? ONES[fm[1]] : 1) + '/' + FR[fm[2]]; j = i + 1;
    } else if (HALF.test(lc)) {
      text = '1/2'; j = i + 1;
    } else {
      let v = parseWord(lc);
      if (v == null) return null;
      j = i + 1;
      if (Number.isInteger(v)) {
        for (;;) {
          const n = (tokens[j] || '').toLowerCase();
          if (!n) break;
          if (n === 'hundert' && v >= 1 && v <= 9) { v *= 100; j++; continue; }
          if (n === 'tausend' && v >= 1 && v < 1000) { v *= 1000; j++; continue; }
          const w = parseWord(n);
          if (w != null && Number.isInteger(w) && !ARTICLE.has(n) && w > 0) {
            if (v >= 1000 && v % 1000 === 0 && w < 1000) { v += w; j++; continue; }
            if (v >= 100 && v % 100 === 0 && v % 1000 !== 0 && w < 100) { v += w; j++; continue; }
          }
          break;
        }
      }
      const n1 = (tokens[j] || '').toLowerCase();
      if (Number.isInteger(v) && v === 1 && ARTICLE.has(lc) && HALF.test(n1)) { text = '1/2'; j++; }
      else if (Number.isInteger(v) && has(FR, n1)) { text = v + '/' + FR[n1]; j++; }
      else text = fmtNum(v);
    }
  }
  const sep = (tokens[j] || '').toLowerCase();
  if (sep === 'bis' || sep === 'oder') {
    const r = parseNumberAt(tokens, j + 1);
    if (r) return { text: text + ' ' + sep + ' ' + r.text, next: r.next };
  }
  return { text, next: j };
}

/* ---------- Schutz vor falschem Trennen ---------- */
function protect(t) {
  t = t.replace(/\r\n?/g, '\n');
  t = t.replace(/\([^()]*\)/g, (m) => m.replace(/,/g, '').replace(/\./g, '').replace(/;/g, ''));
  t = t.replace(/(\d)([.,])(\d)/g, (m, a, s, b) => a + (s === ',' ? '' : '') + b);
  t = t.replace(/z\.\s?B\./gi, (m) => m.replace(/\./g, ''));
  t = t.replace(/(^|\n)([ \t]*\d+)\.(?=[ \t])/g, (m, a, b) => a + b + '');
  t = t.replace(/\b([Cc]a|[Ee]vtl|[Gg]gf|etc|[Bb]zw|Msp|Pck|Pkg|Stk|St|Min|Std|[Ii]nkl|max|zzgl|vgl|usw)\.(?=\s+[a-zäöüß0-9])/g, (m) => m.slice(0, -1) + '');
  return t;
}
const restore = (t) => t.replace(//g, ',').replace(//g, '.').replace(//g, ';');
const hardSplit = (t) => t.replace(/;/g, '\n').replace(/([.!?])(\s+|$)/g, '$1\n').split('\n');

/* ---------- Zutaten ---------- */
const MODS = /^(ca\.?|circa|etwa|ungefähr|rund)$/i;

function isQuantityStart(tok) {
  if (!tok) return false;
  const c = coreOf(tok);
  return /^\d/.test(tok) || /^[½¼¾⅓⅔]/.test(tok) || parseWord(c) != null || HALF.test(c) ||
    /^(ca|circa|etwa|etwas|ungefähr|rund|anderthalb)$/.test(c) || /^(ein|zwei|drei|vier|fünf)?(viertel|drittel|achtel)$/.test(c);
}

function formatIngredientLine(line) {
  let s = line.trim().replace(/^[-–•*]\s+/, '').replace(/^(und|dann|noch|außerdem|sowie|plus)\s+/i, '').replace(/[\s,;.]+$/, '');
  if (!s) return '';
  if (/:$/.test(s)) return cap(s);
  const tokens = s.split(/\s+/);
  let p = 0;
  while (p < tokens.length - 1 && MODS.test(tokens[p])) p++;
  const first = tokens[p].toLowerCase();
  const next = (tokens[p + 1] || '').toLowerCase();
  if (ARTICLE.has(first) && /^(bisschen|wenig)$/.test(next)) {
    tokens.splice(p, 2, 'etwas');
  } else if (ARTICLE.has(first) && next === 'paar') {
    /* „ein paar“ bleibt stehen */
  } else {
    const r = parseNumberAt(tokens, p);
    if (r) {
      tokens.splice(p, r.next - p, r.text);
      const u = tokens[p + 1];
      if (u) {
        const m = u.match(/^(.*?)([.,;]*)$/);
        const key = m[1].toLowerCase();
        const unit = has(UNITS, key) ? UNITS[key] : (NOSPACE.has(key) ? key : null);
        if (unit) {
          const tail = unit.slice(-1) === '.' ? '' : m[2];
          if (NOSPACE.has(unit) && /^\d+([.,]\d+)?$/.test(tokens[p])) tokens.splice(p, 2, tokens[p] + unit + tail);
          else tokens[p + 1] = unit + tail;
        }
      }
    }
  }
  return cap(tokens.join(' '));
}

const UNIT_LIKE = new Set(Object.keys(UNITS).concat([
  'g', 'kg', 'ml', 'l', 'cl', 'dl', 'el', 'tl', 'prise', 'prisen', 'packung', 'packungen', 'päckchen', 'becher',
  'tasse', 'tassen', 'dose', 'dosen', 'bund', 'stück', 'stücke', 'scheibe', 'scheiben', 'zehe', 'zehen',
  'handvoll', 'schuss', 'würfel', 'glas', 'gläser', 'tüte', 'tüten', 'blatt', 'blätter', 'pck', 'pkg', 'stängel', 'zweig', 'zweige'
]));
const NO_SPLIT_PREV = new Set(['ca', 'ca.', 'circa', 'etwa', 'ungefähr', 'rund', 'bis', 'oder', 'und', 'plus', 'zu', 'mit', 'von', 'in', 'auf', 'pro', 'je',
  'bei', 'nach', 'für', 'vor', 'um', 'an', 'aus', 'über', 'unter', 'nur', 'als', 'type', 'typ', 'größe', 'nr', 'nr.', 'klasse', 'stufe']);
const NOT_AN_ITEM = new Set(['grad', 'prozent', 'minute', 'minuten', 'sekunde', 'sekunden', 'stunde', 'stunden', 'tag', 'tage', 'tagen', 'uhr', 'mal', 'cm', 'zentimeter', 'mm', 'millimeter']);

/* Beginnt an Position i (Menge r) eine neue Zutat? Ja, wenn eine Einheit folgt (200 Gramm, eine Prise),
   ein großgeschriebenes Hauptwort (ein Ei, 3 Eier) oder „ein bisschen/wenig/paar“. */
function startsItem(toks, i, r) {
  const raw = toks[r.next] || '';
  if (!raw) return false;
  const u = raw.toLowerCase().replace(/[.,;]+$/, '');
  if (NOT_AN_ITEM.has(u)) return false;
  if (UNIT_LIKE.has(u)) return true;
  const first = toks[i].toLowerCase();
  if (r.next === i + 1 && (first === 'ein' || first === 'eine') && /^(bisschen|wenig|paar)$/.test(u)) return true;
  return /^[A-ZÄÖÜ]/.test(raw);
}

/* Diktat ohne Satzzeichen: „zwei Eier zweihundert Gramm Mehl eine Prise Salz“.
   Nur wenn die Zeile mit einer Menge beginnt, wird vor jeder weiteren Menge mit Einheit getrennt. */
const ATTACHED = /^\d+([.,]\d+)?(g|kg|ml|l|cl|dl)$/i;
const qtyAt = (toks, i) => parseNumberAt(toks, i) || (ATTACHED.test(toks[i]) ? { text: toks[i], next: i + 1, attached: true } : null);

function splitByQuantities(item) {
  const toks = item.split(/\s+/);
  if (toks.length < 3) return [item];
  let p = 0;
  while (p < toks.length - 1 && MODS.test(toks[p])) p++;
  const r0 = qtyAt(toks, p);
  if (!r0) return [item];
  const out = [];
  let cur = toks.slice(0, r0.next);
  let i = r0.next;
  while (i < toks.length) {
    const r = qtyAt(toks, i);
    if (r) {
      const prev = toks[i - 1].toLowerCase();
      if (!NO_SPLIT_PREV.has(prev) && (r.attached || startsItem(toks, i, r))) {
        out.push(cur.join(' '));
        cur = toks.slice(i, r.next);
      } else {
        cur = cur.concat(toks.slice(i, r.next));
      }
      i = r.next;
    } else {
      cur.push(toks[i]);
      i++;
    }
  }
  out.push(cur.join(' '));
  return out;
}

function formatIngredients(text) {
  const out = [];
  const lines = hardSplit(protect(String(text || ''))).map((l) => l.trim()).filter(Boolean);
  for (const seg of lines) {
    // an Kommas trennen, aber „fein gehackt“ bleibt bei der Zutat
    const pieces = seg.split(/\s*,\s*/).filter((x) => x.trim());
    const items = [];
    for (const pc of pieces) {
      const first = pc.trim().split(/\s+/)[0];
      const startsNew = !items.length || /^[A-ZÄÖÜ]/.test(first) || isQuantityStart(first);
      if (startsNew) items.push(pc.trim()); else items[items.length - 1] += ', ' + pc.trim();
    }
    for (const item of items) {
      // „… und zwei Eier“ trennen, „Salz und Pfeffer“ nicht
      const parts = item.split(/\s+und\s+/i);
      const res = [parts[0]];
      for (let k = 1; k < parts.length; k++) {
        const first = parts[k].trim().split(/\s+/)[0];
        if (isQuantityStart(first) && !/^(ein|eine|einen)$/i.test(parts[k - 1].trim().split(/\s+/).pop() || '')) res.push(parts[k]);
        else res[res.length - 1] += ' und ' + parts[k];
      }
      res.forEach((r) => splitByQuantities(r).forEach((q) => { const f = formatIngredientLine(restore(q)); if (f) out.push(f); }));
    }
  }
  return out.join('\n');
}

/* ---------- Zubereitung ---------- */
function convertStepNumbers(sentence) {
  const toks = sentence.split(/\s+/).filter(Boolean).map((t) => {
    const m = t.match(/^([(„"“]*)(.*?)([.,;:!?)“"]*)$/);
    return { pre: m[1], core: m[2], post: m[3] };
  });
  const cores = toks.map((t) => t.core);
  const out = [];
  for (let i = 0; i < toks.length;) {
    const r = DIGITS.test(cores[i]) ? null : parseNumberAt(cores, i);
    if (r) {
      const last = toks[r.next - 1];
      const unit = toks[r.next];
      if (!last.post && unit && STEP_UNITS.has(unit.core.toLowerCase())) {
        out.push({ pre: toks[i].pre, core: r.text, post: '' });
        i = r.next;
        continue;
      }
    }
    out.push(toks[i]);
    i++;
  }
  return out.map((t) => t.pre + t.core + t.post).join(' ');
}

function formatSteps(text) {
  const out = [];
  const lines = protect(String(text || '')).replace(/([.!?])(\s+)/g, '$1\n').split('\n');
  for (let l of lines) {
    l = restore(l).trim();
    if (!l) continue;
    l = l.replace(/^(\d+[.)]\s+|[-–•*]\s+)/, '');
    const sm = l.match(/^schritt\s+(\S+?)[:.]?\s+(.*)$/i);
    if (sm && (/^\d+$/.test(sm[1]) || parseWord(coreOf(sm[1])) != null)) l = sm[2];
    l = convertStepNumbers(l);
    if (l) out.push(cap(l));
  }
  return out.join('\n');
}

/* Formatiert nur den Teil eines Textes, der sich gegenüber „before“ geändert hat
   (ganze Zeilen). So bleiben von Hand getippte Zeilen unangetastet. */
function formatChanged(before, after, fn) {
  if (before === after) return after;
  let a = 0;
  const max = Math.min(before.length, after.length);
  while (a < max && before[a] === after[a]) a++;
  let b = 0;
  while (b < max - a && before[before.length - 1 - b] === after[after.length - 1 - b]) b++;
  const mEnd = after.length - b;   // Ende des geänderten Bereichs (exklusiv)
  const ls = a === 0 ? 0 : (after[a] === '\n' ? a + 1 : after.lastIndexOf('\n', a - 1) + 1);
  let le = after.indexOf('\n', Math.max(mEnd - 1, ls));
  if (le < 0) le = after.length;
  if (le < ls) return after;
  const seg = after.slice(ls, le);
  if (!seg.trim()) return after;
  return after.slice(0, ls) + fn(seg) + after.slice(le);
}

const api = { parseWord, parseNumberAt, formatIngredients, formatIngredientLine, formatSteps, formatChanged };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.RezeptFormat = api;
})(typeof window !== 'undefined' ? window : globalThis);
