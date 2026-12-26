// Pembuat "kepingan" (chip) argumen untuk FormulaBuilder.
// kind menentukan warna chip: val | range | num | bool
import { uid } from './random';

export const chipStr = (v) => ({ id: uid(), label: `"${v}"`, tok: { t: 'str', v: String(v) }, kind: 'val' });

/** Teks tanpa tanda kutip -> #NAME? (kesalahan umum siswa) */
export const chipBare = (v) => ({
  id: uid(),
  label: String(v),
  tok: { t: 'bad', v: String(v), err: '#NAME?', msg: `Teks ${v} harus diapit tanda kutip: "${v}"` },
  kind: 'val',
});

export const chipNum = (v, kind = 'num') => ({ id: uid(), label: String(v), tok: { t: 'num', v: Number(v) }, kind });
export const chipRange = (ref) => ({ id: uid(), label: ref, tok: { t: 'range', v: ref }, kind: 'range' });
export const chipRef = (ref) => ({ id: uid(), label: ref, tok: { t: 'ref', v: ref }, kind: 'val' });
export const chipBool = (b) => ({ id: uid(), label: b ? 'TRUE' : 'FALSE', tok: { t: 'bool', v: !!b }, kind: 'bool' });
export const chipBools = () => [chipBool(true), chipBool(false)];

/** Angka pengecoh di sekitar jawaban benar (unik, ≥1) */
export function numChoices(correct, extra = [], total = 4, max = 12) {
  const s = new Set([correct]);
  extra.filter((x) => x >= 1 && x <= max).forEach((x) => s.size < total && s.add(x));
  const near = [correct + 1, correct - 1, correct + 2, correct - 2, correct + 3];
  for (const x of near) if (s.size < total && x >= 1 && x <= max) s.add(x);
  let k = 1;
  while (s.size < total && k <= max) s.add(k++);
  return [...s].map((n) => chipNum(n));
}

/** Hapus chip ber-label sama (mis. dua range identik) */
export function dedupe(chips) {
  const seen = new Set();
  return chips.filter((c) => {
    const k = `${c.kind}|${c.label}|${c.tok.t}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
