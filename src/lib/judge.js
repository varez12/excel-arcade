// Penilai jawaban: evaluasi rumus siswa lalu beri umpan balik yang mendidik.
import { evaluate, formulaText, same } from './excel';

const defFmt = (v) => (typeof v === 'string' ? v : typeof v === 'boolean' ? (v ? 'TRUE' : 'FALSE') : String(v));

/**
 * task: { fn, expected, expectedCell?, approx?: boolean, fmt?: (v)=>string }
 * return { ok, res, text, mistakeTag, fb:{type,title,msg} }
 */
export function judge(task, args, grid, evalFn = task.fn) {
  const fmt = task.fmt || defFmt;
  const activeFn = evalFn || task.fn;
  const res = evaluate(activeFn, args, grid);
  const text = formulaText(activeFn, args);

  if (res.error) {
    let mistakeTag = 'sintaks';
    if (res.error === '#NAME?') mistakeTag = 'kutip';
    else if (res.error === '#REF!' || (res.error === '#N/A' && !String(res.msg).includes('belum diisi'))) mistakeTag = 'range';
    else if (String(res.msg).includes('sum_range')) mistakeTag = 'sum_pos';
    return { ok: false, res, text, mistakeTag, fb: { type: 'err', title: res.error, msg: res.msg } };
  }

  if (!same(res.v, task.expected)) {
    let msg = 'Itu bukan data yang dicari. Periksa lagi argumenmu!';
    let mistakeTag = 'sintaks';
    const t = res.trace;
    const ec = task.expectedCell;
    if (t?.cell && ec) {
      if (activeFn === 'VLOOKUP') {
        if (t.cell.r === ec.r) {
          msg = 'Barisnya sudah tepat 👍 tapi kolomnya salah. Hitung ulang col_index_num dari kolom PERTAMA range (= 1).';
          mistakeTag = 'indeks';
        } else {
          msg = 'Baris yang ditemukan salah. Cek lookup_value — apakah yang dicari sudah benar?';
          mistakeTag = 'range';
        }
      } else if (activeFn === 'HLOOKUP') {
        if (t.cell.c === ec.c) {
          msg = 'Kolomnya sudah tepat 👍 tapi baris salah. Hitung ulang row_index_num dari baris PERTAMA range (= 1).';
          mistakeTag = 'indeks';
        } else {
          msg = 'Kolom yang ditemukan salah. Cek lookup_value — apakah yang dicari sudah benar?';
          mistakeTag = 'range';
        }
      } else if (activeFn === 'INDEX') {
        mistakeTag = 'indeks';
        if (t.cell.r === ec.r) msg = 'Barisnya benar, kolomnya meleset.';
        else if (t.cell.c === ec.c) msg = 'Kolomnya benar, barisnya meleset.';
        else msg = 'Baris & kolom meleset. Hitung dari pojok kiri-atas RANGE, bukan dari A1!';
      }
    }
    if (activeFn === 'COUNT') {
      msg = 'COUNT hanya menghitung sel berisi ANGKA (teks dan sel kosong diabaikan). Cek ulang range kolom angkanya!';
      mistakeTag = 'range';
    } else if (activeFn === 'COUNTIF') {
      msg = 'Cek kembali COUNTIF: argumen 1 = range kolom yang dicek, argumen 2 = syarat dalam tanda kutip (contoh "8A" atau ">=80").';
      mistakeTag = 'kriteria';
    } else if (activeFn === 'SUMIF') {
      msg = 'Cek kembali: argumen 1 = range kriteria, argumen 2 = syarat (contoh ">=80" atau "L"), argumen 3 (opsional) = sum_range.';
      mistakeTag = 'sum_pos';
    } else if (activeFn === 'SUMIFS') {
      msg = 'Ingat! Di SUMIFS, sum_range (kolom angka yang dijumlahkan) diletakkan PALING DEPAN, lalu diikuti pasangan range & kriteria!';
      mistakeTag = 'sum_pos';
    } else if (activeFn === 'COUNTIFS') {
      msg = 'Pastikan setiap pasangan (criteria_range, criteria) cocok kolom dan syaratnya (pakai tanda kutip "..." untuk teks/syarat seperti ">=80").';
      mistakeTag = 'kriteria';
    }
    if (res.approx && task.approx === false) {
      msg = 'Kamu memakai TRUE (perkiraan) pada data yang tidak urut. Untuk mencari data PERSIS gunakan FALSE.';
      mistakeTag = 'persis';
    }
    return { ok: false, res, text, mistakeTag, fb: { type: 'err', title: `Hasil: ${fmt(res.v)}`, msg } };
  }

  if (task.approx !== undefined && res.approx !== undefined && res.approx !== task.approx) {
    return {
      ok: false,
      res,
      text,
      mistakeTag: 'persis',
      fb: {
        type: 'warn',
        title: 'Hampir! 🤏',
        msg: task.approx
          ? 'Untuk mencari RENTANG nilai (tabel bertingkat), range_lookup harus TRUE.'
          : 'Hasilnya kebetulan benar, tapi untuk mencari data yang PERSIS sama gunakan FALSE.',
      },
    };
  }

  return { ok: true, res, text, mistakeTag: null, fb: { type: 'ok', title: `Benar! → ${fmt(res.v)}`, msg: task.okMsg || '' } };
}
