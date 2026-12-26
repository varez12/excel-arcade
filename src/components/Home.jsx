import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { Music, Volume2, VolumeX, Maximize2, ArrowUpRight, Trophy, BookOpenCheck } from 'lucide-react';
import { GAMES } from '../games/registry';
import { toggleFullscreen } from './GameFrame';
import BrandLogo from './BrandLogo';
import GameIcon from './GameIcon';
import ProgressModal from './ProgressModal';
import TeacherModal from './TeacherModal';
import { useProgress } from '../lib/progress';
import { isBgmOn, isMuted, setBgmOn, setMuted, sfx } from '../lib/sound';

const FILTERS = [
  { id: 'all', label: 'Semua Game', match: () => true },
  { id: 'lookup', label: 'Lookup (V/HLOOKUP)', match: (g) => g.fns.some((f) => f.includes('LOOKUP')) },
  { id: 'pos', label: 'INDEX · MATCH · CHOOSE', match: (g) => g.fns.some((f) => ['INDEX', 'MATCH', 'CHOOSE'].includes(f)) },
  { id: 'agg', label: 'COUNTIF/S & SUMIF/S', match: (g) => g.fns.some((f) => f.includes('COUNT') || f.includes('SUMIF')) },
  { id: 'multi', label: 'Gabungan & Kuis', match: (g) => ['puzzle', 'kasir', 'quiz'].includes(g.id) },
];

export default function Home({ onPick }) {
  const [m, setM] = useState(isMuted());
  const [bgm, setBgm] = useState(isBgmOn());
  const [filter, setFilter] = useState('all');
  const [modal, setModal] = useState(null); // 'progress' | 'teacher' | null
  const stats = useProgress();

  const visibleGames = useMemo(() => {
    const f = FILTERS.find((x) => x.id === filter) || FILTERS[0];
    return GAMES.filter(f.match);
  }, [filter]);

  return (
    <div className="home">
      <header className="home-head">
        <div className="logo">
          <BrandLogo className="brand-logo" />
          <div>
            <h1>
              Excel <span>Arcade</span>
            </h1>
            <p>Latihan Rumus Excel · VLOOKUP · HLOOKUP · INDEX · MATCH · CHOOSE · COUNTIF/S · SUMIF/S</p>
          </div>
        </div>
        <div className="home-actions">
          <button
            type="button"
            className="pill-btn sky"
            onClick={() => {
              sfx.click();
              setModal('progress');
            }}
          >
            <Trophy size={18} strokeWidth={2.2} />
            <span>Rekap</span>
          </button>
          <button
            type="button"
            className="pill-btn indigo"
            onClick={() => {
              sfx.click();
              setModal('teacher');
            }}
          >
            <BookOpenCheck size={18} strokeWidth={2.2} />
            <span>Bank Soal</span>
          </button>
          <button
            type="button"
            className={`pill-btn violet ${bgm ? 'active' : ''}`}
            onClick={() => {
              const next = !bgm;
              setBgmOn(next);
              setBgm(next);
              sfx.click();
            }}
          >
            <Music size={18} strokeWidth={2.2} />
            <span>{bgm ? 'Musik: ON' : 'Musik: OFF'}</span>
          </button>
          <button
            className={`pill-btn emerald ${!m ? 'active' : ''}`}
            onClick={() => {
              setMuted(!m);
              setM(!m);
            }}
          >
            {m ? <VolumeX size={18} strokeWidth={2.2} /> : <Volume2 size={18} strokeWidth={2.2} />}
            <span>{m ? 'Suara: OFF' : 'Suara: ON'}</span>
          </button>
          <button
            className="pill-btn amber"
            onClick={() => {
              sfx.click();
              toggleFullscreen();
            }}
          >
            <Maximize2 size={18} strokeWidth={2.2} />
            <span>Layar Penuh</span>
          </button>
        </div>
      </header>

      <div className="home-filters">
        <div className="filter-pills">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`filter-pill ${filter === f.id ? 'on' : ''}`}
              onClick={() => {
                sfx.click();
                setFilter(f.id);
              }}
            >
              {f.label}
            </button>
          ))}
        </div>
        <span className="home-count">{visibleGames.length} permainan tersedia</span>
      </div>

      <div className={`game-grid ${filter !== 'all' ? 'compact' : ''}`}>
        {visibleGames.map((g, i) => (
          <motion.button
            key={g.id}
            className="game-card"
            style={{ '--c': g.color }}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.025 }}
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => {
              sfx.pop();
              onPick(g.id);
            }}
          >
            <div className="gc-top">
              <span className="gc-kicker">GAME {String(g.no).padStart(2, '0')}</span>
              <span className="gc-top-r">
                {stats[g.id]?.bestScore > 0 && <span className="gc-best">⭐ {stats[g.id].bestScore}</span>}
                <span className="gc-go">
                  <ArrowUpRight size={16} strokeWidth={2.4} />
                </span>
              </span>
            </div>

            <div className="gc-hero">
              <span className="gc-icon-box">
                <GameIcon id={g.id} variant="art" />
              </span>
            </div>

            <div className="gc-body">
              <div className="gc-title">{g.title}</div>
              <div className="gc-sub">{g.subtitle}</div>
            </div>

            <div className="gc-foot">
              <div className="fn-tags">
                {g.fns.map((f) => (
                  <span key={f} className="fn-tag">
                    {f}
                  </span>
                ))}
              </div>
            </div>
          </motion.button>
        ))}
      </div>
      <footer className="home-foot">Ketuk salah satu kartu untuk mulai · Data & soal diacak otomatis · Mendukung IFP & HP</footer>
      {modal === 'progress' && <ProgressModal onClose={() => setModal(null)} />}
      {modal === 'teacher' && <TeacherModal onClose={() => setModal(null)} />}
    </div>
  );
}
