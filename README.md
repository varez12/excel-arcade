# Excel Arcade — EduGame Rumus Excel Interaktif (SMP)

Suite 10 gim edukasi interaktif berbasis **React + Vite** untuk pembelajaran rumus Microsoft Excel di kelas (*Interactive Flat Panel* / *Smartboard*, laptop, maupun HP).

## Daftar Permainan
1. **Detektif VLOOKUP** (`VLOOKUP`) — Melacak data tabel vertikal langkah demi langkah.
2. **Stasiun HLOOKUP** (`HLOOKUP`) — Melayani penumpang memakai jadwal mendatar & rentang tarif bertingkat.
3. **MATCH Hunter** (`MATCH`) — Menentukan posisi relatif data pada daftar vertikal/horizontal.
4. **Peta Harta INDEX** (`INDEX`) — Menggali koordinat baris & kolom relatif pada peta 2D dan 1D.
5. **Roda CHOOSE** (`CHOOSE`) — Roda putar interaktif untuk menentukan pilihan ke-*n*.
6. **Sensus Kelas COUNTIF** (`COUNTIF`, `COUNTIFS`) — Menghitung jumlah data siswa dengan 1–2 syarat.
7. **Rekap Koperasi SUMIF** (`SUMIF`, `SUMIFS`) — Menjumlahkan buku kas dengan 1–2 syarat (melatih posisi `sum_range`).
8. **Formula Puzzle Race** (`VLOOKUP`–`SUMIFS`) — Bebas memilih dan menyusun rumus apa saja yang menghasilkan target.
9. **Kasir Toko Excel** (`VLOOKUP`, `HLOOKUP`, `CHOOSE`) — Simulasi transaksi kasir lengkap dengan struk belanja otomatis.
10. **Excel Quiz Battle** (`SEMUA`) — Adu cepat buzzer 2 tim lengkap dengan pembahasan & dukungan `soal.json` / Bank Soal Guru.

## Fitur Utama
- **Pengacakan Data & Soal Dinamis** setiap ronde baru.
- **Mesin Evaluasi Rumus Nyata** (`src/lib/excel.js`) dengan umpan balik kesalahan mendidik (`#N/A`, `#REF!`, `#VALUE!`, `#NAME?`).
- **Ramah IFP & HP**: mendukung sentuhan multi-touch *Pointer Events* pada layar bagi (*Duel 2 Tim*), mode *Kepingan* maupun *Ketik Mandiri*, serta pilihan pemisah `,` (EN) / `;` (ID).
- **Audio Offline (WebAudio)**: efek suara dan musik latar tanpa ketergantungan file eksternal.
- **Rekap Skor & Bank Soal Guru** tersimpan lokal di `localStorage` (dengan opsi impor/ekspor `soal.json`).

## Menjalankan Secara Lokal
```bash
npm install
npm run dev
```

Build produksi statis ke folder `dist/`:
```bash
npm run build
```

## Deploy ke GitHub Pages
Repositori ini sudah dilengkapi workflow otomatis di `.github/workflows/deploy.yml`:
1. Push proyek ini ke branch `main` di GitHub.
2. Buka **Settings → Pages** pada repositori GitHub Anda.
3. Pada bagian **Build and deployment → Source**, pilih **GitHub Actions**.
4. Setiap `push` ke `main`, GitHub akan otomatis membangun `dist/` dan menayangkannya online.

## Jalankan di Apache / XAMPP Lokal
File `index.php` sudah disediakan untuk meneruskan `http://localhost/excel-edugame/` langsung ke hasil build `dist/`.
