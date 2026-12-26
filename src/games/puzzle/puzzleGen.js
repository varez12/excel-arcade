// Generator tabel 2D acak, target puzzle, dan kepingan rumus untuk Formula Puzzle Race
import { pick, randInt, sample, shuffle, uniqueInts, uid } from '../../lib/random';
import { makeGrid, rangeStr } from '../../lib/sheet';
import { chipStr, chipBare, chipNum, chipRange, chipBools, dedupe } from '../../lib/chips';
import { PRODUCTS, MONTHS, NAMES, SUBJECTS, FRUITS, DAYS, PRIZES, TREASURES } from '../../data/pools';

const CFG = {
  mudah: { rows: 4, cols: 4, targets: 6, r0: 1, c0: 0, bareDistractor: false },
  sedang: { rows: 5, cols: 4, targets: 7, r0: 1, c0: 0, bareDistractor: true },
  sulit: { rows: 5, cols: 5, targets: 8, r0: 1, c0: 1, bareDistractor: true },
};

const CHOOSE_SETS = [
  ['Emas', 'Perak', 'Permata', 'Mutiara'],
  ['Stiker', 'Tumbler', 'Payung', 'Voucher'],
  ['Juara 1', 'Juara 2', 'Juara 3', 'Harapan'],
  ['Reguler', 'Silver', 'Gold', 'Platinum'],
];

function pickTheme(rows, cols) {
  const kind = pick(['sales', 'scores', 'fruits']);
  if (kind === 'sales') {
    const startM = randInt(0, MONTHS.length - cols);
    return {
      title: 'LAPORAN PENJUALAN TOKO',
      rowHeader: 'Produk',
      colHeader: 'Bulan',
      metric: 'penjualan',
      rowNames: sample(PRODUCTS.map((p) => p.n), rows),
      colNames: MONTHS.slice(startM, startM + cols),
      minVal: 20,
      maxVal: 96,
      unitText: (r, c) => `penjualan ${r} bulan ${c}`,
    };
  }
  if (kind === 'scores') {
    return {
      title: 'DAFTAR NILAI UJIAN',
      rowHeader: 'Siswa',
      colHeader: 'Mapel',
      metric: 'nilai',
      rowNames: sample(NAMES, rows),
      colNames: sample(SUBJECTS, cols),
      minVal: 60,
      maxVal: 99,
      unitText: (r, c) => `nilai ${c} milik ${r}`,
    };
  }
  return {
    title: 'STOK BUAH MINGGUAN',
    rowHeader: 'Buah',
    colHeader: 'Hari',
    metric: 'stok',
    rowNames: sample(FRUITS, rows),
    colNames: DAYS.slice(0, cols),
    minVal: 20,
    maxVal: 94,
    unitText: (r, c) => `stok ${r} hari ${c}`,
  };
}

export function genPuzzleGame(diff) {
  const cfg = CFG[diff] || CFG.sedang;
  const { rows, cols, r0 } = cfg;
  const c0 = diff === 'sulit' ? randInt(0, 1) : cfg.c0;
  const theme = pickTheme(rows, cols);

  const nums = uniqueInts(rows * cols, theme.minVal, theme.maxVal);
  const grid = makeGrid(r0 + rows + 2, c0 + cols + 2);

  grid[r0 - 1][c0] = theme.title;
  grid[r0][c0] = theme.rowHeader;
  theme.colNames.forEach((col, j) => {
    grid[r0][c0 + 1 + j] = col;
  });

  // Sisipkan 1 sel teks jebakan pada kolom terakhir agar COUNT punya tantangan nyata (angka < jumlah baris)
  const trapRi = randInt(0, rows - 1);
  const trapCi = cols - 1;
  theme.rowNames.forEach((row, i) => {
    grid[r0 + 1 + i][c0] = row;
    theme.colNames.forEach((_, j) => {
      grid[r0 + 1 + i][c0 + 1 + j] = i === trapRi && j === trapCi ? 'Libur' : nums[i * cols + j];
    });
  });

  // Range penting pada tabel
  const fullRange = rangeStr(r0, c0, r0 + rows, c0 + cols);
  const hdrTableRange = rangeStr(r0, c0 + 1, r0 + rows, c0 + cols);
  const dataRange = rangeStr(r0 + 1, c0 + 1, r0 + rows, c0 + cols);
  const noHdrTableRange = rangeStr(r0 + 1, c0, r0 + rows, c0 + cols);
  const keyColRange = rangeStr(r0 + 1, c0, r0 + rows, c0);
  const hdrRowRange = rangeStr(r0, c0 + 1, r0, c0 + cols);
  const colRanges = theme.colNames.map((_, j) => rangeStr(r0 + 1, c0 + 1 + j, r0 + rows, c0 + 1 + j));

  const maxDim = Math.max(rows + 1, cols + 1);
  const baseNums = Array.from({ length: maxDim + 1 }, (_, i) => chipNum(i));

  const baseRanges = [
    chipRange(fullRange),
    chipRange(hdrTableRange),
    chipRange(dataRange),
    chipRange(keyColRange),
    chipRange(hdrRowRange),
  ];
  if (diff !== 'mudah') baseRanges.push(chipRange(noHdrTableRange));

  const buildChips = (valChips, extraRanges = []) =>
    dedupe(shuffle([...valChips, ...baseRanges, ...extraRanges.map(chipRange), ...baseNums, ...chipBools()]));

  // Pasangan sel valid (hindari sel jebakan dan hindari ri === ci agar koordinat INDEX tak tertukar)
  const cellPairs = [];
  for (let ri = 0; ri < rows; ri++) {
    for (let ci = 0; ci < cols; ci++) {
      if (ri !== ci && !(ri === trapRi && ci === trapCi)) cellPairs.push([ri, ci]);
    }
  }
  const pickedPairs = shuffle(cellPairs);

  const targets = [];
  const counts =
    diff === 'mudah'
      ? { cell: 2, match: 1, index: 1, count: 1, sumif: 1 }
      : diff === 'sedang'
        ? { cell: 2, match: 1, index: 1, choose: 1, countifs: 1, sumif: 1 }
        : { cell: 2, match: 1, index: 1, choose: 1, count: 1, countifs: 1, sumifs: 1 };

  // 1. Target Sel 2D (VLOOKUP / HLOOKUP / INDEX)
  for (let t = 0; t < counts.cell; t++) {
    const [ri, ci] = pickedPairs[t];
    const rName = theme.rowNames[ri];
    const cName = theme.colNames[ci];
    const val = grid[r0 + 1 + ri][c0 + 1 + ci];
    const otherRows = sample(theme.rowNames.filter((x) => x !== rName), 1);
    const otherCols = sample(theme.colNames.filter((x) => x !== cName), 1);
    const valChips = [chipStr(rName), chipStr(cName), ...otherRows.map(chipStr), ...otherCols.map(chipStr)];
    if (cfg.bareDistractor) valChips.push(chipBare(t % 2 === 0 ? rName : cName));

    targets.push({
      id: uid(),
      kind: 'cell',
      badge: 'VLOOKUP / HLOOKUP / INDEX',
      prompt: `Cari ${theme.unitText(rName, cName)} pada tabel ${theme.title} (${fullRange})!`,
      hint: `Bisa pakai VLOOKUP("${rName}",...), HLOOKUP("${cName}",...), atau INDEX(${dataRange},${ri + 1},${ci + 1})`,
      expected: val,
      expectedCell: { r: r0 + 1 + ri, c: c0 + 1 + ci },
      okMsg: `Contoh rumus: =VLOOKUP("${rName}",${fullRange},${ci + 2},FALSE) atau =INDEX(${dataRange},${ri + 1},${ci + 1})`,
      chips: buildChips(valChips),
    });
  }

  // 2. Target MATCH
  if (counts.match) {
    const ri = randInt(0, rows - 1);
    const rName = theme.rowNames[ri];
    const others = sample(theme.rowNames.filter((x) => x !== rName), 2);
    const valChips = [chipStr(rName), ...others.map(chipStr), chipStr(pick(theme.colNames))];
    if (cfg.bareDistractor) valChips.push(chipBare(rName));
    targets.push({
      id: uid(),
      kind: 'match',
      badge: 'MATCH',
      prompt: `Di posisi urutan ke berapa "${rName}" dalam daftar ${theme.rowHeader.toLowerCase()} (${keyColRange})?`,
      hint: `Gunakan MATCH dengan match_type = 0 untuk mencari urutan di range ${keyColRange}.`,
      expected: ri + 1,
      expectedCell: { r: r0 + 1 + ri, c: c0 },
      okMsg: `Contoh rumus: =MATCH("${rName}",${keyColRange},0) → posisi ke-${ri + 1}`,
      chips: buildChips(valChips),
    });
  }

  // 3. Target INDEX 1D (berdiri sendiri)
  if (counts.index) {
    const ri = randInt(1, rows - 1);
    const rName = theme.rowNames[ri];
    const distractors = sample(theme.rowNames.filter((x) => x !== rName), 2);
    const valChips = [...distractors.map(chipStr), chipStr(pick(theme.colNames))];
    if (cfg.bareDistractor) valChips.push(chipBare(distractors[0]));
    targets.push({
      id: uid(),
      kind: 'index',
      badge: 'INDEX',
      prompt: `Ambil nama ${theme.rowHeader.toLowerCase()} urutan ke-${ri + 1} dari daftar (${keyColRange})!`,
      hint: `Pilih INDEX(${keyColRange}, ${ri + 1}) — untuk 1 kolom, column_num boleh dikosongkan!`,
      expected: rName,
      expectedCell: { r: r0 + 1 + ri, c: c0 },
      okMsg: `Contoh rumus: =INDEX(${keyColRange},${ri + 1}) → "${rName}"`,
      chips: buildChips(valChips),
    });
  }

  // 4. Target CHOOSE
  if (counts.choose) {
    const rawSet = pick(CHOOSE_SETS);
    const items = diff === 'mudah' ? rawSet.slice(0, 3) : rawSet;
    const idxNum = randInt(2, items.length);
    const chosen = items[idxNum - 1];
    const extraWord = pick([...PRIZES, ...TREASURES].filter((x) => !items.includes(x)));
    const valChips = [...items.map(chipStr), chipStr(extraWord)];
    if (cfg.bareDistractor) valChips.push(chipBare(chosen));

    const listText = items.map((x, i) => `${i + 1}="${x}"`).join(', ');
    targets.push({
      id: uid(),
      kind: 'choose',
      badge: 'CHOOSE',
      prompt: `Pilih pilihan ke-${idxNum} dari daftar: ${listText}`,
      hint: `Gunakan CHOOSE(index_num, value1, value2, ...) dengan index_num = ${idxNum}.`,
      expected: chosen,
      expectedCell: null,
      okMsg: `Contoh rumus: =CHOOSE(${idxNum},${items.map((x) => `"${x}"`).join(',')}) → "${chosen}"`,
      chips: buildChips(valChips),
    });
  }

  // 5. Target COUNT (menghitung sel angka pada kolom ber-jebakan "Libur")
  if (counts.count) {
    const trapColName = theme.colNames[trapCi];
    const trapColRange = colRanges[trapCi];
    const otherCols = colRanges.filter((_, j) => j !== trapCi).slice(0, 2);
    targets.push({
      id: uid(),
      kind: 'count',
      badge: 'COUNT',
      prompt: `Hitung berapa sel berisi ANGKA saja pada kolom ${trapColName} (${trapColRange})`,
      hint: `Gunakan COUNT(${trapColRange}) — sel bertuliskan "Libur" otomatis diabaikan!`,
      expected: rows - 1,
      expectedCell: null,
      okMsg: `Contoh rumus: =COUNT(${trapColRange}) → ${rows - 1} sel angka`,
      chips: buildChips([], [trapColRange, ...otherCols]),
    });
  }

  // 6. Target COUNTIF / COUNTIFS (menghitung sel dengan syarat)
  if (counts.countifs) {
    const ci = 0;
    const colName = theme.colNames[ci];
    const colRg = colRanges[ci];
    const colVals = Array.from({ length: rows }, (_, i) => grid[r0 + 1 + i][c0 + 1 + ci]).filter((v) => typeof v === 'number');
    const sorted = [...colVals].sort((a, b) => a - b);
    const thr = sorted[Math.floor(sorted.length / 2)];
    const expected = colVals.filter((v) => v >= thr).length;
    targets.push({
      id: uid(),
      kind: 'countifs',
      badge: 'COUNTIF / COUNTIFS',
      prompt: `Berapa banyak data pada kolom ${colName} (${colRg}) yang bernilai >= ${thr}?`,
      hint: `Gunakan COUNTIF(${colRg}, ">=${thr}") atau COUNTIFS(${colRg}, ">=${thr}")`,
      expected,
      expectedCell: null,
      okMsg: `Contoh rumus: =COUNTIF(${colRg},">=${thr}") → ${expected}`,
      chips: buildChips([chipStr(`>=${thr}`), chipStr(`<${thr}`)], [colRg, colRanges[1]]),
    });
  }

  // 7. Target SUMIF
  if (counts.sumif) {
    const ci = 1;
    const colName = theme.colNames[ci];
    const colRg = colRanges[ci];
    const colVals = Array.from({ length: rows }, (_, i) => grid[r0 + 1 + i][c0 + 1 + ci]).filter((v) => typeof v === 'number');
    const sorted = [...colVals].sort((a, b) => a - b);
    const thr = sorted[Math.floor(sorted.length / 2)];
    const expected = colVals.filter((v) => v >= thr).reduce((a, b) => a + b, 0);
    targets.push({
      id: uid(),
      kind: 'sumif',
      badge: 'SUMIF / SUMIFS',
      prompt: `Jumlahkan nilai pada kolom ${colName} (${colRg}) yang >= ${thr}`,
      hint: `Gunakan SUMIF(${colRg}, ">=${thr}") (sum_range boleh dikosongkan!)`,
      expected,
      expectedCell: null,
      okMsg: `Contoh rumus: =SUMIF(${colRg},">=${thr}") → ${expected}`,
      chips: buildChips([chipStr(`>=${thr}`), chipStr(`<${thr}`)], [colRg, colRanges[0]]),
    });
  }

  // 8. Target SUMIFS (jumlahkan kolom B jika kolom A >= thr)
  if (counts.sumifs) {
    const cA = 0;
    const cB = 1;
    const rgA = colRanges[cA];
    const rgB = colRanges[cB];
    const valsA = Array.from({ length: rows }, (_, i) => grid[r0 + 1 + i][c0 + 1 + cA]);
    const sorted = [...valsA].sort((a, b) => a - b);
    const thr = sorted[Math.floor(sorted.length / 2)];
    let expected = 0;
    for (let i = 0; i < rows; i++) {
      if (typeof valsA[i] === 'number' && valsA[i] >= thr) {
        const vb = grid[r0 + 1 + i][c0 + 1 + cB];
        if (typeof vb === 'number') expected += vb;
      }
    }
    targets.push({
      id: uid(),
      kind: 'sumifs',
      badge: 'SUMIFS / SUMIF',
      prompt: `Jumlahkan kolom ${theme.colNames[cB]} (${rgB}) khusus baris yang ${theme.colNames[cA]}-nya >= ${thr}`,
      hint: `Pakai SUMIFS(${rgB}, ${rgA}, ">=${thr}") — sum_range di depan! (Atau SUMIF dengan sum_range di belakang)`,
      expected,
      expectedCell: null,
      okMsg: `Contoh rumus: =SUMIFS(${rgB},${rgA},">=${thr}") → ${expected}`,
      chips: buildChips([chipStr(`>=${thr}`), chipStr(`<${thr}`)], [rgA, rgB]),
    });
  }

  const [first, ...rest] = targets;
  const orderedTargets = [first, ...shuffle(rest)];

  return {
    theme,
    grid,
    r0,
    c0,
    rows,
    cols,
    R: { r1: r0, c1: c0, r2: r0 + rows, c2: c0 + cols },
    dataR: { r1: r0 + 1, c1: c0 + 1, r2: r0 + rows, c2: c0 + cols },
    targets: orderedTargets,
    diff,
  };
}
