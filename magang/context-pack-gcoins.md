# Knowledge & Context Pack — Proyek G-COINS (Self-Contained Export)

> **Tujuan File Ini:** Paket konteks mandiri (*portable knowledge export*) berisi seluruh fakta teknis, arsitektur, aturan bisnis, skema database, peran pengguna, alur status, dan metrik aktual proyek **G-COINS**.  
> **Cara Pakai di Project Baru:** Salin seluruh folder `magang/` (terutama file ini) ke workspace/project baru tempat penyusunan Laporan Magang agar AI/Antigravity di project baru memiliki konteks 100% akurat tanpa perlu membuka repositori kode G-COINS.

---

## 1. Identitas & Konteks Magang
- **Nama Aplikasi:** G-COINS (*Gramedia Cash Opname Internal System*) — v2.1.0
- **Instansi:** PT Gramedia Asri Media — Toko Gramedia World Karawang (Kode Toko: `10435`)
- **Durasi Magang:** 3 Bulan (Observasi & Ideasi → Analisis & Desain → Fullstack Development → UAT & Deployment)
- **Peran Peserta:** Fullstack Web Developer
- **Stakeholder Lapangan:**
  - **Staff SAC (*Staff Administrative Clerk*):** Pengguna utama & narasumber operasional kasir/keuangan toko (validasi rumus opname, format BACO & KKCL, UAT).
  - **Tim EDP (*Electronic Data Processing*):** Pendamping teknis/IT toko (validasi arsitektur, keamanan, spesifikasi VPS, *deployment*).

---

## 2. Permasalahan & Solusi
- **Masalah Awal (Manual Spreadsheet):** Proses rekonsiliasi kas harian (*cash opname*), pengajuan bon kas kecil, dan pencatatan Dana BRI dilakukan terpisah di Excel. Rawan salah hitung/pembulatan, selisih berulang antar-hari, tidak ada *audit trail*, rawan *self-approval*, dan butuh kerja ulang untuk membuat laporan BACO serta matriks KKCL.
- **Solusi G-COINS:** Aplikasi web internal terintegrasi dengan presisi akuntansi (*integer cents*), 5-item *polymorphic opname engine*, *outstanding variance & resolution ledger*, RBAC 8 role dengan *Segregation of Duties*, *immutable snapshot*, dan ekspor Excel otomatis.

---

## 3. Tech Stack & Metrik Kode Aktual
| Lapisan | Teknologi |
|---|---|
| Backend | Laravel 13.17 (PHP 8.4), Eloquent ORM, Action Pattern (`app/Actions/`) |
| Frontend | React 19.2 + TypeScript 5.7, Inertia.js v3, Laravel Wayfinder |
| UI & Styling | Tailwind CSS v4, shadcn/ui (Radix UI), Lucide Icons, Sonner |
| Database | SQLite (WAL mode, INTEGER cents untuk uang, CUID v2 untuk primary key) |
| Auth & Security | Login NIK + PIN (bcrypt), Cookie Session HTTP-Only (24 jam TTL), CSRF, Spatie Permission |
| Audit & Export | Spatie Activitylog, Maatwebsite/Excel, `@media print` |
| QA & Tooling | Pest PHP 5.2, Larastan/PHPStan 3.9, Laravel Pint 1.27, Vite 8 |
| Server Target | VPS 1 vCPU / 2 GB RAM, Nginx, PHP-FPM, Supervisor |

**Statistik Codebase:**
- **17** Model Eloquent | **26** Migrasi Database
- **47** Action Classes | **16** Controllers
- **26** Halaman Frontend (`.tsx`) | **48** File Test Pest PHP (257+ test cases, 1.006 assertions)

---

## 4. Aktor & Hak Akses (RBAC — 8 Role)
1. **`SYSTEM_ADMIN` (Global / EDP):** Mengelola data toko, konfigurasi item opname, manajemen user lintas toko, audit log. Bukan role transaksi finansial.
2. **`SM` (*Store Manager*):** Otoritas tertinggi per toko — *final sign-off* opname, persetujuan bon, persetujuan *write-off* selisih > Rp 1.000.000 & Dana BRI > Rp 500.000, pembatalan settlement, manajemen user toko.
3. **`SAC` (*Staff Administrative Clerk*):** Operator keuangan/kasir toko — membuka & mengisi sesi opname 5 item, mencairkan bon (`DISBURSED`), mencatat Dana BRI, membuat & membatalkan rekap settlement KKCL, ekspor laporan BACO/KKCL.
4. **`SS` (*Sales Superintendent*):** Supervisor operasional — menyetujui/menolak bon, saksi hitung fisik kas, persetujuan Dana BRI ≤ Rp 500.000 dan *write-off* ≤ Rp 1.000.000.
5. **Requester Roles (`SOA`, `ME`, `CS`, `BM`):** Staff operasional & fasilitas (`Store Operation Associate`, `Mechanical & Electrical`, `Cleaning Service`, `Building Maintenance`) — mengajukan bon kas kecil via HP, mengunggah foto/PDF nota, mengedit draft, menarik kembali (*recall*) bon berstatus `SUBMITTED`.

---

## 5. Modul & Fitur Utama (26 Halaman)
1. **Autentikasi, Dashboard & Profil (`Auth/Login`, `Dashboard`, `Profile/Index`, `Notification/Index`):** Login NIK+PIN, ringkasan operasional berbasis role, pusat notifikasi in-app.
2. **Bon Kas Kecil & Rekap Settlement KKCL (`Voucher/Index`, `Create`, `Edit`, `Show`, `Pending`, `Settlement`, `SettlementIndex`, `SettlementDetail`):**
   - Siklus status: `DRAFT → SUBMITTED → APPROVED → DISBURSED → SETTLED` (mendukung `REJECTED`, *recall* `SUBMITTED → DRAFT`, pembatalan pasca-cair, `REFUNDED`).
   - Nomor dokumen otomatis per toko/bulan, tanggal nota (`receipt_date`), wajib unggah bukti (kompresi WebP otomatis di browser + dukungan PDF).
   - *Selective Bulk Approval* (otomatis mengecualikan bon milik sendiri).
   - Rekap Settlement KKCL format matriks kolumnar per kategori, kolom `Employee Id` menampilkan nama depan + NIK penyetuju (*approver*), ekspor Excel, dan fitur pembatalan settlement (`CancelSettlementAction`) oleh `SAC`/`SM`/`SYSTEM_ADMIN`.
3. **Sub-Ledger Dana BRI (`BriFund/Overview`, `Create`, `Postings`, `Pending`, `EntityDetail`):**
   - Pencatatan arus masuk (*inflow*) & keluar (*outflow*) per `(entity_name, category)` termasuk alokasi kustom.
   - Penguncian otomatis kategori (*read-only*) saat memilih entitas terdaftar, *Zero-Deficit Guard* (anti-minus), dan tombol bantu tarik 100% saldo.
4. **Polymorphic Cash Opname Engine — 5 Item (`Opname/Index`, `Active`, `Show`, `Report`):**
   - **`KAS_KECIL` (*Three Pockets*):** Kas Fisik (brankas) + Bon Gantung (`DISBURSED`) + Net Dana BRI dibandingkan plafon *imprest* (Rp 5.000.000).
   - **`KAS_BESAR` (*Cash Flow Turnover*):** Kas Fisik POS dibandingkan Z-Report + Modal Awal (*Opening Float*) − Setoran Bank/DRO (wajib foto bukti fisik Z-Report).
   - **`ACTIVE_SELLING` (*Consignment*):** Kas Fisik Bazar dibandingkan Modal Awal + Penjualan Konsinyasi − Biaya Event − Setoran Toko.
   - **`MATERAI` (*Stock Count*):** Keping fisik materai kondisi baik dibandingkan Saldo Buku (*Opening + Received − Used − Damaged*).
   - **`GIFT_VOUCHER` (*Serial Stock*):** Lembar fisik voucher dibandingkan kartu stok / rentang nomor seri.
   - Fitur UX: `<CountGrid>` ramah *numpad*, *autosave* (debounce 800ms), `<DailyClosingSwitcher>`, *sticky bottom bar* terpisah (selisih target baseline vs selisih kas aktual), penanganan **Biaya Admin Bank BRI** (*auto carry-forward* & *voucher auto-clearance*), ekspor Excel BACO & cetak `@media print`.
5. **Precision Variance & Resolution Ledger:** Mencatat selisih menggantung lintas hari tanpa osilasi/dobel hitung, dengan penyelesaian `REPLACED` (ganti rugi), `WRITE_OFF` (hapus buku berjenjang), atau `FOUND` (ditemukan).
6. **Administrasi & Tata Kelola (`Admin/Users`, `Admin/StoreSettings`, `Admin/Categories/Index`, `Admin/ImportExport`, `Admin/AuditLogs`):** Manajemen akun, pengaturan toko, master kategori kas kecil, impor/ekspor Excel, dan log audit transaksi finansial.

---

## 6. Ringkasan 17 Aturan Bisnis (*Business Rules*)
1. **No Floating Point:** Semua nilai uang bertipe INTEGER (`_cents`).
2. **Outstanding Variance & Resolution Ledger Formula:** Perhitungan selisih kumulatif bebas osilasi.
3. **Carry-Forward Chain:** Selisih belum selesai otomatis terbawa ke sesi opname berikutnya.
4. **Immutable Snapshot on Approval:** Sesi opname disetujui membekukan seluruh nilai historis.
5. **Anti Self-Approval:** Universal untuk semua role; pemohon tidak boleh menyetujui transaksinya sendiri.
6. **SAC Operational Control:** Kontrol pencatatan mutasi BRI operasional oleh SAC.
7. **Zero-Deficit Guard:** Saldo sub-ledger BRI tidak boleh minus.
8. **Complete Item Definitions:** Setiap sesi opname memuat definisi pecahan/item lengkap sesuai konfigurasi toko.
9. **Valid State Transitions Only:** Transisi status di luar *state machine* ditolak backend.
10. **Audit Trail for All Financial Changes:** Setiap perubahan status bon, opname, BRI, dan pembatalan settlement dicatat di `audit_logs`.
11. **Store Data Isolation:** Global scope `HasStoreScope` mencegah kebocoran data lintas `store_id`.
12. **Document Number Uniqueness:** Nomor dokumen bon/settlement unik per toko dan periode.
13. **Segregation of Duties (SoD) & Anti-Escalation:** Role rendah tidak dapat memodifikasi role sendiri atau membuat akun setara/lebih tinggi.
14. **Polymorphic Opname & Physical Evidence:** Dukungan 5 jenis opname beserta bukti fisik (Z-Report).
15. **Mandatory Receipt Evidence Guard:** Pengajuan bon wajib disertai lampiran struk (gambar/PDF).
16. **Columnar Matrix Settlement & Scope Governance:** Aturan pengelompokan kategori dan atribusi *approver* pada rekap KKCL.
17. **Selective Bulk Actions Safety:** Persetujuan massal tetap menegakkan seluruh validasi keamanan per item.

---

## 7. Daftar 17 Entitas Database (Model Eloquent)
- `Store`, `StoreOpnameConfig`, `OpnameItemDefinition`, `User`, `PettyCashCategory`
- `PettyCashVoucher`, `PettyCashSettlement`
- `BriSubLedger`, `BriCustomAllocation`, `BriFundPosting`
- `CashOpnameSession`, `OpnameItemCount`, `OpnameReferenceLine`, `VarianceResolution`
- `Attachment`, `AuditLog`, `Notification`

---

## 8. Linimasa Pengembangan (3 Bulan)
- **Bulan 1:** Observasi bersama SAC & EDP, perumusan ide G-COINS, analisis kebutuhan & 17 aturan bisnis, desain arsitektur/ERD, wireframe UI/UX, dan setup proyek.
- **Bulan 2:** Fondasi & Auth/RBAC, Modul Bon Kas Kecil, Modul Dana BRI, Engine Cash Opname `KAS_KECIL`, Ekspor Excel BACO, dan Demo Tahap 1 (*baseline release*).
- **Bulan 3:** Polymorphic 5-Item Engine, Variance Ledger, Master Kategori & Rekap KKCL, Biaya Admin Bank BRI, Pembatalan Settlement, Security Hardening, UX Refreshment, Automated Test (48 file / 257+ test) & UAT bersama SAC/EDP, serta Deployment VPS.
