# Ide Mekanik Duel Layar Bagi untuk Siswa SMP (IFP)

Catatan rancangan mekanik adu skor visual *split-screen* (*Duel 2 Tim*) yang kompetitif, taktis, bergaya *esports/tech* untuk siswa SMP (usia 12–15 tahun) tanpa mengganggu keterbacaan tabel dan rumus di papan IFP.

---

## 1. *Connect-3* Heksagon Wilayah (*Tactical Hex Board*)
- **Tampilan:** Di antara atau atas panel kiri–kanan terdapat **7 atau 9 petak heksagon** bergaya peta strategi modern.
- **Mekanik:**
  - Setiap soal/misi yang diselesaikan memberi hak kepada tim tersebut untuk mengetuk & merebut **1 petak heksagon** di arena tengah.
  - Tim yang berhasil menghubungkan **3 petak segaris** (*Connect-3*) langsung memperoleh **Combo Line Bonus (+100)**.
- **Nilai Tambah:** Menggabungkan kecepatan rumus Excel dengan strategi memblokir jalur lawan.

## 2. *Momentum & Overdrive Gauge*
- **Tampilan:** Meteran *Momentum* di bilah atas masing-masing tim (`1.0×` → `1.5×` → `2.0×` → `OVERDRIVE 3.0×`), disertai efek kilau tepi panel saat aktif.
- **Mekanik:**
  - Jawaban cepat dan tepat menaikkan tingkat *Overdrive*; kesalahan atau jeda terlalu lama menurunkan 1 tingkat.
  - Pada soal terakhir / 15 detik penutup (*Clutch Time*), nilai soal digandakan untuk menjaga peluang *comeback*.
- **Nilai Tambah:** Ringkas, tidak memakan tinggi area tabel, langsung terasa seperti turnamen esport.

## 3. *Power Card* Taktis (*Streak 3× Reward*)
- **Tampilan:** Muncul 1 kartu taktik menyala saat tim mencapai **3× jawaban benar beruntun**:
  - **`⚡ 2× Next Soal`** — menggandakan poin misi berikutnya.
  - **`🛡 Shield`** — melindungi tim dari penalti pengurangan skor bila salah 1×.
  - **`🔒 Ganggu Bantuan / Acak Chip`** — mengunci tombol bantuan atau mengacak ulang posisi chip lawan sekali.
- **Nilai Tambah:** Melatih keputusan strategis remaja tanpa mengacaukan pembacaan soal.

## 4. *Network Node Breach* (Tema Informatika / Sirkuit)
- **Tampilan:** Jalur node sirkuit neon di tengah pemisah panel menuju *Server Core* pusat.
- **Mekanik:** Jawaban benar menyalakan node koneksi tim menuju *Server Core* (atau menggeser persentase dominasi *50% – 50%* secara real-time tiap ada selisih skor).
- **Nilai Tambah:** Sangat selaras dengan mata pelajaran **Informatika SMP**.

## 5. *Target Score + Sudden Death Clash*
- **Tampilan:** Balapan mencapai target poin (mis. **600 poin**) di *progress ring* tim masing-masing.
- **Mekanik:** Jika kedua tim sama-sama mendekati target (mis. `>= 500` poin), bilah berubah menjadi status **`🔥 MATCH POINT`** — soal tercepat berikutnya langsung menentukan juara.

---

## Rekomendasi Penerapan di Excel Arcade
- **Tahap Cepat (semua game Duel):** Terapkan **#2 *Momentum & Overdrive*** + **#5 *Match Point*** di header `.team-head` dan bingkai `.duel`.
- **Tahap Arena Khusus (MATCH Hunter / Puzzle Duel):** Tambahkan **#1 *Connect-3* Heksagon** atau **#3 *Power Card* Taktis**.
