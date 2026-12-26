import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import GameFrame from '../../components/GameFrame';
import Sheet from '../../components/Sheet';
import TaskPanel from '../../components/TaskPanel';
import { TEAMS, SOLO } from '../../data/pools';
import { FN_SLOTS } from '../../lib/excel';
import { sfx, celebrate } from '../../lib/sound';
import { genPuzzleGame } from './puzzleGen';
import './puzzle.css';

const HOWTO = [
  'Baca Kartu Target (bisa berupa nilai sel, posisi, jumlah sel angka, atau penjumlahan bersyarat).',
  'Langkah 1: Pilih FUNGSI Excel terlebih dahulu (VLOOKUP, HLOOKUP, INDEX, MATCH, CHOOSE, COUNT, COUNTIF, COUNTIFS, SUMIF, atau SUMIFS).',
  'Langkah 2: Ketuk atau seret kepingan ke slot rumus, lalu tekan ENTER.',
  'Rumus APA SAJA yang menghasilkan nilai tepat sama dengan target langsung diterima!',
  'Makin cepat & makin sedikit salah, makin besar bonus skornya!',
];

const FNS = [
  { id: 'VLOOKUP', label: 'Cari vertikal' },
  { id: 'HLOOKUP', label: 'Cari mendatar' },
  { id: 'INDEX', label: 'Ambil sel' },
  { id: 'MATCH', label: 'Cari posisi' },
  { id: 'CHOOSE', label: 'Pilih daftar' },
  { id: 'COUNT', label: 'Hitung angka' },
  { id: 'COUNTIF', label: 'Hitung 1 syarat' },
  { id: 'COUNTIFS', label: 'Hitung banyak' },
  { id: 'SUMIF', label: 'Jumlah 1 syarat' },
  { id: 'SUMIFS', label: 'Jumlah banyak' },
];

const FN_CONFIG = {
  VLOOKUP: { slots: FN_SLOTS.VLOOKUP, optional: 0 },
  HLOOKUP: { slots: FN_SLOTS.HLOOKUP, optional: 0 },
  INDEX: { slots: FN_SLOTS.INDEX, optional: 1 },
  MATCH: { slots: FN_SLOTS.MATCH, optional: 0 },
  CHOOSE: { slots: ['index_num', 'value1', 'value2', 'value3', 'value4'], optional: 1 },
  COUNT: { slots: ['value1'], optional: 0 },
  COUNTIF: { slots: FN_SLOTS.COUNTIF, optional: 0 },
  COUNTIFS: { slots: ['criteria_range1', 'criteria1', 'criteria_range2', 'criteria2'], optional: 2 },
  SUMIF: { slots: ['range', 'criteria', 'sum_range'], optional: 1 },
  SUMIFS: { slots: ['sum_range', 'criteria_range1', 'criteria1', 'criteria_range2', 'criteria2'], optional: 2 },
};

export default function PuzzleGame({ meta, onExit }) {
  return (
    <GameFrame
      meta={meta}
      onExit={onExit}
      modes={['solo', 'duel']}
      howTo={HOWTO}
      diffNotes={{
        mudah: 'Tabel 4×4 · 6 target · tanpa pengecoh kutip',
        sedang: 'Tabel 5×4 · 7 target · +pengecoh kutip',
        sulit: 'Tabel 5×5 · 8 target · posisi acak',
      }}
    >
      {(cfg) => <Play {...cfg} />}
    </GameFrame>
  );
}

function Play({ mode, diff, finish }) {
  const game = useMemo(() => genPuzzleGame(diff), [diff]);
  const teams = mode === 'duel' ? TEAMS : [SOLO];
  const scores = useRef(teams.map(() => 0));
  const solvedCounts = useRef(teams.map(() => 0));
  const wrongCounts = useRef(teams.map(() => 0));
  const ended = useRef(false);
  const startTime = useRef(Date.now());

  const onBoardDone = (teamIdx, stats) => {
    if (ended.current) return;
    ended.current = true;

    if (mode === 'duel') {
      scores.current[teamIdx] += 150; // bonus pemenang race
      setTimeout(() => {
        const s0 = scores.current[0];
        const s1 = scores.current[1];
        finish({
          title: `${teams[teamIdx].name} Finis Duluan! 🏁`,
          winner: s0 === s1 ? null : s0 > s1 ? 0 : 1,
          teams: teams.map((t, j) => ({
            name: t.name,
            color: t.color,
            score: scores.current[j],
            detail:
              j === teamIdx
                ? `🏁 Selesai ${game.targets.length}/${game.targets.length} (+150) · ${wrongCounts.current[j]} salah`
                : `${solvedCounts.current[j]}/${game.targets.length} target selesai · ${wrongCounts.current[j]} salah`,
          })),
          lines: [
            `Tabel: ${game.theme.title} (${game.rows}×${game.cols})`,
            `Total target per tim: ${game.targets.length} soal`,
            'Setiap rumus valid yang menghasilkan target diterima!',
          ],
        });
      }, 1500);
    } else {
      const sec = Math.round((Date.now() - startTime.current) / 1000);
      setTimeout(() => {
        finish({
          title: 'Semua Puzzle Terpecahkan! 🧩',
          winner: 0,
          teams: [
            {
              name: SOLO.name,
              color: SOLO.color,
              score: scores.current[0],
              detail: `${game.targets.length}/${game.targets.length} target · ${stats.wrong} salah · ${sec} detik`,
            },
          ],
          lines: [
            `Tabel: ${game.theme.title} (${game.rows}×${game.cols})`,
            `Rumus diselesaikan menggunakan: ${stats.usedFns.join(', ')}`,
          ],
        });
      }, 1500);
    }
  };

  return (
    <div className={`puz puz-${mode}`}>
      {teams.map((t, i) => (
        <PuzzleBoard
          key={i}
          side={mode === 'duel' ? i : undefined}
          game={game}
          team={t}
          duel={mode === 'duel'}
          onStats={(s, solved, wrong) => {
            scores.current[i] = s;
            solvedCounts.current[i] = solved;
            wrongCounts.current[i] = wrong;
          }}
          onDone={(st) => onBoardDone(i, st)}
        />
      ))}
    </div>
  );
}

function PuzzleBoard({ game, team, duel, side, onStats, onDone }) {
  const [idx, setIdx] = useState(0);
  const [selectedFn, setSelectedFn] = useState(null);
  const [score, setScore] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [hl, setHl] = useState(null);
  const [hintIdx, setHintIdx] = useState(false);
  const [logs, setLogs] = useState([]);
  const [finished, setFinished] = useState(false);

  const targetStart = useRef(Date.now());
  const targetAttempts = useRef(0);

  const target = game.targets[idx];

  useEffect(() => {
    onStats(score, logs.length, wrong);
  }, [score, logs.length, wrong]); // eslint-disable-line

  const task = useMemo(() => {
    if (!selectedFn || !target) return null;
    const cfg = FN_CONFIG[selectedFn] || { slots: FN_SLOTS[selectedFn], optional: 0 };
    return {
      id: `${target.id}-${selectedFn}`,
      fn: selectedFn,
      slots: cfg.slots,
      optional: cfg.optional,
      chips: target.chips,
      expected: target.expected,
      expectedCell: target.expectedCell,
      okMsg: target.okMsg,
      allowAnyFn: true,
    };
  }, [target, selectedFn]);

  const pickFn = (fnId) => {
    if (finished) return;
    sfx.click();
    setSelectedFn(fnId);
    setHl(null);
  };

  const handleWrong = () => {
    targetAttempts.current += 1;
    setWrong((w) => w + 1);
  };

  const handleSolved = ({ result }) => {
    const sec = (Date.now() - targetStart.current) / 1000;
    const timeBonus = sec < 15 ? 50 : sec < 30 ? 30 : sec < 50 ? 15 : 0;
    const pts = Math.max(50, 110 - targetAttempts.current * 20) + timeBonus - (hintIdx ? 15 : 0);

    celebrate(side);
    const nextScore = score + pts;
    const formulaUsed = logs.length;
    setScore(nextScore);
    setLogs((prev) => [
      {
        prompt: target.prompt,
        fn: selectedFn,
        val: result?.v,
        pts,
      },
      ...prev,
    ]);
    setHl(null);
    setHintIdx(false);
    setSelectedFn(null);
    targetAttempts.current = 0;

    if (idx + 1 < game.targets.length) {
      setIdx((i) => i + 1);
      targetStart.current = Date.now();
    } else {
      setFinished(true);
      onStats(nextScore, formulaUsed + 1, wrong);
      const usedFns = [...new Set([...logs.map((l) => l.fn), selectedFn])];
      onDone({ wrong, usedFns });
    }
  };

  const cellClass = (r, c, v) => {
    if (v === '') return '';
    if (r === game.r0 - 1) return 'title';
    if (r === game.r0) return 'hdr';
    if (c === game.c0) return 'lbl';
    return '';
  };

  const head = (
    <div className="team-head" style={{ '--team': team.color }}>
      <span>
        {team.emoji} {duel ? team.name : game.theme.title}
      </span>
      <span className="puz-hud">
        <span className="puz-pill">
          🎯 {Math.min(idx + 1, game.targets.length)}/{game.targets.length}
        </span>
        <button
          type="button"
          className={`btn puz-hint-btn ${hintIdx ? 'on' : ''}`}
          onPointerDown={(e) => {
            e.preventDefault();
            setHintIdx((h) => !h);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setHintIdx((h) => !h);
            }
          }}
        >
          💡 No. Baris/Kol {hintIdx ? '' : '(-15)'}
        </button>
        <span className="score-big">⭐ {score}</span>
      </span>
    </div>
  );

  const dots = (
    <div className="puz-dots">
      {game.targets.map((t, i) => (
        <span key={t.id} className={`puz-dot ${i < logs.length ? 'ok' : i === idx && !finished ? 'cur' : ''}`}>
          {i < logs.length ? '✔' : i + 1}
        </span>
      ))}
    </div>
  );

  const sheetView = (
    <div className="puz-sheet-wrap">
      <Sheet
        grid={game.grid}
        hl={hl}
        size={duel ? 'sm' : 'md'}
        colIdx={hintIdx ? { c1: game.R.c1, c2: game.R.c2 } : null}
        rowIdx={hintIdx ? { r1: game.R.r1, r2: game.R.r2 } : null}
        cellClass={cellClass}
      />
    </div>
  );

  const targetCard = (
    <AnimatePresence mode="wait">
      <motion.div
        key={finished ? 'done' : target.id}
        className="puz-target"
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
      >
        <div className="puz-target-top">
          <span className="puz-target-tag">
            {finished ? 'SELESAI!' : `TARGET ${idx + 1}/${game.targets.length}`}
          </span>
          {!finished && <span className="puz-target-tip">Saran: {target.badge}</span>}
        </div>
        <div className="puz-target-text">
          {finished ? '🎉 Semua target selesai! Bersiap melihat hasil...' : target.prompt}
        </div>
        {!finished && <div className="puz-target-sub">💡 {target.hint}</div>}
      </motion.div>
    </AnimatePresence>
  );

  const fnSelector = !finished && (
    <div className="puz-fn-box">
      <div className="puz-fn-head">
        <span>1️⃣ Pilih Fungsi Excel:</span>
        {selectedFn && <span style={{ color: '#047857' }}>Dipilih: ={selectedFn}(…)</span>}
      </div>
      <div className="puz-fn-grid">
        {FNS.map((f) => (
          <button
            key={f.id}
            type="button"
            className={`puz-fn-btn ${selectedFn === f.id ? 'on' : ''}`}
            onPointerDown={(e) => {
              e.preventDefault();
              pickFn(f.id);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                pickFn(f.id);
              }
            }}
          >
            <span className="fn-name">{f.id}</span>
            <small>{f.label}</small>
          </button>
        ))}
      </div>
    </div>
  );

  const builderArea = !finished && (
    <div className="puz-builder-wrap">
      {task ? (
        <TaskPanel
          task={task}
          grid={game.grid}
          size={duel ? 'sm' : 'md'}
          color={team.color}
          delay={950}
          onHighlight={setHl}
          onWrong={handleWrong}
          onSolved={handleSolved}
        />
      ) : (
        <div className="puz-pick-prompt">
          <span>
            👆 Ketuk salah satu tombol fungsi di atas (<b>VLOOKUP</b>, <b>HLOOKUP</b>, <b>INDEX</b>, <b>MATCH</b>,{' '}
            <b>CHOOSE</b>, <b>COUNT</b>, <b>COUNTIF</b>, <b>COUNTIFS</b>, <b>SUMIF</b>, atau <b>SUMIFS</b>) untuk mulai menyusun rumus!
          </span>
        </div>
      )}
    </div>
  );

  if (duel) {
    return (
      <div className="puz-board duel" style={{ '--team': team.color }}>
        {head}
        {dots}
        {targetCard}
        {sheetView}
        {fnSelector}
        {builderArea}
      </div>
    );
  }

  return (
    <div className="puz-board solo" style={{ '--team': team.color }}>
      {head}
      <div className="puz-solo-body">
        <div className="puz-left">
          {dots}
          {sheetView}
          <div className="puz-legend">
            <span className="lg puz-lg-range">┅ range</span>
            <span className="lg puz-lg-key">▣ kunci</span>
            <span className="lg puz-lg-row">baris</span>
            <span className="lg puz-lg-col">kolom</span>
          </div>
          <div className="puz-log">
            <h4>✅ Target Terpecahkan ({logs.length})</h4>
            {logs.length === 0 && <div className="muted">Belum ada target terpecahkan…</div>}
            {logs.map((l, i) => (
              <div key={i} className="puz-log-item">
                <span>
                  <code>={l.fn}(…)</code> → {String(l.val)}
                </span>
                <b>+{l.pts}</b>
              </div>
            ))}
          </div>
        </div>
        <div className="puz-right">
          {targetCard}
          {fnSelector}
          {builderArea}
        </div>
      </div>
    </div>
  );
}
