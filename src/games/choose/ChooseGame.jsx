import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import GameFrame from '../../components/GameFrame';
import Sheet from '../../components/Sheet';
import { SOLO, TEAMS } from '../../data/pools';
import { randInt } from '../../lib/random';
import { celebrate, sfx } from '../../lib/sound';
import { recordRoundMistake } from '../../lib/progress';
import { explainChooseAnswer, genChooseRounds } from './chooseGen';
import './choose.css';

const HOWTO = [
  'Putar roda dengan mengetuk tombol PUTAR atau mengusap roda langsung di layar!',
  'Roda akan berhenti di sebuah index_num (atau nilai target pada mode lanjutan).',
  'Baca rumus =CHOOSE(index_num, nilai1, nilai2, ...) lalu ketuk jawaban yang benar sebelum waktu habis!',
  'Pada tingkat Sulit, perhatikan index_num berupa hitungan atau =MATCH(...) di tabel bantu.',
];

const rad = (deg) => (deg * Math.PI) / 180;

export default function ChooseGame({ meta, onExit }) {
  return (
    <GameFrame
      meta={meta}
      onExit={onExit}
      modes={['solo', 'turns']}
      howTo={HOWTO}
      diffNotes={{
        mudah: '10 ronde · 4–5 pilihan dasar',
        sedang: '5–6 pilihan + soal terbalik',
        sulit: 'Terbalik + CHOOSE(MATCH/hitung)',
      }}
    >
      {(cfg) => <Play {...cfg} />}
    </GameFrame>
  );
}

function Play({ mode, diff, finish }) {
  const isTurns = mode === 'turns';
  const teams = isTurns ? TEAMS : [SOLO];
  const rounds = useMemo(() => genChooseRounds(diff), [diff]);

  const [rIdx, setRIdx] = useState(0);
  const [phase, setPhase] = useState('ready'); // ready | spinning | answer | reveal
  const [scores, setScores] = useState(() => teams.map(() => 0));
  const [hits, setHits] = useState(() => teams.map(() => 0));
  const [rot, setRot] = useState(0);
  const [tickPulse, setTickPulse] = useState(false);
  const [timeLeft, setTimeLeft] = useState(rounds[0].countdownSec);
  const [reveal, setReveal] = useState(null); // { ok, picked, timeout, pts, msg }

  const rotRef = useRef(0);
  const rafRef = useRef(null);
  const nextTimerRef = useRef(null);
  const dragRef = useRef(null);
  const svgRef = useRef(null);
  const lastSegRef = useRef(-1);
  const finishedRef = useRef(false);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(rafRef.current);
      clearTimeout(nextTimerRef.current);
    };
  }, []);

  const cur = rounds[rIdx];
  const turn = isTurns ? rIdx % 2 : 0;
  const activeTeam = teams[turn];
  const segAngle = 360 / cur.n;

  // Countdown while in 'answer' phase
  useEffect(() => {
    if (phase !== 'answer') return;
    const id = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(id);
          return 0;
        }
        if (t <= 4) sfx.tick();
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase === 'answer' && timeLeft === 0) {
      finishRound(null, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, timeLeft]);

  const finishGame = (finalScores, finalHits) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (!isTurns) {
      finish({
        title: finalHits[0] >= 7 ? 'Master Roda CHOOSE! 🎡' : 'Putaran Selesai! 🎪',
        winner: 0,
        teams: [
          {
            name: SOLO.name,
            color: SOLO.color,
            score: finalScores[0],
            detail: `${finalHits[0]}/${rounds.length} jawaban tepat`,
          },
        ],
        lines: [
          `Total ronde: ${rounds.length} putaran`,
          `Tingkat kesulitan: ${diff.toUpperCase()}`,
          `CHOOSE memilih argumen ke-index_num (dimulai dari 1).`,
        ],
      });
    } else {
      const s0 = finalScores[0];
      const s1 = finalScores[1];
      const winner = s0 === s1 ? null : s0 > s1 ? 0 : 1;
      finish({
        title: winner === null ? 'Skor Seri! 🤝' : `${teams[winner].name} Juara Roda CHOOSE! 🏆`,
        winner,
        teams: teams.map((t, i) => ({
          name: t.name,
          color: t.color,
          score: finalScores[i],
          detail: `${finalHits[i]} jawaban tepat`,
        })),
        lines: [
          `Total ${rounds.length} ronde (${rounds.length / 2} giliran per tim)`,
          `Tingkat kesulitan: ${diff.toUpperCase()}`,
        ],
      });
    }
  };

  const finishRound = (picked, isTimeout = false) => {
    if (phase !== 'answer' || finishedRef.current) return;
    const ok = !isTimeout && picked === cur.expected;
    const msg = explainChooseAnswer(cur, picked);

    const nextScores = [...scores];
    const nextHits = [...hits];
    let pts = 0;

    if (ok) {
      pts = 100 + timeLeft * 10;
      nextScores[turn] += pts;
      nextHits[turn] += 1;
      sfx.correct();
      celebrate(isTurns ? turn : undefined);
    } else {
      sfx.wrong();
      recordRoundMistake('indeks');
    }

    setScores(nextScores);
    setHits(nextHits);
    setPhase('reveal');
    setReveal({ ok, picked, timeout: isTimeout, pts, msg });

    nextTimerRef.current = setTimeout(() => {
      if (rIdx + 1 >= rounds.length) {
        finishGame(nextScores, nextHits);
      } else {
        const nextRound = rounds[rIdx + 1];
        setReveal(null);
        setTimeLeft(nextRound.countdownSec);
        setPhase('ready');
        setRIdx((i) => i + 1);
      }
    }, ok ? 1600 : 2300);
  };

  const startSpin = (dir = 1) => {
    if (phase !== 'ready') return;
    setPhase('spinning');
    sfx.pop();

    const startRot = rotRef.current;
    const jitter = (Math.random() - 0.5) * 0.44 * segAngle;
    const desiredMod = (((-((cur.segIdx + 0.5) * segAngle + jitter)) % 360) + 360) % 360;
    const curMod = ((startRot % 360) + 360) % 360;
    const extraTurns = randInt(4, 6) * 360;

    let targetRot;
    if (dir >= 0) {
      const deltaMod = (desiredMod - curMod + 360) % 360;
      targetRot = startRot + extraTurns + deltaMod;
    } else {
      const deltaMod = (curMod - desiredMod + 360) % 360;
      targetRot = startRot - extraTurns - deltaMod;
    }

    const dur = 2400;
    const t0 = performance.now();
    lastSegRef.current = Math.floor((((-startRot % 360) + 360) % 360) / segAngle) % cur.n;

    const frame = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 4);
      const current = startRot + (targetRot - startRot) * ease;
      rotRef.current = current;
      setRot(current);

      const segNow = Math.floor((((-current % 360) + 360) % 360) / segAngle) % cur.n;
      if (segNow !== lastSegRef.current) {
        lastSegRef.current = segNow;
        sfx.tick();
        setTickPulse(true);
        setTimeout(() => setTickPulse(false), 60);
      }

      if (p < 1) {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        rotRef.current = targetRot;
        setRot(targetRot);
        setTimeLeft(cur.countdownSec);
        setPhase('answer');
        sfx.whistle();
      }
    };
    rafRef.current = requestAnimationFrame(frame);
  };

  // Touch swipe on wheel SVG
  const getAngleDeg = (e) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) return 0;
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    return (Math.atan2(e.clientY - cy, e.clientX - cx) * 180) / Math.PI;
  };

  const onWheelDown = (e) => {
    if (phase !== 'ready') return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const ang = getAngleDeg(e);
    dragRef.current = { pid: e.pointerId, lastAng: ang, totalMoved: 0, lastDelta: 1 };
  };

  const onWheelMove = (e) => {
    const d = dragRef.current;
    if (!d || d.pid !== e.pointerId || phase !== 'ready') return;
    const ang = getAngleDeg(e);
    let diffDeg = ang - d.lastAng;
    if (diffDeg > 180) diffDeg -= 360;
    if (diffDeg < -180) diffDeg += 360;
    d.lastAng = ang;
    d.totalMoved += Math.abs(diffDeg);
    if (Math.abs(diffDeg) > 0.3) d.lastDelta = diffDeg;
    rotRef.current += diffDeg;
    setRot(rotRef.current);
  };

  const onWheelUp = (e) => {
    const d = dragRef.current;
    if (!d || d.pid !== e.pointerId) return;
    dragRef.current = null;
    if (phase === 'ready') {
      startSpin(d.totalMoved >= 6 ? d.lastDelta : 1);
    }
  };

  const showFormula = phase === 'answer' || phase === 'reveal';
  const R = 186;
  const cdPct = (timeLeft / cur.countdownSec) * 100;

  return (
    <div className="ch-wrap" style={{ '--team': activeTeam.color }}>
      <div className="ch-left">
        <div className="ch-hud">
          <div className="ch-turn-tag">
            {activeTeam.emoji} {isTurns ? `Giliran ${activeTeam.name}` : 'Roda CHOOSE'} · {rIdx + 1}/{rounds.length}
          </div>
          <div className="ch-scores">
            {teams.map((t, i) => (
              <div key={i} className={`ch-score-pill ${turn === i ? 'active' : ''}`} style={{ '--c': t.color }}>
                {t.emoji}
                <b>{scores[i]}</b>
              </div>
            ))}
          </div>
        </div>

        <div className="ch-wheel-stage">
          <div className={`ch-pointer ${tickPulse ? 'tick' : ''}`} />
          <svg
            ref={svgRef}
            className="ch-wheel-svg"
            viewBox="-210 -210 420 420"
            onPointerDown={onWheelDown}
            onPointerMove={onWheelMove}
            onPointerUp={onWheelUp}
            onPointerCancel={() => {
              dragRef.current = null;
            }}
          >
            <circle cx="0" cy="0" r="198" fill="#0f172a" stroke="#fbbf24" strokeWidth="6" />
            <g transform={`rotate(${rot})`}>
              {cur.wheelSegments.map((seg, i) => {
                const a1 = -90 + i * segAngle;
                const a2 = -90 + (i + 1) * segAngle;
                const mid = -90 + (i + 0.5) * segAngle;
                const x1 = R * Math.cos(rad(a1));
                const y1 = R * Math.sin(rad(a1));
                const x2 = R * Math.cos(rad(a2));
                const y2 = R * Math.sin(rad(a2));
                const d = `M 0 0 L ${x1} ${y1} A ${R} ${R} 0 0 1 ${x2} ${y2} Z`;
                const rText = seg.label.length > 8 ? 130 : seg.label.length > 5 ? 122 : 120;
                const tx = rText * Math.cos(rad(mid));
                const ty = rText * Math.sin(rad(mid));
                const isLanded = showFormula && i === cur.segIdx;
                const fs =
                  seg.label.length <= 2
                    ? 42
                    : seg.label.length <= 5
                    ? 24
                    : seg.label.length <= 8
                    ? 17
                    : seg.label.length <= 11
                    ? 13.5
                    : 11.5;

                return (
                  <g key={i}>
                    <path
                      d={d}
                      fill={seg.color}
                      stroke={isLanded ? '#fde047' : '#ffffff'}
                      strokeWidth={isLanded ? 5 : 2.5}
                      opacity={showFormula && !isLanded ? 0.62 : 1}
                    />
                    <text
                      x={tx}
                      y={ty}
                      fontSize={fs}
                      className="ch-seg-text"
                      transform={`rotate(${mid + 90} ${tx} ${ty})`}
                    >
                      {seg.label}
                    </text>
                  </g>
                );
              })}
              {/* Outer rim pegs */}
              {cur.wheelSegments.map((_, i) => {
                const a = -90 + i * segAngle;
                return (
                  <circle
                    key={i}
                    cx={193 * Math.cos(rad(a))}
                    cy={193 * Math.sin(rad(a))}
                    r="4.5"
                    fill="#fef08a"
                  />
                );
              })}
            </g>
            {/* Center hub */}
            <circle cx="0" cy="0" r="34" fill="#1e293b" stroke="#fbbf24" strokeWidth="5" />
            <text x="0" y="2" textAnchor="middle" dominantBaseline="central" fontSize="24">
              🎡
            </text>
          </svg>
        </div>

        {phase === 'ready' ? (
          <button
            type="button"
            className="btn ch-spin-btn"
            onPointerDown={(e) => {
              e.preventDefault();
              startSpin(1);
            }}
          >
            🎡 PUTAR RODA!
          </button>
        ) : (
          <div className="ch-swipe-tip">
            {phase === 'spinning'
              ? '⏳ Roda sedang berputar…'
              : phase === 'answer'
              ? '⚡ Cepat pilih jawaban sebelum waktu habis!'
              : '✨ Bersiap ronde berikutnya…'}
          </div>
        )}
      </div>

      <div className="ch-right">
        <div className={`ch-countdown-card ${phase === 'answer' && timeLeft <= 3 ? 'urgent' : ''}`}>
          <span className="ch-cd-num">⏱️ {phase === 'ready' || phase === 'spinning' ? `${cur.countdownSec}d` : `${timeLeft}d`}</span>
          <div className="ch-cd-bar">
            <div style={{ width: `${phase === 'ready' || phase === 'spinning' ? 100 : cdPct}%` }} />
          </div>
        </div>

        {showFormula ? (
          <>
            <motion.div
              key={cur.id}
              className="ch-formula-card"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div className="ch-formula-head">
                <span>
                  {cur.variant === 'reverse'
                    ? '🔄 Soal Terbalik (Cari index_num)'
                    : cur.variant === 'nested-match'
                    ? '🧩 CHOOSE + MATCH'
                    : cur.variant === 'nested-math'
                    ? '🧮 CHOOSE + Hitung'
                    : '🎯 Rumus CHOOSE'}
                </span>
                <span>Ronde {cur.roundNo}</span>
              </div>

              <div className="ch-formula-line">
                <span>=CHOOSE(</span>
                <span className="ch-idx-chip">{cur.displayParts.indexText}</span>
                {cur.displayParts.options.map((opt, idx) => (
                  <Fragment key={idx}>
                    <span>, </span>
                    <span className={phase === 'reveal' && idx + 1 === cur.k ? 'ch-arg-target' : 'ch-arg-item'}>
                      &quot;{opt}&quot;
                    </span>
                  </Fragment>
                ))}
                <span>)</span>
              </div>

              {cur.variant === 'reverse' && (
                <div className="ch-target-badge">🎯 Target Hasil: &quot;{cur.displayParts.targetValue}&quot;</div>
              )}

              <div className="ch-prompt">{cur.promptText}</div>
            </motion.div>

            {cur.helperSheet && (
              <div className="ch-helper-wrap">
                <Sheet
                  grid={cur.helperSheet.grid}
                  size="sm"
                  hl={
                    phase === 'reveal'
                      ? { R: cur.helperSheet.R, cell: cur.helperSheet.foundCell, kind: 'ok' }
                      : { R: cur.helperSheet.R }
                  }
                  rowIdx={phase === 'reveal' ? { r1: cur.helperSheet.R.r1, r2: cur.helperSheet.R.r2 } : null}
                  cellClass={(r, c, v) => {
                    if (r === 0 && c === 0 && v !== '') return 'title';
                    if (r === cur.helperSheet.headerPos.r && c === cur.helperSheet.headerPos.c) return 'hdr';
                    return '';
                  }}
                />
                <div className="ch-helper-note">
                  📋 Tabel bantu MATCH: cari posisi <b>&quot;{cur.targetLookup}&quot;</b> di <b>{cur.helperSheet.rgStr}</b>.
                </div>
              </div>
            )}

            <div className="ch-options">
              {cur.choices.map((ch) => {
                const isCorrectOpt = reveal && ch === cur.expected;
                const isWrongOpt = reveal && !reveal.ok && ch === reveal.picked;
                const isDim = reveal && !isCorrectOpt && !isWrongOpt;

                return (
                  <motion.button
                    key={ch}
                    type="button"
                    className={`ch-opt-btn ${isCorrectOpt ? 'correct' : ''} ${isWrongOpt ? 'wrong' : ''} ${
                      isDim ? 'dim' : ''
                    }`}
                    disabled={phase !== 'answer'}
                    whileTap={phase === 'answer' ? { scale: 0.94 } : undefined}
                    onPointerDown={(e) => {
                      e.preventDefault();
                      if (phase === 'answer') finishRound(ch, false);
                    }}
                  >
                    {cur.variant === 'reverse' ? `index_num = ${ch}` : ch}
                  </motion.button>
                );
              })}
            </div>
          </>
        ) : (
          <div className="ch-waiting-box">
            <div>
              <div style={{ fontSize: '3.4rem', marginBottom: '0.5rem' }}>🎡</div>
              {phase === 'ready'
                ? 'Usap roda atau tekan PUTAR RODA untuk memulai ronde ini!'
                : 'Lihat roda… kira-kira berhenti di mana ya?'}
            </div>
          </div>
        )}

        <div className={`ch-fb ${reveal ? (reveal.ok ? 'ok' : 'err') : ''}`}>
          {reveal ? (
            <>
              <div className="ch-fb-title">
                {reveal.ok
                  ? `✅ Benar! Jawaban: ${cur.expected} (+${reveal.pts})`
                  : reveal.timeout
                  ? `⏰ Waktu Habis! Jawaban: ${cur.expected}`
                  : `❌ Kurang tepat! Jawaban: ${cur.expected}`}
              </div>
              <div className="ch-fb-msg">
                <code>{cur.formula}</code> → <b>{cur.expected}</b>. {reveal.msg}
              </div>
            </>
          ) : (
            <>
              <div className="ch-fb-title">💡 Ingat cara kerja CHOOSE!</div>
              <div className="ch-fb-msg">
                CHOOSE(index_num, pilihan1, pilihan2, …) mengambil pilihan sesuai nomor urut index_num (mulai dari 1).
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
