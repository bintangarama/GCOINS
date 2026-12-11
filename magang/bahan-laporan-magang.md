# Bahan Lengkap Laporan Magang — Proyek G-COINS

> **Cara menggunakan file ini:** Dokumen ini adalah kerangka dan bahan faktual berbasis kode serta dokumentasi aktual proyek **G-COINS**. Bagian bertanda `[Isi: ...]` perlu dilengkapi dengan data pribadi, kampus, dan struktur resmi instansi.

---

## Metadata & Identitas Laporan

- **Judul Usulan:** *Perancangan dan Implementasi Sistem Informasi Rekonsiliasi Kas Harian (Cash Opname) Berbasis Web pada Toko Gramedia World Karawang (G-COINS)*
- **Nama Mahasiswa / NIM:** `[Isi: Nama & NIM]`
- **Program Studi / Kampus:** `[Isi: Prodi & Universitas]`
- **Tempat Magang:** PT Gramedia Asri Media — Toko Gramedia World Karawang (Kode Toko: `10435`)
- **Durasi Magang:** 3 Bulan (`[Isi: Tanggal Mulai – Tanggal Selesai]`)
- **Peran:** Fullstack Web Developer
- **Stakeholder Lapangan:** Staff **SAC** (*Staff Administrative Clerk*) & Tim **EDP** (*Electronic Data Processing*)

---

## BAB I — PENDAHULUAN

### 1.1 Latar Belakang
Operasional toko ritel berskala besar seperti Toko Gramedia World Karawang melibatkan perputaran uang tunai dan instrumen setara kas setiap harinya, mencakup **Kas Kecil (*Petty Cash*)**, **Kas Besar (POS)**, **Active Selling (Konsinyasi/Bazar)**, **Stok Materai**, serta **Gift Voucher**. Di samping itu, operasional harian juga mengelola pengajuan bon kas kecil oleh staff toko serta pencatatan dana titipan/mutasi melalui **Dana BRI**.

Sebelumnya, proses rekonsiliasi harian (*cash opname*), pelacakan bon gantung, hingga penyusunan rekap pelunasan (KKCL) dan Berita Acara Cash Opname (BACO) masih dilakukan secara manual menggunakan file spreadsheet (Excel) terpisah. Pendekatan manual tersebut menimbulkan beberapa permasalahan operasional:
1. **Risiko kesalahan perhitungan dan selisih berulang**, termasuk potensi selisih desimal atau selisih kas yang tidak terlacak penyelesaiannya antar-hari.
2. **Lemahnya jejak audit (*audit trail*)**, sehingga sulit menelusuri siapa yang mengubah angka, menyetujui bon, atau membatalkan rekap.
3. **Risiko pelanggaran pemisahan tugas (*Segregation of Duties*)**, seperti potensi persetujuan bon oleh pemohon itu sendiri (*self-approval*).
4. **Ketidakefisienan pelaporan**, karena staff SAC harus menyalin ulang data bon dan opname secara manual untuk membuat laporan BACO dan matriks KKCL.

Untuk menjawab permasalahan tersebut, selama periode magang 3 bulan dikembangkan aplikasi internal berbasis web bernama **G-COINS (*Gramedia Cash Opname Internal System*)** bersama staff SAC (sebagai representasi kebutuhan operasional) dan tim EDP (sebagai pendamping teknis dan infrastruktur).

### 1.2 Rumusan Masalah
1. Bagaimana merancang dan membangun sistem rekonsiliasi kas harian berbasis web yang mampu mengakomodasi 5 objek *cash opname* (`KAS_KECIL`, `KAS_BESAR`, `ACTIVE_SELLING`, `MATERAI`, `GIFT_VOUCHER`) secara presisi?
2. Bagaimana mengintegrasikan alur pengajuan Bon Kas Kecil, Sub-Ledger Dana BRI, dan pelacakan selisih kas (*Variance Ledger*) ke dalam satu sistem dengan kontrol akses berlapis (*Segregation of Duties*)?
3. Bagaimana menyediakan pelaporan operasional otomatis (ekspor Excel BACO & matriks KKCL) serta jejak audit yang tidak dapat dimanipulasi?

### 1.3 Batasan Masalah
- Sistem dikembangkan khusus untuk operasional internal PT Gramedia Asri Media (implementasi awal di Toko Gramedia World Karawang, kode `10435`), namun arsitektur database sudah disiapkan mendukung banyak toko (*multi-store ready*).
- Fokus utama mencakup modul Autentikasi & RBAC, Bon Kas Kecil & Rekap Settlement KKCL, Sub-Ledger Dana BRI, Polymorphic Cash Opname 5 Item, Precision Variance Ledger, Audit Log, Notifikasi, dan Ekspor Excel.
- Sistem tidak terintegrasi langsung ke *payment gateway* bank atau mesin kasir POS secara *real-time* (data Z-Report dan mutasi bank dimasukkan dengan bukti fisik/foto yang terverifikasi).

### 1.4 Tujuan & Manfaat
- **Tujuan:** Menghasilkan aplikasi web G-COINS yang akurat secara akuntansi, aman secara otorisasi, cepat digunakan di perangkat PC kasir maupun ponsel staff, serta terdokumentasi dan teruji otomatis.
- **Manfaat bagi Instansi (SAC & Manajemen Toko):** Mempercepat *closing* harian, menghilangkan kesalahan hitung manual, memperjelas pelacakan bon gantung & selisih kas, serta mempermudah penyusunan laporan BACO dan KKCL.
- **Manfaat bagi Tim EDP:** Memperoleh sistem internal yang ringan (dapat berjalan di VPS 1 vCPU / 2 GB RAM), terstandarisasi, mudah dipelihara, dan dilengkapi dokumentasi teknis lengkap.

---

## BAB II — GAMBARAN UMUM INSTANSI & PELAKSANAAN MAGANG

### 2.1 Profil Singkat Instansi
- `[Isi: Sejarah singkat, visi/misi, alamat, dan struktur organisasi Toko Gramedia World Karawang (Kode 10435)]`

### 2.2 Peran Peserta Magang & Kolaborasi Stakeholder
Selama 3 bulan magang, peserta berperan sebagai **Fullstack Web Developer** yang bertanggung jawab mulai dari analisis masalah, perancangan sistem & database, pengembangan backend & frontend, pengujian otomatis, hingga pendampingan *deployment*.

Kolaborasi dengan stakeholder internal toko:
1. **Staff SAC (*Staff Administrative Clerk*):** Berperan sebagai *domain expert* dan calon pengguna utama. Memberikan penjelasan alur kerja operasional kasir/admin, validasi rumus opname (*Three Pockets*, biaya admin bank BRI, format BACO & KKCL), serta melakukan uji penerimaan pengguna (UAT).
2. **Tim EDP (*Electronic Data Processing*):** Berperan sebagai pendamping teknis/IT toko. Memberikan arahan terkait kebijakan keamanan internal, spesifikasi perangkat keras & server VPS, validasi arsitektur database, serta pendampingan *deployment* ke lingkungan produksi.

### 2.3 Ringkasan Tahapan Pelaksanaan (3 Bulan)
- **Bulan 1 (Minggu 1–4):** Observasi operasional, pencarian ide, perumusan 17 aturan bisnis, perancangan arsitektur, ERD, dan wireframe UI/UX.
- **Bulan 2 (Minggu 5–8):** Pengembangan inti (*Foundation*, Auth/RBAC, Modul Bon Kas Kecil, Modul Dana BRI, Engine Cash Opname `KAS_KECIL`, Ekspor Excel BACO, dan Demo Tahap 1).
- **Bulan 3 (Minggu 9–13):** Ekspansi *Polymorphic 5-Item Engine*, *Variance Resolution Ledger*, Master Kategori & Rekap Matrix KKCL, Biaya Admin Bank BRI, Pembatalan Settlement, *Security Hardening*, *Automated Testing* & UAT, serta *Deployment* VPS.

---

## BAB III — ANALISIS DAN PERANCANGAN SISTEM

*(Sumber detail untuk melengkapi bab ini tersedia di folder `docs/`, khususnya [01-business-process.md](file:///d:/Kuli-Proyek/gcoins/docs/01-business-process.md), [04-users-and-roles.md](file:///d:/Kuli-Proyek/gcoins/docs/04-users-and-roles.md), [05-business-rules.md](file:///d:/Kuli-Proyek/gcoins/docs/05-business-rules.md), [06-workflow-state-machine.md](file:///d:/Kuli-Proyek/gcoins/docs/06-workflow-state-machine.md), [08-erd.md](file:///d:/Kuli-Proyek/gcoins/docs/08-erd.md), dan [09-system-architecture.md](file:///d:/Kuli-Proyek/gcoins/docs/09-system-architecture.md).)*

### 3.1 Perbandingan Sistem Berjalan vs Sistem Usulan
| Aspek | Sistem Berjalan (Spreadsheet Manual) | Sistem Usulan (G-COINS) |
|---|---|---|
| Pencatatan Nominal | Angka desimal rawan salah ketik/rumus terhapus | INTEGER cents (`_cents`), presisi mutlak tanpa *floating-point* |
| Pengajuan Bon | Formulir kertas/chat manual, sulit melacak bon gantung | Siklus status digital (`DRAFT → SETTLED`) + foto bukti terkompresi WebP/PDF |
| Kontrol Akses | Tidak ada pemisahan tugas otomatis | RBAC 8 Role dengan *Segregation of Duties* & *Anti Self-Approval* |
| Opname 5 Item | File terpisah untuk tiap jenis kas/stok | 1 *Polymorphic Engine* terpadu untuk 5 objek opname |
| Selisih Kas | Rawan dihitung ulang/dobel pada hari berikutnya | *Outstanding Variance & Resolution Ledger* dengan *carry-forward chain* |
| Jejak Audit | Tidak terekam secara sistematis | *Immutable Snapshot* saat approval + tabel `audit_logs` otomatis |

### 3.2 Aktor & Hak Akses (RBAC — 8 Role)
1. **SYSTEM_ADMIN (EDP/IT):** Manajemen toko, konfigurasi sistem, manajemen pengguna lintas toko, dan pemantauan audit log.
2. **SM (*Store Manager*):** Persetujuan tingkat tinggi (Dana BRI > Rp 500.000, *write-off* selisih > Rp 1.000.000, persetujuan opname & bon, pembatalan settlement).
3. **SS (*Sales Superintendent*):** Supervisor operasional — menyetujui bon kas kecil, persetujuan Dana BRI ≤ Rp 500.000, dan penyelesaian selisih ≤ Rp 1.000.000.
4. **SAC (*Staff Administrative Clerk*):** Pengelola kasir/admin — mencairkan bon, mencatat Dana BRI, menjalankan opname harian 5 item, membuat rekap settlement KKCL, dan ekspor laporan.
5. **Requester Roles (`SOA`, `ME`, `CS`, `BM`):** Staff operasional toko yang mengajukan bon kas kecil melalui ponsel dan memantau status pengajuannya.

### 3.3 Aturan Bisnis Inti (*Business Rules / Invariants*)
Sistem menegakkan **17 aturan bisnis utama** (rincian lengkap di [05-business-rules.md](file:///d:/Kuli-Proyek/gcoins/docs/05-business-rules.md)), di antaranya yang paling krusial:
- **Financial Precision:** Seluruh nilai uang disimpan sebagai INTEGER sen (`_cents`), dilarang memakai `float`/`double`.
- **Anti Self-Approval & SoD:** Pengguna dilarang menyetujui bon atau transaksi yang diajukannya sendiri.
- **Zero-Deficit Guard:** Pengeluaran (*outflow*) Dana BRI tidak boleh melebihi saldo aktif entitas tersebut.
- **Immutable Snapshot:** Sesi opname yang telah disetujui membekukan seluruh angka (fisik, bon gantung, BRI, selisih) sehingga tidak terpengaruh transaksi di masa depan.
- **Carry-Forward & Resolution Ledger:** Selisih yang belum terselesaikan dibawa secara presisi ke periode berikutnya dan diselesaikan melalui status `REPLACED`, `WRITE_OFF`, atau `FOUND`.
- **Store Data Isolation:** Setiap query data secara otomatis dibatasi per `store_id` melalui *Global Scope*.
- **Mandatory Receipt Guard:** Pengajuan bon wajib melampirkan bukti nota yang sah (foto/PDF).

### 3.4 Arsitektur Sistem
G-COINS menggunakan arsitektur **Modern Monolith** (Laravel 13 + Inertia.js v3 + React 19) dengan pemisahan logika bisnis ke dalam **Action Classes** (`app/Actions/`):

```mermaid
flowchart LR
    U["Browser Pengguna (Desktop PC / Mobile)"] -->|HTTPS + Cookie Session| N["Nginx + PHP-FPM"]
    N --> C["Thin Controllers (16)"]
    C --> P["RBAC & Policies (Spatie)"]
    C --> A["Action Classes (47)"]
    A --> M["Eloquent Models (17) + HasStoreScope"]
    M --> DB[("SQLite WAL Mode (26 Migrations)")]
    A --> AUD["Audit Logs & Notifications"]
    C -->|Inertia Props JSON| R["React 19 + TypeScript + shadcn/ui (26 Pages)"]
```

### 3.5 Ringkasan Desain Database (17 Entitas)
Kelompok tabel utama yang dirancang:
- **Master & Organisasi:** `stores`, `users`, `store_opname_configs`, `opname_item_definitions`, `petty_cash_categories`
- **Modul Bon & Settlement:** `petty_cash_vouchers`, `petty_cash_settlements`
- **Modul Dana BRI:** `bri_sub_ledgers`, `bri_custom_allocations`, `bri_fund_postings`
- **Modul Cash Opname & Selisih:** `cash_opname_sessions`, `opname_item_counts`, `opname_reference_lines`, `variance_resolutions`
- **Sistem & Tata Kelola:** `attachments`, `audit_logs`, `notifications`

*(Diagram ERD lengkap dapat disalin langsung dari [08-erd.md](file:///d:/Kuli-Proyek/gcoins/docs/08-erd.md).)*

---

## BAB IV — IMPLEMENTASI DAN PENGUJIAN

### 4.1 Lingkungan Pengembangan & Teknologi
| Lapisan | Teknologi & Versi |
|---|---|
| Backend Framework | Laravel 13.17 (PHP 8.4) |
| Frontend Framework | React 19.2 + TypeScript 5.7 |
| Bridge SPA | Inertia.js v3 + Laravel Wayfinder |
| UI & Styling | Tailwind CSS v4 + shadcn/ui (Radix UI) + Lucide Icons |
| Database | SQLite (WAL Mode, INTEGER cents, CUID v2) |
| Paket Pendukung | Spatie Permission, Spatie Activitylog, Maatwebsite/Excel |
| Pengujian & Kualitas | Pest PHP 5.2, Larastan/PHPStan 3.9, Laravel Pint 1.27 |
| Infrastruktur Target | VPS (1 vCPU / 2 GB RAM), Nginx, PHP-FPM, Supervisor |

### 4.2 Implementasi Modul Utama & Daftar Screenshot yang Disarankan
Untuk memperkaya Bab IV, ambil *screenshot* dari 6 modul utama berikut:
1. **Autentikasi & Dashboard Berbasis Peran** (`Auth/Login.tsx`, `Dashboard.tsx`) — menunjukkan login NIK + PIN dan ringkasan angka sesuai role.
2. **Modul Bon Kas Kecil & Persetujuan Massal** (`Voucher/Index.tsx`, `Voucher/Create.tsx`, `Voucher/Pending.tsx`, `Voucher/Show.tsx`) — menunjukkan upload nota terkompresi, *bulk approval*, dan riwayat status.
3. **Modul Rekap Settlement KKCL & Ekspor Matrix** (`Voucher/Settlement.tsx`, `Voucher/SettlementDetail.tsx`) — menunjukkan pengelompokan kategori, atribut *approver*, fitur pembatalan settlement, serta hasil file Excel matriks KKCL.
4. **Modul Sub-Ledger Dana BRI** (`BriFund/Overview.tsx`, `BriFund/Create.tsx`, `BriFund/EntityDetail.tsx`) — menunjukkan saldo per entitas, penguncian kategori otomatis, dan tombol bantu penarikan 100%.
5. **Modul Cash Opname 5 Item & Variance Ledger** (`Opname/Active.tsx`, `Opname/Show.tsx`, `Opname/Report.tsx`) — menunjukkan grid hitung pecahan uang ramah *numpad*, *switcher* 5 item, *sticky bottom bar* (baseline gap vs cash discrepancy), dan hasil ekspor Excel BACO.
6. **Panel Administrasi & Audit Trail** (`Admin/Users.tsx`, `Admin/Categories/Index.tsx`, `Admin/AuditLogs.tsx`) — menunjukkan manajemen akun, kategori, dan jejak audit transaksi.

### 4.3 Strategi & Hasil Pengujian
Pengujian dilakukan dalam 3 lapisan:
1. **Automated Testing (Pest PHP):** Terdapat **48 file pengujian** (unit test & feature test) yang mencakup 257+ skenario uji dan 1.006+ assertions (validasi rumus akuntansi integer cents, 5-item opname engine, *variance resolution*, *anti self-approval*, *zero-deficit guard*, *settlement rollback*, dan isolasi data toko). Seluruh pengujian lulus 100%.
2. **Static Analysis & Code Quality:** Verifikasi tipe backend menggunakan Larastan/PHPStan, tipe frontend menggunakan `tsc --noEmit`, dan konsistensi gaya kode menggunakan Laravel Pint.
3. **User Acceptance Testing (UAT):** Dilakukan langsung bersama staff SAC dan tim EDP dengan simulasi operasional harian (pengajuan bon oleh staff, persetujuan supervisor, pencairan & pencatatan BRI oleh SAC, opname harian 5 item, penanganan biaya admin bank BRI, rekap KKCL, hingga ekspor Excel).

*(Detail skenario pengujian tersedia di [12-testing-strategy.md](file:///d:/Kuli-Proyek/gcoins/docs/12-testing-strategy.md).)*

---

## BAB V — PENUTUP

### 5.1 Kesimpulan
1. Sistem **G-COINS** berhasil dirancang dan diimplementasikan selama periode magang 3 bulan melalui kolaborasi intensif bersama staff SAC dan tim EDP Toko Gramedia World Karawang (`10435`).
2. Aplikasi mampu mendigitalisasi seluruh siklus pengelolaan kas toko—mulai dari Bon Kas Kecil, Rekap Settlement KKCL, Sub-Ledger Dana BRI, hingga *Cash Opname* 5 item (`KAS_KECIL`, `KAS_BESAR`, `ACTIVE_SELLING`, `MATERAI`, `GIFT_VOUCHER`)—dengan presisi akuntansi berbasis *integer cents*.
3. Penerapan 17 aturan bisnis, kontrol akses 8 peran (*Segregation of Duties*), *immutable snapshot*, dan *audit log* telah terverifikasi melalui 48 file pengujian otomatis (Pest PHP) serta UAT bersama pengguna akhir.

### 5.2 Saran Pengembangan Selanjutnya (Phase 10)
1. Pengembangan dasbor analitik tren pengeluaran kas kecil dan frekuensi selisih kas lintas bulan untuk membantu evaluasi manajemen toko.
2. Dukungan *Progressive Web App* (PWA) / *offline draft* untuk memudahkan staff lantai toko mengajukan bon saat koneksi jaringan tidak stabil.
3. Ekspansi penerapan (*rollout*) ke cabang Toko Gramedia lainnya dengan memanfaatkan arsitektur multi-toko (`store_id`) yang telah disiapkan.

---

## Daftar File Referensi di Repo untuk Lampiran Laporan
- Gambaran Proyek: [docs/00-project-overview.md](file:///d:/Kuli-Proyek/gcoins/docs/00-project-overview.md)
- Proses Bisnis: [docs/01-business-process.md](file:///d:/Kuli-Proyek/gcoins/docs/01-business-process.md)
- Hak Akses & Role: [docs/04-users-and-roles.md](file:///d:/Kuli-Proyek/gcoins/docs/04-users-and-roles.md)
- 17 Aturan Bisnis: [docs/05-business-rules.md](file:///d:/Kuli-Proyek/gcoins/docs/05-business-rules.md)
- State Machine: [docs/06-workflow-state-machine.md](file:///d:/Kuli-Proyek/gcoins/docs/06-workflow-state-machine.md)
- ERD & Desain Database: [docs/08-erd.md](file:///d:/Kuli-Proyek/gcoins/docs/08-erd.md) & [docs/07-database-design.md](file:///d:/Kuli-Proyek/gcoins/docs/07-database-design.md)
- Arsitektur Sistem: [docs/09-system-architecture.md](file:///d:/Kuli-Proyek/gcoins/docs/09-system-architecture.md)
- SOP Biaya Admin Bank BRI: [docs/15-sop-biaya-admin-bank-opname.md](file:///d:/Kuli-Proyek/gcoins/docs/15-sop-biaya-admin-bank-opname.md)
