// Generator tabel sensus siswa & soal acak untuk Sensus Kelas COUNTIF & COUNTIFS
import { pick, randInt, sample, shuffle, uid } from '../../lib/random';
import { makeGrid, rangeStr } from '../../lib/sheet';
import { chipStr, chipBare, chipRange, dedupe } from '../../lib/chips';
import { NAMES } from '../../data/pools';

const CFG = {
  mudah: { rows: 7, steps: 4, extraCol: false },
  sedang: { rows: 9, steps: 5, extraCol: true },
  sulit: { rows: 10, steps: 6, extraCol: true },
};

const CLASSES = ['8A', '8B', '8C'];
const EKSKULS = ['Pramuka', 'Basket', 'PMR', 'KIR', 'Futsal', 'Padus'];
const STATUS_TRAPS = ['Izin', 'Susulan', 'Belum'];

export function genSensus(diff) {
  const cfg = CFG[diff] || CFG.sedang;
  const n = cfg.rows;
  const ekskulPool = sample(EKSKULS, 3);
  const headers = cfg.extraCol ? ['Nama', 'Kelas', 'L/P', 'Ekskul', 'Nilai', 'Tugas'] : ['Nama', 'Kelas', 'L/P', 'Ekskul', 'Nilai'];
  const w = headers.length;
  const r0 = diff === 'mudah' ? 1 : randInt(1, 2);
  const c0 = 0;

  const names = sample(NAMES, n);
  // Pastikan ada 1-2 sel non-angka pada Nilai (dan Tugas) sebagai jebakan fungsi COUNT!
  const trapPositions = sample([...Array(n).keys()], diff === 'mudah' ? 1 : 2);
  const taskTrapPositions = sample([...Array(n).keys()], 2);

  const rows = names.map((nama, i) => {
    const isNilaiTrap = trapPositions.includes(i);
    const isTaskTrap = taskTrapPositions.includes(i);
    return {
      Nama: nama,
      Kelas: CLASSES[i % CLASSES.length],
      'L/P': i % 2 === 0 ? 'L' : 'P',
      Ekskul: ekskulPool[i % ekskulPool.length],
      Nilai: isNilaiTrap ? (i === trapPositions[0] ? pick(STATUS_TRAPS) : '') : randInt(62, 98),
      Tugas: isTaskTrap ? pick(['Belum', '']) : randInt(70, 100),
    };
  });

  // Acak urutan baris supaya pola terlihat natural
  const shuffledRows = shuffle(rows);

  const grid = makeGrid(r0 + n + 1, c0 + w);
  if (r0 > 0) grid[r0 - 1][c0] = 'DATA SENSUS & NILAI SISWA SMP';
  headers.forEach((h, j) => (grid[r0][c0 + j] = h));
  shuffledRows.forEach((row, i) => {
    headers.forEach((h, j) => {
      grid[r0 + 1 + i][c0 + j] = row[h];
    });
  });

  const colRanges = {};
  headers.forEach((h, j) => {
    colRanges[h] = rangeStr(r0 + 1, c0 + j, r0 + n, c0 + j);
  });
  const fullRange = rangeStr(r0 + 1, c0, r0 + n, c0 + w - 1);
  const headerFullRange = rangeStr(r0, c0, r0 + n, c0 + w - 1);

  const tasks = [];
  const kls = pick(CLASSES);
  const eks = pick(ekskulPool);
  const threshold = pick([75, 80, 85]);

  // Langkah 1: COUNTIF (1 syarat teks kelas)
  const expKls = shuffledRows.filter((r) => r.Kelas === kls).length;
  tasks.push(
    makeCountifTask({
      prompt: `Hitung berapa banyak siswa yang berasal dari kelas ${kls}!`,
      tip: 'COUNTIF digunakan untuk 1 syarat: pasangan (range_kolom, "kriteria").',
      colRange: colRanges.Kelas,
      crit: kls,
      expected: expKls,
      colRanges,
      fullRange,
      extraCrits: [...CLASSES.filter((x) => x !== kls), ekskulPool[0]],
      diff,
    })
  );

  // Langkah 2: COUNTIF (1 syarat perbandingan angka)
  const expThresh = shuffledRows.filter((r) => typeof r.Nilai === 'number' && r.Nilai >= threshold).length;
  tasks.push(
    makeCountifTask({
      prompt: `Berapa siswa yang meraih Nilai >= ${threshold}?`,
      tip: `Syarat perbandingan seperti ">=${threshold}" harus diapit tanda kutip ganda!`,
      colRange: colRanges.Nilai,
      crit: `>=${threshold}`,
      expected: expThresh,
      colRanges,
      fullRange,
      extraCrits: [`<${threshold}`, `>${threshold + 5}`, kls],
      diff,
    })
  );

  if (diff === 'mudah') {
    const expEks = shuffledRows.filter((r) => r.Ekskul === eks).length;
    tasks.push(
      makeCountifTask({
        prompt: `Hitung berapa banyak siswa peserta ekskul ${eks}!`,
        tip: 'Pilih range kolom Ekskul dan kriteria nama ekskul yang dicari.',
        colRange: colRanges.Ekskul,
        crit: eks,
        expected: expEks,
        colRanges,
        fullRange,
        extraCrits: [...ekskulPool.filter((e) => e !== eks), kls],
        diff,
      })
    );

    const g = pick(['L', 'P']);
    const exp2 = shuffledRows.filter((r) => r['L/P'] === g && r.Ekskul === eks).length;
    tasks.push(
      makeCountifs2Task({
        prompt: `Hitung jumlah siswa ${g === 'L' ? 'Laki-laki (L)' : 'Perempuan (P)'} yang mengikuti ekskul ${eks}!`,
        tip: 'Untuk 2 syarat sekaligus gunakan COUNTIFS: (range1, syarat1, range2, syarat2).',
        cr1: colRanges['L/P'],
        c1: g,
        cr2: colRanges.Ekskul,
        c2: eks,
        expected: exp2,
        colRanges,
        headerFullRange,
        extraCrits: [g === 'L' ? 'P' : 'L', ...ekskulPool.filter((e) => e !== eks).slice(0, 2)],
        diff,
      })
    );
  } else {
    // Sedang & Sulit: kombinasi COUNTIF (1 syarat) & COUNTIFS (2 syarat)
    const expEks = shuffledRows.filter((r) => r.Ekskul === eks).length;
    tasks.push(
      makeCountifTask({
        prompt: `Berapa banyak siswa peserta ekskul ${eks}?`,
        tip: 'Gunakan COUNTIF: pilih range kolom Ekskul dan kriteria nama ekskulnya.',
        colRange: colRanges.Ekskul,
        crit: eks,
        expected: expEks,
        colRanges,
        fullRange,
        extraCrits: [...ekskulPool.filter((e) => e !== eks), kls],
        diff,
      })
    );

    const thr = pick([75, 80]);
    const exp2a = shuffledRows.filter((r) => r.Kelas === kls && typeof r.Nilai === 'number' && r.Nilai >= thr).length;
    tasks.push(
      makeCountifs2Task({
        prompt: `Hitung siswa kelas ${kls} yang memiliki Nilai >= ${thr}!`,
        tip: 'Pasang 2 kondisi di COUNTIFS: kolom Kelas + syarat kelas, lalu kolom Nilai + syarat ">=' + thr + '".',
        cr1: colRanges.Kelas,
        c1: kls,
        cr2: colRanges.Nilai,
        c2: `>=${thr}`,
        expected: exp2a,
        colRanges,
        headerFullRange,
        extraCrits: [...CLASSES.filter((x) => x !== kls).slice(0, 1), `<${thr}`],
        diff,
      })
    );

    const g = pick(['L', 'P']);
    const eks2 = pick(ekskulPool);
    const exp2b = shuffledRows.filter((r) => r['L/P'] === g && r.Ekskul === eks2).length;
    tasks.push(
      makeCountifs2Task({
        prompt: `Hitung siswa ${g === 'L' ? 'Laki-laki (L)' : 'Perempuan (P)'} yang ikut ekskul ${eks2}!`,
        tip: 'Urutan pasangan syarat pada COUNTIFS boleh ditukar, asal range dan syaratnya berpasangan!',
        cr1: colRanges['L/P'],
        c1: g,
        cr2: colRanges.Ekskul,
        c2: eks2,
        expected: exp2b,
        colRanges,
        headerFullRange,
        extraCrits: [g === 'L' ? 'P' : 'L', ...ekskulPool.filter((e) => e !== eks2).slice(0, 1)],
        diff,
      })
    );

    if (diff === 'sulit') {
      const tugasMin = 80;
      const expTugas = shuffledRows.filter((r) => typeof r.Tugas === 'number' && r.Tugas >= tugasMin).length;
      tasks.push(
        makeCountifTask({
          prompt: `Berapa siswa yang mendapat nilai Tugas >= ${tugasMin}?`,
          tip: `COUNTIF otomatis mengabaikan kata "Belum" dan sel kosong saat mengecek syarat ">=${tugasMin}".`,
          colRange: colRanges.Tugas,
          crit: `>=${tugasMin}`,
          expected: expTugas,
          colRanges,
          fullRange,
          extraCrits: [`<${tugasMin}`, 'Belum', kls],
          diff,
        })
      );

      const kls2 = pick(CLASSES);
      const thr2 = pick([80, 85]);
      const exp2c = shuffledRows.filter((r) => r['L/P'] === 'P' && r.Kelas === kls2).length;
      tasks.push(
        makeCountifs2Task({
          prompt: `Terakhir! Hitung siswa Perempuan (P) di kelas ${kls2}!`,
          tip: 'Pasangkan kolom L/P dengan "P" dan kolom Kelas dengan "' + kls2 + '".',
          cr1: colRanges['L/P'],
          c1: 'P',
          cr2: colRanges.Kelas,
          c2: kls2,
          expected: exp2c,
          colRanges,
          headerFullRange,
          extraCrits: ['L', `>=${thr2}`, ...CLASSES.filter((x) => x !== kls2).slice(0, 1)],
          diff,
        })
      );
    }
  }

  return {
    grid,
    r0,
    c0,
    n,
    w,
    headers,
    colRanges,
    R: { r1: r0 + 1, c1: c0, r2: r0 + n, c2: c0 + w - 1 },
    tasks: tasks.slice(0, cfg.steps),
    diff,
  };
}

function makeCountifTask({ prompt, tip, colRange, crit, expected, colRanges, fullRange, extraCrits, diff }) {
  const otherRanges = sample(
    Object.values(colRanges).filter((r) => r !== colRange),
    2
  );
  const valChips = [chipStr(crit), ...extraCrits.slice(0, 2).map(chipStr)];
  if (diff !== 'mudah' && !/^[<>]=?/.test(crit)) valChips.push(chipBare(crit));

  return {
    id: uid(),
    fn: 'COUNTIF',
    slots: ['range', 'criteria'],
    optional: 0,
    badge: 'COUNTIF (1 Syarat)',
    prompt,
    tip,
    expected,
    okMsg: `=COUNTIF(${colRange},"${crit}") → ditemukan ${expected} siswa!`,
    chips: dedupe(shuffle([chipRange(colRange), ...otherRanges.map(chipRange), chipRange(fullRange), ...valChips])),
  };
}

function makeCountifs2Task({ prompt, tip, cr1, c1, cr2, c2, expected, colRanges, headerFullRange, extraCrits, diff }) {
  const otherRanges = sample(
    Object.values(colRanges).filter((r) => r !== cr1 && r !== cr2),
    2
  );
  const valChips = [chipStr(c1), chipStr(c2), ...extraCrits.slice(0, 2).map(chipStr)];
  if (diff !== 'mudah') valChips.push(chipBare(c2.replace(/^[<>]=?/, '')));

  return {
    id: uid(),
    fn: 'COUNTIFS',
    slots: ['criteria_range1', 'criteria1', 'criteria_range2', 'criteria2'],
    optional: 0,
    badge: 'COUNTIFS (2 Syarat)',
    prompt,
    tip,
    expected,
    okMsg: `=COUNTIFS(${cr1},"${c1}",${cr2},"${c2}") → ditemukan ${expected} siswa!`,
    chips: dedupe(shuffle([chipRange(cr1), chipRange(cr2), ...otherRanges.map(chipRange), chipRange(headerFullRange), ...valChips])),
  };
}
