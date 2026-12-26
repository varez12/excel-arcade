import { colLetter } from '../lib/sheet';

/**
 * Tampilan spreadsheet mirip Excel, mendukung merge cell (colSpan) untuk judul tabel.
 * props:
 *  grid        : array 2D nilai sel
 *  hl          : { R:{r1,c1,r2,c2}, row, col, cell:{r,c}, key:{r,c}, kind:'ok'|'err', scanCol, scanRow, marks }
 *  merges      : opsional [{ r, c1, c2 }] — jika tidak diisi, sel bertipe 'title' otomatis merge ke sel kosong kanannya
 *  colIdx      : {c1,c2}  -> tampilkan nomor kolom relatif (1,2,3…) di header
 *  rowIdx      : {r1,r2}  -> tampilkan nomor baris relatif
 *  display     : (v,r,c) => string
 *  cellClass   : (r,c,v) => string
 *  onCellClick : (r,c) => void
 *  size        : 'lg' | 'md' | 'sm'
 */
export default function Sheet({
  grid,
  hl,
  merges,
  colIdx,
  rowIdx,
  display,
  cellClass,
  onCellClick,
  size = 'md',
  className = '',
}) {
  const rows = grid.length;
  const cols = grid[0]?.length || 0;
  const R = hl?.R;
  const inR = (r, c) => R && r >= R.r1 && r <= R.r2 && c >= R.c1 && c <= R.c2;

  // Hitung peta merge per baris
  const mergeStarts = new Map();
  const mergedSkip = new Set();

  if (Array.isArray(merges)) {
    for (const m of merges) {
      if (m.c2 > m.c1) {
        mergeStarts.set(`${m.r},${m.c1}`, m.c2 - m.c1 + 1);
        for (let c = m.c1 + 1; c <= m.c2; c++) mergedSkip.add(`${m.r},${c}`);
      }
    }
  } else if (cellClass) {
    // Auto-merge sel berjudul ('title') ke kanan sepanjang sel kosong pada baris yang sama
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (mergedSkip.has(`${r},${c}`)) continue;
        const v = grid[r][c];
        if (v !== '' && v != null && String(cellClass(r, c, v) || '').split(/\s+/).includes('title')) {
          let c2 = c;
          while (c2 + 1 < cols && (grid[r][c2 + 1] === '' || grid[r][c2 + 1] == null)) {
            c2 += 1;
          }
          if (c2 > c) {
            mergeStarts.set(`${r},${c}`, c2 - c + 1);
            for (let k = c + 1; k <= c2; k++) mergedSkip.add(`${r},${k}`);
          }
        }
      }
    }
  }

  return (
    <div className={`sheet sheet-${size} ${onCellClick ? 'clickable' : ''} ${className}`}>
      <table>
        <thead>
          <tr>
            <th className="corner">◢</th>
            {Array.from({ length: cols }, (_, c) => (
              <th key={c} className={`colh ${hl?.col === c ? 'on' : ''}`}>
                {colLetter(c)}
                {colIdx && c >= colIdx.c1 && c <= colIdx.c2 && <span className="idx">{c - colIdx.c1 + 1}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {grid.map((row, r) => (
            <tr key={r}>
              <th className={`rowh ${hl?.row === r ? 'on' : ''}`}>
                {r + 1}
                {rowIdx && r >= rowIdx.r1 && r <= rowIdx.r2 && <span className="idx">{r - rowIdx.r1 + 1}</span>}
              </th>
              {row.map((v, c) => {
                if (mergedSkip.has(`${r},${c}`)) return null;
                const span = mergeStarts.get(`${r},${c}`);
                const cls = ['cell'];
                if (span) cls.push('merged');
                if (typeof v === 'number') cls.push('num');
                if (cellClass) cls.push(cellClass(r, c, v) || '');
                if (inR(r, c)) {
                  cls.push('in-range');
                  if (r === R.r1) cls.push('rt');
                  if (r === R.r2) cls.push('rb');
                  if (c === R.c1) cls.push('rl');
                  if (c === R.c2) cls.push('rr');
                  if (hl.row === r) cls.push('hl-row');
                  if (hl.col === c) cls.push('hl-col');
                  if (hl.scanCol === c) cls.push('hl-scan');
                  if (hl.scanRow === r) cls.push('hl-scan');
                }
                if (hl?.key && hl.key.r === r && hl.key.c === c) cls.push('hl-key');
                if (hl?.cell && hl.cell.r === r && hl.cell.c === c) cls.push('hl-cell', hl.kind === 'err' ? 'bad' : 'good');
                if (hl?.marks?.some((m) => m.r === r && m.c === c)) cls.push('hl-mark');
                return (
                  <td
                    key={c}
                    colSpan={span}
                    className={cls.join(' ')}
                    onClick={onCellClick ? () => onCellClick(r, c) : undefined}
                  >
                    {v === '' || v == null ? '' : display ? display(v, r, c) : String(v)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
