import { chance, pick, randInt, sample, shuffle, uid } from '../../lib/random';
import { evaluate, formulaText } from '../../lib/excel';
import { makeGrid, rangeStr } from '../../lib/sheet';
import { ANIMALS, COLORS, DAYS, FRUITS, PRIZES, SUBJECTS } from '../../data/pools';

const POOLS = [
  { name: 'Warna', items: COLORS },
  { name: 'Hari', items: DAYS },
  { name: 'Hewan', items: ANIMALS },
  { name: 'Hadiah', items: PRIZES },
  { name: 'Buah', items: FRUITS },
  { name: 'Mapel', items: SUBJECTS },
];

const WHEEL_COLORS = [
  '#ec4899',
  '#8b5cf6',
  '#3b82f6',
  '#06b6d4',
  '#10b981',
  '#f59e0b',
  '#ef4444',
];

function makeMathExpr(target) {
  const candidates = [];
  for (let a = 1; a <= 6; a++) {
    const b = target - a;
    if (b >= 1 && b <= 6) candidates.push(`${a}+${b}`);
  }
  for (let a = target + 1; a <= 9; a++) {
    const b = a - target;
    if (b >= 1 && b <= 7) candidates.push(`${a}-${b}`);
  }
  if (target === 4) candidates.push('2*2');
  if (target === 6) candidates.push('2*3', '3*2');
  return pick(candidates);
}

function makeNormalOrReverse(variant, diff, roundNo) {
  const n =
    diff === 'mudah' ? randInt(4, 5) : diff === 'sedang' ? randInt(5, 6) : randInt(5, 7);
  const pool = pick(POOLS);
  const options = sample(pool.items, n);
  const optTokens = options.map((o) => ({ t: 'str', v: o }));
  const segIdx = randInt(0, n - 1);

  if (variant === 'normal') {
    const k = segIdx + 1;
    const res = evaluate('CHOOSE', [{ t: 'num', v: k }, ...optTokens], [[]]);
    const formula = formulaText('CHOOSE', [{ t: 'num', v: k }, ...optTokens]);
    return {
      id: uid(),
      roundNo,
      variant: 'normal',
      n,
      options,
      segIdx,
      k,
      wheelSegments: Array.from({ length: n }, (_, i) => ({
        label: String(i + 1),
        color: WHEEL_COLORS[i % WHEEL_COLORS.length],
      })),
      expected: res.v,
      choices: shuffle(options),
      formula,
      displayParts: { indexText: String(k), options },
      promptText: `Roda berhenti di angka ${k}. Apa hasil dari rumus CHOOSE di atas?`,
      countdownSec: diff === 'mudah' ? 12 : 10,
      helperSheet: null,
    };
  }

  // Reverse: wheel displays option labels (shuffled), lands on one, player picks index_num (1..n)
  const wheelLabels = shuffle(options);
  const landedValue = wheelLabels[segIdx];
  const k = options.indexOf(landedValue) + 1;
  const res = evaluate('CHOOSE', [{ t: 'num', v: k }, ...optTokens], [[]]);
  const fullFormula = formulaText('CHOOSE', [{ t: 'num', v: k }, ...optTokens]);

  return {
    id: uid(),
    roundNo,
    variant: 'reverse',
    n,
    options,
    segIdx,
    k,
    landedValue,
    wheelSegments: wheelLabels.map((lbl, i) => ({
      label: lbl,
      color: WHEEL_COLORS[i % WHEEL_COLORS.length],
    })),
    expected: String(k),
    choices: shuffle(Array.from({ length: n }, (_, i) => String(i + 1))),
    formula: fullFormula,
    displayParts: { indexText: '?', options, targetValue: res.v },
    promptText: `Roda memilih "${res.v}". Agar hasilnya "${res.v}", berapa index_num-nya?`,
    countdownSec: diff === 'sedang' ? 10 : 10,
    helperSheet: null,
  };
}

function makeNestedMath(roundNo) {
  const n = randInt(5, 7);
  const pool = pick(POOLS);
  const options = sample(pool.items, n);
  const optTokens = options.map((o) => ({ t: 'str', v: o }));

  const exprs = Array.from({ length: n }, (_, i) => ({
    expr: makeMathExpr(i + 1),
    val: i + 1,
  }));
  const wheelItems = shuffle(exprs);
  const segIdx = randInt(0, n - 1);
  const chosen = wheelItems[segIdx];
  const k = chosen.val;
  const res = evaluate('CHOOSE', [{ t: 'num', v: k }, ...optTokens], [[]]);
  const formula = `=CHOOSE(${chosen.expr},${options.map((o) => `"${o}"`).join(',')})`;

  return {
    id: uid(),
    roundNo,
    variant: 'nested-math',
    n,
    options,
    segIdx,
    k,
    expr: chosen.expr,
    wheelSegments: wheelItems.map((it, i) => ({
      label: it.expr,
      color: WHEEL_COLORS[i % WHEEL_COLORS.length],
    })),
    expected: res.v,
    choices: shuffle(options),
    formula,
    displayParts: { indexText: chosen.expr, options },
    promptText: `Hitung dulu ${chosen.expr} = ?, lalu ambil pilihan urutan tersebut!`,
    countdownSec: 12,
    helperSheet: null,
  };
}

function makeNestedMatch(roundNo) {
  const n = randInt(5, 6);
  const [lookupPool, valuePool] = sample(POOLS, 2);
  const lookupItems = sample(lookupPool.items, n);
  const options = sample(valuePool.items, n);
  const optTokens = options.map((o) => ({ t: 'str', v: o }));

  const r0 = randInt(2, 4); // row 3..5 so pos != row num
  const c0 = randInt(0, 1);
  const grid = makeGrid(r0 + n + 1, c0 + 2);
  grid[0][0] = `TABEL ${lookupPool.name.toUpperCase()}`;
  grid[r0 - 1][c0] = lookupPool.name;
  lookupItems.forEach((v, i) => {
    grid[r0 + i][c0] = v;
  });
  const R = { r1: r0, c1: c0, r2: r0 + n - 1, c2: c0 };
  const rgStr = rangeStr(R.r1, R.c1, R.r2, R.c2);

  const wheelLabels = shuffle(lookupItems);
  const segIdx = randInt(0, n - 1);
  const targetLookup = wheelLabels[segIdx];

  const mRes = evaluate('MATCH', [{ t: 'str', v: targetLookup }, { t: 'range', v: rgStr }, { t: 'num', v: 0 }], grid);
  const k = mRes.v;
  const cRes = evaluate('CHOOSE', [{ t: 'num', v: k }, ...optTokens], grid);

  const matchPart = `MATCH("${targetLookup}",${rgStr},0)`;
  const formula = `=CHOOSE(${matchPart},${options.map((o) => `"${o}"`).join(',')})`;

  return {
    id: uid(),
    roundNo,
    variant: 'nested-match',
    n,
    options,
    segIdx,
    k,
    targetLookup,
    wheelSegments: wheelLabels.map((lbl, i) => ({
      label: lbl,
      color: WHEEL_COLORS[i % WHEEL_COLORS.length],
    })),
    expected: cRes.v,
    choices: shuffle(options),
    formula,
    displayParts: { indexText: matchPart, options },
    promptText: `Cari posisi "${targetLookup}" di range ${rgStr}, lalu pilih argumen CHOOSE ke-hasilnya!`,
    countdownSec: 13,
    helperSheet: {
      grid,
      R,
      rgStr,
      headerPos: { r: r0 - 1, c: c0 },
      foundCell: mRes.trace.cell,
    },
  };
}

export function genChooseRounds(diff) {
  const total = 10;
  const rounds = [];

  for (let i = 0; i < total; i++) {
    if (diff === 'mudah') {
      rounds.push(makeNormalOrReverse('normal', diff, i + 1));
    } else if (diff === 'sedang') {
      const variant = chance(0.45) ? 'reverse' : 'normal';
      rounds.push(makeNormalOrReverse(variant, diff, i + 1));
    } else {
      const r = Math.random();
      if (r < 0.25) rounds.push(makeNormalOrReverse('reverse', diff, i + 1));
      else if (r < 0.6) rounds.push(makeNestedMath(i + 1));
      else rounds.push(makeNestedMatch(i + 1));
    }
  }
  return rounds;
}

export function explainChooseAnswer(round, picked) {
  const { variant, k, expected, options, expr, targetLookup, helperSheet } = round;

  if (variant === 'reverse') {
    if (picked === expected) {
      return `Tepat! "${options[k - 1]}" adalah pilihan ke-${k} dalam rumus CHOOSE.`;
    }
    return `"${options[k - 1]}" berada di urutan ke-${k} dari daftar pilihan (mulai hitung dari 1 setelah index_num).`;
  }

  if (variant === 'nested-math') {
    return `${expr} = ${k}, maka CHOOSE(${k}, ...) mengambil pilihan ke-${k} yaitu "${expected}".`;
  }

  if (variant === 'nested-match') {
    return `MATCH("${targetLookup}", ${helperSheet.rgStr}, 0) = ${k}, jadi CHOOSE(${k}, ...) = "${expected}".`;
  }

  return `index_num = ${k} mengambil nilai urutan ke-${k} dalam CHOOSE, yaitu "${expected}".`;
}
