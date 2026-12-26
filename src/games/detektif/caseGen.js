// Generator kasus acak untuk Detektif VLOOKUP
import { pick, randInt, sample, shuffle, uniqueInts, uid, chance } from '../../lib/random';
import { makeGrid, rangeStr } from '../../lib/sheet';
import { chipStr, chipBare, chipRange, chipBools, numChoices, dedupe } from '../../lib/chips';
import { NAMES, CITIES, JOBS, CARS, COLORS, AVATARS, CRIMES } from '../../data/pools';

const CFG = {
  mudah: { n: 8, cols: ['Nama', 'Kota', 'Kontak', 'Mobil'], steps: 3, c0: [0, 0], r0: [0, 0], ranges: 1 },
  sedang: { n: 11, cols: ['Nama', 'Kota', 'Pekerjaan', 'Kontak', 'Mobil'], steps: 4, c0: [0, 1], r0: [1, 2], ranges: 2 },
  sulit: { n: 14, cols: ['Nama', 'Kota', 'Pekerjaan', 'Kontak', 'Mobil', 'Baju'], steps: 5, c0: [1, 2], r0: [1, 2], ranges: 3 },
};

const ATTR_Q = {
  Kota: (id) => `Cek tempat tinggal "${id}": cari kolom KOTA milik "${id}" di tabel DATA TERSANGKA!`,
  Pekerjaan: (id) => `Cek pekerjaan "${id}": cari kolom PEKERJAAN milik "${id}" di tabel DATA TERSANGKA!`,
  Mobil: (id) => `Cek kendaraan "${id}": cari kolom MOBIL milik "${id}" di tabel DATA TERSANGKA!`,
  Baju: (id) => `Cek ciri pakaian "${id}": cari kolom BAJU milik "${id}" di tabel DATA TERSANGKA!`,
};
const ATTR_EVID = {
  Kota: (id, v) => `${id} tinggal di ${v}`,
  Pekerjaan: (id, v) => `${id} bekerja sebagai ${v}`,
  Mobil: (id, v) => `${id} mengendarai ${v}`,
  Baju: (id, v) => `${id} memakai baju ${v}`,
};

export function genCase(diff) {
  const cfg = CFG[diff];
  const { n } = cfg;
  const headers = ['ID', ...shuffle(cfg.cols)];
  const w = headers.length;
  const ids = uniqueInts(n, 10, 99).map((x) => `S-${x}`);
  const names = sample(NAMES, n);
  const people = ids.map((id, i) => ({
    ID: id,
    Nama: names[i],
    Kota: pick(CITIES),
    Pekerjaan: pick(JOBS),
    Mobil: pick(CARS),
    Baju: pick(COLORS),
    avatar: pick(AVATARS),
    idx: i,
  }));
  people.forEach((p) => (p.Kontak = pick(ids.filter((x) => x !== p.ID))));
  const byId = Object.fromEntries(people.map((p) => [p.ID, p]));

  const c0 = randInt(...cfg.c0);
  const r0 = randInt(...cfg.r0); // baris header tabel
  const grid = makeGrid(r0 + n + 2, c0 + w + 1);
  if (r0 > 0) grid[r0 - 1][c0] = 'DATA TERSANGKA';
  headers.forEach((h, j) => (grid[r0][c0 + j] = h));
  people.forEach((p, i) => headers.forEach((h, j) => (grid[r0 + 1 + i][c0 + j] = p[h])));

  const R = { r1: r0 + 1, c1: c0, r2: r0 + n, c2: c0 + w - 1 };

  // Rantai jejak: kombinasi "Kontak" (pindah tersangka) & atribut, diakhiri "Nama".
  const attrs = cfg.cols.filter((c) => c !== 'Nama' && c !== 'Kontak');
  const types = Array.from({ length: cfg.steps - 1 }, () => (chance(0.55) ? 'kontak' : 'attr'));
  if (!types.includes('kontak')) types[randInt(0, types.length - 1)] = 'kontak';
  if (types[0] !== 'kontak' && chance(0.6)) types[0] = 'kontak';

  let cur = pick(people);
  const steps = [];
  types.forEach((t, i) => {
    if (t === 'kontak') {
      const text =
        i === 0
          ? `🔍 Petunjuk awal mengarah ke ID "${cur.ID}". Cari siapa KONTAK yang ia hubungi di tabel DATA TERSANGKA!`
          : `📞 Telusuri ID "${cur.ID}". Cari kolom KONTAK milik "${cur.ID}" di tabel DATA TERSANGKA!`;
      steps.push({ id: cur.ID, col: 'Kontak', expected: cur.Kontak, text, evid: `${cur.ID} menghubungi ${cur.Kontak}` });
      cur = byId[cur.Kontak];
    } else {
      const a = pick(attrs);
      const prefix = i === 0 ? `🔍 Petunjuk awal mengarah ke ID "${cur.ID}". ` : '';
      const text = prefix + ATTR_Q[a](cur.ID);
      steps.push({ id: cur.ID, col: a, expected: cur[a], text, evid: ATTR_EVID[a](cur.ID, cur[a]) });
    }
  });
  steps.push({
    id: cur.ID,
    col: 'Nama',
    expected: cur.Nama,
    text: `🎯 Jejak berakhir di ID "${cur.ID}"! Cari NAMA pemilik ID "${cur.ID}" di tabel DATA TERSANGKA!`,
    evid: `Pelaku: ${cur.Nama} (${cur.ID})`,
    final: true,
  });

  const culprit = cur;
  const lineup = shuffle([culprit, ...sample(people.filter((p) => p !== culprit), 3)]);

  return { crime: pick(CRIMES), headers, people, ids, grid, R, r0, c0, n, w, steps, culprit, lineup, diff };
}

/** Bangun task + chip untuk satu langkah */
export function buildTask(kase, stepIdx) {
  const { R, r0, c0, n, w, headers, ids, people, diff } = kase;
  const s = kase.steps[stepIdx];
  const person = people.find((p) => p.ID === s.id);
  const colIdx = headers.indexOf(s.col) + 1;

  const vals = [chipStr(s.id), chipBare(s.id), ...sample(ids.filter((x) => x !== s.id), 2).map(chipStr)];

  const correct = rangeStr(R.r1, R.c1, R.r2, R.c2);
  const alts = [
    rangeStr(r0, c0, R.r2, R.c2), // termasuk header (tetap valid)
    rangeStr(R.r1, c0 + 1, R.r2, R.c2), // melewatkan kolom ID → #N/A
    rangeStr(R.r1, c0, r0 + Math.ceil(n / 2), R.c2), // terpotong
    rangeStr(R.r1, c0, R.r2, c0 + Math.min(2, w - 2)), // terlalu sempit → #REF!
  ];
  const ranges = [chipRange(correct), ...sample(alts, kase.diff === 'mudah' ? 1 : CFG[diff].ranges).map(chipRange)];

  const nums = numChoices(colIdx, [colIdx + c0, w + 1], 4, w + 3);

  return {
    id: uid(),
    fn: 'VLOOKUP',
    chips: dedupe(shuffle([...vals, ...ranges, ...nums, ...chipBools()])),
    expected: s.expected,
    expectedCell: { r: R.r1 + person.idx, c: c0 + colIdx - 1 },
    approx: false,
    colIdx,
  };
}
