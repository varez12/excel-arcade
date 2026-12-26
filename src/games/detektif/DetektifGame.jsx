import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import GameFrame from '../../components/GameFrame';
import Sheet from '../../components/Sheet';
import TaskPanel from '../../components/TaskPanel';
import { TEAMS, SOLO } from '../../data/pools';
import { sfx, celebrate } from '../../lib/sound';
import { sample, shuffle } from '../../lib/random';
import { genCase, buildTask } from './caseGen';
import './detektif.css';

const HOWTO = [
  'Baca petunjuk kasus di kartu kuning.',
  'Susun rumus VLOOKUP: ketuk atau seret kepingan ke slot (lookup_value, table_array, col_index_num, range_lookup).',
  'Tekan ENTER. Jalur pencarian akan menyala di tabel. Hasilnya membuka petunjuk berikutnya!',
  'Teks harus diberi tanda kutip "…", dan untuk mencari ID yang persis gunakan FALSE.',
  'Di akhir, tangkap pelaku yang ciri-cirinya cocok dengan tabel.',
];

export default function DetektifGame({ meta, onExit }) {
  return (
    <GameFrame
      meta={meta}
      onExit={onExit}
      modes={['solo', 'duel']}
      howTo={HOWTO}
      diffNotes={{ mudah: '8 tersangka · 3 jejak', sedang: '11 tersangka · 4 jejak', sulit: '14 tersangka · 5 jejak' }}
    >
      {(cfg) => <Play {...cfg} />}
    </GameFrame>
  );
}

function Play({ mode, diff, finish }) {
  const kase = useMemo(() => genCase(diff), [diff]);
  const teams = mode === 'duel' ? TEAMS : [SOLO];
  const scores = useRef(teams.map(() => 0));
  const done = useRef(false);
  const t0 = useRef(Date.now());

  const onDone = (i, st) => {
    if (done.current) return;
    done.current = true;
    if (mode === 'duel') {
      scores.current[i] += 200; // bonus penangkap pertama
      setTimeout(
        () =>
          finish({
            title: `${teams[i].name} menangkap pelaku duluan! 🚔`,
            winner: scores.current[0] === scores.current[1] ? null : scores.current[0] > scores.current[1] ? 0 : 1,
            teams: teams.map((t, j) => ({
              name: t.name,
              color: t.color,
              score: scores.current[j],
              detail: j === i ? `🚔 Menangkap pelaku (+200) · ${st.wrong} salah` : 'Belum sempat menangkap',
            })),
            lines: [`Target Terakhir: ${kase.culprit.Nama} (${kase.culprit.ID})`, `Jejak diselesaikan: ${kase.steps.length} langkah VLOOKUP`],
          }),
        1800
      );
    } else {
      const sec = Math.round((Date.now() - t0.current) / 1000);
      setTimeout(
        () =>
          finish({
            title: 'Kasus Terpecahkan! 🕵️',
            winner: 0,
            teams: [{ name: 'Skor Detektif', color: SOLO.color, score: scores.current[0], detail: `${st.wrong} kali salah · ${sec} detik` }],
            lines: [
              `Target Terakhir: ${kase.culprit.Nama} (${kase.culprit.ID})`,
              `Jejak yang ditelusuri: ${kase.steps.length} langkah VLOOKUP`,
            ],
          }),
        1800
      );
    }
  };

  return (
    <div className={`det det-${mode}`}>
      {teams.map((t, i) => (
        <Board
          key={i}
          side={mode === 'duel' ? i : undefined}
          kase={kase}
          team={t}
          duel={mode === 'duel'}
          onScore={(s) => (scores.current[i] = s)}
          onDone={(st) => onDone(i, st)}
        />
      ))}
    </div>
  );
}

function Board({ kase, team, duel, side, onScore, onDone }) {
  const [step, setStep] = useState(0);
  const [phase, setPhase] = useState('step'); // step | lineup | solved
  const [score, setScore] = useState(0);
  const [hl, setHl] = useState(null);
  const [hint, setHint] = useState(false);
  const [evid, setEvid] = useState([]);
  const [wrong, setWrong] = useState(0);
  const [shake, setShake] = useState(null);
  const stepStart = useRef(Date.now());

  const task = useMemo(() => buildTask(kase, step), [kase, step]);
  const s = kase.steps[step];

  useEffect(() => {
    onScore(score);
  }, [score]); // eslint-disable-line

  // Lineup: kartu menampilkan ciri (bukan nama) → siswa harus mencocokkan dengan tabel
  const traitCols = useMemo(() => {
    const opts = kase.headers.filter((h) => !['ID', 'Nama', 'Kontak'].includes(h));
    return sample(opts, 2);
  }, [kase]);
  const lineup = useMemo(() => {
    const key = (p) => traitCols.map((c) => p[c]).join('|');
    const others = kase.people.filter((p) => p !== kase.culprit && key(p) !== key(kase.culprit));
    return shuffle([kase.culprit, ...sample(others, 3)]);
  }, [kase, traitCols]);

  const solvedStep = ({ attempts }) => {
    const sec = (Date.now() - stepStart.current) / 1000;
    const pts = Math.max(40, 100 - attempts * 25) + (sec < 20 ? 30 : sec < 40 ? 15 : 0) - (hint ? 20 : 0);
    setScore((x) => x + pts);
    setEvid((e) => [...e, { text: s.evid, pts, final: s.final }]);
    setHint(false);
    setHl(null);
    if (step + 1 < kase.steps.length) {
      setStep(step + 1);
      stepStart.current = Date.now();
    } else {
      sfx.whistle();
      setPhase('lineup');
    }
  };

  const arrest = (p) => {
    if (phase !== 'lineup') return;
    if (p === kase.culprit) {
      sfx.win();
      celebrate(side);
      setScore((x) => x + 100);
      onScore(score + 100);
      setPhase('solved');
      onDone({ wrong });
    } else {
      sfx.wrong();
      setShake(p.ID);
      setWrong((w) => w + 1);
      setScore((x) => x - 30);
      setTimeout(() => setShake(null), 500);
    }
  };

  const size = duel ? 'sm' : 'md';
  const sheet = (
    <Sheet
      grid={kase.grid}
      hl={hl}
      size={duel ? 'sm' : 'md'}
      colIdx={hint ? { c1: kase.R.c1, c2: kase.R.c2 } : null}
      cellClass={(r, c, v) => (r === kase.r0 && v !== '' ? 'hdr' : r === kase.r0 - 1 && v !== '' ? 'title' : '')}
    />
  );

  const clue = (
    <AnimatePresence mode="wait">
      <motion.div
        key={phase === 'step' ? step : phase}
        className="det-clue"
        initial={{ opacity: 0, rotate: -2, y: 20 }}
        animate={{ opacity: 1, rotate: 0, y: 0 }}
        exit={{ opacity: 0, y: -20 }}
      >
        <div className="det-clue-tag">
          {phase === 'step' ? `Petunjuk ${step + 1}/${kase.steps.length}` : phase === 'lineup' ? 'Penangkapan!' : 'Selesai'}
        </div>
        {phase === 'step' && <div className="det-clue-text">{s.text}</div>}
        {phase === 'lineup' && (
          <div className="det-clue-text">
            🚨 Pelakunya <b>{kase.culprit.Nama}</b>! Lihat tabel: kartu mana yang cocok dengan {traitCols.join(' & ')}-nya?
          </div>
        )}
        {phase === 'solved' && <div className="det-clue-text">🚔 {kase.culprit.Nama} tertangkap! Kerja bagus, Detektif!</div>}
      </motion.div>
    </AnimatePresence>
  );

  const lineupView = (
    <div className="det-lineup">
      {lineup.map((p) => (
        <motion.button
          key={p.ID}
          className={`det-suspect ${shake === p.ID ? 'shake' : ''} ${phase === 'solved' && p === kase.culprit ? 'caught' : ''}`}
          onPointerDown={() => arrest(p)}
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          whileTap={{ scale: 0.94 }}
        >
          <div className="ds-av">{p.avatar}</div>
          {traitCols.map((c) => (
            <div key={c} className="ds-trait">
              <small>{c}</small> {p[c]}
            </div>
          ))}
          {phase === 'solved' && p === kase.culprit && <div className="ds-stamp">TERTANGKAP</div>}
        </motion.button>
      ))}
    </div>
  );

  const panel =
    phase === 'step' ? (
      <TaskPanel
        task={task}
        grid={kase.grid}
        size={size}
        color={team.color}
        onHighlight={setHl}
        onWrong={() => setWrong((w) => w + 1)}
        onSolved={solvedStep}
      />
    ) : (
      lineupView
    );

  const head = (
    <div className="team-head" style={{ '--team': team.color }}>
      <span>
        {team.emoji} {duel ? team.name : 'Investigasi Data Tersangka'}
      </span>
      <span className="det-hud">
        {phase === 'step' && (
          <button
            type="button"
            className={`btn det-hint ${hint ? 'on' : ''}`}
            onPointerDown={(e) => {
              e.preventDefault();
              setHint((h) => !h);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setHint((h) => !h);
              }
            }}
          >
            💡 Bantuan No. Kolom {hint ? '' : '(-20)'}
          </button>
        )}
        <span className="score-big">⭐ {score}</span>
      </span>
    </div>
  );

  const progress = (
    <div className="det-steps">
      {kase.steps.map((_, i) => (
        <span key={i} className={`det-dot ${i < evid.length ? 'ok' : i === step && phase === 'step' ? 'cur' : ''}`}>
          {i < evid.length ? '✔' : i + 1}
        </span>
      ))}
      <span className={`det-dot final ${phase === 'solved' ? 'ok' : phase === 'lineup' ? 'cur' : ''}`}>🚔</span>
    </div>
  );

  if (duel)
    return (
      <div className="det-board duel" style={{ '--team': team.color }}>
        {head}
        {progress}
        {clue}
        <div className="det-sheet-wrap">{sheet}</div>
        {panel}
      </div>
    );

  return (
    <div className="det-board solo" style={{ '--team': team.color }}>
      <div className="det-left">
        {head}
        <div className="det-sheet-wrap">{sheet}</div>
        <div className="det-legend">
          <span className="lg range">┅ range</span>
          <span className="lg key">▣ kunci ditemukan</span>
          <span className="lg row">baris</span>
          <span className="lg col">kolom</span>
        </div>
      </div>
      <div className="det-right">
        {progress}
        {clue}
        {panel}
        <div className="det-evidence">
          <h3>🗂️ Papan Bukti</h3>
          {evid.length === 0 && <div className="muted">Belum ada bukti…</div>}
          <AnimatePresence>
            {evid.map((e, i) => (
              <motion.div key={i} className={`det-ev ${e.final ? 'final' : ''}`} initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }}>
                📌 {e.text} <b>+{e.pts}</b>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
