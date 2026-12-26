import { chance, pick, randInt, sample, shuffle, uid } from '../../lib/random';
import { evaluate, formulaText } from '../../lib/excel';
import { addr, makeGrid, rangeStr } from '../../lib/sheet';
import { ANIMALS, CARS, CITIES, COLORS, FRUITS, JOBS, PRIZES, SUBJECTS } from '../../data/pools';

const CATEGORIES = [
  { name: 'Buah', col: 'Buah', emoji: '🍎', items: FRUITS },
  { name: 'Hewan', col: 'Hewan', emoji: '🐾', items: ANIMALS },
  { name: 'Kota', col: 'Kota', emoji: '🏙️', items: CITIES },
  { name: 'Profesi', col: 'Profesi', emoji: '👷', items: JOBS },
  { name: 'Mobil', col: 'Mobil', emoji: '🚗', items: CARS },
  { name: 'Warna', col: 'Warna', emoji: '🎨', items: COLORS },
  { name: 'Mapel', col: 'Mapel', emoji: '📚', items: SUBJECTS },
  { name: 'Hadiah', col: 'Hadiah', emoji: '🎁', items: PRIZES },
];

const BUBBLE_PALETTES = [
  ['#ec4899', '#be185d'],
  ['#3b82f6', '#1d4ed8'],
  ['#8b5cf6', '#6d28d9'],
  ['#06b6d4', '#0e7490'],
  ['#f59e0b', '#b45309'],
  ['#10b981', '#047857'],
  ['#f97316', '#c2410c'],
  ['#6366f1', '#4338ca'],
];

function makeSortedNumbers(n, descending = false) {
  const arr = [];
  let cur = randInt(1, 3) * 5;
  for (let i = 0; i < n; i++) {
    arr.push(cur);
    cur += randInt(8, 22);
  }
  return descending ? arr.reverse() : arr;
}

export function genMatchQuestion(diff, bubbleCount = 6) {
  let kind = 'exact-v';
  if (diff === 'sedang') {
    kind = chance(0.4) ? 'exact-h' : 'exact-v';
  } else if (diff === 'sulit') {
    const r = Math.random();
    if (r < 0.35) kind = chance(0.3) ? 'approx-asc-h' : 'approx-asc-v';
    else if (r < 0.7) kind = chance(0.3) ? 'approx-desc-h' : 'approx-desc-v';
    else kind = chance(0.4) ? 'exact-h' : 'exact-v';
  }

  const horizontal = kind.endsWith('-h');
  const matchType = kind.startsWith('approx-asc') ? 1 : kind.startsWith('approx-desc') ? -1 : 0;
  const cat = pick(CATEGORIES);

  const n =
    diff === 'mudah'
      ? randInt(5, 6)
      : horizontal
      ? randInt(5, 7)
      : diff === 'sedang'
      ? randInt(6, 7)
      : randInt(6, 8);

  // Start offset ensures position inside range != Excel row/col number!
  const r0 = randInt(2, 4);
  const c0 = horizontal ? randInt(1, 2) : randInt(0, 2);

  let items;
  let lv;
  let lvTok;
  if (matchType === 0) {
    items = sample(cat.items, n);
    const tIdx = randInt(0, n - 1);
    lv = items[tIdx];
    lvTok = { t: 'str', v: lv };
  } else if (matchType === 1) {
    items = makeSortedNumbers(n, false);
    const tIdx = randInt(0, n - 1);
    if (tIdx < n - 1) {
      const gap = items[tIdx + 1] - items[tIdx];
      lv = gap >= 2 && chance(0.85) ? randInt(items[tIdx] + 1, items[tIdx + 1] - 1) : items[tIdx];
    } else {
      lv = items[tIdx] + randInt(1, 10);
    }
    lvTok = { t: 'num', v: lv };
  } else {
    items = makeSortedNumbers(n, true);
    const tIdx = randInt(0, n - 1);
    if (tIdx < n - 1) {
      const gap = items[tIdx] - items[tIdx + 1];
      lv = gap >= 2 && chance(0.85) ? randInt(items[tIdx + 1] + 1, items[tIdx] - 1) : items[tIdx];
    } else {
      lv = Math.max(1, items[tIdx] - randInt(1, 8));
    }
    lvTok = { t: 'num', v: lv };
  }

  const rows = horizontal ? Math.max(r0 + 1, 4) : r0 + n;
  const cols = horizontal ? c0 + n : Math.max(c0 + 1, 3);
  const grid = makeGrid(rows, cols);

  const headerText =
    matchType === 1 ? 'Skor (Naik)' : matchType === -1 ? 'Batas (Turun)' : cat.col;

  let R;
  if (!horizontal) {
    grid[0][0] = matchType === 0 ? `DAFTAR ${cat.name.toUpperCase()}` : 'TABEL ANGKA';
    grid[r0 - 1][c0] = headerText;
    items.forEach((v, i) => {
      grid[r0 + i][c0] = v;
    });
    R = { r1: r0, c1: c0, r2: r0 + n - 1, c2: c0 };
  } else {
    grid[0][0] = matchType === 0 ? `DAFTAR ${cat.name.toUpperCase()}` : 'TABEL ANGKA';
    grid[r0][c0 - 1] = headerText;
    items.forEach((v, j) => {
      grid[r0][c0 + j] = v;
    });
    R = { r1: r0, c1: c0, r2: r0, c2: c0 + n - 1 };
  }

  const rgStr = rangeStr(R.r1, R.c1, R.r2, R.c2);
  const args = [lvTok, { t: 'range', v: rgStr }, { t: 'num', v: matchType }];
  const evalRes = evaluate('MATCH', args, grid);

  // Fallback safeguard if anything unexpected occurs
  if (evalRes.error) {
    return genMatchQuestion('mudah', bubbleCount);
  }

  const correctPos = evalRes.v;
  const foundCell = evalRes.trace.cell;
  const absCoord = horizontal ? foundCell.c + 1 : foundCell.r + 1;
  const formula = formulaText('MATCH', args);

  // Build smart distractors
  const set = new Set([correctPos]);
  if (absCoord !== correctPos) set.add(absCoord);
  [correctPos - 1, correctPos + 1, correctPos + 2, correctPos - 2].forEach((x) => {
    if (set.size < bubbleCount && x >= 1 && x <= n + 3) set.add(x);
  });
  let k = 1;
  while (set.size < bubbleCount && k <= Math.max(n + 5, absCoord + 2)) {
    set.add(k++);
  }

  const palettes = shuffle(BUBBLE_PALETTES);
  const bubbles = shuffle([...set]).map((val, idx) => {
    const [c1, c2] = palettes[idx % palettes.length];
    return {
      id: uid(),
      value: val,
      c1,
      c2,
      dx: randInt(-10, 10),
      dy: randInt(-10, 10),
      dur: 2.2 + Math.random() * 1.4,
      delay: Math.random() * 1.2,
    };
  });

  return {
    id: uid(),
    grid,
    R,
    rgStr,
    horizontal,
    matchType,
    cat,
    headerPos: !horizontal ? { r: r0 - 1, c: c0 } : { r: r0, c: c0 - 1 },
    lv,
    foundVal: grid[foundCell.r][foundCell.c],
    correctPos,
    foundCell,
    absCoord,
    n,
    formula,
    bubbles,
  };
}

export function explainMatchAnswer(q, tappedVal) {
  const startCell = addr(q.R.r1, q.R.c1);
  const lvLabel = typeof q.lv === 'string' ? `"${q.lv}"` : String(q.lv);
  const dirWord = q.horizontal ? 'kolom' : 'baris';

  if (tappedVal === q.correctPos) {
    if (q.matchType === 1) {
      return `Nilai terbesar ≤ ${lvLabel} adalah ${q.foundVal} di posisi ke-${q.correctPos} dari ${startCell}.`;
    }
    if (q.matchType === -1) {
      return `Nilai terkecil ≥ ${lvLabel} adalah ${q.foundVal} di posisi ke-${q.correctPos} dari ${startCell}.`;
    }
    return `Tepat! ${lvLabel} berada di urutan ke-${q.correctPos} dari awal range ${startCell}.`;
  }

  if (tappedVal === q.absCoord) {
    return q.horizontal
      ? `Itu nomor kolom dari A (${tappedVal})! Posisi MATCH dihitung dari awal range (${startCell} = 1), hasilnya ${q.correctPos}.`
      : `Itu nomor baris (${tappedVal})! Posisi MATCH dihitung dari awal range (${startCell} = 1), hasilnya ${q.correctPos}.`;
  }

  if (q.matchType === 1) {
    return `match_type 1 mencari nilai TERBESAR ≤ ${lvLabel} (data urut naik): ${q.foundVal} di posisi ke-${q.correctPos}, bukan ${tappedVal}.`;
  }
  if (q.matchType === -1) {
    return `match_type -1 mencari nilai TERKECIL ≥ ${lvLabel} (data urut turun): ${q.foundVal} di posisi ke-${q.correctPos}, bukan ${tappedVal}.`;
  }
  return `Hitung dari awal range ${startCell} (= 1) per ${dirWord}: ${lvLabel} ada di posisi ke-${q.correctPos}, bukan ${tappedVal}.`;
}
