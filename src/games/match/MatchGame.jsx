import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import GameFrame from '../../components/GameFrame';
import Sheet from '../../components/Sheet';
import { SOLO, TEAMS } from '../../data/pools';
import { celebrate, sfx } from '../../lib/sound';
import { recordRoundMistake } from '../../lib/progress';
import { explainMatchAnswer, genMatchQuestion } from './matchGen';
import './match.css';

const GAME_SECONDS = 60;

const HOWTO = [
  'Perhatikan rumus =MATCH(lookup_value, lookup_array, match_type) dan range bertanda garis hijau putus-putus di tabel.',
  'Ingat! MATCH menghitung POSISI dari awal range (= 1), BUKAN nomor baris/kolom Excel!',
  'Ketuk gelembung angka yang benar secepat mungkin untuk mengumpulkan combo multiplier.',
  'Pada tingkat Sulit, match_type 1 mencari nilai terbesar ≤ target (urut naik), dan -1 mencari terkecil ≥ target (urut turun).',
];

export default function MatchGame({ meta, onExit }) {
  return (
    <GameFrame
      meta={meta}
      onExit={onExit}
      modes={['solo', 'duel']}
      howTo={HOWTO}
      diffNotes={{
        mudah: 'Exact (0) · vertikal pendek',
        sedang: 'Lebih panjang · vertikal & mendatar',
        sulit: 'Exact (0) + perkiraan (1 & -1)',
      }}
    >
      {(cfg) => <Play {...cfg} />}
    </GameFrame>
  );
}

function Play({ mode, diff, finish }) {
  const isDuel = mode === 'duel';
  const teams = isDuel ? TEAMS : [SOLO];
  const [timeLeft, setTimeLeft] = useState(GAME_SECONDS);
  const [ended, setEnded] = useState(false);

  const statsRef = useRef(teams.map(() => ({ score: 0, correct: 0, total: 0, maxCombo: 0 })));
  const finishedRef = useRef(false);

  useEffect(() => {
    const id = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(id);
          return 0;
        }
        if (t <= 6) sfx.tick();
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (timeLeft > 0 || finishedRef.current) return;
    finishedRef.current = true;
    setEnded(true);
    sfx.buzz();

    const timer = setTimeout(() => {
      const st = statsRef.current;
      if (!isDuel) {
        const s = st[0];
        finish({
          title: 'Waktu Habis! 🎯',
          winner: 0,
          teams: [
            {
              name: SOLO.name,
              color: SOLO.color,
              score: s.score,
              detail: `${s.correct}/${s.total} tepat · Combo maks ${s.maxCombo}x`,
            },
          ],
          lines: [
            `Tingkat kesulitan: ${diff.toUpperCase()}`,
            `Akurasi tembakan: ${s.total > 0 ? Math.round((s.correct / s.total) * 100) : 0}%`,
            `Kunci MATCH: hitung posisi mulai 1 dari awal range, bukan nomor baris!`,
          ],
        });
      } else {
        const s0 = st[0].score;
        const s1 = st[1].score;
        const winner = s0 === s1 ? null : s0 > s1 ? 0 : 1;
        finish({
          title: winner === null ? 'Duel Seri! 🤝' : `${teams[winner].name} Menang! 🎯`,
          winner,
          teams: teams.map((t, i) => ({
            name: t.name,
            color: t.color,
            score: st[i].score,
            detail: `${st[i].correct}/${st[i].total} tepat · Combo ${st[i].maxCombo}x`,
          })),
          lines: [
            `Durasi duel: ${GAME_SECONDS} detik`,
            `Tingkat kesulitan: ${diff.toUpperCase()}`,
          ],
        });
      }
    }, 1100);
    return () => clearTimeout(timer);
  }, [timeLeft, isDuel, diff, finish, teams]);

  const pct = (timeLeft / GAME_SECONDS) * 100;

  return (
    <div className="mh-wrap">
      <div className="mh-top">
        <div className={`mh-timer ${timeLeft <= 10 && timeLeft > 0 ? 'urgent' : ''}`}>
          <span className="mh-time-num">⏱️ {timeLeft}d</span>
          <div className="mh-bar">
            <div style={{ width: `${pct}%` }} />
          </div>
        </div>
      </div>

      <div className="mh-main">
        {isDuel ? (
          <div className="mh-duel-grid">
            {teams.map((t, i) => (
              <MatchBoard
                key={i}
                team={t}
                side={i}
                duel
                diff={diff}
                ended={ended}
                onStats={(s) => {
                  statsRef.current[i] = s;
                }}
              />
            ))}
          </div>
        ) : (
          <MatchBoard
            team={teams[0]}
            duel={false}
            diff={diff}
            ended={ended}
            onStats={(s) => {
              statsRef.current[0] = s;
            }}
          />
        )}
      </div>
    </div>
  );
}

function MatchBoard({ team, side, duel, diff, ended, onStats }) {
  const bubbleCount = duel ? 6 : 8;
  const [q, setQ] = useState(() => genMatchQuestion(diff, bubbleCount));
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [reveal, setReveal] = useState(null); // { ok, tappedVal, msg }
  const timerRef = useRef(null);

  const onStatsRef = useRef(onStats);
  onStatsRef.current = onStats;

  useEffect(() => {
    onStatsRef.current({ score, correct: correctCount, total: totalCount, maxCombo });
  }, [score, correctCount, totalCount, maxCombo]);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const mult = Math.min(4, 1 + Math.floor(combo / 2));

  const handleTap = (val) => {
    if (ended || reveal) return;
    const ok = val === q.correctPos;
    const nextTotal = totalCount + 1;
    setTotalCount(nextTotal);

    if (ok) {
      const nextCombo = combo + 1;
      const nextMult = Math.min(4, 1 + Math.floor(combo / 2));
      const pts = 100 * nextMult;
      setScore((s) => s + pts);
      setCombo(nextCombo);
      setMaxCombo((m) => Math.max(m, nextCombo));
      setCorrectCount((c) => c + 1);
      sfx.correct();
      if (nextCombo >= 3 && nextCombo % 3 === 0) celebrate(side);
      setReveal({ ok: true, tappedVal: val, pts, msg: explainMatchAnswer(q, val) });
    } else {
      setScore((s) => Math.max(0, s - 25));
      setCombo(0);
      sfx.wrong();
      recordRoundMistake('indeks');
      setReveal({ ok: false, tappedVal: val, pts: -25, msg: explainMatchAnswer(q, val) });
    }

    timerRef.current = setTimeout(() => {
      setReveal(null);
      setQ(genMatchQuestion(diff, bubbleCount));
    }, ok ? 950 : 1650);
  };

  const hl = useMemo(() => {
    if (!reveal) return { R: q.R };
    return {
      R: q.R,
      cell: q.foundCell,
      kind: 'ok',
    };
  }, [q, reveal]);

  const matchBadge =
    q.matchType === 0 ? '0 = Persis' : q.matchType === 1 ? '1 = Terbesar ≤' : '-1 = Terkecil ≥';

  const head = (
    <div className="team-head mh-head-row" style={{ '--team': team.color }}>
      <span>
        {team.emoji} {team.name}
      </span>
      <span className="mh-stats">
        {combo >= 2 && <span className="mh-combo">🔥 x{mult}</span>}
        <span className="score-big">⭐ {score}</span>
      </span>
    </div>
  );

  const formulaBar = (
    <div className="mh-formula-box">
      <span className="fx mh-fx">fx</span>
      <code className="mh-formula-code">{q.formula}</code>
      <span className="mh-hint-pill">{matchBadge}</span>
    </div>
  );

  const sheetEl = (
    <div className="mh-sheet-wrap">
      <Sheet
        grid={q.grid}
        hl={hl}
        size={duel ? 'sm' : 'lg'}
        rowIdx={reveal && !q.horizontal ? { r1: q.R.r1, r2: q.R.r2 } : null}
        colIdx={reveal && q.horizontal ? { c1: q.R.c1, c2: q.R.c2 } : null}
        cellClass={(r, c, v) => {
          if (r === 0 && c === 0 && v !== '') return 'title';
          if (r === q.headerPos.r && c === q.headerPos.c) return 'hdr';
          return '';
        }}
      />
    </div>
  );

  const arena = (
    <div className="mh-arena">
      {q.bubbles.map((b) => {
        const isCorrectBubble = reveal && b.value === q.correctPos;
        const isWrongTapped = reveal && !reveal.ok && b.value === reveal.tappedVal;
        return (
          <motion.button
            key={b.id}
            type="button"
            className={`mh-bubble ${reveal ? 'is-locked' : ''} ${isCorrectBubble ? 'is-correct' : ''} ${
              isWrongTapped ? 'is-wrong' : ''
            }`}
            style={{
              background: `radial-gradient(circle at 35% 30%, ${b.c1}, ${b.c2})`,
            }}
            animate={
              reveal
                ? { x: 0, y: 0 }
                : {
                    x: [0, b.dx, -b.dx * 0.8, 0],
                    y: [0, -b.dy, b.dy * 0.8, 0],
                  }
            }
            transition={{
              duration: b.dur,
              delay: b.delay,
              repeat: reveal ? 0 : Infinity,
              ease: 'easeInOut',
            }}
            onPointerDown={(e) => {
              e.preventDefault();
              handleTap(b.value);
            }}
          >
            {b.value}
          </motion.button>
        );
      })}
    </div>
  );

  const feedbackBox = (
    <div className={`mh-fb ${reveal ? (reveal.ok ? 'ok' : 'err') : ''}`}>
      {reveal ? (
        <>
          <div className="mh-fb-title">
            {reveal.ok ? `✅ Benar! Posisi ${q.correctPos} (+${reveal.pts})` : `❌ Salah! Jawaban: ${q.correctPos}`}
          </div>
          <div className="mh-fb-msg">
            <code>{q.formula}</code> → <b>{q.correctPos}</b>. {reveal.msg}
          </div>
        </>
      ) : (
        <>
          <div className="mh-fb-title">🎯 Ketuk posisi hasil MATCH!</div>
          <div className="mh-fb-msg">
            Cari {typeof q.lv === 'string' ? `"${q.lv}"` : q.lv} di range <b>{q.rgStr}</b> ({q.n} data).
          </div>
        </>
      )}
    </div>
  );

  if (duel) {
    return (
      <div className="mh-board duel" style={{ '--team': team.color }}>
        {head}
        {formulaBar}
        {sheetEl}
        {arena}
        {feedbackBox}
      </div>
    );
  }

  return (
    <div className="mh-board solo" style={{ '--team': team.color }}>
      {head}
      <div className="mh-left-col">
        {formulaBar}
        {sheetEl}
      </div>
      <div className="mh-right-col">
        {arena}
        {feedbackBox}
      </div>
    </div>
  );
}
