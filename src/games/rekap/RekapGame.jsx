import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import GameFrame from '../../components/GameFrame';
import Sheet from '../../components/Sheet';
import TaskPanel from '../../components/TaskPanel';
import { TEAMS, SOLO } from '../../data/pools';
import { rupiah } from '../../lib/sheet';
import { celebrate, sfx } from '../../lib/sound';
import { genRekap } from './rekapGen';
import './rekap.css';

const HOWTO = [
  'Koperasi sekolah membutuhkan rekap pemasukan dari buku kas harian.',
  'Gunakan SUMIF(range, criteria, [sum_range]) untuk 1 syarat — sum_range ada di BELAKANG (boleh dikosongkan jika syaratnya ada di kolom Total itu sendiri).',
  'Gunakan SUMIFS(sum_range, range1, syarat1, range2, syarat2) untuk 2+ syarat — sum_range diletakkan PALING DEPAN!',
  'Syarat angka seperti ">=25000" ditulis dalam tanda kutip tanpa titik atau "Rp".',
];

export default function RekapGame({ meta, onExit }) {
  return (
    <GameFrame
      meta={meta}
      onExit={onExit}
      modes={['solo', 'duel']}
      howTo={HOWTO}
      diffNotes={{
        mudah: '6 transaksi · 4 misi · SUMIF & SUMIFS',
        sedang: '8 transaksi · 5 misi · +pengecoh kutip',
        sulit: '9 transaksi · 6 misi · 2 kolom syarat',
      }}
    >
      {(cfg) => <Play {...cfg} />}
    </GameFrame>
  );
}

function Play({ mode, diff, finish }) {
  const data = useMemo(() => genRekap(diff), [diff]);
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
          title: `${teams[i].name} Tutup Buku Duluan! 💰`,
          winner: s0 === s1 ? null : s0 > s1 ? 0 : 1,
          teams: teams.map((t, j) => ({
            name: t.name,
            color: t.color,
            score: scores.current[j],
            detail:
              j === i
                ? `🏁 ${data.tasks.length}/${data.tasks.length} rekap (+150) · ${wrongs.current[j]} salah`
                : `${doneCounts.current[j]}/${data.tasks.length} rekap · ${wrongs.current[j]} salah`,
          })),
          lines: [
            `Transaksi tercatat: ${data.n} baris`,
            'Kunci SUMIF vs SUMIFS: di SUMIF sum_range di belakang; di SUMIFS sum_range di depan!',
          ],
        });
      }, 1500);
    } else {
      const sec = Math.round((Date.now() - t0.current) / 1000);
      setTimeout(() => {
        finish({
          title: 'Laporan Koperasi Selesai! 💰',
          winner: 0,
          teams: [
            {
              name: SOLO.name,
              color: SOLO.color,
              score: scores.current[0],
              detail: `${data.tasks.length}/${data.tasks.length} rekap · ${st.wrong} salah · ${sec} detik`,
            },
          ],
          lines: [
            `Transaksi tercatat: ${data.n} baris`,
            'Kunci SUMIF vs SUMIFS: di SUMIF sum_range di belakang; di SUMIFS sum_range di depan!',
          ],
        });
      }, 1500);
    }
  };

  return (
    <div className={`rek rek-${mode}`}>
      {teams.map((t, i) => (
        <RekapBoard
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

function RekapBoard({ data, team, duel, side, onStats, onDone }) {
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
    const pts = Math.max(50, 115 - attempts * 25) + (sec < 18 ? 40 : sec < 35 ? 20 : 0);
    const nextScore = score + pts;
    sfx.coin();
    celebrate(side);
    setScore(nextScore);
    setLogs((prev) => [{ fn: task.fn, val: result?.v ?? task.expected, pts }, ...prev]);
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

  const displayCell = (v, r, c) => {
    if (c === data.totalCol && r > data.r0 && typeof v === 'number') return rupiah(v);
    return String(v);
  };

  const cellClass = (r, c, v) => {
    if (r === data.r0 - 1 && v !== '') return 'title';
    if (r === data.r0 && v !== '') return 'hdr';
    if (c === data.c0 && r > data.r0 && v !== '') return 'lbl';
    return '';
  };

  const head = (
    <div className="team-head" style={{ '--team': team.color }}>
      <span>
        {team.emoji} {duel ? team.name : 'Rekap Koperasi Sekolah'}
      </span>
      <span className="rek-hud">
        <span className="rek-pill">
          🧾 {Math.min(step + 1, data.tasks.length)}/{data.tasks.length}
        </span>
        <span className="score-big">⭐ {score}</span>
      </span>
    </div>
  );

  const dots = (
    <div className="rek-dots">
      {data.tasks.map((t, i) => (
        <span key={t.id} className={`rek-dot ${i < logs.length ? 'ok' : i === step && !finished ? 'cur' : ''}`}>
          {i < logs.length ? '✔' : i + 1}
        </span>
      ))}
    </div>
  );

  const questCard = (
    <AnimatePresence mode="wait">
      <motion.div
        key={finished ? 'done' : task.id}
        className="rek-card"
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -12 }}
      >
        <div className="rek-card-top">
          <span className={`rek-badge ${task?.fn === 'SUMIFS' ? 'sifs' : 'sif'}`}>
            {finished ? 'SELESAI!' : task.badge}
          </span>
          <span>
            Laporan {Math.min(step + 1, data.tasks.length)}/{data.tasks.length}
          </span>
        </div>
        <div className="rek-q">
          {finished ? '🎉 Semua laporan buku kas beres!' : task.prompt}
        </div>
        {!finished && <div className="rek-tip">💡 {task.tip}</div>}
      </motion.div>
    </AnimatePresence>
  );

  const sheetView = (
    <div className="rek-sheet-wrap">
      <Sheet grid={data.grid} hl={hl} size={duel ? 'sm' : 'md'} display={displayCell} cellClass={cellClass} />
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
      <div className="rek-board duel" style={{ '--team': team.color }}>
        {head}
        {dots}
        {questCard}
        {sheetView}
        {panelView}
      </div>
    );
  }

  return (
    <div className="rek-board solo" style={{ '--team': team.color }}>
      {head}
      <div className="rek-solo-body">
        <div className="rek-left">
          {dots}
          {sheetView}
          <div className="rek-legend">
            <span className="rek-lg range">┅ Area Range</span>
            <span className="rek-lg mark">▣ Sel Dijumlahkan</span>
            <span className="rek-lg rule">SUMIF: sum_range terakhir · SUMIFS: sum_range PERTAMA</span>
          </div>
        </div>
        <div className="rek-right">
          {questCard}
          {panelView}
          <div className="rek-logs">
            <h3>📒 Buku Kas Terisi</h3>
            {logs.length === 0 && <div className="muted">Belum ada laporan selesai…</div>}
            {logs.map((l, idx) => (
              <div key={idx} className="rek-log">
                <span className="rek-log-fn">{l.fn}</span>
                <span className="rek-log-val">{rupiah(l.val)}</span>
                <span className="rek-log-pts">+{l.pts}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
