import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Music,
  Volume2,
  VolumeX,
  Maximize2,
  Play,
  BookOpen,
  Users,
  User,
  Repeat,
  SlidersHorizontal,
  Sparkles,
  Trophy,
  RotateCcw,
  Home as HomeIcon,
  Settings,
  Keyboard,
  Blocks,
} from 'lucide-react';
import GameIcon from './GameIcon';
import { isMuted, setMuted, isBgmOn, setBgmOn, sfx, bigCelebrate } from '../lib/sound';
import { usePrefs } from '../lib/prefs';
import { finishRoundSession, startRoundSession } from '../lib/progress';

export function toggleFullscreen() {
  if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
  else document.exitFullscreen?.();
}

export function TopBar({ title, gameId, emoji, onBack, onHome, children }) {
  const [m, setM] = useState(isMuted());
  const [bgm, setBgm] = useState(isBgmOn());
  return (
    <div className="topbar">
      <button
        type="button"
        className="btn icon"
        onClick={() => {
          sfx.click();
          onBack();
        }}
        title="Kembali"
        aria-label="Kembali"
      >
        <ArrowLeft size={20} strokeWidth={2.4} />
      </button>
      {onHome && (
        <button
          type="button"
          className="btn icon"
          onClick={() => {
            sfx.click();
            onHome();
          }}
          title="Menu Utama (Home)"
          aria-label="Home"
        >
          <HomeIcon size={19} strokeWidth={2.2} />
        </button>
      )}
      <div className="tb-title">
        {gameId ? (
          <span className="tb-icon-badge">
            <GameIcon id={gameId} variant="line" size={20} strokeWidth={2.3} />
          </span>
        ) : (
          <span className="tb-emoji">{emoji}</span>
        )}
        <span>{title}</span>
      </div>
      <div className="tb-mid">{children}</div>
      <button
        className={`btn icon ${bgm ? 'is-on-violet' : ''}`}
        onClick={() => {
          const next = !bgm;
          setBgmOn(next);
          setBgm(next);
          sfx.click();
        }}
        title={bgm ? 'Matikan Musik Latar' : 'Nyalakan Musik Latar'}
      >
        <Music size={19} strokeWidth={2.2} />
      </button>
      <button
        className={`btn icon ${!m ? 'is-on-emerald' : ''}`}
        onClick={() => {
          setMuted(!m);
          setM(!m);
        }}
        title={m ? 'Nyalakan Efek Suara' : 'Bisukan Efek Suara'}
      >
        {m ? <VolumeX size={19} strokeWidth={2.2} /> : <Volume2 size={19} strokeWidth={2.2} />}
      </button>
      <button
        className="btn icon"
        onClick={() => {
          sfx.click();
          toggleFullscreen();
        }}
        title="Layar penuh"
      >
        <Maximize2 size={19} strokeWidth={2.2} />
      </button>
    </div>
  );
}

const DIFFS = [
  { id: 'mudah', label: 'Mudah', tag: 'Dasar' },
  { id: 'sedang', label: 'Sedang', tag: 'Standar' },
  { id: 'sulit', label: 'Sulit', tag: 'Tantangan' },
];

/**
 * Bingkai game: layar pengaturan -> main -> layar hasil.
 * children: (cfg) => <Play .../> dengan cfg = { mode, diff, round, finish }
 */
export default function GameFrame({ meta, onExit, modes = ['solo', 'duel'], diffNotes = {}, howTo = [], children }) {
  const [phase, setPhase] = useState('setup');
  const [mode, setMode] = useState(modes[0]);
  const [diff, setDiff] = useState('sedang');
  const [round, setRound] = useState(0);
  const [result, setResult] = useState(null);
  const { sep, setSep, inputMode, setInputMode } = usePrefs();
  const hasFormulaBuilder = !['match', 'index', 'choose', 'quiz'].includes(meta.id);

  const start = () => {
    sfx.whistle();
    startRoundSession(meta.id);
    setRound((r) => r + 1);
    setPhase('play');
  };
  const finish = (r) => {
    const topScore = Math.max(0, ...(r?.teams || []).map((t) => Number(t.score) || 0));
    const summary = finishRoundSession(meta.id, topScore);
    setResult({ ...r, summary });
    setPhase('end');
  };

  if (phase === 'setup')
    return (
      <div className="screen">
        <TopBar title={meta.title} gameId={meta.id} emoji={meta.emoji} onBack={onExit} />
        <div className="setup">
          <motion.div className="setup-card" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }}>
            <div className="setup-head" style={{ '--c': meta.color }}>
              <div className="setup-icon-wrap">
                <GameIcon id={meta.id} variant="art" />
              </div>
              <div>
                <h1>{meta.title}</h1>
                <div className="fn-tags">
                  {meta.fns.map((f) => (
                    <span key={f} className="fn-tag" style={{ '--c': meta.color }}>
                      {f}
                    </span>
                  ))}
                </div>
                <p className="muted">{meta.desc}</p>
              </div>
            </div>

            <div className="setup-grid">
              <div>
                <h3 className="sec-heading">
                  <BookOpen size={19} strokeWidth={2.3} /> Cara Main
                </h3>
                <ol className="howto">
                  {howTo.map((h, i) => (
                    <li key={i}>
                      <span className="howto-num">{i + 1}</span>
                      <span>{h}</span>
                    </li>
                  ))}
                </ol>
                <div className="random-note">
                  <Sparkles size={18} strokeWidth={2.2} />
                  <span>
                    Data, soal & urutan selalu <b>diacak</b> otomatis setiap permainan.
                  </span>
                </div>
              </div>
              <div>
                {modes.length > 1 && (
                  <>
                    <h3 className="sec-heading">
                      <Users size={19} strokeWidth={2.3} /> Mode Permainan
                    </h3>
                    <div className="seg">
                      {modes.map((m) => (
                        <button
                          key={m}
                          className={`seg-btn ${mode === m ? 'on' : ''}`}
                          onClick={() => {
                            sfx.click();
                            setMode(m);
                          }}
                        >
                          <span className="seg-icon">
                            {m === 'solo' ? <User size={18} /> : m === 'duel' ? <Users size={18} /> : <Repeat size={18} />}
                          </span>
                          <span>{m === 'solo' ? 'Solo / Kelompok' : m === 'duel' ? 'Duel 2 Tim (Layar Bagi)' : '2 Tim Bergiliran'}</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
                <h3 className="sec-heading">
                  <SlidersHorizontal size={19} strokeWidth={2.3} /> Tingkat Kesulitan
                </h3>
                <div className="seg">
                  {DIFFS.map((d) => (
                    <button
                      key={d.id}
                      className={`seg-btn ${diff === d.id ? 'on' : ''}`}
                      onClick={() => {
                        sfx.click();
                        setDiff(d.id);
                      }}
                    >
                      <span>{d.label}</span>
                      <small>{diffNotes[d.id] || d.tag}</small>
                    </button>
                  ))}
                </div>
                <div className="setup-prefs">
                  <div className="sp-item">
                    <span className="sp-lbl">Pemisah Rumus</span>
                    <div className="sp-pills">
                      <button
                        type="button"
                        className={`sp-btn ${sep === ',' ? 'on' : ''}`}
                        onClick={() => {
                          sfx.click();
                          setSep(',');
                        }}
                      >
                        Koma ( , )
                      </button>
                      <button
                        type="button"
                        className={`sp-btn ${sep === ';' ? 'on' : ''}`}
                        onClick={() => {
                          sfx.click();
                          setSep(';');
                        }}
                      >
                        Titik Koma ( ; )
                      </button>
                    </div>
                  </div>
                  {hasFormulaBuilder && (
                    <div className="sp-item">
                      <span className="sp-lbl">Cara Susun</span>
                      <div className="sp-pills">
                        <button
                          type="button"
                          className={`sp-btn ${inputMode === 'chip' ? 'on' : ''}`}
                          onClick={() => {
                            sfx.click();
                            setInputMode('chip');
                          }}
                        >
                          <Blocks size={14} /> Kepingan
                        </button>
                        <button
                          type="button"
                          className={`sp-btn ${inputMode === 'type' ? 'on' : ''}`}
                          onClick={() => {
                            sfx.click();
                            setInputMode('type');
                          }}
                        >
                          <Keyboard size={14} /> Ketik
                        </button>
                      </div>
                    </div>
                  )}
                </div>
                <button className="btn start" onClick={start}>
                  <Play size={22} fill="currentColor" strokeWidth={2} />
                  <span>Mulai Permainan</span>
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    );

  if (phase === 'end')
    return (
      <div className="screen">
        <TopBar title={meta.title} gameId={meta.id} emoji={meta.emoji} onBack={() => setPhase('setup')} onHome={onExit} />
        <EndScreen
          result={result}
          onReplay={start}
          onSetup={() => setPhase('setup')}
          onExit={onExit}
        />
      </div>
    );

  return (
    <div className="screen">
      <TopBar title={meta.title} gameId={meta.id} emoji={meta.emoji} onBack={() => setPhase('setup')} onHome={onExit}>
        <span className={`pill diff-${diff}`}>{diff}</span>
      </TopBar>
      <div className="play-area" key={round}>
        {children({ mode, diff, round, finish })}
      </div>
    </div>
  );
}

function EndScreen({ result, onReplay, onSetup, onExit }) {
  useEffect(() => {
    sfx.win();
    bigCelebrate();
  }, []);
  const { title = 'Selesai!', teams = [], winner = null, lines = [], summary = null } = result || {};
  return (
    <div className="endscreen">
      <motion.div className="end-card" initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
        <div className="trophy-badge">
          <Trophy size={48} strokeWidth={2} />
        </div>
        <h1>{title}</h1>
        {summary?.isNewBest && (
          <div className="end-record-pill">
            <Sparkles size={15} /> Rekor Skor Baru!
          </div>
        )}
        <div className="end-teams">
          {teams.map((t, i) => (
            <div key={i} className={`end-team ${winner === i ? 'win' : ''}`} style={{ '--c': t.color }}>
              {winner === i && <div className="crown">👑</div>}
              <div className="et-name">{t.name}</div>
              <div className="et-score">{t.score}</div>
              <div className="et-detail">{t.detail}</div>
            </div>
          ))}
        </div>
        {lines.length > 0 && (
          <ul className="end-lines">
            {lines.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        )}
        {summary && (
          <div className={`end-analysis ${summary.tips.length === 0 ? 'clean' : ''}`}>
            <div className="ea-head">
              <Sparkles size={16} />
              <span>Analisis & Tips Belajar</span>
            </div>
            {summary.tips.length === 0 ? (
              <div className="ea-ok">Luar biasa! Tidak ada kesalahan konsep selama ronde ini.</div>
            ) : (
              <ul className="ea-tips">
                {summary.tips.slice(0, 3).map((t) => (
                  <li key={t.tag}>
                    <b>({t.count}×)</b> {t.text}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        <div className="end-actions">
          <button className="btn start" onClick={onReplay}>
            <RotateCcw size={20} strokeWidth={2.3} />
            <span>Main Lagi (Data Baru)</span>
          </button>
          <button className="btn" onClick={onSetup}>
            <Settings size={18} strokeWidth={2.2} />
            <span>Ganti Mode</span>
          </button>
          <button className="btn" onClick={onExit}>
            <HomeIcon size={18} strokeWidth={2.2} />
            <span>Menu Utama</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
