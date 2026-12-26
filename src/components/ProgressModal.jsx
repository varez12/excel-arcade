import { X, Trophy, RotateCcw, Sparkles } from 'lucide-react';
import { GAMES } from '../games/registry';
import { MISTAKE_TIPS, clearAllProgress, useProgress } from '../lib/progress';
import { sfx } from '../lib/sound';

export default function ProgressModal({ onClose }) {
  const stats = useProgress();

  const entries = GAMES.map((g) => ({
    ...g,
    st: stats[g.id] || { bestScore: 0, plays: 0, totalMistakes: 0, tags: {} },
  }));

  const playedCount = entries.filter((e) => e.st.plays > 0).length;
  const totalPlays = entries.reduce((a, e) => a + e.st.plays, 0);
  const totalBest = entries.reduce((a, e) => a + e.st.bestScore, 0);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div className="modal-title-wrap">
            <span className="modal-icon emerald">
              <Trophy size={22} strokeWidth={2.3} />
            </span>
            <div>
              <h2>Rekap Skor & Penguasaan Kelas</h2>
              <p>Tersimpan otomatis di perangkat ini untuk memantau progres tiap game.</p>
            </div>
          </div>
          <button type="button" className="btn icon" onClick={onClose} aria-label="Tutup">
            <X size={20} />
          </button>
        </div>

        <div className="modal-kpis">
          <div className="kpi-box">
            <span>Game Dimainkan</span>
            <b>
              {playedCount} / {GAMES.length}
            </b>
          </div>
          <div className="kpi-box">
            <span>Total Ronde Selesai</span>
            <b>{totalPlays}×</b>
          </div>
          <div className="kpi-box">
            <span>Akumulasi Skor Terbaik</span>
            <b>⭐ {totalBest}</b>
          </div>
        </div>

        <div className="modal-list">
          {entries.map((g) => {
            const topTag = Object.entries(g.st.tags || {}).sort((a, b) => b[1] - a[1])[0];
            return (
              <div key={g.id} className="prog-row">
                <div className="prog-main">
                  <img src={`./icons/${g.id}.jpg`} alt="" width={40} height={40} className="prog-thumb" />
                  <div>
                    <div className="prog-title">{g.title}</div>
                    <div className="prog-sub">
                      {g.st.plays > 0
                        ? `Dimainkan ${g.st.plays}× · Skor terbaik ${g.st.bestScore}`
                        : 'Belum dimainkan'}
                    </div>
                  </div>
                </div>
                <div className="prog-right">
                  {topTag ? (
                    <span className="prog-tip-pill" title={MISTAKE_TIPS[topTag[0]] || ''}>
                      Perlu latihan: {topTag[0]} ({topTag[1]}×)
                    </span>
                  ) : g.st.plays > 0 ? (
                    <span className="prog-ok-pill">
                      <Sparkles size={14} /> Mantap
                    </span>
                  ) : (
                    <span className="prog-muted-pill">Baru</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="modal-foot">
          <button
            type="button"
            className="btn ghost"
            disabled={totalPlays === 0}
            onClick={() => {
              sfx.pop();
              clearAllProgress();
            }}
          >
            <RotateCcw size={17} />
            <span>Reset Semua Skor</span>
          </button>
          <button type="button" className="btn enter" onClick={onClose}>
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
}
