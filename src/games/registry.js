import { lazy } from 'react';

export const GAMES = [
  {
    id: 'detektif', no: 1, emoji: '🕵️', color: '#22c55e',
    title: 'Detektif VLOOKUP', subtitle: 'Telusuri jejak, tangkap pelakunya!', fns: ['VLOOKUP'],
    desc: 'Ikuti jejak bukti di tabel data tersangka. Setiap hasil VLOOKUP membuka petunjuk berikutnya sampai pelaku tertangkap.',
    component: lazy(() => import('./detektif/DetektifGame.jsx')),
  },
  {
    id: 'kereta', no: 2, emoji: '🚆', color: '#f59e0b',
    title: 'Stasiun HLOOKUP', subtitle: 'Layani penumpang sebelum kesabarannya habis', fns: ['HLOOKUP'],
    desc: 'Jadwal kereta tersusun mendatar. Bantu penumpang mencari jam, harga, peron, sampai diskon jarak dengan HLOOKUP.',
    component: lazy(() => import('./kereta/KeretaGame.jsx')),
  },
  {
    id: 'match', no: 3, emoji: '🎯', color: '#ec4899',
    title: 'MATCH Hunter', subtitle: 'Tembak posisi yang tepat!', fns: ['MATCH'],
    desc: 'Gelembung angka melayang – ketuk posisi hasil MATCH secepat mungkin. Awas, posisi ≠ nomor baris!',
    component: lazy(() => import('./match/MatchGame.jsx')),
  },
  {
    id: 'index', no: 4, emoji: '🗺️', color: '#06b6d4',
    title: 'Peta Harta INDEX', subtitle: 'Gali koordinat harta karun SMP', fns: ['INDEX'],
    desc: 'Pelajari fungsi INDEX secara mandiri: temukan sel di baris & kolom relatif terhadap range peta (2D & 1D).',
    component: lazy(() => import('./index/IndexGame.jsx')),
  },
  {
    id: 'choose', no: 5, emoji: '🎡', color: '#a855f7',
    title: 'Roda CHOOSE', subtitle: 'Putar roda, tebak pilihannya', fns: ['CHOOSE'],
    desc: 'Putar roda untuk mendapat index_num lalu tebak hasil CHOOSE sebelum waktu habis.',
    component: lazy(() => import('./choose/ChooseGame.jsx')),
  },
  {
    id: 'sensus', no: 6, emoji: '📊', color: '#14b8a6',
    title: 'Sensus Kelas COUNTIF', subtitle: 'Hitung data dengan 1–2 syarat', fns: ['COUNTIF', 'COUNTIFS'],
    desc: 'Latih rumus hitung bersyarat pada data siswa SMP: pakai COUNTIF untuk 1 syarat dan COUNTIFS untuk 2 syarat sekaligus.',
    component: lazy(() => import('./sensus/SensusGame.jsx')),
  },
  {
    id: 'rekap', no: 7, emoji: '💰', color: '#f97316',
    title: 'Rekap Koperasi SUMIF', subtitle: 'Jumlahkan kas dengan 1–2 syarat', fns: ['SUMIF', 'SUMIFS'],
    desc: 'Rekap buku kas koperasi sekolah: latih letak sum_range di belakang (SUMIF) vs di paling depan (SUMIFS).',
    component: lazy(() => import('./rekap/RekapGame.jsx')),
  },
  {
    id: 'puzzle', no: 8, emoji: '🧩', color: '#3b82f6',
    title: 'Formula Puzzle Race', subtitle: 'Susun rumus apa saja yang menghasilkan target', fns: ['SEMUA FUNGSI'],
    desc: 'Pilih fungsi (VLOOKUP, HLOOKUP, INDEX, MATCH, CHOOSE, COUNT, COUNTIF/S, SUMIF/S) lalu susun argumennya!',
    component: lazy(() => import('./puzzle/PuzzleGame.jsx')),
  },
  {
    id: 'kasir', no: 9, emoji: '🏪', color: '#ef4444',
    title: 'Kasir Toko Excel', subtitle: 'Simulasi kasir: nama, harga, diskon, hadiah', fns: ['VLOOKUP', 'HLOOKUP', 'CHOOSE'],
    desc: 'Layani pelanggan dengan VLOOKUP untuk barang, HLOOKUP untuk diskon member, dan CHOOSE untuk hadiah undian.',
    component: lazy(() => import('./kasir/KasirGame.jsx')),
  },
  {
    id: 'quiz', no: 10, emoji: '🏆', color: '#eab308',
    title: 'Excel Quiz Battle', subtitle: 'Adu cepat tombol buzzer 2 tim', fns: ['SEMUA'],
    desc: 'Soal tebak hasil rumus (termasuk COUNTIF/S & SUMIF/S) dibuat acak otomatis. Tim tercepat menekan buzzer berhak menjawab.',
    component: lazy(() => import('./quiz/QuizGame.jsx')),
  },
];
