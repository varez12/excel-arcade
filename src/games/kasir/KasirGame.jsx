import { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import GameFrame from '../../components/GameFrame';
import Sheet from '../../components/Sheet';
import TaskPanel from '../../components/TaskPanel';
import { TEAMS, SOLO } from '../../data/pools';
import { rupiah, persen } from '../../lib/sheet';
import { sfx, celebrate } from '../../lib/sound';
import { genKasirShift, buildGridForCustomer, buildKasirTask } from './kasirGen';
import './kasir.css';

const HOWTO = [
  'Pelanggan datang membawa Kode Barang, jenis Member, Qty, dan Nomor Undian.',
  'Selesaikan 4 langkah kasir berurutan: (1) Nama Barang VLOOKUP, (2) Harga VLOOKUP, (3) Diskon HLOOKUP, (4) Hadiah CHOOSE.',
  'Di level Sedang & Sulit, perhatikan sel kuning di "TRANSAKSI AKTIF" untuk memakai referensi sel (misalnya H2).',
  'Setelah semua langkah benar, mesin kasir mencetak Struk Belanja otomatis!',
  'Dalam mode 2 Tim Bergiliran, kedua tim melayani pelanggan secara bergantian.',
];

const STEP_TITLES = ['1. Nama', '2. Harga', '3. Diskon', '4. Hadiah'];

export default function KasirGame({ meta, onExit }) {
  return (
    <GameFrame
      meta={meta}
      onExit={onExit}
      modes={['solo', 'turns']}
      howTo={HOWTO}
      diffNotes={{
        mudah: '5 barang · 4 pelanggan · nilai langsung',
        sedang: '7 barang · 5/6 pelanggan · +referensi sel',
        sulit: '9 barang · 6 pelanggan · wajib referensi sel',
      }}
    >
      {(cfg) => <Play {...cfg} />}
    </GameFrame>
  );
}

function Play({ mode, diff, finish }) {
  const shift = useMemo(() => genKasirShift(diff, mode), [diff, mode]);
  const teams = mode === 'turns' ? TEAMS : [SOLO];

  const [custIdx, setCustIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [phase, setPhase] = useState('step'); // step | receipt
  const [scores, setScores] = useState(() => teams.map(() => 0));
  const [wrongCounts, setWrongCounts] = useState(() => teams.map(() => 0));
  const [hl, setHl] = useState(null);
  const [hint, setHint] = useState(false);

  const custStart = useRef(Date.now());
  const shiftStart = useRef(Date.now());

  const activeTeamIdx = mode === 'turns' ? custIdx % 2 : 0;
  const activeTeam = teams[activeTeamIdx];
  const cust = shift.customers[custIdx];

  const grid = useMemo(() => buildGridForCustomer(shift, cust), [shift, cust]);
  const task = useMemo(() => buildKasirTask(shift, cust, stepIdx), [shift, cust, stepIdx]);

  const activeRange = stepIdx <= 1 ? shift.masterR : stepIdx === 2 ? shift.discR : null;

  const displayCell = (v, r, c) => {
    if (v === '') return '';
    const hargaCol = shift.masterCols.indexOf('Harga');
    if (c === hargaCol && r >= shift.rMasterFirst && r <= shift.rMasterLast && typeof v === 'number') {
      return rupiah(v);
    }
    if (r === shift.rDiscTargetRow && c >= 1 && c <= 4 && typeof v === 'number') {
      return persen(v);
    }
    return String(v);
  };

  const cellClass = (r, c, v) => {
    if (r === 0 && c === shift.cInputLbl - 1 && v === '' && shift.masterCols.length <= 4) return 'spacer';
    if (v === '') return '';
    if (r === shift.rMasterTitle && c === 0) return 'title';
    if (r === shift.rDiscTitle && c === 0) return 'title';
    if (r === 0 && c === shift.cInputLbl) return 'tx-title';
    if (r === shift.rMasterHdr && c < shift.masterCols.length) return 'hdr';
    if (r === shift.rDiscHdr && c <= 4) return 'hdr';
    if (c === 0 && r > shift.rDiscHdr && r <= shift.rDiscLast) return 'lbl';
    if (c === shift.cInputLbl && r >= 1 && r <= 4) return 'lbl';
    if (c === shift.cInputVal && r >= 1 && r <= 4) return 'input';
    return '';
  };

  const merges = useMemo(
    () => [
      { r: shift.rMasterTitle, c1: 0, c2: shift.masterCols.length - 1 },
      { r: 0, c1: shift.cInputLbl, c2: shift.cInputVal },
      { r: shift.rDiscTitle, c1: 0, c2: 4 },
    ],
    [shift]
  );

  const handleWrong = () => {
    setWrongCounts((prev) => prev.map((w, i) => (i === activeTeamIdx ? w + 1 : w)));
  };

  const handleSolved = ({ attempts }) => {
    const stepPts = Math.max(40, 80 - attempts * 15) - (hint ? 10 : 0);
    setScores((prev) => prev.map((s, i) => (i === activeTeamIdx ? s + stepPts : s)));
    setHl(null);
    setHint(false);

    if (stepIdx < 3) {
      setStepIdx((s) => s + 1);
    } else {
      const sec = (Date.now() - custStart.current) / 1000;
      const speedBonus = sec < 30 ? 60 : sec < 55 ? 35 : 15;
      setScores((prev) => prev.map((s, i) => (i === activeTeamIdx ? s + speedBonus : s)));
      sfx.coin();
      celebrate(mode === 'turns' ? activeTeamIdx : undefined);
      setPhase('receipt');
    }
  };

  const nextCustomer = () => {
    sfx.click();
    setHl(null);
    setHint(false);
    if (custIdx + 1 < shift.customers.length) {
      if (mode === 'turns') sfx.whistle();
      setCustIdx((c) => c + 1);
      setStepIdx(0);
      setPhase('step');
      custStart.current = Date.now();
    } else {
      const sec = Math.round((Date.now() - shiftStart.current) / 1000);
      if (mode === 'turns') {
        const s0 = scores[0];
        const s1 = scores[1];
        finish({
          title: s0 === s1 ? 'Shift Kasir Berakhir Seri! 🤝' : `${teams[s0 > s1 ? 0 : 1].name} Kasir Terbaik! 🏪`,
          winner: s0 === s1 ? null : s0 > s1 ? 0 : 1,
          teams: teams.map((t, j) => ({
            name: t.name,
            color: t.color,
            score: scores[j],
            detail: `${shift.customers.length / 2} pelanggan · ${wrongCounts[j]} salah`,
          })),
          lines: [
            `Total pelanggan dilayani: ${shift.customers.length} orang`,
            `Produk di Master Barang: ${shift.products.length} item`,
            `Total waktu shift: ${sec} detik`,
          ],
        });
      } else {
        finish({
          title: 'Shift Kasir Selesai! 🧾',
          winner: 0,
          teams: [
            {
              name: SOLO.name,
              color: SOLO.color,
              score: scores[0],
              detail: `${shift.customers.length} pelanggan dilayani · ${wrongCounts[0]} salah · ${sec} detik`,
            },
          ],
          lines: [
            `Menggabungkan VLOOKUP (barang & harga), HLOOKUP (diskon), dan CHOOSE (hadiah)`,
            `Produk di Master Barang: ${shift.products.length} item`,
          ],
        });
      }
    }
  };

  return (
    <div className="kas" style={{ '--team': activeTeam.color }}>
      <div className="team-head" style={{ '--team': activeTeam.color }}>
        <span>
          {activeTeam.emoji} {mode === 'turns' ? `Giliran: ${activeTeam.name}` : 'Kasir Toko Excel'}
        </span>
        <div className="kas-hud-right">
          {mode === 'turns' && (
            <span className="kas-pill">
              🔴 {scores[0]} | 🔵 {scores[1]}
            </span>
          )}
          <span className="kas-pill">
            🧑 Pelanggan {custIdx + 1}/{shift.customers.length}
          </span>
          {phase === 'step' && (
            <button className={`btn kas-hint ${hint ? 'on' : ''}`} onClick={() => setHint((h) => !h)}>
              💡 No. Baris/Kol {hint ? '' : '(-10)'}
            </button>
          )}
          <span className="score-big">⭐ {scores[activeTeamIdx]}</span>
        </div>
      </div>

      <div className="kas-body">
        <div className="kas-left">
          <div className="kas-sheet-wrap">
            <Sheet
              grid={grid}
              hl={hl}
              merges={merges}
              size={shift.masterCols.length >= 4 ? 'sm' : 'md'}
              colIdx={hint && activeRange && stepIdx <= 1 ? { c1: activeRange.c1, c2: activeRange.c2 } : null}
              rowIdx={hint && activeRange && stepIdx === 2 ? { r1: activeRange.r1, r2: activeRange.r2 } : null}
              display={displayCell}
              cellClass={cellClass}
            />
          </div>

          <div className="kas-prizes">
            <span className="kas-prizes-title">🎁 Daftar Hadiah Undian (CHOOSE):</span>
            {shift.prizes.map((p, i) => (
              <span key={p} className="kas-prize-chip">
                <b>{i + 1}.</b> {p}
              </span>
            ))}
          </div>
        </div>

        <div className="kas-right">
          <AnimatePresence mode="wait">
            <motion.div
              key={cust.id}
              className="kas-cust"
              initial={{ x: 40, opacity: 0 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: -40, opacity: 0 }}
            >
              <div className="kas-av">{cust.avatar}</div>
              <div className="kas-cust-info">
                <div className="kas-cust-top">
                  <span className="kas-cust-name">{cust.name}</span>
                  <span className="muted">Pelanggan #{custIdx + 1}</span>
                </div>
                <div className="kas-cust-badges">
                  <span className="kas-badge code">📦 {cust.code}</span>
                  <span className="kas-badge tier">💳 {cust.member}</span>
                  <span className="kas-badge qty">🔢 Qty: {cust.qty}</span>
                  <span className="kas-badge undian">🎟️ Undian #{cust.prizeNo}</span>
                </div>
              </div>
            </motion.div>
          </AnimatePresence>

          <div className="kas-steps">
            {STEP_TITLES.map((t, i) => (
              <div key={t} className={`kas-step ${phase === 'receipt' || i < stepIdx ? 'ok' : i === stepIdx ? 'cur' : ''}`}>
                {phase === 'receipt' || i < stepIdx ? '✔ ' : ''}
                {t}
              </div>
            ))}
          </div>

          {phase === 'step' ? (
            <>
              <div className="kas-task-prompt">{task.prompt}</div>
              <div className="kas-work">
                <TaskPanel
                  task={task}
                  grid={grid}
                  size="md"
                  color={activeTeam.color}
                  delay={850}
                  onHighlight={setHl}
                  onWrong={handleWrong}
                  onSolved={handleSolved}
                />
              </div>
            </>
          ) : (
            <div className="kas-work">
              <div className="kas-printer-slot" />
              <motion.div
                className="kas-receipt"
                initial={{ opacity: 0, y: -35, scaleY: 0.4 }}
                animate={{ opacity: 1, y: 0, scaleY: 1 }}
                transition={{ duration: 0.45, ease: 'easeOut' }}
              >
                <div className="kas-rec-head">
                  <h3>🧾 STRUK TOKO EXCEL</h3>
                  <small>
                    Pelanggan: {cust.name} ({cust.member})
                  </small>
                </div>
                <div className="kas-rec-row">
                  <span>
                    {cust.product.Nama} ({cust.code})
                  </span>
                  <span>
                    {cust.qty} × {rupiah(cust.product.Harga)}
                  </span>
                </div>
                <div className="kas-rec-row">
                  <span>Subtotal</span>
                  <span>{rupiah(cust.subtotal)}</span>
                </div>
                <div className="kas-rec-row disc">
                  <span>Diskon Member ({persen(cust.discRate)})</span>
                  <span>-{rupiah(cust.discAmount)}</span>
                </div>
                <div className="kas-rec-total">
                  <span>TOTAL BAYAR</span>
                  <span>{rupiah(cust.total)}</span>
                </div>
                <div className="kas-rec-gift">
                  🎁 Hadiah Undian #{cust.prizeNo}: {cust.prize}
                </div>
                <button type="button" className="btn start kas-rec-next" onClick={nextCustomer}>
                  {custIdx + 1 < shift.customers.length ? '🧾 Layani Pelanggan Berikutnya ➡' : '🏁 Selesaikan Shift'}
                </button>
              </motion.div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
