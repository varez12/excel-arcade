import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import GameFrame from '../../components/GameFrame';
import Sheet from '../../components/Sheet';
import TaskPanel from '../../components/TaskPanel';
import { TEAMS, SOLO } from '../../data/pools';
import { celebrate, sfx } from '../../lib/sound';
import { genSensus } from './sensusGen';
import './sensus.css';

const HOWTO = [
  'Baca misi sensus kelas pada kartu pertanyaan.',
  'Gunakan COUNTIF untuk menghitung jumlah data dengan 1 syarat (contoh range Kelas dan syarat "8A" atau Nilai ">=80").',
  'Gunakan COUNTIFS untuk menghitung jumlah siswa dengan 2 syarat sekaligus (contoh Kelas "8A" dan Nilai ">=80").',
  'Ketuk atau seret kepingan range & kriteria ke slot rumus, lalu tekan ENTER!',
];

export default function SensusGame({ meta, onExit }) {
  return (
    <GameFrame
      meta={meta}
      onExit={onExit}
      modes={['solo', 'duel']}
      howTo={HOWTO}
      diffNotes={{
        mudah: '7 siswa · 4 misi · COUNTIF & COUNTIFS dasar',
        sedang: '9 siswa · 5 misi · 1–2 syarat',
        sulit: '10 siswa · 6 misi · cepat & teliti',
      }}
    >
      {(cfg) => <Play {...cfg} />}
    </GameFrame>
  );
}

function Play({ mode, diff, finish }) {
  const data = useMemo(() => genSensus(diff), [diff]);
  const teams = mode === 'duel' ? TEAMS : [SOLO];
  const scores = useRef(teams.map(() => 0));
  const wrongs = useRef(teams.map(() => 0));
  const doneCounts = useRef(teams.map(() => 0));
  const ended = useRef(false);
  const t0 = useRef(Date.now());

  const onBoardDone = (i, st) => {
    if (ended.current) return;
    ended.current = true;

    if (mode === 'duel') {
      scores.current[i] += 150;
      setTimeout(() => {
        const s0 = scores.current[0];
        const s1 = scores.current[1];
        finish({
          title: `${teams[i].name} Menyelesaikan Sensus Duluan! 📊`,
          winner: s0 === s1 ? null : s0 > s1 ? 0 : 1,
          teams: teams.map((t, j) => ({
            name: t.name,
            color: t.color,
            score: scores.current[j],
            detail:
              j === i
                ? `🏁 ${data.tasks.length}/${data.tasks.length} misi (+150) · ${wrongs.current[j]} salah`
                : `${doneCounts.current[j]}/${data.tasks.length} misi · ${wrongs.current[j]} salah`,
          })),
          lines: [
            `Jumlah data siswa: ${data.n} siswa`,
            'COUNTIF untuk 1 syarat; COUNTIFS untuk data yang memenuhi banyak syarat sekaligus.',
          ],
        });
      }, 1500);
    } else {
      const sec = Math.round((Date.now() - t0.current) / 1000);
      setTimeout(() => {
        finish({
          title: 'Sensus Kelas Selesai! 📊',
          winner: 0,
          teams: [
            {
              name: SOLO.name,
              color: SOLO.color,
              score: scores.current[0],
              detail: `${data.tasks.length}/${data.tasks.length} misi · ${st.wrong} salah · ${sec} detik`,
            },
          ],
          lines: [
            `Jumlah data siswa: ${data.n} baris`,
            'COUNTIF(range, syarat) untuk 1 kondisi; COUNTIFS(range1, syarat1, range2, syarat2) untuk 2+ kondisi.',
          ],
        });
      }, 1500);
    }
  };

  return (
    <div className={`sen sen-${mode}`}>
      {teams.map((t, i) => (
        <SensusBoard
          key={i}
          side={mode === 'duel' ? i : undefined}
          data={data}
          team={t}
          duel={mode === 'duel'}
          onStats={(sc, doneCnt, wr) => {
            scores.current[i] = sc;
            doneCounts.current[i] = doneCnt;
            wrongs.current[i] = wr;
          }}
          onDone={(st) => onBoardDone(i, st)}
        />
      ))}
    </div>
  );
}

function SensusBoard({ data, team, duel, side, onStats, onDone }) {
  const [step, setStep] = useState(0);
  const [score, setScore] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [hl, setHl] = useState(null);
  const [logs, setLogs] = useState([]);
  const [finished, setFinished] = useState(false);
  const stepStart = useRef(Date.now());

  const task = data.tasks[step];

  useEffect(() => {
    onStats(score, logs.length, wrong);
  }, [score, logs.length, wrong]); // eslint-disable-line

  const handleSolved = ({ attempts, result }) => {
    const sec = (Date.now() - stepStart.current) / 1000;
    const pts = Math.max(50, 110 - attempts * 25) + (sec < 18 ? 40 : sec < 35 ? 20 : 0);
    const nextScore = score + pts;
    celebrate(side);
    setScore(nextScore);
    setLogs((prev) => [{ fn: task.fn, prompt: task.prompt, val: result?.v, pts }, ...prev]);
    setHl(null);

    if (step + 1 < data.tasks.length) {
      setStep((s) => s + 1);
      stepStart.current = Date.now();
    } else {
      sfx.win();
      setFinished(true);
      onStats(nextScore, logs.length + 1, wrong);
      onDone({ wrong });
    }
  };

  const cellClass = (r, c, v) => {
    if (r === data.r0 - 1 && v !== '') return 'title';
    if (r === data.r0 && v !== '') return 'hdr';
    if (c === data.c0 && r > data.r0 && v !== '') return 'lbl';
    if (typeof v === 'string' && ['Izin', 'Susulan', 'Belum'].includes(v)) return 'input';
    return '';
  };

  const head = (
    <div className="team-head" style={{ '--team': team.color }}>
      <span>
        {team.emoji} {duel ? team.name : 'Sensus Kelas & Nilai SMP'}
      </span>
      <span className="sen-hud">
        <span className="sen-pill">
          📋 {Math.min(step + 1, data.tasks.length)}/{data.tasks.length}
        </span>
        <span className="score-big">⭐ {score}</span>
      </span>
    </div>
  );

  const dots = (
    <div className="sen-dots">
      {data.tasks.map((t, i) => (
        <span key={t.id} className={`sen-dot ${i < logs.length ? 'ok' : i === step && !finished ? 'cur' : ''}`}>
          {i < logs.length ? '✔' : i + 1}
        </span>
      ))}
    </div>
  );

  const questCard = (
    <AnimatePresence mode="wait">
      <motion.div
        key={finished ? 'done' : task.id}
        className="sen-card"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
      >
        <div className="sen-card-top">
          <span className={`sen-badge ${task?.fn === 'COUNTIF' ? 'cnt' : 'cifs'}`}>
            {finished ? 'SELESAI!' : task.badge}
          </span>
          <span>
            Misi {Math.min(step + 1, data.tasks.length)}/{data.tasks.length}
          </span>
        </div>
        <div className="sen-q">
          {finished ? '🎉 Semua data sensus selesai dihitung!' : task.prompt}
        </div>
        {!finished && <div className="sen-tip">💡 {task.tip}</div>}
      </motion.div>
    </AnimatePresence>
  );

  const sheetView = (
    <div className="sen-sheet-wrap">
      <Sheet grid={data.grid} hl={hl} size={duel || data.w >= 6 ? 'sm' : 'md'} cellClass={cellClass} />
    </div>
  );

  const panelView = !finished && task && (
    <TaskPanel
      task={task}
      grid={data.grid}
      size={duel ? 'sm' : 'md'}
      color={team.color}
      delay={1100}
      onHighlight={setHl}
      onWrong={() => setWrong((w) => w + 1)}
      onSolved={handleSolved}
    />
  );

  if (duel) {
    return (
      <div className="sen-board duel" style={{ '--team': team.color }}>
        {head}
        {dots}
        {questCard}
        {sheetView}
        {panelView}
      </div>
    );
  }

  return (
    <div className="sen-board solo" style={{ '--team': team.color }}>
      {head}
      <div className="sen-solo-body">
        <div className="sen-left">
          {dots}
          {sheetView}
          <div className="sen-legend">
            <span className="sen-lg range">┅ Area Range</span>
            <span className="sen-lg mark">▣ Sel yang Dihitung</span>
            <span className="sen-lg trap">🟨 Catatan non-angka ("Izin"/"Belum")</span>
          </div>
        </div>
        <div className="sen-right">
          {questCard}
          {panelView}
          <div className="sen-logs">
            <h3>📊 Rekap Sensus</h3>
            {logs.length === 0 && <div className="muted">Belum ada misi selesai…</div>}
            {logs.map((l, idx) => (
              <div key={idx} className="sen-log">
                <span className="sen-log-fn">{l.fn}</span>
                <span className="sen-log-val">Hasil: {l.val}</span>
                <span className="sen-log-pts">+{l.pts}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
