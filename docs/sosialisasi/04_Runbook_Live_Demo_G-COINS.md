# Runbook Live Demo & Panduan Pemateri — Sosialisasi G-COINS

| Informasi | Detail |
|---|---|
| **Acara** | Sosialisasi & Onboarding Operasional Aplikasi G-COINS |
| **Lokasi / Unit** | Toko Gramedia World Karawang (Kode Toko: `10435`) |
| **Tanggal** | 23 Desember 2026 |
| **Estimasi Durasi** | 35–45 Menit (termasuk Live Demo & Tanya Jawab) |
| **Audiens** | Seluruh Tim Toko (`SM`, `SS`, `SAC`, serta Staf Pemohon `SOA / ME / CS / BM`) |
| **Pemateri** | **Aulia Nur Endayani** (SAC) & **Bintang Aditya Ramadhan** (Intern) |
| **Alamat Aplikasi** | `https://gcoins.bintangarama.cloud` |

---

## 1. Checklist Persiapan H-1 (22 Desember 2026)

- [ ] **Cek daftar akun karyawan di server produksi** (`https://gcoins.bintangarama.cloud`): pastikan NIK seluruh staf aktif sudah terdaftar sesuai perannya (`SOA/ME/CS/BM`, `SS`, `SAC`, `SM`) dan PIN awal telah diinformasikan (`123456`).
- [ ] **Siapkan akun & lingkungan demo yang aman**:
  - Jika demo dijalankan di **server produksi**, sepakati 1 transaksi simulasi yang **dibatalkan/dihapus kembali** seusai acara (atau gunakan 1 akun demo khusus / server lokal cadangan agar data kas riil toko tidak tercampur).
  - **Saran terbaik:** Jalankan Live Demo di lingkungan uji / akun demo atau siapkan catatan penghapusan data simulasi segera setelah acara selesai.
- [ ] **Siapkan file contoh di laptop presentasi** (taruh di folder `Desktop\Demo_GCOINS`):
  - `struk_demo.jpg` (1 foto nota belanja operasional contoh yang terang dan jelas).
  - `bukti_transfer_bri.jpg` (1 contoh tangkapan layar bukti mutasi/transfer BRI).
- [ ] **Siapkan materi cetak & file distribusi WA**:
  - Salin file PDF `03_CheatSheet_01_Pemohon.pdf` dan `02_Manual_Guide_G-COINS.pdf` ke HP Aulia/Bintang agar siap langsung dikirim ke grup WA toko selesai acara.
  - Cetak masing-masing 1–2 lembar `03_CheatSheet_02_SS.pdf`, `03_CheatSheet_03_SAC.pdf`, dan `03_CheatSheet_04_SM.pdf` untuk ditempel di area kasir / back-office.
- [ ] **Uji file PowerPoint (`01_Slide_Sosialisasi_Demo_G-COINS.pptx`)** di laptop yang akan dipakai di ruang meeting (pastikan font terbaca jelas dan **Presenter View** aktif agar Speaker Notes terlihat di layar laptop).

---

## 2. Checklist 15 Menit Sebelum Acara (Strategi Multi-Jendela Browser)

Agar demo lintas peran (**Pemohon → SS 1 → SAC → SS 2 → SM**) berjalan mulus **tanpa bolak-balik logout-login di depan peserta**, siapkan 4–5 jendela browser terpisah sebelum peserta masuk:

| Jendela / Profil | Browser yang Dipakai | Peran & Akun Login | Ukuran Layar |
|---|---|---|---|
| **Jendela 1** | Google Chrome (Profil 1) | **Staf Pemohon (SOA)** — mis. Muhamad Nur Shidiq (`089573`) | Perkecil lebar jendela menyerupai layar HP (atau buka DevTools mode Mobile `390×844`) |
| **Jendela 2** | Google Chrome (Incognito) | **Supervisor 1 (SS / PIC)** — mis. Andra Nurhaliza (`101024`) | Layar penuh Desktop |
| **Jendela 3** | Microsoft Edge (Normal) | **Kasir Utama (SAC)** — Aulia Nur Endayani (`101003`) | Layar penuh Desktop |
| **Jendela 4** | Microsoft Edge (InPrivate) | **Supervisor 2 (SS Verifikator)** — mis. Sevila Deliayana (`090610`) | Layar penuh Desktop |
| **Jendela 5** | Chrome (Profil 2) / ganti dari Jendela 4 saat Tahap 4 | **Store Manager (SM)** — Eny Susanti (`004838`) | Layar penuh Desktop |

**Tips Pengaturan Layar Proyektor:**
1. Gunakan mode **Extend Display** (`Win + P` → *Extend*).
2. Jalankan PowerPoint dalam **Presenter View** (slide tampil di proyektor, Speaker Notes tampil di laptop).
3. Saat masuk sesi Live Demo, geser/tampilkan jendela browser ke layar proyektor (`Win + Shift + Panah Kanan/Kiri`), dan perbesar tampilan browser ke `110%–125%` (`Ctrl + +`) agar peserta di barisan belakang bisa membaca nominal dan tombol dengan jelas.

---

## 3. Susunan Acara & Urutan Klik Live Demo (35–45 Menit)

### Pembukaan & Persiapan Semua Staf (Menit 00–07 · Slide 1–4)
- **Slide 1 (Cover) — Bintang (2 mnt):** Buka acara, perkenalkan diri bersama Aulia (SAC), persilakan peserta memindai **QR Code** di layar kanan menuju `gcoins.bintangarama.cloud`.
- **Slide 2 (Mengapa G-COINS?) — Aulia & Bintang (2 mnt):** Aulia sampaikan tantangan pencatatan manual di toko; Bintang perkenalkan 4 pilar G-COINS.
- **Slide 3 (Peta Peran) — Bintang (1,5 mnt):** Tekankan bahwa setiap staf hanya melihat menu sesuai tugasnya, plus 2 aturan pengaman utama (tidak bisa setujui bon sendiri & PIC Opname ≠ SS Penyetuju).
- **Slide 4 (Login & Wajib Ganti PIN) — Bintang (1,5 mnt):** Tunjukkan layar Login & notifikasi kuning **Wajib Ganti PIN Keamanan** (6–14 digit angka, bukan NIK/angka sama/berurutan) serta cara **Tambahkan ke Layar Utama** di Chrome Android / Safari iPhone.

---

### Segmen 1 — Live Demo 1: Bon Kas Kecil & Rekap KKCL (Menit 07–17 · Slide 5–8)

1. **Slide 5–6 (Pengantar Pemohon) — Bintang (2 mnt):** Jelaskan 4 tombol bawah HP pemohon (`Beranda`, `Bon Saya`, `Ajukan`, `Profil`).
2. **[AKSI DEMO 1A — Jendela 1 / SOA] — Bintang (2 mnt):**
   - Klik menu **Ajukan** (`+`).
   - Isi **Nominal:** `35.000`, **Tanggal Struk:** hari ini, **Kategori:** pilih kategori operasional (mis. perlengkapan/operasional), **Keperluan:** `Pembelian lakban dan spidol area display`.
   - Unggah `struk_demo.jpg` pada kolom **Foto / PDF Struk**.
   - Klik **Kirim untuk Persetujuan**.
   - Tunjukkan ke peserta: nomor bon baru (`2612-XX`) langsung muncul di **Bon Saya** dengan status **Menunggu Persetujuan**.
3. **Slide 7 (Alur Persetujuan & Pencairan) — Aulia (1 mnt):** Tunjukkan 5 tahapan status bon & fitur persetujuan/pencairan massal.
4. **[AKSI DEMO 1B — Jendela 2 / SS] — Bintang (1,5 mnt):**
   - Buka menu **Antrean Persetujuan** (tunjukkan badge angka di sidebar).
   - Klik detail bon yang baru masuk, perbesar foto struk, lalu klik **Setujui**.
   - Tunjukkan juga kotak centang kiri untuk **Persetujuan Massal** jika antrean sedang banyak.
5. **[AKSI DEMO 1C — Jendela 3 / SAC] — Aulia (1,5 mnt):**
   - Buka **Daftar Bon** (status bon kini **Siap Dicairkan**).
   - Klik **Cairkan** (tunjukkan opsi **Cairkan Terpilih** untuk pencairan massal).
   - Status berubah **Sudah Dicairkan** dan nominal otomatis menambah **Bon Kas Kecil Gantung** di Dashboard.
6. **Slide 8 & [AKSI DEMO 1D — Jendela 3 / SAC] — Aulia (2 mnt):**
   - Buka menu **Penyelesaian Bon** → jelaskan Tahap 1 (**Ajukan Rekap** → `Menunggu Cair Pusat`, bon tetap dihitung bon gantung di opname).
   - Buka salah satu rekap di **Riwayat Rekap** → tunjukkan format **Matriks KKCL A4 Landscape**, kolom **Employee Id (Nama Penyetuju + NIK)**, tombol **Konfirmasi Dana Cair Pusat** (Tahap 2), **Cetak**, dan **Ekspor Excel**.

---

### Segmen 2 — Live Demo 2: Dana Titipan Rekening BRI (Menit 17–22 · Slide 9–10)

1. **Slide 9–10 — Aulia (2 mnt):** Jelaskan 5 pos dana titipan di rekening BRI (`Transaksi B2B`, `Event & Pameran`, `Active Selling`, `Dana Belum Teridentifikasi`, `Alokasi Khusus`) dan pengaman anti saldo minus.
2. **[AKSI DEMO 2 — Jendela 3 / SAC] — Aulia (3 mnt):**
   - Buka **Mutasi BRI → Ringkasan Saldo** → tunjukkan 5 kartu kategori dan tabel saldo per entitas.
   - Klik satu nama entitas untuk menampilkan riwayat lengkap pemasukan & pengeluarannya.
   - Klik **Catat Mutasi** → tunjukkan perbedaan **Pemasukan** (bisa buat entitas baru) vs **Pengeluaran** (hanya menampilkan entitas bersaldo > Rp 0, kategori otomatis terkunci, dan ada tombol cepat **100%** untuk tarik habis saldo).

---

### Segmen 3 — Live Demo 3: Cash Opname 4 Tahap & BACO (Menit 22–34 · Slide 11–13)

1. **Slide 11–12 — Aulia & Bintang (3 mnt):** Jelaskan Model 3 Kantong Kas Kecil (`Uang Fisik + Bon Gantung + Saldo Bersih BRI = Rp 5.000.000`) dan kolom **Biaya Admin Bank BRI**.
2. **[AKSI DEMO 3A — Jendela 3 / SAC] — Aulia (3,5 mnt):**
   - Buka **Cash Opname → Sesi Aktif** → tunjukkan tab 5 tipe opname di bagian atas (`Kas Kecil`, `Kas Besar`, `Active Selling`, `Stok Materai`, `Gift Voucher`).
   - Pada tab **Kas Kecil**, klik **Buka Sesi** (jika belum terbuka).
   - Ketik beberapa jumlah lembar uang di tabel pecahan menggunakan numpad — tunjukkan total fisik menghitung otomatis dan tersimpan otomatis.
   - Pada kartu **Rekonsiliasi BRI**, tunjukkan kolom **Saldo Rekening Koran**, total dana titipan yang tertarik otomatis, serta kolom **Biaya Admin & Transfer Bank** + tombol pintasan **Buat Bon Biaya Bank**.
   - Pilih **Pemegang Kas (PIC):** `Andra Nurhaliza` → klik **Ajukan**.
3. **Slide 13 & [AKSI DEMO 3B — Lintas 3 Akun] — Bintang & Aulia (5,5 mnt):**
   - **Tahap 2 (Jendela 2 — SS 1 / Andra sebagai PIC):** Buka **Sesi Aktif** → tunjukkan status **Menunggu Konfirmasi PIC** → klik **Konfirmasi Pemegang Kas**.
   - **Tahap 3 (Jendela 4 — SS 2 / Sevila sebagai Verifikator):** Buka **Sesi Aktif** → tunjukkan status **Menunggu Persetujuan SS** (sebutkan bahwa Andra tidak akan melihat tombol setujui di tahap ini karena PIC ≠ Penyetuju) → klik **Setujui Opname**.
   - **Tahap 4 (Jendela 5 — SM / Bu Eny):** Buka **Sesi Aktif** → tunjukkan status **Menunggu Mengetahui SM** → klik **Sahkan Final (Mengetahui)** (sebutkan juga tombol darurat **Tolak ke Draft** bila suatu saat PIC/SS berhalangan).
   - **Lihat BACO:** Klik **Lihat Laporan BACO** → tunjukkan 4 kolom tanda tangan pejabat sudah terisi otomatis, plus tombol **Cetak** dan **Ekspor Excel**.

---

### Penutup, Aksi Hari Ini & Tanya Jawab (Menit 34–45 · Slide 14–17)
- **Slide 14 (4 Tipe Opname Lain & Resolusi Selisih) — Bintang (2 mnt):** Rangkum singkat Kas Besar, Active Selling, Stok Materai, Gift Voucher, serta 3 jalur resolusi selisih.
- **Slide 15 (Administrasi Toko) — Aulia (1,5 mnt):** Tunjukkan sekilas menu **Kelola Pengguna**, **Kategori Kas Kecil**, **Pengaturan Toko**, dan **Log Aktivitas**.
- **Slide 16 (4 Langkah Hari Ini) — Aulia & Bintang (1,5 mnt):** Ajak semua peserta memastikan sudah bisa login & ganti PIN hari ini juga, serta bagikan link PDF Manual & Cheat Sheet di grup WA.
- **Slide 17 (Q&A + QR Code) — Aulia & Bintang (5–10 mnt):** Sesi tanya jawab + pendampingan langsung login/ganti PIN di HP peserta.

---

## 4. Antisipasi Pertanyaan Peserta (Q&A Cepat)

| Pertanyaan Peserta | Jawaban Singkat & Tegas |
|---|---|
| *"Kalau saya lupa PIN bagaimana?"* | Hubungi Aulia (SAC) untuk staf pemohon/SAC, atau Bu Eny (SM) untuk semua peran. PIN akan di-reset, lalu saat login berikutnya Anda diminta membuat PIN pribadi baru. |
| *"Apakah saya bisa melihat bon milik teman lain?"* | Untuk staf pemohon (`SOA/ME/CS/BM`), **tidak bisa**. Anda hanya melihat bon milik Anda sendiri di menu **Bon Saya**. |
| *"Kalau salah pilih kategori saat ajukan bon, apakah harus ditolak dulu?"* | Tidak harus. Selama bon belum selesai direkap KKCL, SS, SAC, atau SM bisa langsung mengubah kategorinya lewat tombol **Ubah Kategori**. |
| *"Kalau bon sudah dicairkan tapi ternyata belanja dibatalkan?"* | SAC/SM klik **Batalkan Bon** → uang dikembalikan ke kasir → SAC konfirmasi pengembalian. Jika perlu diajukan ulang dengan data baru, klik **Buat Ulang Bon** (lampiran otomatis tersalin). |
| *"Bagaimana kalau SS yang jadi PIC sedang cuti/off sebelum konfirmasi opname?"* | Bu Eny (SM) tinggal klik tombol **Tolak ke Draft** di Sesi Aktif → sesi kembali ke SAC → SAC mengganti PIC ke SS lain yang sedang bertugas dan mengajukan ulang. |
| *"Apakah harus instal aplikasi dari Play Store / App Store?"* | Tidak perlu. Cukup buka `gcoins.bintangarama.cloud` di Chrome (Android) atau Safari (iPhone), lalu pilih **Tambahkan ke Layar Utama** agar muncul seperti aplikasi. |

---

## 5. Rencana Cadangan (Backup Plan) Bila Kendala Teknis Terjadi

1. **Wi-Fi ruang meeting lambat atau putus:**
   - Segera aktifkan **Hotspot tethering HP** (pastikan kuota & sinyal 4G/5G stabil sebelum acara).
2. **Server online tidak bisa diakses sesaat:**
   - Slide PowerPoint sudah memuat **screenshot asli setiap layar utama** (`Login`, `Wajib Ganti PIN`, `Beranda & Form Pemohon`, `Antrean Persetujuan`, `Rekap KKCL`, `Ringkasan BRI`, `Sesi Aktif Opname`, `BACO`, dan `Kelola Pengguna`). Anda tetap bisa menjalankan presentasi lengkap dari slide tanpa terputus!
   - Sebagai alternatif lokal, jalankan server lokal di laptop (`php artisan serve`) untuk demo offline.
3. **Jika demo dilakukan di database produksi:**
   - **JANGAN LUPA** setelah acara selesai: hapus/batalkan bon percobaan (atau pastikan seluruh uji coba memakai skenario yang jelas dan disepakati bersama SAC & SM agar tidak memengaruhi saldo Kas Kecil harian).
