// Utilitas alamat sel ala Excel. Koordinat internal: r,c berbasis 0 (A1 = r0,c0).

export function colLetter(c) {
  let s = '';
  let n = c + 1;
  while (n > 0) {
    const m = (n - 1) % 26;
    s = String.fromCharCode(65 + m) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

export const addr = (r, c) => `${colLetter(c)}${r + 1}`;

export function parseRef(ref) {
  const m = /^\$?([A-Z]+)\$?(\d+)$/.exec(String(ref).toUpperCase().trim());
  if (!m) return null;
  let c = 0;
  for (const ch of m[1]) c = c * 26 + (ch.charCodeAt(0) - 64);
  return { r: parseInt(m[2], 10) - 1, c: c - 1 };
}

export function parseRange(ref) {
  const [a, b] = String(ref).split(':');
  const p = parseRef(a);
  const q = parseRef(b || a);
  if (!p || !q) return null;
  return {
    r1: Math.min(p.r, q.r),
    c1: Math.min(p.c, q.c),
    r2: Math.max(p.r, q.r),
    c2: Math.max(p.c, q.c),
  };
}

export const rangeStr = (r1, c1, r2, c2) => `${addr(r1, c1)}:${addr(r2, c2)}`;
export const rangeOf = (R) => rangeStr(R.r1, R.c1, R.r2, R.c2);

export function makeGrid(rows, cols) {
  return Array.from({ length: rows }, () => Array(cols).fill(''));
}

/** Tempel tabel 2D ke grid mulai (r0,c0) */
export function placeTable(grid, r0, c0, table) {
  table.forEach((row, i) =>
    row.forEach((v, j) => {
      grid[r0 + i][c0 + j] = v;
    })
  );
}

export const rupiah = (n) => `Rp ${Number(n).toLocaleString('id-ID')}`;
export const persen = (n) => `${Math.round(Number(n) * 100)}%`;
