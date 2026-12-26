import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import GameFrame from '../../components/GameFrame';
import Sheet from '../../components/Sheet';
import TaskPanel from '../../components/TaskPanel';
import { TEAMS, SOLO } from '../../data/pools';
import { rupiah, persen } from '../../lib/sheet';
import { sfx, celebrate } from '../../lib/sound';
import { genStation, buildTask } from './stationGen';
import './kereta.css';

const HOWTO = [
  'Penumpang datang ke loket dan menanyakan jadwal, harga, peron, atau diskon jarak.',
  'Perhatikan tabel jadwal yang tersusun MENDATAR (horizontal): gunakan rumus HLOOKUP!',
  'Susun kepingan rumus (lookup_value, table_array, row_index_num, range_lookup) lalu tekan ENTER.',
  'Untuk nama stasiun gunakan tanda kutip "…" dan FALSE; untuk tabel Diskon Jarak (rentang km) gunakan angka & TRUE.',
  'Layani semua penumpang sebelum bar kesabarannya habis!',
];

export default function KeretaGame({ meta, onExit }) {
  return (
    <GameFrame
      meta={meta}
      onExit={onExit}
      modes={['solo', 'duel']}
      howTo={HOWTO}
      diffNotes={{
        mudah: '5 stasiun · 5 penumpang · exact',
        sedang: '7 stasiun · 7 penumpang · +diskon TRUE',
        sulit: '9 stasiun · 9 penumpang · cepat',
      }}
    >
      {(cfg) => <Play {...cfg} />}
    </GameFrame>
  );
}

function Play({ mode, diff, finish }) {
  const station = useMemo(() => genStation(diff), [diff]);
  const teams = mode === 'duel' ? TEAMS : [SOLO];
  const scores = useRef(teams.map(() => 0));
  const results = useRef(teams.map(() => null));
  const ended = useRef(false);

  const onBoardFinish = (i, stats) => {
    results.current[i] = stats;
    if (ended.current) return;

    if (mode === 'solo') {
      ended.current = true;
      setTimeout(() => {
        finish({
          title: stats.served === station.pax.length ? 'Semua Penumpang Terlayani! 🚆' : 'Shift Loket Selesai! 🎫',
          winner: 0,
          teams: [
            {
              name: 'Petugas Loket',
              color: SOLO.color,
              score: scores.current[0],
              detail: `${stats.served}/${station.pax.length} terlayani · ${stats.missed} kabur · ${stats.wrong} salah`,
            },
          ],
          lines: [
            `Jumlah stasiun di jadwal: ${station.k} tujuan`,
            station.AR ? 'Mencakup HLOOKUP exact (FALSE) & rentang jarak (TRUE)' : 'Fokus HLOOKUP exact match (FALSE)',
            `Rekor combo beruntun: ${stats.maxCombo}x`,
          ],
        });
      }, 1500);
    } else {
      // Duel: selesai saat kedua tim beres, atau salah satu selesai duluan & dapat bonus cepat
      const bothDone = results.current.every(Boolean);
      if (bothDone) {
        ended.current = true;
        setTimeout(() => {
          const s0 = scores.current[0];
          const s1 = scores.current[1];
          finish({
            title: s0 === s1 ? 'Seri di Stasiun! 🤝' : `${teams[s0 > s1 ? 0 : 1].name} Penguasa Loket! 🏆`,
            winner: s0 === s1 ? null : s0 > s1 ? 0 : 1,
            teams: teams.map((t, j) => ({
              name: t.name,
              color: t.color,
              score: scores.current[j],
              detail: `${results.current[j].served}/${station.pax.length} terlayani · ${results.current[j].wrong} salah`,
            })),
            lines: [
              `Total penumpang per jalur: ${station.pax.length}`,
              `Stasiun tersedia: ${station.st.slice(0, 5).join(', ')}…`,
            ],
          });
        }, 1500);
      }
    }
  };

  return (
    <div className={`ker ker-${mode}`}>
      {teams.map((t, i) => (
        <StationLane
          key={i}
          side={mode === 'duel' ? i : undefined}
          station={station}
          team={t}
          duel={mode === 'duel'}
          onScore={(s) => (scores.current[i] = s)}
          onDone={(st) => onBoardFinish(i, st)}
        />
      ))}
    </div>
  );
}

function StationLane({ station, team, duel, side, onScore, onDone }) {
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [served, setServed] = useState(0);
  const [missed, setMissed] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [hl, setHl] = useState(null);
  const [hint, setHint] = useState(false);
  const [patience, setPatience] = useState(station.patience);
  const [status, setStatus] = useState('ask'); // ask | happy | angry | done
  const [trainGo, setTrainGo] = useState(false);
  const finishedRef = useRef(false);

  const pax = status === 'done' ? null : station.pax[idx];
  const task = useMemo(() => (pax ? buildTask(station, pax) : null), [station, pax]);

  useEffect(() => {
    onScore(score);
  }, [score]); // eslint-disable-line

  // Hitung mundur kesabaran penumpang
  useEffect(() => {
    if (status !== 'ask' || !pax) return;
    const iv = setInterval(() => {
      setPatience((p) => {
        if (p <= 1) {
          clearInterval(iv);
          return 0;
        }
        return p - 1;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [status, idx, pax]);

  // Saat kesabaran habis
  useEffect(() => {
    if (patience === 0 && status === 'ask' && pax) {
      sfx.wrong();
      setStatus('angry');
      setCombo(0);
      setMissed((m) => m + 1);
      setTimeout(() => advance(served, missed + 1, wrong, maxCombo), 1500);
    }
  }, [patience, status]); // eslint-disable-line

  const advance = (srv, msd, wrg, mxc) => {
    setHl(null);
    setHint(false);
    if (idx + 1 < station.pax.length) {
      setIdx((i) => i + 1);
      setPatience(station.patience);
      setStatus('ask');
    } else if (!finishedRef.current) {
      finishedRef.current = true;
      setStatus('done');
      onDone({ served: srv, missed: msd, wrong: wrg, maxCombo: mxc });
    }
  };

  const handleSolved = ({ attempts }) => {
    const newCombo = attempts === 0 ? combo + 1 : 1;
    const newMax = Math.max(maxCombo, newCombo);
    const speedBonus = Math.round((patience / station.patience) * 60);
    const pts = Math.max(50, 100 - attempts * 20) + speedBonus + (newCombo - 1) * 15 - (hint ? 15 : 0);

    sfx.coin();
    celebrate(side);
    setScore((s) => s + pts);
    setCombo(newCombo);
    setMaxCombo(newMax);
    setServed((v) => v + 1);
    setStatus('happy');
    setTrainGo(true);
    setTimeout(() => setTrainGo(false), 1300);
    setTimeout(() => advance(served + 1, missed, wrong, newMax), 1500);
  };

  const handleWrong = () => {
    setWrong((w) => w + 1);
    setCombo(0);
  };

  const pct = Math.max(0, Math.round((patience / station.patience) * 100));
  const patColor = pct > 55 ? '#22c55e' : pct > 25 ? '#f59e0b' : '#ef4444';
  const activeR = pax?.type === 'apx' && station.AR ? station.AR : station.R;

  const displayCell = (v, r) => {
    if (station.fmtRow[r] === 'rp' && typeof v === 'number') return rupiah(v);
    if (station.fmtRow[r] === 'pct' && typeof v === 'number') return persen(v);
    return String(v);
  };

  const cellClass = (r, c, v) => {
    if (v === '') return '';
    if (r === station.r0 - 1 || (station.AR && r === station.r1 - 1)) return 'title';
    if (c === station.c0) return 'lbl';
    if (r === station.r0 || (station.AR && r === station.r1)) return 'hdr';
    return '';
  };

  const head = (
    <div className="team-head" style={{ '--team': team.color }}>
      <span>
        {team.emoji} {duel ? team.name : 'Loket Stasiun Nusantara'}
      </span>
      <span className="ker-hud">
        <span className="ker-pill">🧑 {Math.min(idx + 1, station.pax.length)}/{station.pax.length}</span>
        {combo > 1 && <span className="ker-combo">🔥 {combo}x</span>}
        <button
          type="button"
          className={`btn ker-hint ${hint ? 'on' : ''}`}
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
          💡 No. Baris {hint ? '' : '(-15)'}
        </button>
        <span className="score-big">⭐ {score}</span>
      </span>
    </div>
  );

  const track = (
    <div className="ker-platform">
      <div className={`ker-train ${trainGo ? 'depart' : ''}`}>
        <span>🚆</span>
        <span className="ker-car">🚃</span>
        <span className="ker-car">🚃</span>
        {pax?.station && <span className="ker-dest">→ {pax.station}</span>}
      </div>
      <div className="ker-rails" />
    </div>
  );

  const paxCard = pax ? (
    <AnimatePresence mode="wait">
      <motion.div
        key={`${pax.id}-${status}`}
        className={`ker-pax ${status}`}
        initial={{ x: -30, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: 40, opacity: 0 }}
      >
        <div className="ker-av">{status === 'angry' ? '😤' : status === 'happy' ? '😄' : pax.avatar}</div>
        <div className="ker-bubble">
          <div className="ker-q-top">
            <span className={`ker-tag ${pax.type}`}>{pax.type === 'apx' ? '📏 Diskon Jarak (TRUE)' : '🎫 Jadwal Stasiun (FALSE)'}</span>
            <span className="ker-timer" style={{ color: patColor }}>⏱ {patience}d</span>
          </div>
          <div className="ker-q">
            {status === 'happy' ? pax.a : status === 'angry' ? 'Kelamaan ah, keretanya keburu lewat! 💨' : pax.q}
          </div>
          <div className="ker-pat-bar">
            <div style={{ width: `${pct}%`, background: patColor }} />
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  ) : (
    <div className="ker-pax done">
      <div className="ker-av">🏁</div>
      <div className="ker-bubble">
        <div className="ker-q">Semua penumpang di jalur ini sudah selesai!</div>
      </div>
    </div>
  );

  const sheetView = (
    <div className="ker-sheet-wrap">
      <Sheet
        grid={station.grid}
        hl={hl}
        size={duel ? 'sm' : 'md'}
        rowIdx={hint ? { r1: activeR.r1, r2: activeR.r2 } : null}
        display={displayCell}
        cellClass={cellClass}
      />
    </div>
  );

  const builderView = task && (
    <TaskPanel
      task={task}
      grid={station.grid}
      size={duel ? 'sm' : 'md'}
      color={team.color}
      disabled={status !== 'ask'}
      delay={400}
      onHighlight={setHl}
      onWrong={handleWrong}
      onSolved={handleSolved}
    />
  );

  if (duel) {
    return (
      <div className="ker-lane duel" style={{ '--team': team.color }}>
        {head}
        {track}
        {paxCard}
        {sheetView}
        {builderView}
      </div>
    );
  }

  return (
    <div className="ker-lane solo" style={{ '--team': team.color }}>
      {head}
      <div className="ker-solo-body">
        <div className="ker-left">
          {track}
          {sheetView}
          <div className="ker-tip">
            💡 <b>H</b> = <i>Horizontal</i> (mencari ke samping di <b>baris pertama</b> range, lalu turun ke <code>row_index_num</code>).
          </div>
        </div>
        <div className="ker-right">
          {paxCard}
          {builderView}
        </div>
      </div>
    </div>
  );
}
