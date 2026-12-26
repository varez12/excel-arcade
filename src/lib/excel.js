// Mesin mini rumus Excel: VLOOKUP, HLOOKUP, MATCH, INDEX, CHOOSE, COUNT, COUNTIF, COUNTIFS, SUMIF, SUMIFS.
// Semua jawaban siswa DIEVALUASI sungguhan terhadap data grid, sehingga
// rumus apa pun yang menghasilkan jawaban benar tetap diterima, dan
// kesalahan menghasilkan error asli Excel (#N/A, #REF!, #VALUE!, #NAME?).
//
// Token argumen:
//   {t:'str', v}    -> teks dalam kutip  "Bandung"
//   {t:'num', v}    -> angka             3
//   {t:'bool', v}   -> TRUE / FALSE
//   {t:'range', v}  -> range sel         A2:F14
//   {t:'ref', v}    -> satu sel          H2
//   {t:'bad', v, err, msg} -> token yang memicu error (mis. teks tanpa kutip)

import { parseRange, parseRef } from './sheet';
import { getArgSep } from './prefs';

const E = (error, msg, extra = {}) => ({ error, msg, ...extra });

function scalar(tok, grid, name = 'Argumen') {
  if (!tok) return E('#N/A', `${name} belum diisi.`);
  switch (tok.t) {
    case 'str':
      return { v: String(tok.v) };
    case 'num':
      return { v: Number(tok.v) };
    case 'bool':
      return { v: !!tok.v };
    case 'ref': {
      const p = parseRef(tok.v);
      if (!p) return E('#REF!', `Alamat sel ${tok.v} tidak valid.`);
      const val = grid[p.r]?.[p.c];
      return { v: val === '' || val == null ? 0 : val, cell: p };
    }
    case 'range':
      return E('#VALUE!', `${name} harus berupa SATU nilai, bukan range sel (${tok.v}).`);
    case 'bad':
      return E(tok.err || '#NAME?', tok.msg || 'Teks harus diapit tanda kutip "..."');
    default:
      return E('#VALUE!', 'Argumen tidak dikenali.');
  }
}

function range(tok, grid, name = 'Argumen') {
  if (!tok) return E('#N/A', `${name} belum diisi.`);
  if (tok.t === 'range' || tok.t === 'ref') {
    const R = parseRange(tok.v);
    if (!R) return E('#REF!', `Range ${tok.v} tidak valid.`);
    const vals = [];
    for (let r = R.r1; r <= R.r2; r++) {
      const row = [];
      for (let c = R.c1; c <= R.c2; c++) row.push(grid[r]?.[c] ?? '');
      vals.push(row);
    }
    return { R, vals, h: R.r2 - R.r1 + 1, w: R.c2 - R.c1 + 1 };
  }
  if (tok.t === 'bad') return E(tok.err || '#NAME?', tok.msg || 'Argumen tidak valid.');
  return E('#VALUE!', `${name} harus berupa RANGE sel (contoh A2:D10), bukan "${tok.v}".`);
}

function toNum(x) {
  if (typeof x === 'number') return x;
  if (typeof x === 'boolean') return x ? 1 : 0;
  if (typeof x === 'string' && x.trim() !== '' && !isNaN(Number(x))) return Number(x);
  return null;
}

/** Kesamaan ala Excel: teks tidak peka huruf besar/kecil, teks ≠ angka */
export function same(a, b) {
  if (typeof a === 'string' && typeof b === 'string') return a.toLowerCase() === b.toLowerCase();
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 1e-9;
  if (typeof a === 'boolean' && typeof b === 'boolean') return a === b;
  return false;
}

function cmp(a, b) {
  if (typeof a === 'number' && typeof b === 'number') return a < b ? -1 : a > b ? 1 : 0;
  if (typeof a === 'string' && typeof b === 'string') {
    const x = a.toLowerCase();
    const y = b.toLowerCase();
    return x < y ? -1 : x > y ? 1 : 0;
  }
  return null; // beda tipe -> dilewati
}

/** mode 0 = persis, 1 = terbesar ≤ (data naik), -1 = terkecil ≥ (data turun) */
function findIn(vec, lv, mode) {
  if (mode === 0) {
    for (let i = 0; i < vec.length; i++) if (same(vec[i], lv)) return i;
    return -1;
  }
  let best = -1;
  for (let i = 0; i < vec.length; i++) {
    const c = cmp(vec[i], lv);
    if (c === null) continue;
    if (mode === 1 ? c <= 0 : c >= 0) best = i;
    else break;
  }
  return best;
}

function boolArg(tok, grid, dflt = true) {
  if (!tok) return { v: dflt };
  const b = scalar(tok, grid, 'range_lookup');
  if (b.error) return b;
  if (typeof b.v === 'boolean') return { v: b.v };
  const n = toNum(b.v);
  if (n === null) return E('#VALUE!', 'range_lookup harus TRUE/FALSE (atau 1/0).');
  return { v: n !== 0 };
}

function intArg(tok, grid, name) {
  const s = scalar(tok, grid, name);
  if (s.error) return s;
  const n = toNum(s.v);
  if (n === null) return E('#VALUE!', `${name} harus berupa angka.`);
  return { v: Math.trunc(n) };
}

/** Pencocokan kriteria ala Excel untuk COUNTIF / COUNTIFS / SUMIF / SUMIFS */
function matchCriteria(cellVal, critVal) {
  if (typeof critVal === 'number') {
    return typeof cellVal === 'number' && Math.abs(cellVal - critVal) < 1e-9;
  }
  if (typeof critVal === 'boolean') {
    return typeof cellVal === 'boolean' && cellVal === critVal;
  }
  const s = String(critVal);
  const m = /^(>=|<=|<>|>|<|=)(.*)$/.exec(s);
  if (m) {
    const op = m[1];
    const rhs = m[2].trim();
    const rhsNum = rhs !== '' && !isNaN(Number(rhs)) ? Number(rhs) : null;

    if (op === '=' && rhs === '') return cellVal === '' || cellVal == null;
    if (op === '<>' && rhs === '') return cellVal !== '' && cellVal != null;

    if (op === '>' || op === '<' || op === '>=' || op === '<=') {
      if (typeof cellVal === 'number' && rhsNum !== null) {
        if (op === '>') return cellVal > rhsNum;
        if (op === '<') return cellVal < rhsNum;
        if (op === '>=') return cellVal >= rhsNum;
        return cellVal <= rhsNum;
      }
      if (typeof cellVal === 'string' && cellVal !== '' && rhsNum === null) {
        const c = cmp(cellVal, rhs);
        if (c === null) return false;
        if (op === '>') return c > 0;
        if (op === '<') return c < 0;
        if (op === '>=') return c >= 0;
        return c <= 0;
      }
      return false;
    }

    const eq =
      rhsNum !== null
        ? typeof cellVal === 'number' && Math.abs(cellVal - rhsNum) < 1e-9
        : typeof cellVal === 'string' && same(cellVal, rhs);
    return op === '=' ? eq : !eq;
  }

  if (typeof cellVal === 'number' && s.trim() !== '' && !isNaN(Number(s))) {
    return Math.abs(cellVal - Number(s)) < 1e-9;
  }
  if (typeof cellVal === 'string' && (s.includes('*') || s.includes('?'))) {
    const esc = s.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.');
    return new RegExp(`^${esc}$`, 'i').test(cellVal);
  }
  return same(cellVal, s);
}

const FNS = {
  VLOOKUP([a0, a1, a2, a3], grid) {
    const lv = scalar(a0, grid, 'lookup_value');
    if (lv.error) return lv;
    const rg = range(a1, grid, 'table_array');
    if (rg.error) return rg;
    const ci = intArg(a2, grid, 'col_index_num');
    if (ci.error) return ci;
    const ap = boolArg(a3, grid);
    if (ap.error) return ap;
    const col = ci.v;
    if (col < 1) return E('#VALUE!', 'col_index_num minimal 1.', { trace: { R: rg.R } });
    if (col > rg.w)
      return E('#REF!', `Range hanya punya ${rg.w} kolom, tapi kamu meminta kolom ke-${col}.`, { trace: { R: rg.R } });
    const i = findIn(rg.vals.map((r) => r[0]), lv.v, ap.v ? 1 : 0);
    if (i < 0)
      return E('#N/A', `${fmtLv(lv.v)} tidak ditemukan di KOLOM PERTAMA range.`, { trace: { R: rg.R, scanCol: rg.R.c1 } });
    const r = rg.R.r1 + i;
    const c = rg.R.c1 + col - 1;
    return { v: grid[r][c], approx: ap.v, trace: { R: rg.R, row: r, col: c, cell: { r, c }, key: { r, c: rg.R.c1 } } };
  },

  HLOOKUP([a0, a1, a2, a3], grid) {
    const lv = scalar(a0, grid, 'lookup_value');
    if (lv.error) return lv;
    const rg = range(a1, grid, 'table_array');
    if (rg.error) return rg;
    const ri = intArg(a2, grid, 'row_index_num');
    if (ri.error) return ri;
    const ap = boolArg(a3, grid);
    if (ap.error) return ap;
    const row = ri.v;
    if (row < 1) return E('#VALUE!', 'row_index_num minimal 1.', { trace: { R: rg.R } });
    if (row > rg.h)
      return E('#REF!', `Range hanya punya ${rg.h} baris, tapi kamu meminta baris ke-${row}.`, { trace: { R: rg.R } });
    const i = findIn(rg.vals[0], lv.v, ap.v ? 1 : 0);
    if (i < 0)
      return E('#N/A', `${fmtLv(lv.v)} tidak ditemukan di BARIS PERTAMA range.`, { trace: { R: rg.R, scanRow: rg.R.r1 } });
    const r = rg.R.r1 + row - 1;
    const c = rg.R.c1 + i;
    return { v: grid[r][c], approx: ap.v, trace: { R: rg.R, row: r, col: c, cell: { r, c }, key: { r: rg.R.r1, c } } };
  },

  MATCH([a0, a1, a2], grid) {
    const lv = scalar(a0, grid, 'lookup_value');
    if (lv.error) return lv;
    const rg = range(a1, grid, 'lookup_array');
    if (rg.error) return rg;
    let type = 1;
    if (a2) {
      const t = intArg(a2, grid, 'match_type');
      if (t.error) return t;
      type = t.v;
    }
    if (rg.h !== 1 && rg.w !== 1)
      return E('#N/A', 'lookup_array MATCH harus 1 baris atau 1 kolom saja.', { trace: { R: rg.R } });
    const vertical = rg.w === 1;
    const vec = vertical ? rg.vals.map((r) => r[0]) : rg.vals[0];
    const i = findIn(vec, lv.v, type === 0 ? 0 : type > 0 ? 1 : -1);
    if (i < 0) return E('#N/A', `${fmtLv(lv.v)} tidak ditemukan.`, { trace: { R: rg.R } });
    const cell = vertical ? { r: rg.R.r1 + i, c: rg.R.c1 } : { r: rg.R.r1, c: rg.R.c1 + i };
    return { v: i + 1, matchType: type, trace: { R: rg.R, cell } };
  },

  INDEX([a0, a1, a2], grid) {
    const rg = range(a0, grid, 'array');
    if (rg.error) return rg;
    const rn = intArg(a1, grid, 'row_num');
    if (rn.error) return rn;
    let r;
    let c;
    if (!a2 && (rg.h === 1 || rg.w === 1)) {
      const n = rn.v;
      const len = Math.max(rg.h, rg.w);
      if (n < 1 || n > len) return E('#REF!', `Posisi ${n} di luar range (1–${len}).`, { trace: { R: rg.R } });
      r = rg.h === 1 ? rg.R.r1 : rg.R.r1 + n - 1;
      c = rg.h === 1 ? rg.R.c1 + n - 1 : rg.R.c1;
    } else {
      const cn = a2 ? intArg(a2, grid, 'column_num') : { v: 1 };
      if (cn.error) return cn;
      if (rn.v < 1 || cn.v < 1) return E('#VALUE!', 'Nomor baris & kolom minimal 1.', { trace: { R: rg.R } });
      if (rn.v > rg.h) return E('#REF!', `Range hanya punya ${rg.h} baris (kamu minta baris ${rn.v}).`, { trace: { R: rg.R } });
      if (cn.v > rg.w) return E('#REF!', `Range hanya punya ${rg.w} kolom (kamu minta kolom ${cn.v}).`, { trace: { R: rg.R } });
      r = rg.R.r1 + rn.v - 1;
      c = rg.R.c1 + cn.v - 1;
    }
    return { v: grid[r][c], trace: { R: rg.R, row: r, col: c, cell: { r, c } } };
  },

  CHOOSE([a0, ...vals], grid) {
    const ix = intArg(a0, grid, 'index_num');
    if (ix.error) return ix;
    let n = vals.length;
    while (n > 0 && !vals[n - 1]) n--;
    if (ix.v < 1 || ix.v > n) return E('#VALUE!', `index_num ${ix.v} di luar pilihan (1–${n}).`);
    const s = scalar(vals[ix.v - 1], grid, `value${ix.v}`);
    if (s.error) return s;
    return { v: s.v, trace: { chosen: ix.v, cell: s.cell } };
  },

  COUNT(args, grid) {
    if (!args.length || !args[0]) return E('#N/A', 'COUNT butuh minimal 1 range atau nilai.');
    let count = 0;
    let firstR = null;
    const marks = [];
    for (let k = 0; k < args.length; k++) {
      const tok = args[k];
      if (!tok) continue;
      if (tok.t === 'bad') return E(tok.err || '#NAME?', tok.msg || 'Argumen tidak valid.');
      if (tok.t === 'range' || tok.t === 'ref') {
        const rg = range(tok, grid, `value${k + 1}`);
        if (rg.error) return rg;
        if (!firstR) firstR = rg.R;
        for (let i = 0; i < rg.h; i++) {
          for (let j = 0; j < rg.w; j++) {
            if (typeof rg.vals[i][j] === 'number') {
              count += 1;
              marks.push({ r: rg.R.r1 + i, c: rg.R.c1 + j });
            }
          }
        }
      } else {
        const s = scalar(tok, grid, `value${k + 1}`);
        if (s.error) return s;
        if (typeof s.v === 'number') count += 1;
      }
    }
    return { v: count, trace: { R: firstR, marks } };
  },

  COUNTIF([a0, a1], grid) {
    const critRg = range(a0, grid, 'range');
    if (critRg.error) return critRg;
    const crit = scalar(a1, grid, 'criteria');
    if (crit.error) return crit;
    let count = 0;
    const marks = [];
    for (let i = 0; i < critRg.h; i++) {
      for (let j = 0; j < critRg.w; j++) {
        if (matchCriteria(critRg.vals[i][j], crit.v)) {
          count += 1;
          marks.push({ r: critRg.R.r1 + i, c: critRg.R.c1 + j });
        }
      }
    }
    return { v: count, trace: { R: critRg.R, marks } };
  },

  SUMIF([a0, a1, a2], grid) {
    const critRg = range(a0, grid, 'range');
    if (critRg.error) return critRg;
    const crit = scalar(a1, grid, 'criteria');
    if (crit.error) return crit;
    const sumRg = a2 ? range(a2, grid, 'sum_range') : critRg;
    if (sumRg.error) return sumRg;
    if (sumRg.h !== critRg.h || sumRg.w !== critRg.w) {
      return E('#VALUE!', `Ukuran sum_range (${sumRg.h}×${sumRg.w}) harus sama dengan range kriteria (${critRg.h}×${critRg.w}).`, {
        trace: { R: critRg.R },
      });
    }
    let total = 0;
    const marks = [];
    for (let i = 0; i < critRg.h; i++) {
      for (let j = 0; j < critRg.w; j++) {
        if (matchCriteria(critRg.vals[i][j], crit.v)) {
          const sv = sumRg.vals[i][j];
          if (typeof sv === 'number') total += sv;
          marks.push({ r: sumRg.R.r1 + i, c: sumRg.R.c1 + j });
          if (a2) marks.push({ r: critRg.R.r1 + i, c: critRg.R.c1 + j });
        }
      }
    }
    return { v: total, trace: { R: a2 ? sumRg.R : critRg.R, marks } };
  },

  SUMIFS([a0, ...rest], grid) {
    const sumRg = range(a0, grid, 'sum_range');
    if (sumRg.error) return sumRg;
    if (rest.length < 2) return E('#N/A', 'SUMIFS butuh sum_range, criteria_range1, dan criteria1.');
    if (rest.length % 2 !== 0) return E('#VALUE!', 'Setiap criteria_range di SUMIFS harus berpasangan dengan criteria.');
    const pairs = [];
    for (let k = 0; k < rest.length; k += 2) {
      const cr = range(rest[k], grid, `criteria_range${k / 2 + 1}`);
      if (cr.error) return cr;
      const c = scalar(rest[k + 1], grid, `criteria${k / 2 + 1}`);
      if (c.error) return c;
      if (cr.h !== sumRg.h || cr.w !== sumRg.w) {
        return E('#VALUE!', `Ukuran criteria_range${k / 2 + 1} harus sama dengan sum_range.`, { trace: { R: sumRg.R } });
      }
      pairs.push({ cr, c });
    }
    let total = 0;
    const marks = [];
    for (let i = 0; i < sumRg.h; i++) {
      for (let j = 0; j < sumRg.w; j++) {
        if (pairs.every((p) => matchCriteria(p.cr.vals[i][j], p.c.v))) {
          const sv = sumRg.vals[i][j];
          if (typeof sv === 'number') total += sv;
          marks.push({ r: sumRg.R.r1 + i, c: sumRg.R.c1 + j });
        }
      }
    }
    return { v: total, trace: { R: sumRg.R, marks } };
  },

  COUNTIFS(args, grid) {
    if (args.length < 2) return E('#N/A', 'COUNTIFS butuh minimal criteria_range1 dan criteria1.');
    if (args.length % 2 !== 0) return E('#VALUE!', 'Setiap criteria_range di COUNTIFS harus berpasangan dengan criteria.');
    const pairs = [];
    for (let k = 0; k < args.length; k += 2) {
      const cr = range(args[k], grid, `criteria_range${k / 2 + 1}`);
      if (cr.error) return cr;
      const c = scalar(args[k + 1], grid, `criteria${k / 2 + 1}`);
      if (c.error) return c;
      if (k > 0 && (cr.h !== pairs[0].cr.h || cr.w !== pairs[0].cr.w)) {
        return E('#VALUE!', `Ukuran criteria_range${k / 2 + 1} harus sama dengan criteria_range1.`, { trace: { R: pairs[0].cr.R } });
      }
      pairs.push({ cr, c });
    }
    let count = 0;
    const marks = [];
    const base = pairs[0].cr;
    for (let i = 0; i < base.h; i++) {
      for (let j = 0; j < base.w; j++) {
        if (pairs.every((p) => matchCriteria(p.cr.vals[i][j], p.c.v))) {
          count += 1;
          marks.push({ r: base.R.r1 + i, c: base.R.c1 + j });
        }
      }
    }
    return { v: count, trace: { R: base.R, marks } };
  },
};

function fmtLv(v) {
  return typeof v === 'string' ? `"${v}"` : String(v);
}

export function evaluate(fn, args, grid) {
  const f = FNS[String(fn).toUpperCase()];
  if (!f) return E('#NAME?', `Fungsi ${fn} tidak dikenal.`);
  try {
    return f(args, grid);
  } catch (e) {
    return E('#VALUE!', String(e?.message || e));
  }
}

export function tokLabel(tok) {
  if (!tok) return '';
  switch (tok.t) {
    case 'str':
      return `"${tok.v}"`;
    case 'bool':
      return tok.v ? 'TRUE' : 'FALSE';
    default:
      return String(tok.v);
  }
}

export const formulaText = (fn, args, sep = getArgSep()) => `=${fn}(${args.map(tokLabel).join(sep)})`;

/** Tokenisasi 1 argumen hasil ketikan manual siswa */
function classifyTypedArg(raw) {
  const s = raw.trim();
  if (!s) return undefined;
  if ((s.startsWith('"') && s.endsWith('"') && s.length >= 2) || (s.startsWith("'") && s.endsWith("'") && s.length >= 2)) {
    return { t: 'str', v: s.slice(1, -1) };
  }
  const upper = s.toUpperCase();
  if (upper === 'TRUE' || upper === 'BENAR') return { t: 'bool', v: true };
  if (upper === 'FALSE' || upper === 'SALAH') return { t: 'bool', v: false };
  if (/^-?\d+(\.\d+)?$/.test(s)) return { t: 'num', v: Number(s) };

  const cleanRef = upper.replace(/\$/g, '');
  if (/^[A-Z]{1,2}\d+:[A-Z]{1,2}\d+$/.test(cleanRef)) {
    return { t: 'range', v: cleanRef };
  }
  if (/^[A-Z]{1,2}\d+$/.test(cleanRef)) {
    return { t: 'ref', v: cleanRef };
  }
  return {
    t: 'bad',
    v: s,
    err: '#NAME?',
    msg: `Teks "${s}" belum diapit tanda kutip ganda ("${s}").`,
  };
}

/** Parse ketikan rumus manual siswa ala Excel (=FN(arg1, arg2, ...)) */
export function parseFormulaInput(rawText, defaultFn) {
  const txt = String(rawText || '').trim();
  if (!txt) return { ok: false, errorMsg: `Ketik rumus Excel lengkap, contoh: =${defaultFn}(...)` };

  const noEq = txt.startsWith('=') ? txt.slice(1).trim() : txt;
  const openIdx = noEq.indexOf('(');
  const closeIdx = noEq.lastIndexOf(')');

  if (openIdx <= 0 || closeIdx < openIdx) {
    return {
      ok: false,
      errorMsg: `Format rumus belum lengkap. Gunakan tanda kurung (), contoh: =${defaultFn}(...)`,
    };
  }

  const fnName = noEq.slice(0, openIdx).trim().toUpperCase();
  if (!FNS[fnName]) {
    return {
      ok: false,
      errorMsg: `Nama fungsi "${fnName || '?'}" tidak dikenal. Pilih fungsi seperti VLOOKUP, HLOOKUP, INDEX, MATCH, CHOOSE, COUNT, COUNTIF/S, atau SUMIF/S.`,
    };
  }

  const trailing = noEq.slice(closeIdx + 1).trim();
  if (trailing) {
    return { ok: false, errorMsg: `Ada karakter berlebih setelah tanda tutup ")": ${trailing}` };
  }

  const inside = noEq.slice(openIdx + 1, closeIdx);
  const rawArgs = [];
  let cur = '';
  let quoteChar = null;
  for (let i = 0; i < inside.length; i++) {
    const ch = inside[i];
    if (quoteChar) {
      cur += ch;
      if (ch === quoteChar) quoteChar = null;
    } else if (ch === '"' || ch === "'") {
      quoteChar = ch;
      cur += ch;
    } else if (ch === ',' || ch === ';') {
      rawArgs.push(cur);
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (quoteChar) {
    return { ok: false, errorMsg: 'Ada tanda kutip "..." yang belum ditutup.' };
  }
  if (inside.trim() !== '') rawArgs.push(cur);

  return {
    ok: true,
    fn: fnName,
    args: rawArgs.map(classifyTypedArg),
  };
}

export const FN_SLOTS = {
  VLOOKUP: ['lookup_value', 'table_array', 'col_index_num', 'range_lookup'],
  HLOOKUP: ['lookup_value', 'table_array', 'row_index_num', 'range_lookup'],
  MATCH: ['lookup_value', 'lookup_array', 'match_type'],
  INDEX: ['array', 'row_num', 'column_num'],
  CHOOSE: ['index_num', 'value1', 'value2', 'value3', 'value4'],
  COUNT: ['value1', 'value2'],
  COUNTIF: ['range', 'criteria'],
  SUMIF: ['range', 'criteria', 'sum_range'],
  SUMIFS: ['sum_range', 'criteria_range1', 'criteria1', 'criteria_range2', 'criteria2'],
  COUNTIFS: ['criteria_range1', 'criteria1', 'criteria_range2', 'criteria2'],
};
