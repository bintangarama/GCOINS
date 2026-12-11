# Logbook Harian Magang (3 Bulan — 65 Hari Kerja)

- **Proyek:** G-COINS (*Gramedia Cash Opname Internal System*)
- **Instansi:** PT Gramedia Asri Media — Toko Gramedia World Karawang (`10435`)
- **Peran:** Fullstack Web Developer (kolaborasi dengan **Staff SAC** & **Tim EDP**)
- **Catatan:** Kolom `Tanggal` dapat diisi sesuai kalender hari kerja magang (Senin–Jumat, 13 minggu).

---

## BULAN 1 — Observasi, Ideasi, Analisis Kebutuhan & Desain (Hari 1–22)

### Minggu 1: Orientasi & Observasi Operasional
| Hari | Tanggal | Judul Kegiatan | Deskripsi Aktifitas Secara Detail | Hasil Pembelajaran / Technical Skills yang Didapat |
|---|---|---|---|---|
| 1 | [Tgl] | Orientasi Lingkungan Kerja & Pengenalan Tim | Pengenalan struktur operasional Toko Gramedia World Karawang serta perkenalan dengan pembimbing lapangan dari tim SAC dan EDP. | Pemahaman alur kerja ritel dan komunikasi profesional lintas divisi (operasional & IT). |
| 2 | [Tgl] | Observasi Proses Cash Opname Manual | Mengamati langsung proses *closing* kas harian yang dilakukan staff SAC menggunakan spreadsheet Excel untuk Kas Kecil dan Kas Besar. | *Business process mapping* (*as-is*), pemahaman istilah operasional ritel (BACO, KKCL, DRO). |
| 3 | [Tgl] | Wawancara Kendala Operasional bersama SAC | Melakukan sesi tanya jawab dengan staff SAC untuk menggali kendala pencatatan manual: bon gantung, selisih berulang, dan rekap dana BRI. | *Requirement elicitation*, identifikasi *pain points* pengguna operasional. |
| 4 | [Tgl] | Diskusi Infrastruktur & Kebutuhan Teknis bersama EDP | Berdiskusi dengan tim EDP mengenai spesifikasi server target (VPS 1 vCPU / 2 GB RAM), perangkat pengguna (PC kasir & HP staff), dan standar keamanan internal. | Analisis *non-functional requirements* (performa, keamanan, kompatibilitas perangkat). |
| 5 | [Tgl] | Perumusan Ide & Ruang Lingkup Proyek G-COINS | Merumuskan konsep aplikasi web internal **G-COINS** sebagai pengganti spreadsheet manual dan mempresentasikan cakupan proyek kepada SAC & EDP. | *Project scoping*, penyusunan proposal solusi digital, dan *stakeholder alignment*. |

### Minggu 2: Analisis Kebutuhan Fungsional & Aturan Bisnis
| Hari | Tanggal | Judul Kegiatan | Deskripsi Aktifitas Secara Detail | Hasil Pembelajaran / Technical Skills yang Didapat |
|---|---|---|---|---|
| 6 | [Tgl] | Pemetaan Aktor & Hak Akses (RBAC) | Menyusun matriks peran dan kewenangan untuk 8 role (`SYSTEM_ADMIN`, `SM`, `SS`, `SAC`, `SOA`, `ME`, `CS`, `BM`) bersama SAC dan EDP. | Perancangan *Role-Based Access Control* (RBAC) dan prinsip *Segregation of Duties* (SoD). |
| 7 | [Tgl] | Perancangan Alur Status Bon Kas Kecil | Memetakan siklus hidup bon kas kecil (`DRAFT → SUBMITTED → APPROVED → DISBURSED → SETTLED`) beserta aturan pembatalan/penolakan. | Pemodelan *State Machine* dan validasi transisi status bisnis. |
| 8 | [Tgl] | Analisis Alur Sub-Ledger Dana BRI | Merumuskan pencatatan arus masuk/keluar Dana BRI per entitas & kategori serta batas persetujuan berjenjang (`SS` ≤ 500rb, `SM` > 500rb). | Perancangan buku besar pembantu (*sub-ledger*) dan aturan *Zero-Deficit Guard* (anti-minus). |
| 9 | [Tgl] | Perumusan Formula Akuntansi Opname Kas | Mempelajari rumus *Three Pockets* (Kas Fisik + Bon Gantung + Net BRI) dan mekanisme *carry-forward* selisih bersama staff SAC. | Akuntansi kas operasional dan standar presisi finansial berbasis *integer cents*. |
| 10 | [Tgl] | Penyusunan & Validasi Aturan Bisnis (*Business Rules*) | Mendokumentasikan aturan bisnis inti (anti *self-approval*, *immutable snapshot*, isolasi data toko, jejak audit) dan memvalidasinya ke SAC & EDP. | Penulisan spesifikasi *business invariants* dan *compliance* audit internal. |

### Minggu 3: Perancangan Arsitektur & Database
| Hari | Tanggal | Judul Kegiatan | Deskripsi Aktifitas Secara Detail | Hasil Pembelajaran / Technical Skills yang Didapat |
|---|---|---|---|---|
| 11 | [Tgl] | Perancangan Arsitektur Aplikasi Fullstack | Menentukan arsitektur modern monolith menggunakan Laravel 13, Inertia.js v3, React 19 + TypeScript, dan pola *Action Classes*. | *Software architecture design*, *Thin Controller + Action Pattern*, konsep SPA dengan Inertia.js. |
| 12 | [Tgl] | Perancangan ERD Entitas Transaksi Utama | Merancang relasi tabel inti (`stores`, `users`, `petty_cash_vouchers`, `bri_sub_ledgers`, `bri_fund_postings`, `cash_opname_sessions`). | *Database modeling* (ERD), normalisasi data, dan desain *multi-tenant* (`store_id`). |
| 13 | [Tgl] | Perancangan Tabel Pendukung & Audit Trail | Melengkapi desain tabel pecahan uang, referensi opname, resolusi selisih, lampiran, notifikasi, dan `audit_logs` dengan strategi ID CUID v2. | Desain skema *audit-ready*, penggunaan CUID v2, dan *JSON snapshot* untuk data historis. |
| 14 | [Tgl] | Perancangan Keamanan Autentikasi & Storage | Menentukan mekanisme login NIK + PIN, *cookie session* 24 jam, proteksi CSRF, dan kompresi foto bukti nota ke WebP. | *Web security fundamentals* (session, CSRF, bcrypt) dan optimasi *file storage*. |
| 15 | [Tgl] | Review Desain Teknis bersama Tim EDP | Mempresentasikan rancangan arsitektur dan ERD kepada tim EDP untuk mendapatkan persetujuan sebelum tahap desain antarmuka. | *Technical design review* dan adaptasi desain berdasarkan umpan balik tim IT. |

### Minggu 4: Perancangan UI/UX & Persiapan Lingkungan Kerja
| Hari | Tanggal | Judul Kegiatan | Deskripsi Aktifitas Secara Detail | Hasil Pembelajaran / Technical Skills yang Didapat |
|---|---|---|---|---|
| 16 | [Tgl] | Wireframing Layout Utama & Navigasi Responsif | Merancang tata letak halaman Login, Dashboard per role, sidebar desktop untuk SAC/EDP, dan *mobile drawer* untuk staff lantai toko. | *Responsive UI/UX design* (mobile-first & desktop-first ergonomics). |
| 17 | [Tgl] | Wireframing Modul Bon Kas Kecil | Merancang tampilan daftar bon, form pengajuan cepat + unggah foto nota, dan kartu persetujuan (*approval*) yang mudah dipakai di HP. | Desain form ergonomis dan *mobile approval workflow*. |
| 18 | [Tgl] | Wireframing Lembar Kerja Cash Opname | Merancang tampilan *CountGrid* pecahan uang yang ramah *numpad* keyboard dengan ringkasan total *sticky* di bagian bawah layar. | *Keyboard-first UX design* untuk kecepatan input kasir/admin. |
| 19 | [Tgl] | Wireframing Modul Dana BRI & Panel Admin | Merancang tampilan ringkasan saldo entitas BRI, form mutasi *inflow/outflow*, manajemen pengguna, dan halaman Audit Log. | Desain visualisasi data finansial dan *status badge* semantik. |
| 20 | [Tgl] | Validasi Prototype UI/UX bersama SAC & EDP | Mempresentasikan seluruh wireframe kepada SAC & EDP serta menyesuaikan istilah antarmuka ke bahasa operasional toko Indonesia. | *UX writing*, *usability feedback loop*, dan penyelarasan terminologi domain. |
| 21 | [Tgl] | Finalisasi Dokumentasi Spesifikasi Proyek | Merapikan seluruh dokumen spesifikasi teknis dan fungsional ke dalam folder `docs/` sebagai acuan tunggal selama pengembangan. | *Technical documentation* terstruktur (SRS, ERD, Business Rules, Roadmap). |
| 22 | [Tgl] | Setup Lingkungan & Inisialisasi Proyek | Menyiapkan proyek Laravel 13, React 19, TypeScript, Tailwind CSS v4, shadcn/ui, SQLite WAL mode, Git, Pint, dan PHPStan. | *Project scaffolding*, konfigurasi Vite, SQLite WAL mode, dan *tooling* kualitas kode. |

---

## BULAN 2 — Pengembangan Inti (*Core Fullstack Development*) (Hari 23–44)

### Minggu 5: Fondasi Backend, Autentikasi & Manajemen Pengguna
| Hari | Tanggal | Judul Kegiatan | Deskripsi Aktifitas Secara Detail | Hasil Pembelajaran / Technical Skills yang Didapat |
|---|---|---|---|---|
| 23 | [Tgl] | Implementasi Migrasi Database & Global Scope | Membuat migrasi tabel fondasi dan menerapkan *trait* `HasStoreScope` agar setiap query otomatis terisolasi per `store_id`. | Laravel Migrations, Eloquent *Global Scopes*, dan isolasi data *multi-store*. |
| 24 | [Tgl] | Pembuatan Database Seeder Operasional | Membuat seeder data Toko Gramedia World Karawang (`10435`), 11 pecahan uang Kas Kecil, serta akun awal untuk tiap role bersama SAC. | Laravel Seeders & Factories untuk inisialisasi data operasional. |
| 25 | [Tgl] | Implementasi Autentikasi NIK + PIN | Membangun `LoginAction`, middleware autentikasi, *cookie session* HTTP-Only 24 jam, dan halaman `Auth/Login.tsx`. | *Custom authentication* di Laravel, hashing bcrypt, dan Inertia form handling. |
| 26 | [Tgl] | Konfigurasi RBAC & Policies | Mengimplementasikan Spatie Laravel-Permission untuk 8 role, konstanta `REQUESTER_ROLES`, serta Laravel Policies untuk proteksi endpoint. | Spatie Permission, *Authorization Policies*, dan pencegahan akses tidak sah. |
| 27 | [Tgl] | Pengembangan Layout Utama & Manajemen User | Membangun `AppLayout`, `Dashboard.tsx`, dan halaman `Admin/Users.tsx` (CRUD user, reset PIN, aktif/nonaktif akun). | React + TypeScript, komponen shadcn/ui, dan *role-aware navigation*. |

### Minggu 6: Modul Bon Kas Kecil (*Petty Cash Voucher*)
| Hari | Tanggal | Judul Kegiatan | Deskripsi Aktifitas Secara Detail | Hasil Pembelajaran / Technical Skills yang Didapat |
|---|---|---|---|---|
| 28 | [Tgl] | Backend Pengajuan Bon & Nomor Dokumen Otomatis | Membuat model `PettyCashVoucher`, `CreateVoucherAction`, dan generator nomor bon sekuensial unik per toko/bulan. | *Action Pattern*, *database transactions*, dan *unique constraint handling*. |
| 29 | [Tgl] | Implementasi Unggah & Kompresi Foto Bukti WebP | Membangun fitur kompresi gambar otomatis ke format WebP di browser sebelum diunggah ke server sebagai lampiran bon. | HTML5 Canvas API, optimasi *client-side upload*, dan Laravel File Storage. |
| 30 | [Tgl] | Frontend Daftar, Form Pengajuan & Edit Bon | Membangun halaman `Voucher/Index.tsx`, `Voucher/Create.tsx`, dan `Voucher/Edit.tsx` lengkap dengan filter status dan validasi input. | State management React, validasi form real-time, dan *table filtering*. |
| 31 | [Tgl] | Alur Persetujuan, Pencairan & Anti Self-Approval | Mengimplementasikan `ApproveVoucherAction`, `RejectVoucherAction`, `DisburseVoucherAction` dengan validasi *Anti Self-Approval* dan pencatatan `AuditLog`. | Penegakan aturan bisnis di backend, Spatie Activitylog, dan sistem notifikasi in-app. |
| 32 | [Tgl] | Halaman Approval Bon & Pengujian Otomatis | Membangun `Voucher/Pending.tsx`, `Voucher/Show.tsx`, serta menulis *feature test* Pest PHP untuk siklus hidup bon. | Pest PHP testing (skenario positif, negatif, dan transisi status ilegal). |

### Minggu 7: Modul Sub-Ledger Dana BRI
| Hari | Tanggal | Judul Kegiatan | Deskripsi Aktifitas Secara Detail | Hasil Pembelajaran / Technical Skills yang Didapat |
|---|---|---|---|---|
| 33 | [Tgl] | Migrasi & Model Sub-Ledger Dana BRI | Membuat struktur tabel dan model `BriSubLedger`, `BriCustomAllocation`, dan `BriFundPosting` untuk pencatatan saldo per entitas. | Relasi Eloquent kompleks dan perancangan pencatatan saldo *sub-ledger*. |
| 34 | [Tgl] | Logika Posting Inflow/Outflow & Zero-Deficit Guard | Membangun Action posting Dana BRI dengan pengecekan saldo anti-minus dan persetujuan berjenjang (`SS` vs `SM`). | Validasi integritas saldo finansial di dalam transaksi database (*atomic operations*). |
| 35 | [Tgl] | Halaman Ringkasan & Detail Entitas Dana BRI | Membangun `BriFund/Overview.tsx` dan `BriFund/EntityDetail.tsx` untuk memantau saldo mengendap serta riwayat mutasi tiap entitas. | Pengolahan agregasi data di backend dan penyajian tabel ringkasan interaktif. |
| 36 | [Tgl] | Form Transaksi, Penguncian Kategori & Antrean Approval | Membangun `BriFund/Create.tsx`, `BriFund/Postings.tsx`, `BriFund/Pending.tsx` dengan *auto-lock* kategori entitas dan tombol tarik 100% saldo. | *Dynamic form behavior* di React dan pencegahan *human error* pada input transaksi. |
| 37 | [Tgl] | Automated Testing Modul Dana BRI | Menulis *feature test* Pest PHP untuk seluruh alur Dana BRI termasuk batas approval, anti-minus, dan isolasi antar-toko. | Pengujian regresi logika finansial dan penanganan *edge cases*. |

### Minggu 8: Engine Cash Opname (`KAS_KECIL`), Ekspor Excel & Demo Tahap 1
| Hari | Tanggal | Judul Kegiatan | Deskripsi Aktifitas Secara Detail | Hasil Pembelajaran / Technical Skills yang Didapat |
|---|---|---|---|---|
| 38 | [Tgl] | Backend Sesi Opname Kas Kecil | Membangun model `CashOpnameSession`, `OpnameItemCount`, dan Action pembukaan sesi yang otomatis menarik nilai bon gantung & saldo BRI. | Perhitungan agregat lintas modul menggunakan *integer cents*. |
| 39 | [Tgl] | Lembar Kerja Opname (`CountGrid`) & Autosave | Membangun halaman `Opname/Active.tsx` dengan navigasi *numpad* dan *autosave* berbasis *debounce* 800ms. | Optimasi performa UI (*debouncing*), *keyboard event handling*, dan *autosave UX*. |
| 40 | [Tgl] | Approval Opname & Immutable Snapshot | Mengimplementasikan persetujuan opname yang membekukan seluruh angka dalam *snapshot* permanen agar tidak terpengaruh transaksi baru. | Desain *immutable financial records* untuk integritas audit historis. |
| 41 | [Tgl] | Ekspor Excel BACO & Tampilan Cetak | Mengimplementasikan ekspor Excel format BACO dengan Maatwebsite/Excel serta layout cetak (`@media print`) di `Opname/Report.tsx`. | Library Maatwebsite/Excel, styling spreadsheet dinamis, dan CSS `@media print`. |
| 42 | [Tgl] | Modul Notifikasi, Pengaturan Toko & Audit Log | Membangun halaman `Notification/Index.tsx`, `Admin/StoreSettings.tsx`, `Admin/AuditLogs.tsx`, dan `Profile/Index.tsx`. | Implementasi pusat notifikasi, manajemen konfigurasi dinamis, dan tampilan jejak audit. |
| 43 | [Tgl] | Demo & Evaluasi Tahap 1 bersama SAC & EDP | Mempresentasikan versi *baseline* kepada SAC dan EDP serta mencatat masukan untuk ekspansi 5 item opname dan rekap KKCL. | *Sprint review*, komunikasi demo produk, dan pengelolaan *backlog* umpan balik. |
| 44 | [Tgl] | Perbaikan Temuan Demo & Commit Baseline Produksi | Menyelesaikan perbaikan minor, menjalankan Laravel Pint & `tsc --noEmit`, lalu melakukan commit versi *baseline* stabil. | *Code formatting* (Pint), *TypeScript type-checking*, dan manajemen versi Git. |

---

## BULAN 3 — Ekspansi 5-Item Engine, Rekap KKCL, Keamanan, UAT & Deployment (Hari 45–65)

### Minggu 9: Polymorphic 5-Item Opname Engine & Precision Variance Ledger
| Hari | Tanggal | Judul Kegiatan | Deskripsi Aktifitas Secara Detail | Hasil Pembelajaran / Technical Skills yang Didapat |
|---|---|---|---|---|
| 45 | [Tgl] | Implementasi Polymorphic 5-Item Opname Engine | Memperluas engine opname agar mendukung `KAS_KECIL`, `KAS_BESAR`, `ACTIVE_SELLING`, `MATERAI`, dan `GIFT_VOUCHER` dengan referensi dinamis (`opname_reference_lines`). | *Polymorphic architecture*, *Strategy Pattern* untuk multi-rumus akuntansi. |
| 46 | [Tgl] | Implementasi Precision Variance & Resolution Ledger | Membangun model `VarianceResolution` dan logika *carry-forward chain* untuk melacak penyelesaian selisih (`REPLACED`, `WRITE_OFF`, `FOUND`) secara presisi. | Akuntansi selisih (*zero-oscillation ledger*) dan pengujian unit rumus matematika finansial. |
| 47 | [Tgl] | Frontend Daily Closing Switcher & Form 5 Item | Membangun navigasi perpindahan antar-5 item opname serta form khusus tiap item (termasuk unggah foto Z-Report untuk Kas Besar). | Arsitektur komponen React modular untuk form kompleks multi-tipe. |
| 48 | [Tgl] | Pengujian Integrasi Engine 5 Item | Menulis dan menjalankan rangkaian test Pest PHP untuk memastikan kelima jenis opname dan *variance ledger* berjalan akurat. | *Integration testing* lintas modul dan verifikasi konsistensi data. |

### Minggu 10: Master Kategori, Rekap Matrix KKCL & Impor-Ekspor
| Hari | Tanggal | Judul Kegiatan | Deskripsi Aktifitas Secara Detail | Hasil Pembelajaran / Technical Skills yang Didapat |
|---|---|---|---|---|
| 49 | [Tgl] | Implementasi Master Kategori Kas Kecil | Membangun `PettyCashCategory`, halaman `Admin/Categories/Index.tsx`, serta fitur reklasifikasi kategori bon sebelum *settlement*. | Pengelolaan data master relasional dan fleksibilitas koreksi pra-pelunasan. |
| 50 | [Tgl] | Modul Rekap Settlement KKCL & Ekspor Matriks | Membangun `PettyCashSettlement`, halaman `Voucher/Settlement*`, dan `PettyCashMatrixRecapExport` dengan kolom *approver* (Nama + NIK). | Transformasi data transaksi ke format matriks kolumnar Excel untuk laporan akuntansi. |
| 51 | [Tgl] | Fitur Impor/Ekspor Excel, PDF & Perbaikan Storage URL | Membangun `Admin/ImportExport.tsx`, dukungan lampiran PDF, validasi wajib bukti nota, dan perbaikan *relative storage URL*. | *Bulk Excel import/export*, penanganan MIME PDF, dan manajemen URL aset produksi. |
| 52 | [Tgl] | Penambahan Tanggal Nota (`receipt_date`) | Menambahkan kolom `receipt_date` pada bon kas kecil beserta integrasi penuh di form input, tampilan detail, dan ekspor Excel KKCL. | Evolusi skema database (*backward-compatible migration*) tanpa merusak data lama. |
| 53 | [Tgl] | Pembaruan Dokumentasi Teknis & Protokol VPS | Memperbarui file di folder `docs/` agar mencerminkan fitur kategori, KKCL, `receipt_date`, dan protokol *deployment* VPS. | Pemeliharaan dokumentasi hidup (*living documentation*) agar sinkron dengan kode. |

### Minggu 11: Ergonomi Operasional, Bulk Actions & Biaya Admin Bank BRI
| Hari | Tanggal | Judul Kegiatan | Deskripsi Aktifitas Secara Detail | Hasil Pembelajaran / Technical Skills yang Didapat |
|---|---|---|---|---|
| 54 | [Tgl] | Implementasi Selective Bulk Approval Bon | Membangun fitur persetujuan massal bon kas kecil yang otomatis mengecualikan bon milik sendiri demi kepatuhan *Anti Self-Approval*. | *Batch processing* yang aman dan manajemen state seleksi (*checkbox*) di React. |
| 55 | [Tgl] | Penyesuaian NIK, Role & Penghapusan Demo Login | Menyelaraskan format NIK, penamaan peran *Sales Superintendent*, dan menghapus tombol *demo login* untuk kesiapan produksi. | *Production readiness checklist* dan pembersihan fitur non-produksi. |
| 56 | [Tgl] | Pemisahan Indikator Selisih di Sticky Bottom Bar | Memisahkan indikator *sticky bar* opname menjadi selisih *target baseline* dan selisih kas aktual agar lebih mudah dibaca staff SAC. | Peningkatan kejelasan visual (*data clarity*) berdasarkan observasi pemakaian nyata. |
| 57 | [Tgl] | Penanganan Biaya Admin Bank BRI pada Opname | Mengimplementasikan logika potongan biaya admin bank BRI dengan *auto carry-forward* dan *voucher auto-clearance* sesuai SOP toko. | Translasi SOP akuntansi dunia nyata (`docs/15`) menjadi logika kode otomatis yang teruji. |
| 58 | [Tgl] | Standardisasi Paginasi & Persistensi Filter URL | Menyeragamkan pilihan paginasi (`20/50/100`) dan menyimpan memori filter URL (`list-url-memory.ts`) saat berpindah halaman daftar ↔ detail. | Manajemen *URL query state* dan peningkatan ergonomi navigasi aplikasi web. |

### Minggu 12: Pembatalan Settlement, Security Hardening & UAT
| Hari | Tanggal | Judul Kegiatan | Deskripsi Aktifitas Secara Detail | Hasil Pembelajaran / Technical Skills yang Didapat |
|---|---|---|---|---|
| 59 | [Tgl] | Fitur Pembatalan Rekap Settlement (*Rollback*) | Membangun `CancelSettlementAction` khusus `SAC`/`SM`/`SYSTEM_ADMIN` untuk mengembalikan bon ke status `DISBURSED` lengkap dengan jejak audit. | Desain *reversible financial workflow* yang aman dan tetap menjaga integritas kas opname. |
| 60 | [Tgl] | Security Hardening & Audit Otorisasi | Mengaudit ulang seluruh Policy, celah eskalasi hak akses, isolasi data toko, serta melengkapi pengujian keamanan otomatis. | *Application security auditing* (OWASP access control & privilege escalation prevention). |
| 61 | [Tgl] | UX Refreshment & Standardisasi Bahasa Operasional | Membersihkan istilah teknis/ENUM mentah di seluruh UI dan menyeragamkan copywriting operasional Indonesia ("Bon Kas Kecil", "Ekspor Excel"). | *UX copywriting* dan polesan antarmuka akhir agar ramah bagi pengguna non-teknis. |
| 62 | [Tgl] | Eksekusi Penuh Automated Test & Quality Check | Menjalankan 48 file test Pest PHP (257+ pengujian, 1.006 assertions), PHPStan static analysis, Laravel Pint, dan build produksi Vite. | *Continuous quality assurance* (unit/feature testing, static analysis, production build). |
| 63 | [Tgl] | User Acceptance Testing (UAT) bersama SAC & EDP | Melakukan pengujian skenario transaksi nyata toko secara end-to-end bersama SAC dan EDP serta memperbaiki penyesuaian minor tampilan cetak. | Fasilitasi UAT, validasi kebutuhan bisnis, dan *rapid bug fixing*. |

### Minggu 13: Deployment Produksi & Serah Terima
| Hari | Tanggal | Judul Kegiatan | Deskripsi Aktifitas Secara Detail | Hasil Pembelajaran / Technical Skills yang Didapat |
|---|---|---|---|---|
| 64 | [Tgl] | Deployment Aplikasi ke Server VPS bersama EDP | Melakukan konfigurasi Nginx, PHP-FPM, izin folder SQLite & storage, migrasi database, serta verifikasi aplikasi di server produksi bersama EDP. | *Linux server deployment* (Nginx, PHP-FPM, permission management, production build). |
| 65 | [Tgl] | Sosialisasi Penggunaan & Serah Terima Dokumentasi | Memberikan panduan singkat penggunaan aplikasi kepada staff operasional dan menyerahkan dokumentasi teknis serta operasional kepada SAC & EDP. | *Knowledge transfer*, *user onboarding*, dan penutupan proyek magang secara profesional. |
