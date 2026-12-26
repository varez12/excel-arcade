// Generator buku kas koperasi acak & misi SUMIF / SUMIFS
import { pick, randInt, sample, shuffle, uid } from '../../lib/random';
import { makeGrid, rangeStr, rupiah } from '../../lib/sheet';
import { chipStr, chipBare, chipRange, dedupe } from '../../lib/chips';

const CFG = {
  mudah: { rows: 6, steps: 4, cols: ['Hari', 'Kategori', 'Bayar', 'Total'] },
  sedang: { rows: 8, steps: 5, cols: ['Hari', 'Kategori', 'Bayar', 'Kelas', 'Total'] },
  sulit: { rows: 9, steps: 6, cols: ['Hari', 'Kategori', 'Bayar', 'Kelas', 'Qty', 'Total'] },
};

const HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];
const KATEGORI = ['Alat Tulis', 'Makanan', 'Minuman', 'Seragam'];
const BAYAR = ['Tunai', 'QRIS'];
const KELAS = ['7A', '8A', '9A'];
const AMOUNTS = [10000, 15000, 20000, 25000, 30000, 35000, 40000, 50000];

export function genRekap(diff) {
  const cfg = CFG[diff] || CFG.sedang;
  const n = cfg.rows;
  const headers = cfg.cols;
  const w = headers.length;
  const r0 = diff === 'mudah' ? 1 : randInt(1, 2);
  const c0 = 0;

  const cats = sample(KATEGORI, 3);
  const days = sample(HARI, 3);
  const pickedKls = sample(KELAS, 2);

  // Pastikan setiap kombinasi penting muncul minimal 1x agar total > 0
  const rows = [];
  for (let i = 0; i < n; i++) {
    const qty = randInt(1, 5);
    const total = i === 0 ? 45000 : i === 1 ? 15000 : pick(AMOUNTS);
    rows.push({
      Hari: days[i % days.length],
      Kategori: cats[i % cats.length],
      Bayar: BAYAR[i % BAYAR.length],
      Kelas: pickedKls[i % pickedKls.length],
      Qty: qty,
      Total: total,
    });
  }
  // Tambah satu baris ekstra menjamin pasangan (cats[0], 'QRIS') dan (cats[1], 'Tunai') selalu ada
  rows[0].Kategori = cats[0];
  rows[0].Bayar = 'QRIS';
  rows[0].Total = pick([30000, 35000, 40000]);
  rows[1].Kategori = cats[1];
  rows[1].Bayar = 'Tunai';
  rows[1].Total = pick([15000, 20000]);

  const dataRows = shuffle(rows);

  const grid = makeGrid(r0 + n + 1, c0 + w);
  if (r0 > 0) grid[r0 - 1][c0] = 'BUKU KAS KOPERASI SEKOLAH';
  headers.forEach((h, j) => (grid[r0][c0 + j] = h));
  dataRows.forEach((row, i) => {
    headers.forEach((h, j) => (grid[r0 + 1 + i][c0 + j] = row[h]));
  });

  const colRanges = {};
  headers.forEach((h, j) => {
    colRanges[h] = rangeStr(r0 + 1, c0 + j, r0 + n, c0 + j);
  });
  const totalCol = c0 + headers.indexOf('Total');
  const fullRange = rangeStr(r0 + 1, c0, r0 + n, c0 + w - 1);
  const hdrFullRange = rangeStr(r0, c0, r0 + n, c0 + w - 1);

  const tasks = [];

  // Misi 1: SUMIF dengan sum_range di belakang
  const sumCat = cats[0];
  const expCat = dataRows.filter((r) => r.Kategori === sumCat).reduce((a, b) => a + b.Total, 0);
  tasks.push(
    makeSumifTask({
      prompt: `Hitung total pemasukan untuk kategori "${sumCat}"!`,
      tip: 'SUMIF(range_kriteria, "syarat", sum_range) — ingat, kolom angka yang dijumlahkan ditaruh paling BELAKANG!',
      critRange: colRanges.Kategori,
      crit: sumCat,
      sumRange: colRanges.Total,
      expected: expCat,
      colRanges,
      fullRange,
      extraCrits: cats.filter((c) => c !== sumCat),
      optionalSumRange: false,
      diff,
    })
  );

  // Misi 2: SUMIF tanpa sum_range (syarat langsung di kolom Total)
  const thr = 25000;
  const expThr = dataRows.filter((r) => r.Total >= thr).reduce((a, b) => a + b.Total, 0);
  tasks.push(
    makeSumifTask({
      prompt: `Jumlahkan transaksi dengan Total >= Rp 25.000 (tulis syarat angka tanpa Rp/titik)!`,
      tip: 'Karena syarat dan angka ada di kolom Total yang sama, sum_range di slot ke-3 boleh dikosongkan!',
      critRange: colRanges.Total,
      crit: `>=${thr}`,
      sumRange: null,
      expected: expThr,
      colRanges,
      fullRange,
      extraCrits: [`<${thr}`, `>${thr}`, sumCat],
      optionalSumRange: true,
      diff,
    })
  );

  // Misi 3: SUMIF metode pembayaran
  const pay = pick(BAYAR);
  const expPay = dataRows.filter((r) => r.Bayar === pay).reduce((a, b) => a + b.Total, 0);
  tasks.push(
    makeSumifTask({
      prompt: `Berapa total pemasukan yang dibayar melalui "${pay}"?`,
      tip: `Cari "${pay}" di kolom Bayar (${colRanges.Bayar}), lalu jumlahkan kolom Total (${colRanges.Total}).`,
      critRange: colRanges.Bayar,
      crit: pay,
      sumRange: colRanges.Total,
      expected: expPay,
      colRanges,
      fullRange,
      extraCrits: [pay === 'QRIS' ? 'Tunai' : 'QRIS', sumCat],
      optionalSumRange: false,
      diff,
    })
  );

  // Misi 4: SUMIFS (sum_range di DEPAN!) — 2 syarat
  const c4Cat = cats[0];
  const c4Pay = 'QRIS';
  const expS1 = dataRows.filter((r) => r.Kategori === c4Cat && r.Bayar === c4Pay).reduce((a, b) => a + b.Total, 0);
  tasks.push(
    makeSumifsTask({
      prompt: `Hitung total kategori "${c4Cat}" yang dibayar dengan "${c4Pay}"!`,
      tip: 'PERHATIAN! Pada SUMIFS, sum_range (kolom Total) diletakkan PALING DEPAN, baru diikuti 2 pasang syarat!',
      sumRange: colRanges.Total,
      cr1: colRanges.Kategori,
      c1: c4Cat,
      cr2: colRanges.Bayar,
      c2: c4Pay,
      expected: expS1,
      colRanges,
      hdrFullRange,
      extraCrits: ['Tunai', cats[1]],
      diff,
    })
  );

  if (cfg.steps >= 5) {
    // Misi 5: SUMIFS dengan syarat kelas & bayar/total
    const kls = pick(pickedKls);
    const pay5 = pick(BAYAR);
    const expS2 = dataRows.filter((r) => r.Kelas === kls && r.Bayar === pay5).reduce((a, b) => a + b.Total, 0);
    tasks.push(
      makeSumifsTask({
        prompt: `Hitung total belanja siswa kelas "${kls}" yang membayar via "${pay5}"!`,
        tip: 'Slot 1 wajib kolom Total (sum_range), lalu pasangkan Kelas dan Bayar.',
        sumRange: colRanges.Total,
        cr1: colRanges.Kelas,
        c1: kls,
        cr2: colRanges.Bayar,
        c2: pay5,
        expected: expS2,
        colRanges,
        hdrFullRange,
        extraCrits: [pay5 === 'QRIS' ? 'Tunai' : 'QRIS', ...pickedKls.filter((x) => x !== kls)],
        diff,
      })
    );
  }

  if (cfg.steps >= 6) {
    // Misi 6: SUMIFS kategori + nominal >= 20000
    const c6Cat = cats[1];
    const expS3 = dataRows.filter((r) => r.Kategori === c6Cat && r.Total >= 20000).reduce((a, b) => a + b.Total, 0);
    tasks.push(
      makeSumifsTask({
        prompt: `Rekap akhir! Hitung total kategori "${c6Cat}" yang nominal transaksinya >= 20000!`,
        tip: 'Boleh memakai kolom Total sebagai sum_range sekaligus criteria_range!',
        sumRange: colRanges.Total,
        cr1: colRanges.Kategori,
        c1: c6Cat,
        cr2: colRanges.Total,
        c2: '>=20000',
        expected: expS3,
        colRanges,
        hdrFullRange,
        extraCrits: ['<20000', cats[0]],
        allowDuplicateTotal: true,
        diff,
      })
    );
  }

  return {
    grid,
    r0,
    c0,
    n,
    w,
    headers,
    totalCol,
    colRanges,
    tasks: tasks.slice(0, cfg.steps),
    diff,
  };
}

function makeSumifTask({ prompt, tip, critRange, crit, sumRange, expected, colRanges, fullRange, extraCrits, optionalSumRange, diff }) {
  const usedRanges = new Set([critRange, ...(sumRange ? [sumRange] : [])]);
  const otherRanges = sample(
    Object.values(colRanges).filter((r) => !usedRanges.has(r)),
    2
  );
  const ranges = [critRange, ...(sumRange ? [sumRange] : []), ...otherRanges, fullRange];
  const valChips = [chipStr(crit), ...extraCrits.slice(0, 2).map(chipStr)];
  if (diff !== 'mudah' && !/^[<>]=?/.test(crit)) valChips.push(chipBare(crit));

  return {
    id: uid(),
    fn: 'SUMIF',
    slots: ['range', 'criteria', 'sum_range'],
    optional: optionalSumRange ? 1 : 0,
    badge: optionalSumRange ? 'SUMIF (2 argumen)' : 'SUMIF (3 argumen)',
    prompt,
    tip,
    expected,
    fmt: rupiah,
    okMsg: sumRange
      ? `=SUMIF(${critRange},"${crit}",${sumRange}) → ${rupiah(expected)}`
      : `=SUMIF(${critRange},"${crit}") → ${rupiah(expected)}`,
    chips: dedupe(shuffle([...ranges.map(chipRange), ...valChips])),
  };
}

function makeSumifsTask({ prompt, tip, sumRange, cr1, c1, cr2, c2, expected, colRanges, hdrFullRange, extraCrits, allowDuplicateTotal, diff }) {
  const used = new Set([sumRange, cr1, cr2]);
  const otherRanges = sample(
    Object.values(colRanges).filter((r) => !used.has(r)),
    1
  );
  const baseChips = dedupe([
    chipRange(sumRange),
    chipRange(cr1),
    chipRange(cr2),
    ...otherRanges.map(chipRange),
    chipRange(hdrFullRange),
    chipStr(c1),
    chipStr(c2),
    ...extraCrits.slice(0, 2).map(chipStr),
    ...(diff !== 'mudah' ? [chipBare(c1)] : []),
  ]);
  // Jika cr2 sama dengan sumRange (mis. kolom Total dipakai 2x di SUMIFS), sediakan 1 chip ekstra dengan id unik
  if (allowDuplicateTotal) {
    baseChips.push(chipRange(sumRange));
  }

  return {
    id: uid(),
    fn: 'SUMIFS',
    slots: ['sum_range', 'criteria_range1', 'criteria1', 'criteria_range2', 'criteria2'],
    optional: 0,
    badge: 'SUMIFS (2 Syarat)',
    prompt,
    tip,
    expected,
    fmt: rupiah,
    okMsg: `=SUMIFS(${sumRange},${cr1},"${c1}",${cr2},"${c2}") → ${rupiah(expected)}`,
    chips: shuffle(baseChips),
  };
}
