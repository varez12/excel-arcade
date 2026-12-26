import { pick, randInt, sample, shuffle, uid } from '../../lib/random';
import { addr, colLetter, makeGrid, rangeOf } from '../../lib/sheet';
import { evaluate, formulaText } from '../../lib/excel';
import { ISLANDS, TREASURES } from '../../data/pools';

const TERRAIN = ['🌊', '🌴', '🪨', '⛵', '🐚', '🦀', '🏝️', '⚓'];
const LOOT_ICONS = ['💎', '💰', '👑', '🪙', '🏆'];

function make2DRound(diff, idx) {
  const rows = diff === 'mudah' ? 8 : 9;
  const cols = diff === 'mudah' ? 9 : 10;
  const grid = makeGrid(rows, cols);
  const terrain = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => pick(TERRAIN))
  );

  // Sub-range acak dengan offset (r1 >= 1, c1 >= 1) agar koordinat relatif != alamat dari A1
  const h = diff === 'mudah' ? randInt(3, 4) : randInt(4, 6);
  const w = diff === 'mudah' ? randInt(3, 5) : randInt(4, 6);
  const r1 = randInt(1, rows - h);
  const c1 = randInt(1, cols - w);
  const R = { r1, c1, r2: r1 + h - 1, c2: c1 + w - 1 };

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) grid[r][c] = addr(r, c);
  }

  const relRow = randInt(1, h);
  const relCol = randInt(1, w);
  const rgStr = rangeOf(R);
  const args = [{ t: 'range', v: rgStr }, { t: 'num', v: relRow }, { t: 'num', v: relCol }];
  const res = evaluate('INDEX', args, grid);

  return {
    id: uid(),
    roundNo: idx + 1,
    kind: '2d',
    rows,
    cols,
    grid,
    terrain,
    R,
    rgStr,
    relRow,
    relCol,
    expectedCell: res.trace.cell,
    loot: pick(LOOT_ICONS),
    formula: formulaText('INDEX', args),
    formulaParts: { range: rgStr, rowArg: String(relRow), colArg: String(relCol) },
  };
}

function make1DRound(diff, idx) {
  const rows = diff === 'mudah' ? 8 : 9;
  const cols = diff === 'mudah' ? 9 : 10;
  const grid = makeGrid(rows, cols);
  const terrain = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => pick(TERRAIN))
  );
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) grid[r][c] = addr(r, c);
  }

  const isVertical = randInt(0, 1) === 0;
  const len = randInt(4, isVertical ? rows - 2 : cols - 2);
  const r1 = isVertical ? randInt(1, rows - len) : randInt(1, rows - 2);
  const c1 = isVertical ? randInt(1, cols - 2) : randInt(1, cols - len);
  const R = isVertical
    ? { r1, c1, r2: r1 + len - 1, c2: c1 }
    : { r1, c1, r2: r1, c2: c1 + len - 1 };

  const pos = randInt(1, len);
  const rgStr = rangeOf(R);
  const args = [{ t: 'range', v: rgStr }, { t: 'num', v: pos }];
  const res = evaluate('INDEX', args, grid);

  return {
    id: uid(),
    roundNo: idx + 1,
    kind: '1d',
    orientation: isVertical ? 'vertical' : 'horizontal',
    rows,
    cols,
    grid,
    terrain,
    R,
    rgStr,
    relRow: isVertical ? pos : 1,
    relCol: isVertical ? 1 : pos,
    pos,
    expectedCell: res.trace.cell,
    loot: pick(LOOT_ICONS),
    formula: formulaText('INDEX', args),
    formulaParts: { range: rgStr, rowArg: String(pos), colArg: null },
  };
}

function makeLabeledMap(h, w, r0, c0) {
  const rows = Math.max(8, r0 + 1 + h + 1);
  const cols = Math.max(8, c0 + 1 + w + 1);
  const grid = makeGrid(rows, cols);
  const islands = sample(ISLANDS, h);
  const treasures = sample(TREASURES, w);

  grid[r0][c0] = 'Pulau \\ Harta';
  islands.forEach((isl, i) => (grid[r0 + 1 + i][c0] = isl));
  treasures.forEach((tr, j) => (grid[r0][c0 + 1 + j] = tr));
  for (let i = 0; i < h; i++) {
    for (let j = 0; j < w; j++) grid[r0 + 1 + i][c0 + 1 + j] = `${islands[i]}:${treasures[j]}`;
  }

  return {
    mapId: uid(),
    rows,
    cols,
    r0,
    c0,
    grid,
    islands,
    treasures,
    rowHdrR: { r1: r0 + 1, c1: c0, r2: r0 + h, c2: c0 },
    colHdrR: { r1: r0, c1: c0 + 1, r2: r0, c2: c0 + w },
    dataR: { r1: r0 + 1, c1: c0 + 1, r2: r0 + h, c2: c0 + w },
  };
}

function makeLabeledRound(map, pair, idx) {
  const [ri, ci] = pair;
  const relRow = ri + 1;
  const relCol = ci + 1;
  const rgStr = rangeOf(map.dataR);
  const args = [{ t: 'range', v: rgStr }, { t: 'num', v: relRow }, { t: 'num', v: relCol }];
  const res = evaluate('INDEX', args, map.grid);

  return {
    id: uid(),
    mapId: map.mapId,
    roundNo: idx + 1,
    kind: 'labeled',
    rows: map.rows,
    cols: map.cols,
    r0: map.r0,
    c0: map.c0,
    grid: map.grid,
    rowHdrR: map.rowHdrR,
    colHdrR: map.colHdrR,
    R: map.dataR,
    rgStr,
    island: map.islands[ri],
    treasure: map.treasures[ci],
    relRow,
    relCol,
    expectedCell: res.trace.cell,
    loot: pick(LOOT_ICONS),
    formula: formulaText('INDEX', args),
    formulaParts: { range: rgStr, rowArg: String(relRow), colArg: String(relCol) },
  };
}

export function genIndexSession(diff, mode) {
  const totalRounds = mode === 'turns' ? 10 : 8;
  const rounds = [];

  if (diff === 'mudah') {
    for (let i = 0; i < totalRounds; i++) rounds.push(make2DRound('mudah', i));
    return rounds;
  }

  if (diff === 'sedang') {
    // Campuran INDEX 2D & INDEX 1D (baris/kolom tunggal)
    for (let i = 0; i < totalRounds; i++) {
      rounds.push(i % 3 === 2 ? make1DRound('sedang', i) : make2DRound('sedang', i));
    }
    return rounds;
  }

  // sulit: peta berlabel (Pulau × Harta) & jalur 1D tanpa MATCH — murni INDEX!
  const map1 = makeLabeledMap(5, 5, 0, 0);
  const map2 = makeLabeledMap(5, 5, 1, 1);
  const pairs1 = shuffle(
    Array.from({ length: 5 }, (_, r) => Array.from({ length: 5 }, (__, c) => [r, c])).flat()
  );
  const pairs2 = shuffle(
    Array.from({ length: 5 }, (_, r) => Array.from({ length: 5 }, (__, c) => [r, c])).flat()
  );

  for (let i = 0; i < totalRounds; i++) {
    if (i % 4 === 3) {
      rounds.push(make1DRound('sulit', i));
    } else if (i < Math.ceil(totalRounds / 2)) {
      rounds.push(makeLabeledRound(map1, pairs1[i], i));
    } else {
      rounds.push(makeLabeledRound(map2, pairs2[i], i));
    }
  }
  return rounds;
}

export function explainIndexTap(round, tappedR, tappedC) {
  const { R, expectedCell, relRow, relCol, kind, orientation, pos, rgStr } = round;
  const tappedAddr = addr(tappedR, tappedC);
  const expAddr = addr(expectedCell.r, expectedCell.c);

  if (tappedR === expectedCell.r && tappedC === expectedCell.c) {
    if (kind === '1d') {
      return `Tepat di ${expAddr}! Posisi ke-${pos} pada jalur ${orientation === 'vertical' ? 'vertikal' : 'mendatar'} ${rgStr}.`;
    }
    if (kind === 'labeled') {
      return `Harta ditemukan di ${expAddr} (${round.island} · ${round.treasure})! Baris ke-${relRow}, kolom ke-${relCol} di ${rgStr}.`;
    }
    return `Harta karun ditemukan di ${expAddr}! Baris ke-${relRow}, kolom ke-${relCol} dari pojok range ${rgStr}.`;
  }

  if (kind === 'labeled') {
    const inRowHdr =
      tappedR >= round.rowHdrR.r1 && tappedR <= round.rowHdrR.r2 && tappedC >= round.rowHdrR.c1 && tappedC <= round.rowHdrR.c2;
    const inColHdr =
      tappedR >= round.colHdrR.r1 && tappedR <= round.colHdrR.r2 && tappedC >= round.colHdrR.c1 && tappedC <= round.colHdrR.c2;
    if (inRowHdr || inColHdr) {
      return `${tappedAddr} adalah sel judul! Range INDEX hanya mencakup isi peta ${rgStr} → target ${expAddr}.`;
    }
  }

  const inRange = tappedR >= R.r1 && tappedR <= R.r2 && tappedC >= R.c1 && tappedC <= R.c2;
  if (!inRange) {
    return `${tappedAddr} di LUAR range ${rgStr}! Hitung mulai dari pojok kiri-atas ${addr(R.r1, R.c1)} → target ${expAddr}.`;
  }

  if (kind === '1d') {
    return `Pada range 1 dimensi ${rgStr}, cukup hitung urutan ke-${pos} dari awal range (${addr(R.r1, R.c1)}) → hasilnya ${expAddr}.`;
  }

  if (tappedR === relRow - 1 && tappedC === relCol - 1) {
    return `Hati-hati! Kamu menghitung dari A1, bukan dari pojok range ${addr(R.r1, R.c1)}. Target: ${expAddr}.`;
  }
  if (tappedR === expectedCell.r) {
    return `Baris ke-${relRow} sudah benar! Tapi kolom ke-${relCol} ada di kolom ${colLetter(expectedCell.c)} (${expAddr}).`;
  }
  if (tappedC === expectedCell.c) {
    return `Kolom ke-${relCol} sudah benar! Tapi baris ke-${relRow} ada di baris ${expectedCell.r + 1} (${expAddr}).`;
  }
  return `Targetnya sel ${expAddr}: baris ke-${relRow} dari atas range, kolom ke-${relCol} dari kiri range.`;
}
