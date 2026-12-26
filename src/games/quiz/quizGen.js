// Generator soal acak & penggabung soal guru (public/soal.json) untuk Excel Quiz Battle
import { pick, randInt, sample, shuffle, uniqueInts, uid } from '../../lib/random';
import { makeGrid, addr, rangeStr, rupiah, persen } from '../../lib/sheet';
import { evaluate, formulaText, same } from '../../lib/excel';
import { PRODUCTS, NAMES, SUBJECTS, FRUITS, DAYS, STATIONS, PRIZES, CITIES, MONTHS } from '../../data/pools';

const tokStr = (v) => ({ t: 'str', v: String(v) });
const tokNum = (v) => ({ t: 'num', v: Number(v) });
const tokBool = (v) => ({ t: 'bool', v: !!v });
const tokRange = (v) => ({ t: 'range', v });
const tokRef = (v) => ({ t: 'ref', v });
const tokBad = (v, err = '#NAME?', msg = 'Teks tanpa tanda kutip') => ({ t: 'bad', v: String(v), err, msg });

function fmtVal(v, kind) {
  if (v && v.error) return v.error;
  if (kind === 'rp' && typeof v === 'number') return rupiah(v);
  if (kind === 'pct' && typeof v === 'number') return persen(v);
  return String(v);
}

function makeShuffledOptions(correctText, distractors) {
  const uniq = [correctText];
  for (const d of distractors) {
    const s = String(d);
    if (s && !uniq.includes(s)) uniq.push(s);
    if (uniq.length >= 4) break;
  }
  const fallbacks = ['#N/A', '#REF!', '#VALUE!', '#NAME?', '0', '1', '2', '3'];
  for (const f of fallbacks) {
    if (uniq.length >= 4) break;
    if (!uniq.includes(f)) uniq.push(f);
  }
  const tagged = shuffle(uniq.slice(0, 4).map((text, i) => ({ text, ok: i === 0 })));
  return {
    options: tagged.map((x) => x.text),
    answerIndex: tagged.findIndex((x) => x.ok),
  };
}

function buildMiniTable(diff, kind = 'vertical') {
  const r0 = diff === 'mudah' ? 0 : randInt(0, 1);
  const c0 = diff === 'mudah' ? 0 : randInt(0, 1);

  if (kind === 'horizontal') {
    const k = 4;
    const stations = sample(STATIONS, k);
    const prices = uniqueInts(k, 4, 15).map((x) => x * 10000);
    const perons = uniqueInts(k, 1, 8);
    const headers = ['Tujuan', 'Harga', 'Peron'];
    const grid = makeGrid(r0 + headers.length, c0 + k + 1);
    headers.forEach((h, i) => (grid[r0 + i][c0] = h));
    stations.forEach((s, j) => {
      grid[r0][c0 + 1 + j] = s;
      grid[r0 + 1][c0 + 1 + j] = prices[j];
      grid[r0 + 2][c0 + 1 + j] = perons[j];
    });
    return {
      grid,
      r0,
      c0,
      rows: headers.length,
      cols: k + 1,
      stations,
      prices,
      perons,
      R: { r1: r0, c1: c0, r2: r0 + 2, c2: c0 + k },
      hdrRowRange: rangeStr(r0, c0 + 1, r0, c0 + k),
      dataOnlyRange: rangeStr(r0, c0 + 1, r0 + 2, c0 + k),
      fmtCell: (v, r, c) => (r === r0 + 1 && c > c0 && typeof v === 'number' ? rupiah(v) : String(v)),
      cellClass: (r, c, v) => (v === '' ? '' : r === r0 ? 'hdr' : c === c0 ? 'lbl' : ''),
    };
  }

  // Vertical 2D table (4 data rows x 4 cols)
  const nRows = 4;
  const nCols = 3;
  const useProducts = randInt(0, 1) === 0;
  const rowLabels = useProducts ? sample(PRODUCTS.map((p) => p.n), nRows) : sample(NAMES, nRows);
  const colLabels = useProducts ? MONTHS.slice(0, nCols) : sample(SUBJECTS, nCols);
  const rowTitle = useProducts ? 'Produk' : 'Siswa';
  const vals = uniqueInts(nRows * nCols, 20, 95);
  const grid = makeGrid(r0 + nRows + 1, c0 + nCols + 1);

  grid[r0][c0] = rowTitle;
  colLabels.forEach((cLbl, j) => (grid[r0][c0 + 1 + j] = cLbl));
  rowLabels.forEach((rLbl, i) => {
    grid[r0 + 1 + i][c0] = rLbl;
    colLabels.forEach((_, j) => {
      grid[r0 + 1 + i][c0 + 1 + j] = vals[i * nCols + j];
    });
  });

  return {
    grid,
    r0,
    c0,
    nRows,
    nCols,
    rowTitle,
    rowLabels,
    colLabels,
    R: { r1: r0, c1: c0, r2: r0 + nRows, c2: c0 + nCols },
    dataR: { r1: r0 + 1, c1: c0 + 1, r2: r0 + nRows, c2: c0 + nCols },
    fullRange: rangeStr(r0, c0, r0 + nRows, c0 + nCols),
    bodyRange: rangeStr(r0 + 1, c0, r0 + nRows, c0 + nCols),
    dataOnlyRange: rangeStr(r0 + 1, c0 + 1, r0 + nRows, c0 + nCols),
    keyColRange: rangeStr(r0 + 1, c0, r0 + nRows, c0),
    hdrRowRange: rangeStr(r0, c0 + 1, r0, c0 + nCols),
    fmtCell: (v) => String(v),
    cellClass: (r, c, v) => (v === '' ? '' : r === r0 ? 'hdr' : c === c0 ? 'lbl' : ''),
  };
}

function genVlookupQuestion(diff) {
  // Sesekali gunakan tabel rentang nilai urut (TRUE) pada sedang/sulit
  if (diff !== 'mudah' && randInt(0, 2) === 0) {
    const r0 = randInt(0, 1);
    const c0 = randInt(0, 1);
    const bounds = [0, 60, 75, 90];
    const grades = ['D', 'C', 'B', 'A'];
    const grid = makeGrid(r0 + 5, c0 + 2);
    grid[r0][c0] = 'Nilai';
    grid[r0][c0 + 1] = 'Huruf';
    bounds.forEach((b, i) => {
      grid[r0 + 1 + i][c0] = b;
      grid[r0 + 1 + i][c0 + 1] = grades[i];
    });
    const rg = rangeStr(r0 + 1, c0, r0 + 4, c0 + 1);
    const score = pick([52, 68, 74, 83, 95]);
    const args = [tokNum(score), tokRange(rg), tokNum(2), tokBool(true)];
    const res = evaluate('VLOOKUP', args, grid);
    const formula = formulaText('VLOOKUP', args);
    const { options, answerIndex } = makeShuffledOptions(String(res.v), [...grades.filter((g) => g !== res.v), '#N/A']);

    return {
      id: uid(),
      kindLabel: 'VLOOKUP (TRUE)',
      fn: 'VLOOKUP',
      grid,
      cellClass: (r, c, v) => (v === '' ? '' : r === r0 ? 'hdr' : ''),
      question: `Tabel Nilai urut dari kecil ke besar. Apa hasil rumus berikut?`,
      formula,
      options,
      answerIndex,
      highlight: { ...res.trace, kind: 'ok' },
      explanation: `Dengan range_lookup = TRUE, VLOOKUP mencari batas terbesar yang ≤ ${score}, sehingga didapat huruf "${res.v}".`,
    };
  }

  const tbl = buildMiniTable(diff, 'vertical');
  const ri = randInt(0, tbl.nRows - 1);
  const ci = randInt(0, tbl.nCols - 1);
  const rowName = tbl.rowLabels[ri];
  const colIdx = ci + 2;
  const args = [tokStr(rowName), tokRange(tbl.bodyRange), tokNum(colIdx), tokBool(false)];
  const res = evaluate('VLOOKUP', args, tbl.grid);
  const formula = formulaText('VLOOKUP', args);

  const sameRowOther = tbl.colLabels
    .map((_, j) => tbl.grid[tbl.r0 + 1 + ri][tbl.c0 + 1 + j])
    .filter((v) => v !== res.v);
  const otherRowSameCol = tbl.grid[tbl.r0 + 1 + ((ri + 1) % tbl.nRows)][tbl.c0 + 1 + ci];
  const { options, answerIndex } = makeShuffledOptions(String(res.v), [...sameRowOther, otherRowSameCol, '#N/A']);

  return {
    id: uid(),
    kindLabel: 'Tebak Hasil · VLOOKUP',
    fn: 'VLOOKUP',
    grid: tbl.grid,
    cellClass: tbl.cellClass,
    question: `Perhatikan tabel di bawah! Apa hasil dari rumus VLOOKUP ini?`,
    formula,
    options,
    answerIndex,
    highlight: { ...res.trace, kind: 'ok' },
    explanation: `VLOOKUP mencari "${rowName}" di kolom pertama ${tbl.bodyRange}, lalu mengambil kolom ke-${colIdx} (${tbl.colLabels[ci]}) → ${res.v}.`,
  };
}

function genHlookupQuestion(diff) {
  const tbl = buildMiniTable(diff, 'horizontal');
  const ci = randInt(0, tbl.stations.length - 1);
  const rowIdx = randInt(2, 3); // 2=Harga, 3=Peron
  const st = tbl.stations[ci];
  const rg = rangeStr(tbl.R.r1, tbl.R.c1, tbl.R.r2, tbl.R.c2);
  const args = [tokStr(st), tokRange(rg), tokNum(rowIdx), tokBool(false)];
  const res = evaluate('HLOOKUP', args, tbl.grid);
  const formula = formulaText('HLOOKUP', args);
  const isPrice = rowIdx === 2;

  const ansStr = isPrice ? rupiah(res.v) : String(res.v);
  const distractors = isPrice
    ? [...tbl.prices.filter((p) => p !== res.v).map(rupiah), String(tbl.perons[ci])]
    : [...tbl.perons.filter((p) => p !== res.v).map(String), rupiah(tbl.prices[ci])];
  const { options, answerIndex } = makeShuffledOptions(ansStr, distractors);

  return {
    id: uid(),
    kindLabel: 'Tebak Hasil · HLOOKUP',
    fn: 'HLOOKUP',
    grid: tbl.grid,
    display: tbl.fmtCell,
    cellClass: tbl.cellClass,
    question: `Jadwal tersusun mendatar! Apa hasil rumus HLOOKUP ini?`,
    formula,
    options,
    answerIndex,
    highlight: { ...res.trace, kind: 'ok' },
    explanation: `HLOOKUP mencari "${st}" di baris pertama ${rg}, lalu turun ke baris ke-${rowIdx} → ${ansStr}.`,
  };
}

function genMatchQuestion(diff) {
  const tbl = buildMiniTable(diff, 'vertical');
  const vertical = randInt(0, 1) === 0;
  const idx = vertical ? randInt(0, tbl.nRows - 1) : randInt(0, tbl.nCols - 1);
  const target = vertical ? tbl.rowLabels[idx] : tbl.colLabels[idx];
  const arr = vertical ? tbl.keyColRange : tbl.hdrRowRange;
  const args = [tokStr(target), tokRange(arr), tokNum(0)];
  const res = evaluate('MATCH', args, tbl.grid);
  const formula = formulaText('MATCH', args);

  const sheetCoord = vertical ? tbl.r0 + 2 + idx : tbl.c0 + 2 + idx; // posisi dari row 1 / col A (pengecoh umum!)
  const cand = [res.v + 1, res.v - 1, sheetCoord, res.v + 2].filter((n) => n >= 1 && n !== res.v);
  const { options, answerIndex } = makeShuffledOptions(String(res.v), [...cand.map(String), '#N/A']);

  return {
    id: uid(),
    kindLabel: 'Tebak Hasil · MATCH',
    fn: 'MATCH',
    grid: tbl.grid,
    cellClass: tbl.cellClass,
    question: `Berapa posisi urutan yang dihasilkan rumus MATCH berikut?`,
    formula,
    options,
    answerIndex,
    highlight: { ...res.trace, kind: 'ok' },
    explanation: `MATCH menghitung urutan relatif dari awal range ${arr} (bukan dari A1!). "${target}" berada di posisi ke-${res.v}.`,
  };
}

function genIndexQuestion(diff) {
  const tbl = buildMiniTable(diff, 'vertical');
  let ri = randInt(0, tbl.nRows - 1);
  let ci = randInt(0, tbl.nCols - 1);
  if (ri === ci) ci = (ci + 1) % tbl.nCols;

  const args = [tokRange(tbl.dataOnlyRange), tokNum(ri + 1), tokNum(ci + 1)];
  const res = evaluate('INDEX', args, tbl.grid);
  const formula = formulaText('INDEX', args);

  // Pengecoh tertukar baris & kolom!
  const swappedVal =
    ci < tbl.nRows && ri < tbl.nCols ? tbl.grid[tbl.r0 + 1 + ci][tbl.c0 + 1 + ri] : tbl.grid[tbl.r0 + 1 + ((ri + 1) % tbl.nRows)][tbl.c0 + 1 + ci];
  const neighbor = tbl.grid[tbl.r0 + 1 + ((ri + 1) % tbl.nRows)][tbl.c0 + 1 + ci];
  const neighbor2 = tbl.grid[tbl.r0 + 1 + ri][tbl.c0 + 1 + ((ci + 1) % tbl.nCols)];
  const { options, answerIndex } = makeShuffledOptions(String(res.v), [swappedVal, neighbor, neighbor2, '#REF!']);

  return {
    id: uid(),
    kindLabel: 'Tebak Hasil · INDEX',
    fn: 'INDEX',
    grid: tbl.grid,
    cellClass: tbl.cellClass,
    question: `Sel manakah yang diambil oleh rumus INDEX berikut?`,
    formula,
    options,
    answerIndex,
    highlight: { ...res.trace, kind: 'ok' },
    explanation: `Pada range ${tbl.dataOnlyRange}, baris ke-${ri + 1} (${tbl.rowLabels[ri]}) dan kolom ke-${ci + 1} (${tbl.colLabels[ci]}) bernilai ${res.v}.`,
  };
}

function genChooseQuestion(diff) {
  const items = sample(PRIZES, 4);
  const pickIdx = randInt(1, 4);

  if (diff !== 'mudah') {
    // Pakai referensi sel di Sheet sebagai index_num!
    const r0 = 1;
    const c0 = 1;
    const grid = makeGrid(4, 3);
    grid[0][1] = 'KODE HADIAH';
    grid[1][1] = 'Nomor';
    grid[1][2] = pickIdx;
    grid[2][1] = 'Bonus';
    grid[2][2] = pickIdx === 4 ? 1 : pickIdx + 1;
    const refCell = addr(1, 2);
    const args = [tokRef(refCell), ...items.map(tokStr)];
    const res = evaluate('CHOOSE', args, grid);
    const formula = formulaText('CHOOSE', args);
    const { options, answerIndex } = makeShuffledOptions(String(res.v), [...items.filter((x) => x !== res.v), '#VALUE!']);

    return {
      id: uid(),
      kindLabel: 'Tebak Hasil · CHOOSE',
      fn: 'CHOOSE',
      grid,
      cellClass: (r, c, v) => (v === '' ? '' : r === 0 ? 'title' : c === 1 ? 'lbl' : c === 2 ? 'input' : ''),
      question: `Lihat sel kuning ${refCell}! Apa hasil rumus CHOOSE ini?`,
      formula,
      options,
      answerIndex,
      highlight: { cell: { r: 1, c: 2 }, kind: 'ok' },
      explanation: `Sel ${refCell} bernilai ${pickIdx}, sehingga CHOOSE mengambil pilihan ke-${pickIdx} yaitu "${res.v}".`,
    };
  }

  const fruits = sample(FRUITS, 4);
  const args = [tokNum(pickIdx), ...fruits.map(tokStr)];
  const grid = makeGrid(3, 4);
  grid[0][0] = 'DAFTAR PILIHAN';
  fruits.forEach((f, i) => {
    grid[1][i] = i + 1;
    grid[2][i] = f;
  });
  const res = evaluate('CHOOSE', args, grid);
  const formula = formulaText('CHOOSE', args);
  const { options, answerIndex } = makeShuffledOptions(String(res.v), [...fruits.filter((x) => x !== res.v), '#VALUE!']);

  return {
    id: uid(),
    kindLabel: 'Tebak Hasil · CHOOSE',
    fn: 'CHOOSE',
    grid,
    cellClass: (r, c, v) => (v === '' ? '' : r === 0 ? 'title' : r === 1 ? 'hdr' : ''),
    question: `Apa hasil yang dikembalikan rumus CHOOSE ini?`,
    formula,
    options,
    answerIndex,
    highlight: { cell: { r: 2, c: pickIdx - 1 }, kind: 'ok' },
    explanation: `index_num = ${pickIdx} memilih argumen nilai ke-${pickIdx}, yaitu "${res.v}".`,
  };
}

function genCountQuestion(diff) {
  const r0 = diff === 'mudah' ? 0 : randInt(0, 1);
  const c0 = 0;
  const n = 5;
  const names = sample(NAMES, n);
  const trapIdx = shuffle([...Array(n).keys()]).slice(0, diff === 'mudah' ? 1 : 2);
  const grid = makeGrid(r0 + n + 1, 3);
  grid[r0][c0] = 'Siswa';
  grid[r0][c0 + 1] = 'Kelas';
  grid[r0][c0 + 2] = 'Nilai';
  names.forEach((nm, i) => {
    grid[r0 + 1 + i][c0] = nm;
    grid[r0 + 1 + i][c0 + 1] = pick(['8A', '8B', '8C']);
    grid[r0 + 1 + i][c0 + 2] = trapIdx.includes(i) ? (i === trapIdx[0] ? pick(['Izin', 'Belum']) : '') : randInt(70, 98);
  });

  const rg = rangeStr(r0 + 1, c0 + 2, r0 + n, c0 + 2);
  const args = [tokRange(rg)];
  const res = evaluate('COUNT', args, grid);
  const formula = formulaText('COUNT', args);
  const { options, answerIndex } = makeShuffledOptions(String(res.v), [String(n), String(n + 1), String(trapIdx.length), '0']);

  return {
    id: uid(),
    kindLabel: 'Tebak Hasil · COUNT',
    fn: 'COUNT',
    grid,
    cellClass: (r, c, v) => (v === '' ? '' : r === r0 ? 'hdr' : c === c0 ? 'lbl' : typeof v === 'string' && c === 2 ? 'input' : ''),
    question: `Berapa hasil yang dikembalikan rumus COUNT berikut?`,
    formula,
    options,
    answerIndex,
    highlight: { ...res.trace, kind: 'ok' },
    explanation: `COUNT hanya menghitung sel yang berisi ANGKA di ${rg}. Teks ("Izin"/"Belum") dan sel kosong diabaikan → hasilnya ${res.v}.`,
  };
}

function genCountifQuestion(diff) {
  const r0 = diff === 'mudah' ? 0 : randInt(0, 1);
  const c0 = 0;
  const n = 5;
  const names = sample(NAMES, n);
  const kelasOpts = ['8A', '8B', '8C'];
  const grid = makeGrid(r0 + n + 1, 3);
  grid[r0][c0] = 'Siswa';
  grid[r0][c0 + 1] = 'Kelas';
  grid[r0][c0 + 2] = 'Nilai';
  const scores = uniqueInts(n, 68, 96);
  names.forEach((nm, i) => {
    grid[r0 + 1 + i][c0] = nm;
    grid[r0 + 1 + i][c0 + 1] = kelasOpts[i % 3];
    grid[r0 + 1 + i][c0 + 2] = i === 0 ? 86 : scores[i];
  });
  grid[r0 + 1][c0 + 1] = '8A';

  const rgKls = rangeStr(r0 + 1, c0 + 1, r0 + n, c0 + 1);
  const rgNil = rangeStr(r0 + 1, c0 + 2, r0 + n, c0 + 2);
  const thr = 80;
  const args = diff === 'mudah' ? [tokRange(rgKls), tokStr('8A')] : [tokRange(rgNil), tokStr(`>=${thr}`)];
  const res = evaluate('COUNTIF', args, grid);
  const formula = formulaText('COUNTIF', args);
  const cand = [0, 1, 2, 3, 4, 5].filter((x) => x !== res.v).map(String);
  const { options, answerIndex } = makeShuffledOptions(String(res.v), cand);

  return {
    id: uid(),
    kindLabel: 'Tebak Hasil · COUNTIF',
    fn: 'COUNTIF',
    grid,
    cellClass: (r, c, v) => (v === '' ? '' : r === r0 ? 'hdr' : c === c0 ? 'lbl' : ''),
    question: 'Berapa hasil rumus COUNTIF berikut ini?',
    formula,
    options,
    answerIndex,
    highlight: { ...res.trace, kind: 'ok' },
    explanation:
      diff === 'mudah'
        ? `COUNTIF menghitung siswa pada kelas "8A" di ${rgKls} → ${res.v} siswa.`
        : `COUNTIF menghitung baris dengan Nilai >= ${thr} pada ${rgNil} → ${res.v} siswa.`,
  };
}

function genCountifsQuestion(diff) {
  const r0 = diff === 'mudah' ? 0 : randInt(0, 1);
  const c0 = 0;
  const n = 5;
  const names = sample(NAMES, n);
  const kelasOpts = ['8A', '8B'];
  const grid = makeGrid(r0 + n + 1, 3);
  grid[r0][c0] = 'Siswa';
  grid[r0][c0 + 1] = 'Kelas';
  grid[r0][c0 + 2] = 'Nilai';
  const scores = uniqueInts(n, 68, 96);
  names.forEach((nm, i) => {
    grid[r0 + 1 + i][c0] = nm;
    grid[r0 + 1 + i][c0 + 1] = kelasOpts[i % 2];
    grid[r0 + 1 + i][c0 + 2] = i === 0 ? 88 : scores[i];
  });
  grid[r0 + 1][c0 + 1] = '8A';

  const rgKls = rangeStr(r0 + 1, c0 + 1, r0 + n, c0 + 1);
  const rgNil = rangeStr(r0 + 1, c0 + 2, r0 + n, c0 + 2);
  const thr = 80;
  const args =
    diff === 'mudah'
      ? [tokRange(rgNil), tokStr(`>=${thr}`)]
      : [tokRange(rgKls), tokStr('8A'), tokRange(rgNil), tokStr(`>=${thr}`)];
  const res = evaluate('COUNTIFS', args, grid);
  const formula = formulaText('COUNTIFS', args);
  const cand = [0, 1, 2, 3, 4, 5].filter((x) => x !== res.v).map(String);
  const { options, answerIndex } = makeShuffledOptions(String(res.v), cand);

  return {
    id: uid(),
    kindLabel: 'Tebak Hasil · COUNTIFS',
    fn: 'COUNTIFS',
    grid,
    cellClass: (r, c, v) => (v === '' ? '' : r === r0 ? 'hdr' : c === c0 ? 'lbl' : ''),
    question: `Berapa hasil rumus COUNTIFS berikut ini?`,
    formula,
    options,
    answerIndex,
    highlight: { ...res.trace, kind: 'ok' },
    explanation:
      diff === 'mudah'
        ? `COUNTIFS menghitung baris dengan Nilai >= ${thr} pada ${rgNil} → ${res.v} siswa.`
        : `COUNTIFS menghitung siswa Kelas "8A" yang sekaligus memiliki Nilai >= ${thr} → ${res.v} siswa.`,
  };
}

function genSumifQuestion(diff) {
  const r0 = diff === 'mudah' ? 0 : randInt(0, 1);
  const c0 = 0;
  const n = 5;
  const cats = sample(['Minuman', 'Makanan', 'Alat Tulis'], 2);
  const prods = sample(PRODUCTS.map((p) => p.n), n);
  const grid = makeGrid(r0 + n + 1, 3);
  grid[r0][c0] = 'Barang';
  grid[r0][c0 + 1] = 'Kategori';
  grid[r0][c0 + 2] = 'Total';
  prods.forEach((p, i) => {
    grid[r0 + 1 + i][c0] = p;
    grid[r0 + 1 + i][c0 + 1] = cats[i % 2];
    grid[r0 + 1 + i][c0 + 2] = pick([10000, 15000, 20000, 25000, 30000]);
  });

  const targetCat = cats[0];
  const rgCat = rangeStr(r0 + 1, c0 + 1, r0 + n, c0 + 1);
  const rgTot = rangeStr(r0 + 1, c0 + 2, r0 + n, c0 + 2);
  const args = [tokRange(rgCat), tokStr(targetCat), tokRange(rgTot)];
  const res = evaluate('SUMIF', args, grid);
  const formula = formulaText('SUMIF', args);

  const otherCatRes = evaluate('SUMIF', [tokRange(rgCat), tokStr(cats[1]), tokRange(rgTot)], grid);
  const allTotal = Array.from({ length: n }, (_, i) => grid[r0 + 1 + i][c0 + 2]).reduce((a, b) => a + b, 0);
  const countOnly = Array.from({ length: n }, (_, i) => grid[r0 + 1 + i][c0 + 1]).filter((v) => v === targetCat).length;
  const { options, answerIndex } = makeShuffledOptions(rupiah(res.v), [
    rupiah(otherCatRes.v),
    rupiah(allTotal),
    String(countOnly),
    '#VALUE!',
  ]);

  return {
    id: uid(),
    kindLabel: 'Tebak Hasil · SUMIF',
    fn: 'SUMIF',
    grid,
    display: (v, r, c) => (c === 2 && r > r0 && typeof v === 'number' ? rupiah(v) : String(v)),
    cellClass: (r, c, v) => (v === '' ? '' : r === r0 ? 'hdr' : c === c0 ? 'lbl' : ''),
    question: `Hitung total penjualan! Apa hasil rumus SUMIF berikut?`,
    formula,
    options,
    answerIndex,
    highlight: { ...res.trace, kind: 'ok' },
    explanation: `SUMIF mencari "${targetCat}" di ${rgCat}, lalu menjumlahkan kolom Total (${rgTot}) untuk baris yang cocok → ${rupiah(res.v)}.`,
  };
}

function genSumifsQuestion(diff) {
  const r0 = diff === 'mudah' ? 0 : randInt(0, 1);
  const c0 = 0;
  const n = 5;
  const cats = sample(['Minuman', 'Snack', 'Alat Tulis'], 2);
  const pays = ['Tunai', 'QRIS'];
  const grid = makeGrid(r0 + n + 1, 3);
  grid[r0][c0] = 'Kategori';
  grid[r0][c0 + 1] = 'Bayar';
  grid[r0][c0 + 2] = 'Total';
  for (let i = 0; i < n; i++) {
    grid[r0 + 1 + i][c0] = cats[i % 2];
    grid[r0 + 1 + i][c0 + 1] = pays[i % 2];
    grid[r0 + 1 + i][c0 + 2] = pick([10000, 15000, 20000, 25000]);
  }
  grid[r0 + 1][c0] = cats[0];
  grid[r0 + 1][c0 + 1] = 'QRIS';

  const rgCat = rangeStr(r0 + 1, c0, r0 + n, c0);
  const rgPay = rangeStr(r0 + 1, c0 + 1, r0 + n, c0 + 1);
  const rgTot = rangeStr(r0 + 1, c0 + 2, r0 + n, c0 + 2);
  const args = [tokRange(rgTot), tokRange(rgCat), tokStr(cats[0]), tokRange(rgPay), tokStr('QRIS')];
  const res = evaluate('SUMIFS', args, grid);
  const formula = formulaText('SUMIFS', args);

  const tunaiRes = evaluate('SUMIFS', [tokRange(rgTot), tokRange(rgCat), tokStr(cats[0]), tokRange(rgPay), tokStr('Tunai')], grid);
  const allCatRes = evaluate('SUMIF', [tokRange(rgCat), tokStr(cats[0]), tokRange(rgTot)], grid);
  const { options, answerIndex } = makeShuffledOptions(rupiah(res.v), [
    rupiah(tunaiRes.v),
    rupiah(allCatRes.v),
    rupiah(res.v + 15000),
    '#VALUE!',
  ]);

  return {
    id: uid(),
    kindLabel: 'Tebak Hasil · SUMIFS',
    fn: 'SUMIFS',
    grid,
    display: (v, r, c) => (c === 2 && r > r0 && typeof v === 'number' ? rupiah(v) : String(v)),
    cellClass: (r, c, v) => (v === '' ? '' : r === r0 ? 'hdr' : ''),
    question: `Perhatikan posisi sum_range di depan! Apa hasil SUMIFS ini?`,
    formula,
    options,
    answerIndex,
    highlight: { ...res.trace, kind: 'ok' },
    explanation: `SUMIFS menjumlahkan ${rgTot} khusus baris Kategori "${cats[0]}" DAN Bayar "QRIS" → ${rupiah(res.v)}.`,
  };
}

function genWhichFormulaQuestion(diff) {
  const tbl = buildMiniTable(diff, 'vertical');
  let ri = randInt(0, tbl.nRows - 1);
  let ci = randInt(0, tbl.nCols - 1);
  if (ri === ci) ci = (ci + 1) % tbl.nCols;

  const rName = tbl.rowLabels[ri];
  const cName = tbl.colLabels[ci];
  const targetVal = tbl.grid[tbl.r0 + 1 + ri][tbl.c0 + 1 + ci];

  const correctArgs = [tokStr(rName), tokRange(tbl.bodyRange), tokNum(ci + 2), tokBool(false)];
  const correctFormula = formulaText('VLOOKUP', correctArgs);
  const correctRes = evaluate('VLOOKUP', correctArgs, tbl.grid);

  const candidates = [
    { fn: 'VLOOKUP', args: [tokStr(rName), tokRange(tbl.bodyRange), tokNum(ci + 1), tokBool(false)] }, // wrong col
    { fn: 'VLOOKUP', args: [tokStr(rName), tokRange(tbl.dataOnlyRange), tokNum(ci + 2), tokBool(false)] }, // skips key col (#N/A)
    { fn: 'VLOOKUP', args: [tokBad(rName), tokRange(tbl.bodyRange), tokNum(ci + 2), tokBool(false)] }, // missing quotes (#NAME?)
    { fn: 'INDEX', args: [tokRange(tbl.dataOnlyRange), tokNum(ci + 1), tokNum(ri + 1)] }, // swapped row/col
    { fn: 'HLOOKUP', args: [tokStr(cName), tokRange(tbl.fullRange), tokNum(ri + 1), tokBool(false)] }, // off-by-1 row
  ];

  const wrongFormulas = [];
  for (const cand of candidates) {
    const r = evaluate(cand.fn, cand.args, tbl.grid);
    const txt = formulaText(cand.fn, cand.args);
    if ((r.error || !same(r.v, targetVal)) && txt !== correctFormula && !wrongFormulas.includes(txt)) {
      wrongFormulas.push(txt);
    }
    if (wrongFormulas.length >= 3) break;
  }

  const { options, answerIndex } = makeShuffledOptions(correctFormula, wrongFormulas);

  return {
    id: uid(),
    kindLabel: 'Pilih Rumus yang Benar',
    fn: 'VLOOKUP',
    grid: tbl.grid,
    cellClass: tbl.cellClass,
    question: `Rumus mana yang menghasilkan nilai ${targetVal} (${rName} - ${cName})?`,
    formula: null,
    options,
    answerIndex,
    highlight: { ...correctRes.trace, kind: 'ok' },
    explanation: `Hanya ${correctFormula} yang tepat: mencari "${rName}" di kolom pertama ${tbl.bodyRange} lalu mengambil kolom ke-${ci + 2}, menghasilkan ${targetVal}.`,
  };
}

function genErrorQuestion(diff) {
  const tbl = buildMiniTable(diff, 'vertical');
  const errTypes = ['#N/A', '#REF!', '#NAME?', '#VALUE!'];
  const chosenErr = pick(errTypes);
  const rName = pick(tbl.rowLabels);

  let fn = 'VLOOKUP';
  let args;
  let why;

  if (chosenErr === '#NAME?') {
    args = [tokBad(rName), tokRange(tbl.bodyRange), tokNum(2), tokBool(false)];
    why = `Teks "${rName}" ditulis tanpa tanda kutip ganda, sehingga Excel memunculkan #NAME?.`;
  } else if (chosenErr === '#REF!') {
    const tooBig = tbl.nCols + 3;
    args = [tokStr(rName), tokRange(tbl.bodyRange), tokNum(tooBig), tokBool(false)];
    why = `Range ${tbl.bodyRange} hanya memiliki ${tbl.nCols + 1} kolom, tetapi rumus meminta kolom ke-${tooBig} → #REF!.`;
  } else if (chosenErr === '#N/A') {
    args = [tokStr(rName), tokRange(tbl.dataOnlyRange), tokNum(2), tokBool(false)];
    why = `Range ${tbl.dataOnlyRange} melewatkan kolom kunci (${tbl.rowTitle}), sehingga "${rName}" tidak ditemukan di kolom pertama → #N/A.`;
  } else {
    args = [tokRange(tbl.keyColRange), tokRange(tbl.bodyRange), tokNum(2), tokBool(false)];
    why = `lookup_value pada VLOOKUP harus berupa SATU nilai, bukan range sel ${tbl.keyColRange} → #VALUE!.`;
  }

  const res = evaluate(fn, args, tbl.grid);
  const formula = formulaText(fn, args);
  const { options, answerIndex } = makeShuffledOptions(res.error || chosenErr, errTypes);

  return {
    id: uid(),
    kindLabel: 'Deteksi Error Excel',
    fn: 'ERROR',
    grid: tbl.grid,
    cellClass: tbl.cellClass,
    question: `Jika rumus berikut dijalankan, ERROR apa yang muncul?`,
    formula,
    options,
    answerIndex,
    highlight: { ...(res.trace || { R: tbl.R }), kind: 'err' },
    explanation: why,
  };
}

export function normalizeTeacherQuestions(raw) {
  if (!raw || !Array.isArray(raw.questions)) return [];
  const out = [];
  for (const q of raw.questions) {
    if (!q || typeof q.question !== 'string' || !Array.isArray(q.options) || q.options.length !== 4) continue;
    const idx = Number(q.answerIndex);
    if (!Number.isInteger(idx) || idx < 0 || idx > 3) continue;

    const correctOpt = String(q.options[idx]);
    const tagged = shuffle(q.options.map((opt, i) => ({ text: String(opt), ok: i === idx })));
    const newAnsIdx = tagged.findIndex((x) => x.ok);

    const hasTable = Array.isArray(q.table) && q.table.length > 0;
    const hl = q.highlight && typeof q.highlight.r === 'number' && typeof q.highlight.c === 'number'
      ? { cell: { r: q.highlight.r, c: q.highlight.c }, kind: 'ok' }
      : null;

    out.push({
      id: uid(),
      source: 'guru',
      kindLabel: `Soal Guru · ${q.fn || 'EXCEL'}`,
      fn: q.fn || 'EXCEL',
      grid: hasTable ? q.table : null,
      cellClass: hasTable ? (r, c, v) => (v === '' ? '' : r === 0 ? 'hdr' : '') : undefined,
      question: q.question,
      formula: q.formula || null,
      options: tagged.map((x) => x.text),
      answerIndex: newAnsIdx,
      highlight: hl,
      explanation: q.explanation || `Jawaban yang benar adalah: ${correctOpt}.`,
    });
  }
  return out;
}

export function genQuizDeck(diff, teacherQuestions = [], total = 10) {
  const generators =
    diff === 'mudah'
      ? [
          genVlookupQuestion,
          genHlookupQuestion,
          genMatchQuestion,
          genIndexQuestion,
          genChooseQuestion,
          genCountifQuestion,
          genCountifsQuestion,
          genSumifQuestion,
          genWhichFormulaQuestion,
          genErrorQuestion,
        ]
      : diff === 'sedang'
        ? [
            genVlookupQuestion,
            genHlookupQuestion,
            genMatchQuestion,
            genIndexQuestion,
            genChooseQuestion,
            genCountifQuestion,
            genCountifsQuestion,
            genSumifQuestion,
            genSumifsQuestion,
            genErrorQuestion,
          ]
        : [
            genVlookupQuestion,
            genHlookupQuestion,
            genMatchQuestion,
            genIndexQuestion,
            genCountQuestion,
            genCountifQuestion,
            genCountifsQuestion,
            genSumifQuestion,
            genSumifsQuestion,
            genErrorQuestion,
          ];

  const autoDeck = shuffle(generators).slice(0, total).map((g) => g(diff));
  const pickedTeacher = sample(teacherQuestions, Math.min(teacherQuestions.length, 3));
  if (pickedTeacher.length === 0) return autoDeck;

  const mixed = [...pickedTeacher, ...autoDeck.slice(0, Math.max(0, total - pickedTeacher.length))];
  return shuffle(mixed);
}
