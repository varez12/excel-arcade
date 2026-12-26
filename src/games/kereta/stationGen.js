// Generator jadwal stasiun & penumpang acak untuk Stasiun HLOOKUP
import { pick, randInt, sample, shuffle, uid, chance, uniqueInts } from '../../lib/random';
import { makeGrid, rangeStr, rupiah, persen } from '../../lib/sheet';
import { chipStr, chipBare, chipNum, chipRange, chipBools, numChoices, dedupe } from '../../lib/chips';
import { STATIONS, TRAINS, CLASSES, AVATARS } from '../../data/pools';

const CFG = {
  mudah: { k: 5, rows: 3, pax: 5, approx: 0, patience: 75 },
  sedang: { k: 7, rows: 4, pax: 7, approx: 0.25, patience: 60 },
  sulit: { k: 9, rows: 5, pax: 9, approx: 0.4, patience: 45 },
};

const ROW_LABEL = { Tujuan: 'Tujuan', Jam: 'Jam', Harga: 'Harga', Peron: 'Peron', Kereta: 'Kereta', Kelas: 'Kelas' };

const Q = {
  Jam: (s) => `Cari tujuan "${s}" di JADWAL KERETA → ambil baris JAM berangkat!`,
  Harga: (s) => `Cari tujuan "${s}" di JADWAL KERETA → ambil baris HARGA tiket!`,
  Peron: (s) => `Cari tujuan "${s}" di JADWAL KERETA → ambil baris nomor PERON!`,
  Kereta: (s) => `Cari tujuan "${s}" di JADWAL KERETA → ambil baris nama KERETA!`,
  Kelas: (s) => `Cari tujuan "${s}" di JADWAL KERETA → ambil baris KELAS kereta!`,
};
const A = {
  Jam: (s, v) => `Kereta ke ${s} berangkat pukul ${v}. Terima kasih!`,
  Harga: (s, v) => `Tiket ke ${s} ${rupiah(v)}. Ini uangnya!`,
  Peron: (s, v) => `Peron ${v}! Saya ke sana sekarang.`,
  Kereta: (s, v) => `KA ${v} ke ${s}. Siap berangkat!`,
  Kelas: (s, v) => `Kelas ${v}, nyaman sekali!`,
};

const time = () => `${String(randInt(5, 21)).padStart(2, '0')}:${String(randInt(0, 11) * 5).padStart(2, '0')}`;
const THRESH = [0, 50, 100, 200, 300, 500];
const DISC = [0, 0.05, 0.1, 0.15, 0.2, 0.25];

export function genStation(diff) {
  const cfg = CFG[diff];
  const { k } = cfg;
  const st = sample(STATIONS, k);
  const rowKeys = shuffle(['Jam', 'Harga', 'Peron', 'Kereta', 'Kelas']).slice(0, cfg.rows);
  const labels = ['Tujuan', ...rowKeys];
  const h = labels.length;
  const prices = uniqueInts(k, 10, 90).map((x) => x * 5000);
  const data = st.map((s, i) => ({ Tujuan: s, Jam: time(), Harga: prices[i], Peron: randInt(1, 6), Kereta: pick(TRAINS), Kelas: pick(CLASSES) }));

  const hasApx = cfg.approx > 0;
  const r0 = diff === 'mudah' ? 1 : randInt(1, 2);
  const c0 = diff === 'mudah' ? 0 : randInt(0, 1);
  const r1 = r0 + h + 2; // tabel diskon
  const rows = hasApx ? r1 + 2 + 1 : r0 + h + 1;
  const grid = makeGrid(rows, c0 + 1 + k + 1);
  const fmtRow = {}; // r -> 'rp' | 'pct'

  grid[r0 - 1][c0] = 'JADWAL KERETA';
  labels.forEach((L, i) => {
    grid[r0 + i][c0] = ROW_LABEL[L];
    data.forEach((d, j) => (grid[r0 + i][c0 + 1 + j] = d[L]));
    if (L === 'Harga') fmtRow[r0 + i] = 'rp';
  });
  const R = { r1: r0, c1: c0 + 1, r2: r0 + h - 1, c2: c0 + k };

  let AR = null;
  if (hasApx) {
    grid[r1 - 1][c0] = 'DISKON JARAK';
    grid[r1][c0] = 'Jarak (km)';
    grid[r1 + 1][c0] = 'Diskon';
    THRESH.forEach((t, j) => {
      grid[r1][c0 + 1 + j] = t;
      grid[r1 + 1][c0 + 1 + j] = DISC[j];
    });
    fmtRow[r1 + 1] = 'pct';
    AR = { r1, c1: c0 + 1, r2: r1 + 1, c2: c0 + THRESH.length };
  }

  const pax = Array.from({ length: cfg.pax }, () => {
    if (hasApx && chance(cfg.approx)) {
      let km;
      do km = randInt(5, 650);
      while (THRESH.includes(km));
      let j = 0;
      THRESH.forEach((t, i) => t <= km && (j = i));
      return {
        id: uid(), avatar: pick(AVATARS), type: 'apx', km,
        q: `Jarak tempuh ${km} km. Cari DISKON-nya di tabel DISKON JARAK (gunakan TRUE karena rentang angka)!`,
        a: `Diskon ${persen(DISC[j])}! Hemat deh 🤑`,
        expected: DISC[j], expectedCell: { r: r1 + 1, c: c0 + 1 + j },
      };
    }
    const d = pick(data);
    const key = pick(rowKeys);
    return {
      id: uid(), avatar: pick(AVATARS), type: 'exact', station: d.Tujuan, key,
      q: Q[key](d.Tujuan), a: A[key](d.Tujuan, d[key]),
      expected: d[key], expectedCell: { r: r0 + labels.indexOf(key), c: c0 + 1 + st.indexOf(d.Tujuan) },
    };
  });

  return { grid, fmtRow, labels, st, data, R, AR, r0, c0, r1, k, h, pax, patience: cfg.patience, diff };
}

export function buildTask(S, p) {
  const { R, AR, r0, c0, k, h, labels, st, diff } = S;
  const fmt = (v) => (p.key === 'Harga' ? rupiah(v) : p.type === 'apx' ? persen(v) : String(v));
  let chips;
  if (p.type === 'exact') {
    const vals = [chipStr(p.station), chipBare(p.station), ...sample(st.filter((x) => x !== p.station), 2).map(chipStr)];
    const alts = [
      rangeStr(r0, c0, R.r2, R.c2), // termasuk kolom label (tetap valid)
      rangeStr(r0 + 1, R.c1, R.r2, R.c2), // tanpa baris Tujuan → #N/A
      rangeStr(r0, R.c1, R.r2, c0 + Math.ceil(k / 2)), // terpotong
    ];
    if (AR) alts.push(rangeStr(AR.r1, AR.c1, AR.r2, AR.c2));
    const ranges = [chipRange(rangeStr(R.r1, R.c1, R.r2, R.c2)), ...sample(alts, diff === 'mudah' ? 1 : 2).map(chipRange)];
    const ri = labels.indexOf(p.key) + 1;
    chips = [...vals, ...ranges, ...numChoices(ri, [ri + r0], 4, h + 2), ...chipBools()];
  } else {
    const others = sample([25, 75, 150, 250, 400, 600].filter((x) => x !== p.km), 2);
    const vals = [
      chipNum(p.km, 'val'),
      { ...chipStr(String(p.km)), tok: { t: 'str', v: String(p.km) } }, // "175" teks → tidak cocok dengan angka
      ...others.map((x) => chipNum(x, 'val')),
    ];
    const ranges = [
      chipRange(rangeStr(AR.r1, AR.c1, AR.r2, AR.c2)),
      chipRange(rangeStr(AR.r1, c0, AR.r2, AR.c2)),
      chipRange(rangeStr(R.r1, R.c1, R.r2, R.c2)),
    ];
    chips = [...vals, ...ranges, ...numChoices(2, [], 3, 4), ...chipBools()];
  }
  return {
    id: uid(),
    fn: 'HLOOKUP',
    chips: dedupe(shuffle(chips)),
    expected: p.expected,
    expectedCell: p.expectedCell,
    approx: p.type === 'apx',
    fmt,
  };
}
