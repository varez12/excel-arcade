import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import GameFrame from '../../components/GameFrame';
import Sheet from '../../components/Sheet';
import { TEAMS } from '../../data/pools';
import { sfx, celebrate } from '../../lib/sound';
import { getTeacherQuestions, recordRoundMistake } from '../../lib/progress';
import { genQuizDeck, normalizeTeacherQuestions } from './quizGen';
import './quiz.css';

const HOWTO = [
  '10 soal muncul satu per satu lengkap dengan tabel Excel dan rumus atau targetnya.',
  'Kedua tim berlomba menekan tombol BUZZER raksasa di sisi kiri (Tim Merah) atau kanan (Tim Biru).',
  'Tim tercepat yang menekan buzzer wajib memilih 1 dari 4 jawaban sebelum hitungan mundur habis!',
  'Jika salah atau waktu habis, tim lawan mendapat KESEMPATAN CURI POIN (steal)!',
  'Setelah setiap soal, pembahasan lengkap dan sorotan sel di tabel akan ditampilkan.',
];

const OPT_KEYS = ['A', 'B', 'C', 'D'];
const ANSWER_SECS = { mudah: 8, sedang: 7, sulit: 6 };

export default function QuizGame({ meta, onExit }) {
  const [teacherQs, setTeacherQs] = useState(() => normalizeTeacherQuestions({ questions: getTeacherQuestions() }));

  useEffect(() => {
    let alive = true;
    const localQs = normalizeTeacherQuestions({ questions: getTeacherQuestions() });
    fetch('soal.json')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!alive) return;
        const fetched = data ? normalizeTeacherQuestions(data) : [];
        setTeacherQs([...localQs, ...fetched]);
      })
      .catch(() => {
        if (alive) setTeacherQs(localQs);
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <GameFrame
      meta={meta}
      onExit={onExit}
      modes={['duel']}
      howTo={HOWTO}
      diffNotes={{
        mudah: '10 soal dasar · waktu jawab 8d',
        sedang: '+SUMIF, COUNTIFS, pilih rumus & error · 7d',
        sulit: '+SUMIFS, jebakan COUNT & error · 6d',
      }}
    >
      {(cfg) => <Play {...cfg} teacherQs={teacherQs} />}
    </GameFrame>
  );
}

function Play({ diff, teacherQs, finish }) {
  const [deck] = useState(() => genQuizDeck(diff, teacherQs, 10));
  const maxSecs = ANSWER_SECS[diff] || 7;

  const [idx, setIdx] = useState(0);
  const [phase, setPhase] = useState('buzz'); // buzz | answer | reveal
  const [activeTeam, setActiveTeam] = useState(null);
  const [triedTeams, setTriedTeams] = useState([]);
  const [eliminatedOpts, setEliminatedOpts] = useState([]);
  const [chosenOpt, setChosenOpt] = useState(null);
  const [isSteal, setIsSteal] = useState(false);
  const [countdown, setCountdown] = useState(maxSecs);
  const [scores, setScores] = useState([0, 0]);
  const [stats, setStats] = useState(() => [
    { correct: 0, wrong: 0, steals: 0 },
    { correct: 0, wrong: 0, steals: 0 },
  ]);
  const [statusMsg, setStatusMsg] = useState('');

  // Kunci sinkron untuk mencegah bentrok multi-touch buzzer pada frame yang sama
  const buzzLockRef = useRef(false);
  const q = deck[idx];

  // Timer hitungan mundur saat phase === 'answer'
  useEffect(() => {
    if (phase !== 'answer') return undefined;
    const iv = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          clearInterval(iv);
          return 0;
        }
        if (c <= 4) sfx.tick();
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(iv);
  }, [phase, activeTeam]);

  // Saat waktu menjawab habis
  useEffect(() => {
    if (phase === 'answer' && countdown === 0) {
      handleTimeoutOrWrong(null);
    }
  }, [countdown, phase]); // eslint-disable-line

  const handleBuzz = (side, e) => {
    e?.preventDefault?.();
    if (phase !== 'buzz') return;
    if (buzzLockRef.current) return;
    if (triedTeams.includes(side)) return;

    buzzLockRef.current = true;
    sfx.buzz();
    setActiveTeam(side);
    setPhase('answer');
    setCountdown(maxSecs);
    setStatusMsg('');
  };

  const handleTimeoutOrWrong = (optIdx) => {
    const team = activeTeam;
    if (team === null) return;

    sfx.wrong();
    recordRoundMistake('sintaks');
    setScores((prev) => prev.map((s, i) => (i === team ? s - 20 : s)));
    setStats((prev) => prev.map((st, i) => (i === team ? { ...st, wrong: st.wrong + 1 } : st)));

    const nextTried = [...triedTeams, team];
    setTriedTeams(nextTried);
    if (optIdx !== null && optIdx !== undefined) {
      setEliminatedOpts((prev) => [...prev, optIdx]);
    }

    const other = 1 - team;
    if (!nextTried.includes(other)) {
      // Kesempatan curi poin (steal) untuk tim lawan!
      sfx.whistle();
      setActiveTeam(other);
      setIsSteal(true);
      setCountdown(Math.max(5, maxSecs - 1));
      setStatusMsg(
        optIdx === null
          ? `⏰ Waktu ${TEAMS[team].name} habis! Kesempatan CURI POIN untuk ${TEAMS[other].name}!`
          : `❌ Jawaban ${TEAMS[team].name} kurang tepat (-20)! Kesempatan CURI POIN untuk ${TEAMS[other].name}!`
      );
    } else {
      // Kedua tim gagal -> buka jawaban & penjelasan
      setChosenOpt(optIdx);
      setPhase('reveal');
      setStatusMsg('😅 Kedua tim belum berhasil! Perhatikan pembahasannya.');
    }
  };

  const pickOption = (optIdx) => {
    if (phase !== 'answer' || activeTeam === null) return;
    if (eliminatedOpts.includes(optIdx)) return;

    if (optIdx === q.answerIndex) {
      const team = activeTeam;
      const speedBonus = countdown * 10;
      const stealBonus = isSteal ? 40 : 0;
      const pts = 100 + speedBonus + stealBonus;

      sfx.correct();
      celebrate(team);
      setScores((prev) => prev.map((s, i) => (i === team ? s + pts : s)));
      setStats((prev) =>
        prev.map((st, i) =>
          i === team ? { ...st, correct: st.correct + 1, steals: st.steals + (isSteal ? 1 : 0) } : st
        )
      );
      setChosenOpt(optIdx);
      setPhase('reveal');
      setStatusMsg(
        `✅ ${TEAMS[team].name} BENAR! +${pts} poin${isSteal ? ' (Curi Poin!)' : ''}`
      );
    } else {
      handleTimeoutOrWrong(optIdx);
    }
  };

  const nextQuestion = () => {
    sfx.click();
    if (idx + 1 < deck.length) {
      buzzLockRef.current = false;
      setIdx((i) => i + 1);
      setPhase('buzz');
      setActiveTeam(null);
      setTriedTeams([]);
      setEliminatedOpts([]);
      setChosenOpt(null);
      setIsSteal(false);
      setCountdown(maxSecs);
      setStatusMsg('');
    } else {
      const s0 = scores[0];
      const s1 = scores[1];
      const winner = s0 === s1 ? null : s0 > s1 ? 0 : 1;
      const teacherUsed = deck.filter((x) => x.source === 'guru').length;

      finish({
        title: winner === null ? 'Quiz Battle Berakhir Seri! 🤝' : `${TEAMS[winner].name} Juara Quiz Battle! 🏆`,
        winner,
        teams: TEAMS.map((t, j) => ({
          name: t.name,
          color: t.color,
          score: scores[j],
          detail: `${stats[j].correct} benar · ${stats[j].steals} curi poin · ${stats[j].wrong} salah`,
        })),
        lines: [
          `Total soal dijawab: ${deck.length} soal (${diff})`,
          teacherUsed > 0 ? `Termasuk ${teacherUsed} soal tambahan guru dari soal.json` : 'Semua soal digenerate acak otomatis',
        ],
      });
    }
  };

  const renderBuzzer = (side) => {
    const t = TEAMS[side];
    const isActive = phase === 'answer' && activeTeam === side;
    const isTried = triedTeams.includes(side);
    const isReady = phase === 'buzz' && !isTried;

    return (
      <button
        type="button"
        className={`quiz-buzzer ${isReady ? 'ready' : ''} ${isActive ? 'active' : ''} ${isTried ? 'tried' : ''}`}
        style={{ '--team': t.color }}
        disabled={!isReady}
        onPointerDown={(e) => handleBuzz(side, e)}
      >
        <div className="quiz-buz-emoji">{t.emoji}</div>
        <div className="quiz-buz-team">{t.name}</div>
        <div className="quiz-buz-score">{scores[side]}</div>
        {isActive ? (
          <>
            <div className="quiz-buz-timer">{countdown}d</div>
            <div className="quiz-buz-btn-cap">{isSteal ? '⚡ CURI POIN!' : '🎤 JAWAB!'}</div>
          </>
        ) : isReady ? (
          <div className="quiz-buz-btn-cap">🔔 BUZZER!</div>
        ) : (
          <div className="muted" style={{ fontWeight: 800 }}>
            {isTried ? '❌ Sudah coba' : phase === 'reveal' ? '📖 Pembahasan' : '⏳ Menunggu'}
          </div>
        )}
      </button>
    );
  };

  return (
    <div className="quiz">
      {renderBuzzer(0)}

      <div className="quiz-center">
        <div className="quiz-top">
          <span className="quiz-qnum">
            Soal {idx + 1}/{deck.length}
          </span>
          <div className="quiz-dots">
            {deck.map((item, i) => (
              <span key={item.id} className={`quiz-dot ${i < idx ? 'done' : i === idx ? 'cur' : ''}`} />
            ))}
          </div>
          <span className={`quiz-kind ${q.source === 'guru' ? 'guru' : ''}`}>{q.kindLabel}</span>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={q.id}
            className="quiz-qcard"
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
          >
            <div className="quiz-qtext">{q.question}</div>
            {q.formula && <code className="quiz-formula">{q.formula}</code>}
          </motion.div>
        </AnimatePresence>

        {q.grid && (
          <div className="quiz-sheet-wrap">
            <Sheet
              grid={q.grid}
              hl={phase === 'reveal' ? q.highlight : null}
              size="lg"
              display={q.display}
              cellClass={q.cellClass}
            />
          </div>
        )}

        {phase === 'buzz' && (
          <div className="quiz-banner buzz">
            🔔 Baca soal & tabelnya — tim tercepat tekan BUZZER di kiri atau kanan!
          </div>
        )}
        {phase === 'answer' && (
          <div
            className={`quiz-banner ${isSteal ? 'steal' : 'answer'}`}
            style={{ '--team': TEAMS[activeTeam]?.color }}
          >
            {statusMsg || `${TEAMS[activeTeam]?.emoji} ${TEAMS[activeTeam]?.name} silakan pilih jawaban! (⏱ ${countdown} detik)`}
          </div>
        )}

        <div className="quiz-options">
          {q.options.map((opt, i) => {
            const isElim = eliminatedOpts.includes(i);
            const isCorrect = phase === 'reveal' && i === q.answerIndex;
            const isWrongChosen = phase === 'reveal' && chosenOpt === i && i !== q.answerIndex;
            const canPick = phase === 'answer' && !isElim;

            return (
              <button
                key={i}
                type="button"
                className={`quiz-opt ${!canPick && phase !== 'reveal' ? 'locked' : ''} ${isElim ? 'eliminated' : ''} ${isCorrect ? 'correct' : ''} ${isWrongChosen ? 'wrong' : ''}`}
                disabled={!canPick}
                onPointerDown={(e) => {
                  e.preventDefault();
                  pickOption(i);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    pickOption(i);
                  }
                }}
              >
                <span className="quiz-opt-key">{OPT_KEYS[i]}</span>
                <span className="quiz-opt-val">{opt}</span>
              </button>
            );
          })}
        </div>

        {phase === 'reveal' && (
          <motion.div
            className="quiz-reveal"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="quiz-rev-text">
              <div className="quiz-rev-title">{statusMsg}</div>
              <div className="quiz-rev-msg">💡 {q.explanation}</div>
            </div>
            <button type="button" className="btn start quiz-next-btn" onClick={nextQuestion}>
              {idx + 1 < deck.length ? 'Soal Berikutnya ➡' : '🏆 Hasil Akhir'}
            </button>
          </motion.div>
        )}
      </div>

      {renderBuzzer(1)}
    </div>
  );
}
