// Generator toko, master barang, tabel diskon, antrean pelanggan & soal untuk Kasir Toko Excel
import { pick, randInt, sample, shuffle, uniqueInts, uid } from '../../lib/random';
import { makeGrid, addr, rangeStr, rupiah, persen } from '../../lib/sheet';
import { chipStr, chipBare, chipNum, chipRange, chipRef, chipBools, numChoices, dedupe } from '../../lib/chips';
import { PRODUCTS, PRIZES, AVATARS, NAMES } from '../../data/pools';

const TIERS = ['Reguler', 'Silver', 'Gold', 'Platinum'];
const DISC_PRESETS = [
  [0, 0.05, 0.1, 0.15],
  [0, 0.05, 0.15, 0.25],
  [0.05, 0.1, 0.15, 0.2],
];
const UNITS = ['Pcs', 'Pak', 'Buah', 'Set', 'Box'];
const CATEGORIES = ['Alat Tulis', 'Kertas', 'Perlengkapan', 'Aksesoris'];

export function genKasirShift(diff, mode) {
  const nProd = diff === 'mudah' ? 5 : diff === 'sedang' ? 7 : 9;
  const masterCols =
    diff === 'mudah'
      ? ['Kode', 'Nama', 'Harga']
      : diff === 'sedang'
        ? ['Kode', 'Nama', 'Kategori', 'Harga']
        : ['Kode', 'Nama', 'Satuan', 'Stok', 'Harga'];
  const nCust = mode === 'turns' ? (diff === 'mudah' ? 4 : 6) : diff === 'mudah' ? 4 : diff === 'sedang' ? 5 : 6;
  const nPrizes = diff === 'mudah' ? 3 : 4;

  // Master Barang acak (kode diacak agar tidak urut -> butuh FALSE)
  const codes = shuffle(uniqueInts(nProd, 1, 29)).map((x) => `BRG-${String(x).padStart(2, '0')}`);
  const pickedProds = sample(PRODUCTS, nProd);
  const products = pickedProds.map((p, i) => ({
    Kode: codes[i],
    Nama: p.n,
    Kategori: pick(CATEGORIES),
    Satuan: pick(UNITS),
    Stok: randInt(8, 45),
    Harga: p.p,
    idx: i,
  }));

  // Tabel Diskon horizontal
  const discRates = pick(DISC_PRESETS);
  const hasPoinRow = diff !== 'mudah';
  const discRowFirst = hasPoinRow ? randInt(0, 1) === 0 : true; // kadang Diskon di baris 2, kadang baris 3!
  const discLabels = hasPoinRow
    ? discRowFirst
      ? ['Member', 'Diskon', 'Poin']
      : ['Member', 'Poin', 'Diskon']
    : ['Member', 'Diskon'];
  const discRowIdxInTable = discLabels.indexOf('Diskon') + 1; // 1-based (2 atau 3)

  // Koordinat grid
  const rMasterTitle = 0;
  const rMasterHdr = 1;
  const rMasterFirst = 2;
  const rMasterLast = rMasterFirst + nProd - 1;

  const rDiscTitle = rMasterLast + 2;
  const rDiscHdr = rDiscTitle + 1;
  const rDiscLast = rDiscHdr + discLabels.length - 1;
  const rDiscTargetRow = rDiscHdr + discRowIdxInTable - 1;

  // Kotak input transaksi ditaruh tepat di kanan Master Barang (kolom F:G untuk mudah/sedang, G:H untuk sulit)
  const cInputLbl = masterCols.length <= 4 ? 5 : 6;
  const cInputVal = cInputLbl + 1;
  const inputCells = {
    code: { r: 1, c: cInputVal, ref: addr(1, cInputVal) },
    member: { r: 2, c: cInputVal, ref: addr(2, cInputVal) },
    qty: { r: 3, c: cInputVal, ref: addr(3, cInputVal) },
    undian: { r: 4, c: cInputVal, ref: addr(4, cInputVal) },
  };

  const totalRows = rDiscLast + 1;
  const totalCols = cInputVal + 1;
  const baseGrid = makeGrid(totalRows, totalCols);

  // Isi Master Barang
  baseGrid[rMasterTitle][0] = 'MASTER BARANG';
  masterCols.forEach((h, j) => {
    baseGrid[rMasterHdr][j] = h;
  });
  products.forEach((prod, i) => {
    masterCols.forEach((h, j) => {
      baseGrid[rMasterFirst + i][j] = prod[h];
    });
  });

  // Isi Tabel Diskon
  baseGrid[rDiscTitle][0] = 'TABEL DISKON MEMBER';
  discLabels.forEach((lbl, i) => {
    baseGrid[rDiscHdr + i][0] = lbl;
    TIERS.forEach((tier, j) => {
      if (lbl === 'Member') baseGrid[rDiscHdr + i][1 + j] = tier;
      else if (lbl === 'Diskon') baseGrid[rDiscHdr + i][1 + j] = discRates[j];
      else baseGrid[rDiscHdr + i][1 + j] = (j + 1) * 5;
    });
  });

  // Isi kerangka Transaksi Aktif
  baseGrid[0][cInputLbl] = 'TRANSAKSI AKTIF';
  baseGrid[1][cInputLbl] = 'Kode';
  baseGrid[2][cInputLbl] = 'Member';
  baseGrid[3][cInputLbl] = 'Qty';
  baseGrid[4][cInputLbl] = 'Undian';

  // Hadiah CHOOSE
  const prizePool = shuffle(PRIZES);
  const prizes = prizePool.slice(0, nPrizes);
  const extraPrize = prizePool[nPrizes];

  // Antrean pelanggan
  const custNames = sample(NAMES, nCust);
  const usedProds = shuffle(products);
  const customers = Array.from({ length: nCust }, (_, i) => {
    const product = usedProds[i % products.length];
    const tierIdx = randInt(0, TIERS.length - 1);
    const prizeNo = randInt(1, nPrizes);
    let qty = diff === 'sulit' ? randInt(5, 9) : randInt(1, 6);
    while (qty === prizeNo) qty = randInt(1, 6); // supaya Qty != nomor undian
    const discRate = discRates[tierIdx];
    const subtotal = product.Harga * qty;
    const discAmount = Math.round(subtotal * discRate);
    const total = subtotal - discAmount;

    return {
      id: uid(),
      name: custNames[i],
      avatar: pick(AVATARS),
      product,
      code: product.Kode,
      member: TIERS[tierIdx],
      tierIdx,
      qty,
      prizeNo,
      prize: prizes[prizeNo - 1],
      discRate,
      subtotal,
      discAmount,
      total,
    };
  });

  const masterR = { r1: rMasterFirst, c1: 0, r2: rMasterLast, c2: masterCols.length - 1 };
  const masterFullR = { r1: rMasterHdr, c1: 0, r2: rMasterLast, c2: masterCols.length - 1 };
  const discR = { r1: rDiscHdr, c1: 0, r2: rDiscLast, c2: TIERS.length };
  const discDataR = { r1: rDiscHdr, c1: 1, r2: rDiscLast, c2: TIERS.length };

  return {
    diff,
    mode,
    baseGrid,
    masterCols,
    products,
    discRates,
    discLabels,
    discRowIdxInTable,
    rMasterTitle,
    rMasterHdr,
    rMasterFirst,
    rMasterLast,
    rDiscTitle,
    rDiscHdr,
    rDiscLast,
    rDiscTargetRow,
    cInputLbl,
    cInputVal,
    inputCells,
    masterR,
    masterFullR,
    discR,
    discDataR,
    prizes,
    extraPrize,
    customers,
  };
}

export function buildGridForCustomer(shift, cust) {
  const g = shift.baseGrid.map((row) => [...row]);
  if (!cust) return g;
  g[shift.inputCells.code.r][shift.inputCells.code.c] = cust.code;
  g[shift.inputCells.member.r][shift.inputCells.member.c] = cust.member;
  g[shift.inputCells.qty.r][shift.inputCells.qty.c] = cust.qty;
  g[shift.inputCells.undian.r][shift.inputCells.undian.c] = cust.prizeNo;
  return g;
}

export function buildKasirTask(shift, cust, stepIdx) {
  const { diff, masterCols, products, masterR, masterFullR, discR, discDataR, inputCells, discRowIdxInTable, prizes, extraPrize } =
    shift;
  const masterDataRange = rangeStr(masterR.r1, masterR.c1, masterR.r2, masterR.c2);
  const masterFullRange = rangeStr(masterFullR.r1, masterFullR.c1, masterFullR.r2, masterFullR.c2);
  const masterNoKeyRange = rangeStr(masterR.r1, 1, masterR.r2, masterR.c2);
  const masterTruncRange = rangeStr(masterR.r1, 0, masterR.r1 + Math.floor(products.length / 2), masterR.c2);

  const discFullRange = rangeStr(discR.r1, discR.c1, discR.r2, discR.c2);
  const discRightRange = rangeStr(discDataR.r1, discDataR.c1, discDataR.r2, discDataR.c2);
  const discWrongRange = rangeStr(discR.r1 + 1, discR.c1, discR.r2, discR.c2);

  const hargaCol = masterCols.indexOf('Harga') + 1;
  const namaCol = masterCols.indexOf('Nama') + 1;
  const otherCodes = sample(products.filter((p) => p.Kode !== cust.code), 2).map((p) => p.Kode);
  const otherTiers = sample(TIERS.filter((t) => t !== cust.member), 2);

  // Step 0: Nama Barang (VLOOKUP)
  if (stepIdx === 0) {
    const vals =
      diff === 'mudah'
        ? [chipStr(cust.code), chipBare(cust.code), chipStr(otherCodes[0])]
        : diff === 'sedang'
          ? [chipStr(cust.code), chipRef(inputCells.code.ref), chipBare(cust.code), chipStr(otherCodes[0])]
          : [
              chipRef(inputCells.code.ref),
              chipRef(inputCells.member.ref),
              chipBare(cust.code),
              chipStr(otherCodes[0]),
            ];
    const ranges = [
      chipRange(masterDataRange),
      chipRange(masterNoKeyRange),
      ...(diff === 'mudah' ? [] : [chipRange(masterFullRange)]),
    ];
    const nums = numChoices(namaCol, [1, hargaCol], diff === 'mudah' ? 3 : 4, masterCols.length + 1);
    return {
      id: `${cust.id}-s0`,
      fn: 'VLOOKUP',
      label: '1. Scan Nama Barang',
      prompt:
        diff === 'mudah'
          ? `Cari NAMA barang berkode "${cust.code}" pada tabel MASTER BARANG (${masterDataRange})!`
          : diff === 'sedang'
            ? `Cari NAMA barang untuk kode "${cust.code}" (sel kuning ${inputCells.code.ref}) di tabel MASTER BARANG!`
            : `Kode barang ada di sel ${inputCells.code.ref} (${cust.code}). Cari NAMA barangnya di MASTER BARANG!`,
      chips: dedupe(shuffle([...vals, ...ranges, ...nums, ...chipBools()])),
      expected: cust.product.Nama,
      expectedCell: { r: masterR.r1 + cust.product.idx, c: namaCol - 1 },
      approx: false,
      okMsg: `Barang ditemukan: ${cust.product.Nama}`,
    };
  }

  // Step 1: Harga Satuan (VLOOKUP)
  if (stepIdx === 1) {
    const vals =
      diff === 'mudah'
        ? [chipStr(cust.code), chipBare(cust.code), chipStr(otherCodes[0])]
        : diff === 'sedang'
          ? [chipStr(cust.code), chipRef(inputCells.code.ref), chipBare(cust.code), chipStr(otherCodes[0])]
          : [
              chipRef(inputCells.code.ref),
              chipRef(inputCells.qty.ref),
              chipBare(cust.code),
              chipStr(otherCodes[0]),
            ];
    const ranges = [
      chipRange(masterDataRange),
      chipRange(masterNoKeyRange),
      ...(diff === 'mudah' ? [chipRange(discFullRange)] : [chipRange(masterFullRange), chipRange(masterTruncRange)]),
    ];
    const nums = numChoices(hargaCol, [namaCol, hargaCol - 1], diff === 'mudah' ? 3 : 4, masterCols.length + 2);
    return {
      id: `${cust.id}-s1`,
      fn: 'VLOOKUP',
      label: '2. Cek Harga Satuan',
      prompt:
        diff === 'mudah'
          ? `Sekarang cari HARGA satuan untuk kode "${cust.code}" di tabel MASTER BARANG!`
          : `Cari HARGA satuan "${cust.product.Nama}" (kode ${cust.code} / sel ${inputCells.code.ref}) di tabel MASTER BARANG!`,
      chips: dedupe(shuffle([...vals, ...ranges, ...nums, ...chipBools()])),
      expected: cust.product.Harga,
      expectedCell: { r: masterR.r1 + cust.product.idx, c: hargaCol - 1 },
      approx: false,
      fmt: rupiah,
      okMsg: `Harga satuan: ${rupiah(cust.product.Harga)} (× ${cust.qty} = ${rupiah(cust.subtotal)})`,
    };
  }

  // Step 2: Diskon Member (HLOOKUP)
  if (stepIdx === 2) {
    const vals =
      diff === 'mudah'
        ? [chipStr(cust.member), chipBare(cust.member), chipStr(otherTiers[0])]
        : diff === 'sedang'
          ? [chipStr(cust.member), chipRef(inputCells.member.ref), chipBare(cust.member), chipStr(otherTiers[0])]
          : [
              chipRef(inputCells.member.ref),
              chipRef(inputCells.code.ref),
              chipBare(cust.member),
              chipStr(otherTiers[0]),
            ];
    const ranges = [
      chipRange(discFullRange),
      chipRange(discWrongRange),
      ...(diff === 'mudah' ? [] : [chipRange(discRightRange)]),
    ];
    const nums = numChoices(discRowIdxInTable, [1, 2, 3], 3, 4);
    return {
      id: `${cust.id}-s2`,
      fn: 'HLOOKUP',
      label: '3. Hitung Diskon Member',
      prompt:
        diff === 'mudah'
          ? `Member pelanggan "${cust.member}". Ambil baris Diskon di TABEL DISKON MEMBER (${discFullRange})!`
          : `Jenis member "${cust.member}" ada di sel ${inputCells.member.ref}. Cari persen DISKON di TABEL DISKON MEMBER!`,
      chips: dedupe(shuffle([...vals, ...ranges, ...nums, ...chipBools()])),
      expected: cust.discRate,
      expectedCell: { r: shift.rDiscTargetRow, c: 1 + cust.tierIdx },
      approx: false,
      fmt: persen,
      okMsg: `Diskon ${cust.member}: ${persen(cust.discRate)} (-${rupiah(cust.discAmount)})`,
    };
  }

  // Step 3: Hadiah Undian (CHOOSE)
  const slots = ['index_num', ...prizes.map((_, i) => `value${i + 1}`)];
  const idxChips =
    diff === 'mudah'
      ? numChoices(cust.prizeNo, [], 3, prizes.length + 1)
      : diff === 'sedang'
        ? [chipRef(inputCells.undian.ref), chipNum(cust.prizeNo), chipRef(inputCells.qty.ref)]
        : [
            chipRef(inputCells.undian.ref),
            chipRef(inputCells.qty.ref),
            chipRef(inputCells.member.ref),
            chipNum(cust.prizeNo === 1 ? 2 : 1),
          ];
  const prizeChips = [...prizes.map(chipStr), chipStr(extraPrize)];
  if (diff !== 'mudah') prizeChips.push(chipBare(cust.prize));

  return {
    id: `${cust.id}-s3`,
    fn: 'CHOOSE',
    slots,
    label: '4. Hadiah Undian',
    prompt:
      diff === 'mudah'
        ? `Undian pelanggan nomor #${cust.prizeNo}. Susun CHOOSE sesuai urutan Daftar Hadiah di bawah tabel!`
        : `Nomor undian #${cust.prizeNo} ada di sel ${inputCells.undian.ref}. Susun CHOOSE sesuai urutan Daftar Hadiah di kiri bawah!`,
    chips: dedupe(shuffle([...idxChips, ...prizeChips])),
    expected: cust.prize,
    expectedCell: null,
    okMsg: `Hadiah undian nomor ${cust.prizeNo}: ${cust.prize}! 🎁`,
  };
}
