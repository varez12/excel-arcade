import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import GameFrame from '../../components/GameFrame';
import { SOLO, TEAMS } from '../../data/pools';
import { addr, colLetter } from '../../lib/sheet';
import { celebrate, sfx } from '../../lib/sound';
import { recordRoundMistake } from '../../lib/progress';
import { explainIndexTap, genIndexSession } from './indexGen';
import './index.css';

const HOWTO = [
  'Baca rumus =INDEX(array, row_num, column_num) di gulungan peta.',
  'Perhatikan area range yang dilingkari garis kuning putus-putus pada peta.',
  'Ketuk sel target tempat harta tersembunyi (baris & kolom selalu dihitung mulai dari pojok kiri-atas range = 1!).',
  'Pada range 1 baris atau 1 kolom saja, INDEX cukup memakai 1 nomor posisi: =INDEX(range, posisi).',
];

export default function IndexGame({ meta, onExit }) {
  return (
    <GameFrame
      meta={meta}
      onExit={onExit}
      modes={['solo', 'turns']}
      howTo={HOWTO}
      diffNotes={{
        mudah: '8 ronde · INDEX 2D dasar',
        sedang: 'INDEX 2D + jalur 1D',
        sulit: 'Peta berlabel & jalur 1D',
      }}
    >
      {(cfg) => <Play {...cfg} />}
    </GameFrame>
  );
}

function Play({ mode, diff, finish }) {
  const isTurns = mode === 'turns';
  const teams = isTurns ? TEAMS : [SOLO];
  const rounds = useMemo(() => genIndexSession(diff, mode), [diff, mode]);

  const [rIdx, setRIdx] = useState(0);
  const [scores, setScores] = useState(() => teams.map(() => 0));
  const [combos, setCombos] = useState(() => teams.map(() => 0));
  const [hits, setHits] = useState(() => teams.map(() => 0));
  const [hintOn, setHintOn] = useState(false);
  const [dug, setDug] = useState(null); // { r, c, ok, pts, msg }
  const [foundMarks, setFoundMarks] = useState({}); // mapId -> { "r,c": icon }
  const [logs, setLogs] = useState([]);

  const timerRef = useRef(null);
  const finishedRef = useRef(false);

  useEffect(() => () => clearTimeout(timerRef.current), []);

  const cur = rounds[rIdx];
  const turn = isTurns ? rIdx % 2 : 0;
  const activeTeam = teams[turn];

  const finishGame = (finalScores, finalHits) => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    if (!isTurns) {
      finish({
        title: finalHits[0] >= Math.ceil(rounds.length * 0.7) ? 'Pemburu Harta Andal! 🗺️' : 'Ekspedisi Selesai! ⛵',
        winner: 0,
        teams: [
          {
            name: SOLO.name,
            color: SOLO.color,
            score: finalScores[0],
            detail: `${finalHits[0]}/${rounds.length} harta ditemukan`,
          },
        ],
        lines: [
          `Total ronde: ${rounds.length} penggalian`,
          `Tingkat kesulitan: ${diff.toUpperCase()}`,
          `Aturan INDEX: koordinat selalu relatif dari pojok kiri-atas range!`,
        ],
      });
    } else {
      const s0 = finalScores[0];
      const s1 = finalScores[1];
      const winner = s0 === s1 ? null : s0 > s1 ? 0 : 1;
      finish({
        title: winner === null ? 'Ekspedisi Seri! 🤝' : `${teams[winner].name} Menemukan Harta Terbanyak! 💎`,
        winner,
        teams: teams.map((t, i) => ({
          name: t.name,
          color: t.color,
          score: finalScores[i],
          detail: `${finalHits[i]} harta ditemukan`,
        })),
        lines: [
          `Total ${rounds.length} ronde (${rounds.length / 2} giliran per tim)`,
          `Tingkat kesulitan: ${diff.toUpperCase()}`,
        ],
      });
    }
  };

  const handleDig = (r, c) => {
    if (dug || finishedRef.current) return;
    const ok = r === cur.expectedCell.r && c === cur.expectedCell.c;
    const msg = explainIndexTap(cur, r, c);

    const nextScores = [...scores];
    const nextCombos = [...combos];
    const nextHits = [...hits];
    let pts = 0;

    if (ok) {
      const cBonus = nextCombos[turn] * 20;
      pts = Math.max(50, 100 + cBonus - (hintOn ? 15 : 0));
      nextScores[turn] += pts;
      nextCombos[turn] += 1;
      nextHits[turn] += 1;
      sfx.coin();
      sfx.correct();
      celebrate(isTurns ? turn : undefined);

      if (cur.kind === 'labeled') {
        setFoundMarks((prev) => ({
          ...prev,
          [cur.mapId]: { ...(prev[cur.mapId] || {}), [`${r},${c}`]: cur.loot },
        }));
      }
    } else {
      nextCombos[turn] = 0;
      sfx.wrong();
      recordRoundMistake('indeks');
    }

    setScores(nextScores);
    setCombos(nextCombos);
    setHits(nextHits);
    setDug({ r, c, ok, pts, msg });
    setLogs((prev) => [
      {
        id: cur.id,
        roundNo: cur.roundNo,
        team: activeTeam,
        ok,
        addr: addr(cur.expectedCell.r, cur.expectedCell.c),
        pts,
      },
      ...prev,
    ]);

    timerRef.current = setTimeout(() => {
      if (rIdx + 1 >= rounds.length) {
        finishGame(nextScores, nextHits);
      } else {
        setDug(null);
        setHintOn(false);
        setRIdx((i) => i + 1);
      }
    }, ok ? 1500 : 2300);
  };

  const mapMarks = cur.kind === 'labeled' ? foundMarks[cur.mapId] || {} : {};
  const showRelBadges = hintOn || Boolean(dug);
  const { R } = cur;

  return (
    <div className="idx-wrap" style={{ '--team': activeTeam.color }}>
      <div className="idx-left">
        <div className="idx-hud">
          <div className="idx-turn-banner">
            <span>
              {activeTeam.emoji} {isTurns ? `Giliran ${activeTeam.name}` : 'Ekspedisi Peta Harta'}
            </span>
            <span>
              Ronde {rIdx + 1}/{rounds.length}
            </span>
          </div>
          <div className="idx-score-pills">
            {teams.map((t, i) => (
              <div key={i} className={`idx-team-pill ${turn === i ? 'active' : ''}`} style={{ '--c': t.color }}>
                <span>{t.emoji}</span>
                <b>{scores[i]}</b>
              </div>
            ))}
          </div>
        </div>

        <div className="idx-map-frame">
          <div className="idx-map-table-wrap">
            <table className="idx-grid">
              <thead>
                <tr>
                  <th className="corner">🧭</th>
                  {Array.from({ length: cur.cols }, (_, c) => {
                    const inC = c >= R.c1 && c <= R.c2;
                    return (
                      <th key={c} className={dug && c === cur.expectedCell.c ? 'hdr-on' : ''}>
                        {colLetter(c)}
                        {showRelBadges && inC && <span className="idx-rel-badge">{c - R.c1 + 1}</span>}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: cur.rows }, (_, r) => {
                  const inR = r >= R.r1 && r <= R.r2;
                  return (
                    <tr key={r}>
                      <th className={dug && r === cur.expectedCell.r ? 'hdr-on' : ''}>
                        {r + 1}
                        {showRelBadges && inR && <span className="idx-rel-badge">{r - R.r1 + 1}</span>}
                      </th>
                      {Array.from({ length: cur.cols }, (_, c) => {
                        const inRange = r >= R.r1 && r <= R.r2 && c >= R.c1 && c <= R.c2;
                        const isRowHdr =
                          cur.kind === 'labeled' &&
                          r >= cur.rowHdrR.r1 &&
                          r <= cur.rowHdrR.r2 &&
                          c >= cur.rowHdrR.c1 &&
                          c <= cur.rowHdrR.c2;
                        const isColHdr =
                          cur.kind === 'labeled' &&
                          r >= cur.colHdrR.r1 &&
                          r <= cur.colHdrR.r2 &&
                          c >= cur.colHdrR.c1 &&
                          c <= cur.colHdrR.c2;
                        const isCornerHdr = cur.kind === 'labeled' && r === cur.r0 && c === cur.c0;

                        const isTapped = dug && dug.r === r && dug.c === c;
                        const isTarget = dug && r === cur.expectedCell.r && c === cur.expectedCell.c;

                        const cls = ['idx-cell'];
                        if (cur.kind === 'labeled') cls.push('lookup-cell');
                        if (isCornerHdr) cls.push('corner-hdr');
                        else if (isRowHdr) cls.push('row-hdr');
                        else if (isColHdr) cls.push('col-hdr');
                        else if (inRange) {
                          cls.push('in-range');
                          if (r === R.r1) cls.push('rt');
                          if (r === R.r2) cls.push('rb');
                          if (c === R.c1) cls.push('rl');
                          if (c === R.c2) cls.push('rr');
                          if (dug && r === cur.expectedCell.r) cls.push('hl-row');
                          if (dug && c === cur.expectedCell.c) cls.push('hl-col');
                        } else {
                          cls.push('out-range');
                        }

                        if (isTapped && dug.ok) cls.push('dug-ok');
                        else if (isTapped && !dug.ok) cls.push('dug-bad');
                        else if (isTarget && dug && !dug.ok) cls.push('dug-target');

                        let content;
                        if (isCornerHdr) content = 'Pulau \\ Harta';
                        else if (isRowHdr || isColHdr) content = cur.grid[r][c];
                        else if (isTapped) content = dug.ok ? cur.loot : '💀';
                        else if (isTarget && dug && !dug.ok) content = cur.loot;
                        else if (mapMarks[`${r},${c}`]) content = mapMarks[`${r},${c}`];
                        else if (cur.kind === 'labeled') content = inRange ? '🏝️' : '🌊';
                        else content = cur.terrain[r][c];

                        const animateTap = isTapped || (isTarget && dug && !dug.ok);

                        return (
                          <td
                            key={c}
                            className={cls.join(' ')}
                            onPointerDown={(e) => {
                              e.preventDefault();
                              handleDig(r, c);
                            }}
                          >
                            {isRowHdr || isColHdr || isCornerHdr ? (
                              <span>{content}</span>
                            ) : animateTap ? (
                              <motion.span
                                className="idx-tile"
                                initial={{ scale: 0.2, rotate: -25 }}
                                animate={{ scale: 1.15, rotate: 0 }}
                                transition={{ type: 'spring', stiffness: 400, damping: 14 }}
                              >
                                {content}
                              </motion.span>
                            ) : (
                              <span className="idx-tile">{content}</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="idx-legend">
          <span className="idx-lg range">┅ Area Range ({cur.rgStr})</span>
          {cur.kind === 'labeled' && (
            <>
              <span className="idx-lg rowh">🏝️ Pulau (Baris)</span>
              <span className="idx-lg colh">💎 Harta (Kolom)</span>
            </>
          )}
        </div>
      </div>

      <div className="idx-right">
        <AnimatePresence mode="wait">
          <motion.div
            key={cur.id}
            className="idx-scroll-card"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -15 }}
          >
            <div className="idx-scroll-tag">
              <span>{cur.kind === '1d' ? '📏 INDEX 1 Dimensi' : '🗺️ Koordinat INDEX'}</span>
              <span>{cur.loot} Gali Sel yang Tepat!</span>
            </div>

            <div className="idx-formula-box">
              <span className="idx-f-fn">=INDEX(</span>
              <span className="idx-f-rg">{cur.formulaParts.range}</span>
              <span>, </span>
              <span className="idx-f-r">{cur.formulaParts.rowArg}</span>
              {cur.formulaParts.colArg !== null && (
                <>
                  <span>, </span>
                  <span className="idx-f-c">{cur.formulaParts.colArg}</span>
                </>
              )}
              <span className="idx-f-fn">)</span>
            </div>

            <div className="idx-quest-sub">
              {cur.kind === '1d' ? (
                <>
                  Range 1 {cur.orientation === 'vertical' ? 'kolom' : 'baris'} mulai dari <b>{addr(R.r1, R.c1)}</b> — ketuk urutan ke-
                  <b>{cur.pos}</b>!
                </>
              ) : (
                <>
                  Dari pojok range <b>{addr(R.r1, R.c1)}</b>, turun ke baris ke-<b>{cur.relRow}</b> dan geser ke kolom ke-<b>{cur.relCol}</b>!
                </>
              )}
            </div>
          </motion.div>
        </AnimatePresence>

        <div className="idx-tools">
          <button
            type="button"
            className={`btn idx-hint-btn ${hintOn ? 'on' : ''}`}
            disabled={Boolean(dug) || hintOn}
            onPointerDown={(e) => {
              e.preventDefault();
              if (!dug && !hintOn) {
                sfx.click();
                setHintOn(true);
              }
            }}
          >
            🧭 {hintOn ? 'Nomor Range Aktif (-15)' : 'Bantuan Nomor Range (-15)'}
          </button>
        </div>

        <div className={`idx-fb ${dug ? (dug.ok ? 'ok' : 'err') : ''}`}>
          {dug ? (
            <>
              <div className="idx-fb-title">
                {dug.ok ? `✅ Harta Ditemukan! (+${dug.pts})` : `❌ Kosong! Harta ada di ${addr(cur.expectedCell.r, cur.expectedCell.c)}`}
              </div>
              <div className="idx-fb-msg">{dug.msg}</div>
            </>
          ) : (
            <>
              <div className="idx-fb-title">⛏️ Ketuk langsung kotak di peta!</div>
              <div className="idx-fb-msg">
                Hitung posisi dari awal range <b>{cur.rgStr}</b>, bukan dari sel A1.
              </div>
            </>
          )}
        </div>

        <div className="idx-log">
          <h3>📜 Catatan Penggalian</h3>
          {logs.length === 0 && <div className="muted">Belum ada penggalian…</div>}
          {logs.map((l) => (
            <div key={l.id} className={`idx-log-item ${l.ok ? 'ok' : 'err'}`}>
              <span>
                #{l.roundNo} {l.team.emoji} {l.ok ? `Dapat di ${l.addr}` : `Meleset (target ${l.addr})`}
              </span>
              <span>{l.ok ? `+${l.pts}` : '+0'}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
