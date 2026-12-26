import { useEffect, useState } from 'react';

const STATS_KEY = 'ea_stats_v1';
const TEACHER_KEY = 'ea_teacher_qs_v1';

export const MISTAKE_TIPS = {
  kutip: 'Teks dan kriteria perbandingan (contoh "8A" atau ">=80") wajib diapit tanda kutip ganda ("...").',
  range: 'Pastikan range tabel mencakup kolom/baris kunci di awal sampai kolom/baris hasil.',
  indeks: 'Hitung nomor kolom/baris mulai angka 1 dari awal RANGE tabel, bukan dari sel A1.',
  persis: 'Untuk mencari kode/nama persis sama pada data acak, gunakan FALSE (V/HLOOKUP) atau 0 (MATCH).',
  sum_pos: 'Perhatikan urutan argumen: di SUMIF letak sum_range di BELAKANG; di SUMIFS diletakkan paling DEPAN.',
  kriteria: 'Periksa kecocokan antara kolom kriteria, tanda perbandingan (>=, <=), dan jenis datanya.',
  sintaks: 'Periksa kembali kelengkapan, pemisah argumen, dan format rumus Excel.',
};

const listeners = new Set();

function readJson(key, fallback) {
  try {
    if (typeof localStorage === 'undefined') return fallback;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, val) {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // Abaikan kuota/blokir storage
  }
}

function emit() {
  const snap = getAllProgress();
  listeners.forEach((fn) => fn(snap));
}

// Pelacak kesalahan per ronde yang sedang berjalan
let activeRound = {
  gameId: null,
  solved: 0,
  mistakes: {},
};

export function startRoundSession(gameId) {
  activeRound = { gameId, solved: 0, mistakes: {} };
}

export function recordRoundMistake(tag) {
  if (!tag) return;
  activeRound.mistakes[tag] = (activeRound.mistakes[tag] || 0) + 1;
}

export function recordRoundSolved() {
  activeRound.solved += 1;
}

export function finishRoundSession(gameId, score = 0) {
  const safeScore = Math.max(0, Math.round(Number(score) || 0));
  const data = readJson(STATS_KEY, { games: {} });
  if (!data.games || typeof data.games !== 'object') data.games = {};

  const prev = data.games[gameId] || { bestScore: 0, plays: 0, totalMistakes: 0, tags: {} };
  const isNewBest = safeScore > prev.bestScore;
  const roundMistakes = { ...activeRound.mistakes };
  const roundTagEntries = Object.entries(roundMistakes).sort((a, b) => b[1] - a[1]);
  const roundMistakeCount = roundTagEntries.reduce((acc, [, n]) => acc + n, 0);

  const mergedTags = { ...(prev.tags || {}) };
  for (const [tag, count] of roundTagEntries) {
    mergedTags[tag] = (mergedTags[tag] || 0) + count;
  }

  data.games[gameId] = {
    bestScore: Math.max(prev.bestScore, safeScore),
    lastScore: safeScore,
    plays: prev.plays + 1,
    totalMistakes: (prev.totalMistakes || 0) + roundMistakeCount,
    tags: mergedTags,
    lastAt: Date.now(),
  };

  writeJson(STATS_KEY, data);
  emit();

  return {
    isNewBest,
    prevBest: prev.bestScore,
    roundMistakeCount,
    tips: roundTagEntries.map(([tag, count]) => ({
      tag,
      count,
      text: MISTAKE_TIPS[tag] || MISTAKE_TIPS.sintaks,
    })),
  };
}

export function getAllProgress() {
  const data = readJson(STATS_KEY, { games: {} });
  return data.games && typeof data.games === 'object' ? data.games : {};
}

export function clearAllProgress() {
  writeJson(STATS_KEY, { games: {} });
  emit();
}

export function useProgress() {
  const [snap, setSnap] = useState(() => getAllProgress());
  useEffect(() => {
    listeners.add(setSnap);
    setSnap(getAllProgress());
    return () => listeners.delete(setSnap);
  }, []);
  return snap;
}

export function getTeacherQuestions() {
  const list = readJson(TEACHER_KEY, []);
  return Array.isArray(list) ? list : [];
}

export function saveTeacherQuestions(list) {
  const clean = Array.isArray(list) ? list : [];
  writeJson(TEACHER_KEY, clean);
  return clean;
}
