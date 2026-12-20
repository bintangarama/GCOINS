# 10 — UI/UX Specification

## 1. Design Principles

- **Genesis × G-COINS Editorial Precision**: Acuan visual utama di `/DESIGN.md` — permukaan bersih berbasis border `1px` tanpa shadow statis, elevasi halus khusus *hover/focus*, aksen Indigo (`#6366F1`) ketat untuk elemen interaktif, dan panduan progres visual (`WorkflowStepper`) tanpa teks dekoratif berlebihan
- **Desktop & Mobile Balanced**: Optimal untuk PC kasir (numpad traversal & focus ring tegas) sekaligus ergonomis satu tangan di perangkat mobile (`MobileBottomNav`, `ResponsiveFilterBar`, `MobileApprovalCard`)
- **Natural Indonesian Operational Copy**: Bahasa Indonesia operasional toko yang lugas (**"Bon" / "Bon Kas Kecil"**, **"Ekspor Excel"**), tanpa ENUM mentah, rumus internal, atau label kurung redundan
- **Zero Layout-Shift & Zero Horizontal Overflow**: `overflow-x: clip` + `scrollbar-gutter: stable` pada `html`, serta `modal={false}` pada dropdown topbar
- **PWA Native Blending**: `<meta name="theme-color">` dinamis mengikuti Light/Dark mode (`#ffffff` / `#0e1220`) + `apple-mobile-web-app-status-bar-style="default"` agar bar sistem iOS & Android menyatu natural
- **Print-Ready**: `@media print` CSS pada halaman Berita Acara Cash Opname (A4 Portrait) & Rekap Matriks KKCL (A4 Landscape)

## 2. Design System

### Typography
- Seluruh 3 keluarga font **100% self-hosted** via `laravel-vite-plugin/fonts` (tanpa CDN eksternal) dengan skala bobot global terkalibrasi maksimal `600` (`400` body, `500` label/header/kontrol UI, `600` heading/KPI/`strong`):
  - Display / Heading (`h1`–`h3`, `CardTitle`, `DialogTitle`): **General Sans** (`resources/fonts/general-sans-{500,600}.woff2`, fallback `DM Sans`) dengan letter-spacing `-0.02em`
  - Body / UI font: **DM Sans** (`google()` bundle lokal) — bersih, modern, mudah dipindai
  - Monospace (angka finansial & kode): **JetBrains Mono** + utility `.num` (`font-variant-numeric: tabular-nums slashed-zero`) agar kolom angka selalu lurus vertikal; `font-mono` hanya untuk kode dokumen/nominal (bukan kalimat bahasa Indonesia)

### Color Palette & Theme Tokens (Genesis — `/DESIGN.md`)

#### Light Mode (Genesis Clean + Light Clean Sidebar)
- Background Halaman: `#FAFAFA` (light warm gray netral)
- Card / Surface / Sidebar: `#FFFFFF` dengan border `#E8E8EC` dan radius `12px` (`0.75rem`)
- Teks Utama / Sekunder: `#0A0A0A` (near-black, bukan `#000000`) & `#6B6B6B`
- Sidebar Aktif: `#EEF2FF` dengan teks `#4F46E5` dan aksen bar vertikal tipis `#6366F1`
- Primary / Hover: `#6366F1` / `#4F46E5` (ketat untuk elemen interaktif)
- Destructive: `#EF4444` (tombol destruktif bergaya *outlined red* sesuai Genesis)
- Success: `#10B981` untuk seimbang (`BALANCED`), disetujui, dan dana cair
- Warning: `#F59E0B` untuk antrean siap cair, menunggu persetujuan, dan peringatan
- Surplus: `#0284C7` untuk selisih lebih kas (`SURPLUS`)

#### Dark Mode (Genesis Deep Midnight — Ergonomic & High Contrast)
Untuk mencegah kelelahan mata (*eye-strain*) saat operasional kasir, tema gelap menggunakan palet **Deep Midnight Navy** (bukan hitam pekat `#000000`):
- Background Halaman & Sidebar: `#0E1220` (menyatu)
- Card / Table / Input: `#171C2E`
- Popover / Dialog: `#1B2136`
- Border / Divider: `#262D42`
- Highlight Baris Terpilih: `bg-primary/10 border-l-2 border-l-primary`
- Zebra Striping: `even:bg-muted/20`
- **PWA System Bar Sync**: Inline script di `app.blade.php` & `use-appearance.tsx` menyinkronkan `<meta name="theme-color">` secara live (`#ffffff` Light / `#0e1220` Dark) bersama `public/site.webmanifest` (`theme_color: "#FFFFFF"`, `background_color: "#FAFAFA"`).

### Notice Banners (`NoticeBanner.tsx`) & Status Badges (`StatusBadge.tsx`)
- **`NoticeBanner.tsx`**: Seluruh banner peringatan/status operasional menggunakan permukaan netral `bg-card border border-border` dengan strip aksen kiri internal `w-[3px]` di dalam `overflow-hidden` (tanpa *pastel-on-pastel* maupun lengkungan sudut `border-l-[3px]`). Callout informasi hanya ditampilkan ketika ada kondisi kontekstual nyata.
- **`StatusBadge.tsx`**: Bentuk pill `rounded-full` dengan gaya **borderless soft tint + titik indikator `6px`** (`text-[11px] font-medium`, tanpa border tebal dan tanpa ikon Lucide berulang di setiap baris tabel). `<Badge variant="destructive">` mengikuti gaya borderless soft tint kontras tinggi di Light & Dark Mode.
| Status | Color | Label Indonesia |
|---|---|---|
| DRAFT | Slate / Abu-abu | Draft |
| SUBMITTED | Biru | Menunggu Persetujuan *(Bon Kas Kecil)* |
| OPNAME_SUBMITTED | Biru | Menunggu Konfirmasi PIC *(Cash Opname via `getOpnameStatusKey()`)* |
| CONFIRMED_PIC | Amber | Menunggu Persetujuan SS *(Cash Opname)* |
| PENDING_SS | Amber | Menunggu Persetujuan |
| APPROVED_SS | Amber | Siap Dicairkan |
| APPROVED | Emerald | Disetujui Final |
| VERIFIED_SS | Indigo | Menunggu Mengetahui SM |
| DISBURSED | Indigo | Sudah Dicairkan |
| SETTLED | Emerald (gelap) | Selesai Direkap |
| SETTLEMENT_SUBMITTED | Amber | Menunggu Cair Pusat |
| SETTLEMENT_SETTLED | Emerald | Dana Cair & Selesai |
| REJECTED | Merah | Ditolak |
| REJECTED_REFUND_PENDING | Oranye | Wajib Pengembalian |
| REFUNDED | Slate (gelap) | Dana Dikembalikan |
| BALANCED | Emerald | Sesuai |
| SURPLUS | Indigo / Biru | Lebih Kas |
| SHORTAGE | Merah | Selisih Kurang |

## 3. Layout Structure

### Workspace Optimization & Vertical Space Ergonomics
1. **Sidebar Ringkas**: Header sidebar hanya menampilkan logo `GC` + `G-COINS` (tanpa sub-teks nama toko dan tanpa kartu profil duplikat di footer sidebar).
2. **Topbar Bersih, Breadcrumbs & PageHeader Rata Kiri**: Breadcrumb terintegrasi di kiri topbar tanpa ikon `Home` redundan, dan kanan topbar hanya berisi lonceng notifikasi + menu avatar profil (tanpa pill nama toko). Kedua `<DropdownMenu>` topbar menggunakan `modal={false}` dipadukan dengan `scrollbar-gutter: stable` agar klik dropdown tidak menggeser konten halaman di Windows. `PageHeader` tampil tanpa garis `border-b` ganda dan tanpa ikon dekoratif di samping `h1`; bila ada `backHref`, tautan kembali diletakkan sebagai baris eyebrow di atas `h1` agar judul selalu rata kiri lurus dengan konten di bawahnya.
3. **Desktop Collapsible Sidebar**: Toggle tunggal di kiri topbar (`Ctrl+B` / `Cmd+B`), menyimpan preferensi di `localStorage`.
4. **Satu Sistem Navigasi Mobile (`< 1024px`)**: Tidak menggunakan tombol hamburger ganda di topbar. Navigasi mobile sepenuhnya dikelola oleh `MobileBottomNav` (`h-16 + env(safe-area-inset-bottom)`) dengan tab **"Menu"** (untuk `SAC`/`SS`/`SM`/`SYSTEM_ADMIN`) yang membuka **Bottom Sheet** berisi daftar menu lanjutan; pemohon (`SOA`/`ME`/`CS`/`BM`) memiliki 4 tab langsung (`Beranda`, `Bon Saya`, `Ajukan`, `Profil`).
5. **Actionable-Only Navigation Badges (`navBadges`)**: Badge jumlah antrean hanya ditampilkan pada menu yang memerlukan tindakan segera peran yang login (`Daftar Bon` siap cair/wajib pengembalian, `Antrean Persetujuan`, `Penyelesaian Bon`, `Riwayat Rekap` menunggu cair pusat, `Sesi Aktif` opname, `Antrean Persetujuan` BRI) — tidak pada arsip atau menu Administrasi.

### Desktop Layout (≥ 1024px)

```
┌────────────────────────────────────────────────────────────────────────┐
│  Topbar [◧ Collapse] [Breadcrumb Nav]        [🔔 Notif] [User Profil ▾]│
├──────────────┬─────────────────────────────────────────────────────────┤
│ GC G-COINS   │                     Main Content                        │
│              │                                                         │
│ 📊 Dashboard │  ┌───────────────────────────────────────────────────┐  │
│ 📝 Bon Kas   │  │ Page Header (Title + Single Contextual CTA)       │  │
│ 💰 Opname    │  ├───────────────────────────────────────────────────┤  │
│ 🏦 Mutasi BRI│  │ QuickFilterTabs + Inline Filter Card (w-full)     │  │
│ ⚙️ Admin     │  ├───────────────────────────────────────────────────┤  │
│              │  │ Data Table (Sortable, Zebra, Multi-Select)        │  │
│              │  └───────────────────────────────────────────────────┘  │
│              │      [Floating Bulk Action Bar (if items selected)]     │
└──────────────┴─────────────────────────────────────────────────────────┘
```

### Mobile Layout (< 1024px)

```
┌──────────────────────────────────────┐
│  Topbar [Breadcrumb / GC]  [🔔] [AU] │
├──────────────────────────────────────┤
│  Page Header (Title + Compact CTA)   │
│  [QuickFilterTabs (scroll-x)]        │
│  [🔍 Cari...] [⚙️ Filter (N)]        │  ← ResponsiveFilterBar (Sheet)
├──────────────────────────────────────┤
│  Stacked Mobile Cards                │
│  (touch-friendly, min 44px targets)  │
├──────────────────────────────────────┤
│ Beranda | Bon Kas | Opname | BRI|Menu│  ← MobileBottomNav (fixed)
└──────────────────────────────────────┘
  [Menu] → Bottom Sheet semua menu lanjutan
```

### Sidebar Navigation Tree

```
📊 Dashboard (Per-toko untuk staf toko; Mode Semua Toko & Detail 1 Toko untuk SYSTEM_ADMIN)
📝 Bon Kas Kecil
   ├── Daftar Bon / Bon Saya (Label "Bon Saya" & scoped ke milik sendiri untuk SOA/ME/CS/BM; Read-only + filter toko untuk SYSTEM_ADMIN; Badge: siap cair untuk SAC / wajib refund untuk pemohon)
   ├── Antrean Persetujuan (SS/SAC/SM — Badge: pending_vouchers)
   ├── Penyelesaian Bon (SAC — Badge: unsettled_vouchers)
   └── Riwayat Rekap (SS/SAC/SM/SYSTEM_ADMIN — Read-only + filter toko untuk SYSTEM_ADMIN; Badge: pending_reimbursement_settlements khusus SAC)
💰 Cash Opname (SAC / SS / SM / SYSTEM_ADMIN — 403 untuk peran pemohon)
   ├── Sesi Aktif (SAC/SS/SM — Badge: actionable_opnames sesuai peran; tidak tampil untuk SYSTEM_ADMIN)
   └── Riwayat Opname (Semua tipe opname; Read-only + filter toko untuk SYSTEM_ADMIN)
🏦 Mutasi BRI (SAC / SS / SM / SYSTEM_ADMIN)
   ├── Ringkasan Saldo (Sub-ledger & breakdown; pemilih toko + read-only untuk SYSTEM_ADMIN)
   ├── Riwayat Mutasi (Dana Masuk & Dana Keluar; filter toko + read-only untuk SYSTEM_ADMIN)
   └── Antrean Persetujuan (SS/SM — Badge: pending_bri_outflows)
⚙️ Administrasi (SAC / SM / SYSTEM_ADMIN)
   ├── Kelola Pengguna (Filter & penugasan toko khusus SYSTEM_ADMIN)
   ├── Pengaturan Toko (SM / SYSTEM_ADMIN — Tambah/Nonaktifkan Toko & Toggle Tipe Opname)
   ├── Kategori Kas Kecil
   ├── Log Aktivitas (Filter toko khusus SYSTEM_ADMIN)
   └── Ekspor & Impor (Pemilih Toko Target khusus SYSTEM_ADMIN)
```

## 4. Page Specifications

### 4.1. Login, Profil & Manajemen Pengguna (`/login`, `/profile`, `/admin/users`)
- **Login (`/login`)**:
  - Centered card layout dengan 1 ikon logo tunggal `GC` (tanpa kotak ganda bersarang) dan subjudul ringkas `SISTEM KAS & OPNAME TOKO`
  - Label ringkas tanpa keterangan kurung redundan: `NIK` (uppercase auto-format) dan `PIN Keamanan` (`PasswordInput`, `inputMode="numeric"`, menerima PIN awal 6 digit hingga PIN ubahan maks 14 digit secara aman)
  - Checkbox `Tetap masuk di perangkat ini` dan tombol `Masuk` (tanpa footer dekoratif)
  - Tidak ada link registrasi maupun route self-registration (akun dibuat oleh admin/SM/SAC)
- **Profil & Ubah PIN (`/profile`)**:
  - Ketika `user.must_change_pin === true`, tampilkan `<NoticeBanner tone="warning" title="Wajib Ganti PIN Keamanan">` secara kontekstual (tanpa kotak pastel-on-pastel) hingga pengguna memperbarui PIN sementara ke PIN pribadi 6–14 digit yang kuat.
- **Manajemen Pengguna (`/admin/users`)**:
  - Modal Tambah Pengguna & Reset PIN membatasi input PIN awal/sementara tepat 6 digit angka (`inputMode="numeric"`, `maxLength={6}`).
  - Khusus `SYSTEM_ADMIN`: tersedia filter toko (`Semua Toko`, `Global / Pusat`, per unit cabang) serta dropdown **Toko / Unit** pada modal Tambah & Edit Pengguna (otomatis terkunci *Global / Lintas Toko* untuk peran `SYSTEM_ADMIN`). Error validasi anti-deadlock PIC opname ditampilkan langsung di bawah field `store_id` atau `role`.
  - Tombol aksi (*Edit*, *Reset PIN*, *Nonaktifkan/Aktifkan*) pada tabel desktop maupun kartu mobile hanya ditampilkan pada baris yang diizinkan oleh `UserPolicy` (`canManageUser`: disembunyikan untuk baris akun sendiri dan baris `SS`/`SM`/`SYSTEM_ADMIN` saat dilihat oleh `SAC`).

### 4.2. Dashboard (`/dashboard`)
- **Dashboard Multi-Toko `SYSTEM_ADMIN` (`/dashboard` & `/dashboard?store_id=...`)**:
  - **Mode Semua Toko** (default): 4 kartu KPI agregat lintas toko aktif, tabel **Ringkasan Operasional Per Toko** (dengan tombol *Pantau* dan *Pengaturan* per cabang), tautan cepat admin, serta feed aktivitas terbaru dengan badge kode toko.
  - **Mode Detail 1 Toko** (via pemilih toko di kanan atas): 4 kartu KPI terisolasi per toko terpilih, grafik likuiditas & kategori, serta aktivitas terbaru dengan seluruh tautan mengarah ke rute *read-only* membawa `?store_id=...`.
- **Banner Status Cash Opname Terbuka / Harian**:
  - Mendeteksi sesi opname hari ini, dan bila belum ada sesi hari ini namun masih ada sesi terbuka (`DRAFT`, `SUBMITTED`, `CONFIRMED_PIC`, `VERIFIED_SS`) dari tanggal sebelumnya, menampilkan banner *"Sesi Cash Opname Masih Terbuka"* + tombol *"Lanjutkan Opname"* (`/opname/active?type=...`) agar selalu sinkron dengan `/opname/active`.
- **4 Interactive Synchronized KPI Cards (Peran Operasional: SAC / SS / SM)**:
  1. **Sisa Plafon Kas Kecil**: `Plafon - Total Bon Gantung` + progress bar `% terpakai` + referensi cepat `Fisik brankas opname` bila ada sesi aktif.
  2. **Bon Kas Kecil Gantung**: Total bon gantung aktif (`belum direkap + menunggu cair pusat`, 100% sinkron dengan $K_{\text{bon}}$ Opname), rincian belum rekap vs cair pusat, jumlah `menunggu ACC`, dan jumlah `siap cair` (khusus SAC).
  3. **Saldo Dana Titipan BRI**: Total saldo alokasi BRI langsung dari `BriBalanceService::getAllCategoryBalances()` + jumlah rekanan bersaldo aktif (atau badge antrean penarikan bila ada).
  4. **Sesi Opname Terakhir**: Status & hasil selisih, nominal selisih terakhir, nomor sesi, dan tanggal berformat Indonesia (`29 Okt 2026`).
- **Role-Based Dashboard Pemohon (`REQUESTER_ROLES`: SOA, ME, CS, BM)**:
  - 4 kartu klik-langsung (`Ajukan Bon Kas Kecil`, `Siap Diambil di Kasir`, `Menunggu Review SS`, `Perlu Revisi / Ditolak` yang mencakup `REJECTED` dan `REJECTED_REFUND_PENDING`) + daftar 4 pengajuan terakhir yang dapat diklik.
  - **Isolasi Payload Server**: `DashboardController` tidak meng-query maupun mengirimkan KPI finansial toko (plafon, bon gantung toko, saldo BRI, sesi opname, maupun feed aktivitas audit toko) pada props Inertia peran pemohon.
- **Recent Activities Feed**:
  - 5 aktivitas terbaru dengan label tindakan berbahasa Indonesia yang mudah dibaca (tanpa ENUM mentah).

### 4.3. Voucher List / Bon Saya (`/vouchers`)
- **Role-Based Scoping & Presentation**:
  - Bagi peran pemohon (`SOA`, `ME`, `CS`, `BM`): judul halaman & menu tampil sebagai **"Bon Saya"**, hanya memuat bon miliknya sendiri, menyembunyikan kolom & filter *Pemohon* serta checkbox seleksi baris, dan menampilkan nomor rekap KKCL (bila ada) sebagai teks statis (bukan tautan `/vouchers/settlements/{id}`).
  - Bagi `SS`, `SAC`, `SM`: menampilkan seluruh bon toko kecuali `DRAFT` biasa milik pengguna lain (tetap menampilkan `DRAFT` milik sendiri dan `DRAFT` hasil *reissue*).
  - Tombol CTA **"Ajukan Bon Baru"** hanya ditampilkan untuk peran yang berwenang membuat bon (`REQUESTER_ROLES`, `SS`, `SAC`; disembunyikan untuk `SM` dan `SYSTEM_ADMIN`).
- **Tabel Data Interaktif**:
  - Kolom: Checkbox Pilihan (hanya bila peran memiliki aksi massal), No. Bon, Tanggal Struk, Pemohon (disembunyikan untuk peran pemohon), Kategori, Keperluan, Nominal, Status, Aksi (`Detail`, serta tombol cepat `Edit` bagi pemilik bon berstatus `DRAFT`).
  - **Sorting Kolom Interaktif**: Pengurutan instan *ascending* / *descending* pada kolom No. Bon, Tanggal, Kategori, Nominal, dan Status.
  - Filter: Status, Rentang Tanggal, Kategori, Pemohon (khusus non-pemohon).
  - Pencarian Real-Time: Nomor bon dan keperluan.
  - Pagination: 20 / 50 / 100 data per halaman dengan link navigasi responsif.
  - **Bulk Action Bar (`DataTableBulkBar`)**:
    - **Bulk Approve (`Setujui Bon Terpilih (N)`)**: Tampil bagi role approver (`SS`, `SAC`, `SM`) ketika baris terpilih mencakup bon berstatus `SUBMITTED` milik pengguna lain. Jika baris `SUBMITTED` yang dicentang seluruhnya milik pengguna sendiri, tampil indikator nonaktif `Milik Sendiri (Perlu Persetujuan Lain)`.
    - **Bulk Disburse (`Cairkan Terpilih (N)`)**: Tampil bagi `SAC` untuk bon `APPROVED_SS`.
    - **Bulk Reissue (`Ajukan Ulang Terpilih (N)`)**: Tampil bagi `SAC`/`SM` untuk bon `REFUNDED` berlampiran kuitansi tanpa pengganti aktif.
    - **Bulk Export Excel (`Ekspor Excel Terpilih (N)`)**: Tampil berdampingan bagi role yang memiliki wewenang ekspor (`SAC`, `SS`, `SM`, `SYSTEM_ADMIN`; disembunyikan untuk peran pemohon).

### 4.3.1. Voucher Pending Approval Queue (`/vouchers/pending`)
- Antrean khusus bagi supervisor/kasir/manager untuk meninjau bon yang menunggu persetujuan.
- **Bulk Approve (Persetujuan Massal)**:
  - Checkbox multi-select di header dan setiap baris bon yang berhak disetujui.
  - **Universal Anti Self-Approval Enforcement (Rule 5)**:
    - Berlaku untuk **seluruh role approver (`SAC`, `SS`, `SM`)**: baris bon yang diajukan oleh pengguna yang sedang login otomatis dinonaktifkan (`disabled`) dengan badge penanda `"Milik Sendiri (Perlu Approver Lain)"`.
    - Checkbox "Pilih Semua" hanya mencentang bon yang berhak disetujui (mengecualikan bon milik sendiri).
  - **Floating Bulk Action Bar (`DataTableBulkBar`)**:
    - Bar melayang di bagian bawah layar menampilkan: Jumlah item terpilih, Akumulasi nominal (Rp), Tombol "Setujui X Voucher Sekaligus", dan Tombol Batalkan Pilihan.
    - Konfirmasi tindakan massal melalui `ConfirmDialog` sebelum mutasi dieksekusi secara atomik (`DB::transaction`).

### 4.4. Create & Edit Draft Voucher (`/vouchers/create` & `/vouchers/:id/edit`)
- Form fields:
  - Nominal (Rupiah formatted input, auto-convert to cents)
  - Tanggal Bon / Struk (Date input, defaults to today `YYYY-MM-DD`, allows setting back-dated physical receipt date)
  - Keperluan (text)
  - Kategori (dynamic select dropdown from `PettyCashCategory::forStore()`)
  - Bukti Struk / Kuitansi (`ImageUploader` dengan kompresi WebP $\le$ 250KB untuk foto **atau** unggah dokumen `.pdf` hingga 5 MB, dilengkapi pratinjau)
  - Foto / Dokumen Barang (`ImageUploader` opsional, mendukung foto WebP $\le$ 250KB atau `.pdf` hingga 5 MB)
- **Edit Draft (`/vouchers/:id/edit`)**:
  - Hanya dapat diakses oleh pemohon asli selama status bon masih `DRAFT`.
  - Memuat data awal bon serta pratinjau lampiran yang sudah tersimpan (mendukung pertahankan berkas lama, ganti berkas baru, atau hapus berkas).
  - Pilihan simpan: `"Simpan Perubahan Draft"` (tetap `DRAFT`, log `UPDATE_VOUCHER`) atau `"Simpan & Ajukan Sekarang"` (transisi ke `SUBMITTED`, log `SUBMIT_VOUCHER`).
- **Mandatory Receipt Evidence Guard**:
  - Tombol `"Ajukan"` / `"Simpan & Ajukan Sekarang"` otomatis disabled jika Bukti Struk belum tersedia.
  - Server-side validation via `StoreVoucherRequest` & `UpdateVoucherRequest` mengembalikan error HTTP 422 jika diajukan tanpa bukti struk.
- Submit options (Create): `"Ajukan"` (creates as `SUBMITTED`) or `"Simpan Draft"` (creates as `DRAFT`, bukti struk opsional).
- Cancel: navigate back

### 4.5. Voucher Detail (`/vouchers/:id`) & Opname Detail (`/opname/:id`)
- Header: nomor dokumen, status badge, tanggal; khusus `SYSTEM_ADMIN`, menampilkan identitas toko (`[kode] nama toko`) pada deskripsi header (serta menyembunyikan tombol operasional `"Buka Sesi Aktif"` pada `/opname/:id`).
- Content: amount, purpose, category (dengan tombol koreksi `Ubah Kategori` sebelum `SETTLED`), requester info
- Attachments: receipt and item evidence (zoomable photo lightbox atau kartu pratinjau `Buka Dokumen PDF` di tab baru untuk berkas `.pdf`)
- Banner Status Rekap KKCL (`DISBURSED` terikat `settlement`): menampilkan nomor rekap; tombol `Buka Rekap` dan tautan `/vouchers/settlements/{id}` hanya dirender bagi `SAC`/`SS`/`SM`/`SYSTEM_ADMIN` (peran pemohon melihat teks nomor rekap statis).
- Banner Peringatan Anti Self-Approval: ditampilkan secara informatif apabila approver (`SAC`/`SS`/`SM`) membuka bon `SUBMITTED` miliknya sendiri
- Timeline: status & audit history with timestamps and actor names (`CREATE`, `UPDATE_VOUCHER`, `SUBMIT`, `RECALL_VOUCHER`, `RECLASSIFY_CATEGORY`, `APPROVE`, `DISBURSE`, `SETTLE`)
- Action buttons (contextual per role and status):
  - `Edit Draft` / `Ajukan` / `Hapus Draft` (Owner, when `DRAFT`)
  - `Tarik ke Draft` (Owner, when `SUBMITTED` — mengembalikan status ke `DRAFT` via dialog konfirmasi untuk revisi sebelum diproses approver)
  - `Approve` / `Reject` (`SS`/`SAC`/`SM`, when `SUBMITTED` dan **bukan** pemohon sendiri)
  - `Ubah Kategori` (`SS`/`SAC`/`SM`, when `SUBMITTED`, `APPROVED_SS`, atau `DISBURSED` — membuka `ReclassifyCategoryDialog` tanpa mengubah nominal/status; juga tersedia inline pada halaman `/vouchers/settlement` sebelum membuat Rekap KKCL)
  - `Disburse` (`SAC`, when `APPROVED_SS`)
  - `Cancel` (`SAC`/`SM`, when `DISBURSED`)
  - `Confirm Refund` (`SAC`, when `REJECTED_REFUND_PENDING`)

### 4.5.1. Petty Cash Settlement Matrix Workspace (`/vouchers/settlements/:id`)
- Rekapitulasi Pengeluaran Kas Kecil (KKCL) berbasis **Matriks Akuntansi Kolom (Columnar Matrix)** 100% dinamis per toko (kop nama toko, alamat, kode unit, kota tanda tangan dari `stores.city`, dan nama Store Manager aktif toko terkait — tanpa nilai hardcode):
  - **Header Dokumen**:
    - Judul: REKAPITULASI PENGELUARAN KAS KECIL (KKCL)
    - Metadata: Toko / Store Code, Periode Tanggal, No. Dokumen KKCL (`{SEQ}/KKCL/{STORE}/{MONTH}/{YEAR}`), Dibuat oleh (SAC).
  - **Tabel Matriks Kolom**:
    - Kolom Tetap Kiri: No., Tanggal, No. Bon, Uraian Keperluan.
    - Kolom Dinamis Kategori: Kolom 1 s/d Kolom N mewakili kategori aktif (misal: Perlengkapan Toko, Konsumsi, Transport, Fotocopy/Materai, dll.).
    - Sel Nominal: Nilai voucher diletakkan tepat pada perpotongan baris voucher dan kolom kategori yang dipilih.
    - Kolom Total Kanan: Jumlah Rupiah per baris voucher.
  - **Footer Total**:
    - Baris Total per Kategori: $\sum \text{Nominal per Kolom Kategori}$.
    - Grand Total: Total keseluruhan pengeluaran kas kecil periode rekap.
  - **Area Tanda Tangan 3 Pihak**:
    - Dibuat Oleh (SAC), Diperiksa Oleh (SS / Spv Keuangan), Disetujui Oleh (Store Manager).
  - **Action Bar**:
    - Tombol "Cetak Dokumen" &rarr; memicu dialog cetak peramban (`window.print()`) dengan stylesheet khusus **A4 Landscape**.
    - Tombol "Download Excel (.xlsx)" &rarr; mengunduh berkas spreadsheet resmi dengan formula native `=SUM(...)`.

### 4.5.2. Petty Cash Settlements Archive (`/vouchers/settlements`)
- Riwayat seluruh dokumen rekapitulasi KKCL yang pernah diterbitkan.
- Tabel daftar: No. Rekap, Periode, Jumlah Voucher, Total Nominal (Rp), Kasir Pembuat, Tanggal Dibuat, Aksi (Lihat Detail Matriks, Download Excel).
- Filter rentang tanggal dan pencarian nomor rekap.

### 4.6. Active Opname Workspace (`/opname/active`)

- **Top Indicator: Daily Closing Switcher (`<DailyClosingSwitcher>`)**
  - Menampilkan kartu tipe opname yang **aktif** untuk toko tersebut (`enabledTypes` dari `StoreOpnameConfig.is_active`, 1–5 tipe dengan `KAS_KECIL` selalu aktif; tipe yang sedang memiliki sesi terbuka tetap tampil). Progres (`X dari N selesai`) dan kolom grid menyesuaikan secara dinamis.
  - Badges (via `getOpnameStatusKey()`): `NOT_STARTED` (abu-abu), `DRAFT` (abu-abu), `OPNAME_SUBMITTED` / *Menunggu Konfirmasi PIC* (biru), `CONFIRMED_PIC` / *Menunggu Persetujuan SS* (amber), `VERIFIED_SS` / *Menunggu Mengetahui SM* (indigo), `APPROVED` (hijau).
  - One-click navigation and instant creation for unstarted sessions.

- **Section 1: Generic Count Grid (`<CountGrid>`)**
  - Dynamically groups items by `item_definition.group_label` (tidak lagi hardcoded terbatas pada Uang Kertas & Logam).
  - Renders physical units cleanly: lembar, keping, pcs.
  - Traversal Numpad Kasir:
    - Tombol <kbd>Enter</kbd> / <kbd>Panah Bawah</kbd> otomatis memindahkan fokus ke input berikutnya dan memilih teks (`select()`).
    - Tombol <kbd>Panah Atas</kbd> memindahkan fokus ke input sebelumnya.
    - Pada baris item terakhir, menekan <kbd>Enter</kbd> otomatis memindahkan fokus ke tombol **Simpan Pecahan**.
  - Autosave dengan debounce 800ms setelah kasir selesai mengetik pecahan.
  - `beforeunload` guard aktif jika status input dirty (`isDenomDirty === true`).

- **Section 2: Sub-Panel KAS_BESAR (`<KasBesarForm>`)** *(Hanya untuk tipe KAS_BESAR)*
  - Register POS Z-Report & Setoran Bank wajib menggunakan `<MoneyInput>` (output integer cents langsung, mencegah bug perkalian 100x) dan dilengkapi tab switcher mobile (`activeSection`).
  - Client-Side Validation: Tombol "Ajukan Verifikasi Saksi" dinonaktifkan jika belum ada minimal 1 data Z-Report atau ada Z-Report yang belum melampirkan foto bukti fisik struk Z-Report.

- **Header, Stepper & Audit Trail Sesi**:
  - Header menampilkan tanggal terformat Indonesia (`29 Okt 2026`), nama kasir, dan plafon tanpa ISO timestamp mentah.
  - Satu `<WorkflowStepper>` terpadu (*Hitung* → *Diajukan* → *Saksi SS* → *Final SM*) diikuti kartu ringkas riwayat penanda tangan (tanpa stepper ganda).

- **Section 3: Bon Kas Kecil Gantung & Rekonsiliasi Rekening BRI** *(Khusus KAS_KECIL)*
  - Auto-populated list of DISBURSED vouchers (termasuk indikator bon yang sudah masuk rekap *Menunggu Cair Pusat*).
  - Mutasi Rekening Koran BRI, biaya admin bank tertunda, dan alokasi dana non-kas kecil (B2B, Event, Aksel, Dana Titipan, Kustom).
  - Breakdown modal per entitas alokasi.

- **Section 4: Mobile Approval Card (`<MobileApprovalCard>`)** *(Viewport mobile `< lg`)*
  - Ringkasan 1-kolom padat: Total Fisik, Target Baseline, Outstanding Variance.
  - Checkbox `confirm_understanding` dengan area sentuh ramah jempol tangan (touch-target min 48px).
  - Tombol aksi verifikasi SS dan persetujuan akhir SM yang mudah dijangkau dengan satu tangan di depan brankas.

- **Section 5: Live Discrepancy & Action Bar (Terpisah Mobile & Desktop)**:
  - **Mobile (`< lg`)**: Fixed compact bar tepat di atas `MobileBottomNav` (`fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))]`), menampilkan 1 baris ringkas (`Selisih Kas` + status + nominal yang dapat diklik untuk membuka rincian Kas Fisik / Bon / BRI / Acuan Target, dan 1 tombol CTA di kanan) sehingga 100% bebas overflow horizontal di layar 360px–412px.
  - **Desktop (`>= lg`)**: Sticky bottom bar (`sticky bottom-0 -mx-6`) yang otomatis sejajar baik saat sidebar diperluas maupun diciutkan, menampilkan rincian lengkap metrik aktual, target plafon, **Acuan Target**, **Selisih Kas**, dan tombol aksi kontekstual.

### 4.7. Print/Report View (`/opname/:id/report`)
- Clean A4 layout matching Excel BACO format
- No navigation, no buttons (hidden via `@media print`)
- Download buttons: .xlsx, .pdf (visible on screen, hidden on print)
- Ctrl+P compatible

### 4.8. BRI Sub-Ledger Overview, Entity Detail & Smart Mutation Form (`/bri-funds`, `/bri-funds/create`, `/bri-funds/entity/:name`)
- **Smart Entity Selector & Auto-Locked Category (`/bri-funds/create`)**:
  - Urutan input mengutamakan **Nama Entitas / Rekanan / Kegiatan** terlebih dahulu menggunakan *searchable dropdown popover* yang menampilkan nama rekanan, badge kategori (`B2B`, `EVENT`, `CUSTOM • SO`, dll.), dan saldo berjalan.
  - Saat rekanan terdaftar dipilih (baik di mode `INFLOW` maupun `OUTFLOW`), `Kategori Dana` dan `Nama Kategori Khusus` otomatis terisi dan dikunci (*Read-Only Badge*) guna mencegah salah pilih kategori atau duplikasi sub-ledger.
  - Pada mode `OUTFLOW`, daftar dropdown otomatis memfilter hanya rekanan terdaftar yang memiliki `Saldo Berjalan > Rp 0` (sesuai *Zero-Deficit Guard*).
  - Pada mode `INFLOW`, mengetik nama rekanan yang belum terdaftar akan membuka pilihan dropdown `Kategori Dana` untuk membuat entitas baru, dilengkapi *quick-pick chips* sub-kategori `CUSTOM` yang sudah ada (mis. `SO`, `BS`, `PDAM`).
- **1-Click Full Balance Withdrawal & Batch Entry**:
  - Pada mode `OUTFLOW`, kartu informasi saldo berjalan menyediakan tombol 1-klik **`Tarik Semua Saldo (Rp ...)`** untuk langsung mengisi `Nominal Mutasi` sebesar 100% sisa saldo berjalan entitas.
  - Action bar menyediakan tombol **`Simpan & Catat Lagi`** (`create_another: true`) di samping tombol simpan utama untuk pencatatan mutasi beruntun.
- **Pre-Filled Quick Action Shortcuts (`/bri-funds`, `BreakdownModal`, `/bri-funds/entity/:name`)**:
  - Setiap baris entitas pada tabel **Daftar Entitas & Saldo Berjalan**, modal **Breakdown Alokasi**, serta header **Rincian Entitas** menyediakan tombol pintasan **`+ Masuk`** dan **`- Tarik`** (khusus saldo `> Rp 0`) yang mengarahkan ke `/bri-funds/create?type={INFLOW|OUTFLOW}&entity={name}&category={cat}` dengan seluruh metadata entitas langsung terpilih otomatis.

### 4.10. Pengaturan Toko & Manajemen Multi-Toko (`/admin/store-settings`)
- **Identitas Unit Toko**: Kode toko (permanen), Nama Toko, **Kota** (`city`, tampil pada tanggal tanda tangan KKCL), Alamat Lengkap, Plafon Kas Kecil, serta jumlah akun terdaftar.
- **Khusus `SYSTEM_ADMIN`**:
  - Pemilih toko lintas cabang (`?store_id=`), modal **Tambah Toko Baru** (auto-provision 5 tipe opname + 40 item pecahan, disertai opsi *Sekaligus buat akun Store Manager pertama*), serta tombol **Aktifkan / Nonaktifkan Toko** (dengan `ConfirmDialog` dan proteksi tidak dapat menonaktifkan satu-satunya toko aktif).
- **Toggle Tipe Opname Aktif (`SM` & `SYSTEM_ADMIN`)**:
  - Menampilkan 5 tipe opname toko: `Kas Kecil` ditandai `Wajib Aktif`, sedangkan 4 tipe lainnya (`Kas Besar`, `Kas Bazar / Event`, `Stok Bea Materai`, `Stok Gift Voucher`) memiliki tombol **Nonaktifkan / Aktifkan** (dengan `ConfirmDialog` saat menonaktifkan dan proteksi otomatis saat `Sesi sedang berjalan`).

### 4.11. Master Petty Cash Categories Management (`/admin/categories`)
- Workspace pengelolaan master kategori pengeluaran kas kecil toko.
- **Tabel Kategori**:
  - Kolom: Urutan, Kode, Nama Kategori, Deskripsi, Lingkup (Badge: `Global (Pusat)` vs `Kustom Toko`), Status (Switch Toggle: `Aktif` / `Nonaktif`), Aksi (Edit, Toggle).
  - Scope Guard: Pengguna toko (`SAC`/`SM`) hanya dapat mengubah data kategori bertanda `Kustom Toko`. Kategori `Global` berstatus read-only bagi pengguna toko dan hanya dapat diedit/ditoggle oleh `SYSTEM_ADMIN`.
- **Modal Tambah / Edit Kategori**:
  - Field: Nama Kategori, Kode Kategori (auto-slug UPPERCASE), Deskripsi, Urutan Tampilan (Sort Order).
  - Preview real-time bagaimana nama kategori akan muncul di dropdown formulir voucher dan header matriks rekapitulasi.

## 5. Key Interaction Patterns

### Data Table UX & Selective Bulk Action Architecture (`DataTable.tsx`)
Seluruh modul operasional (`Voucher`, `Opname`, `BriFund`, `Users`, `AuditLogs`) menggunakan komponen tabel terstandarisasi dengan spesifikasi interaksi:
1. **Interactive Column Sorting (`DataTableHeaderCell`)**:
   - Kolom yang dapat diurutkan menampilkan indikator visual:
     - Netral: `ArrowUpDown` redup (`opacity-50`).
     - Ascending (A-Z / Terkecil): `ArrowUp` tajam berwarna primer.
     - Descending (Z-A / Terbesar): `ArrowDown` tajam berwarna primer.
   - Terintegrasi dengan URL query parameters (`sort={field}&direction={asc|desc}`) dan whitelist ketat di controller backend.
   - Kolom monospaced angka/nominal memiliki perataan kanan (`align="right"`), dengan ikon sort otomatis berada di posisi yang harmonis.
2. **Visual Ergonomics & Row Scanning (`DataTableRow`)**:
   - **Gentle Zebra Striping**: Baris genap menggunakan `even:bg-muted/20` untuk memandu pandangan mata saat memindai puluhan baris data keuangan.
   - **Active Row Selection**: Baris yang dicentang diberi highlight kontras lembut `bg-primary/10` dan garis aksen tepi kiri `border-l-2 border-l-primary`.
3. **Floating Glassmorphic Bulk Action Bar (`DataTableBulkBar`)**:
   - Muncul otomatis dengan animasi transisi saat minimal 1 item baris dicentang (`selectedCount > 0`).
   - Melayang di tengah bawah layar (*bottom-fixed pill*) dengan efek glassmorphism (`backdrop-blur-md bg-card/95 border shadow-2xl`).
   - Komponen internal:
     - Badge jumlah item terpilih (`{count} item dipilih`).
     - Akumulasi total nilai uang (Rp) dari seluruh baris terpilih jika modul keuangan.
     - Slot tombol aksi kontekstual (misal: "Setujui Bon", "Export Excel Terpilih").
     - Tombol batal / bersihkan pilihan (`X Batal`).
4. **Selective Bulk Action vs Non-Bulk Financial Invariant Matrix**:
   - **Persetujuan Massal (Bulk Approve)**: Diizinkan pada antrean bon kas kecil (`/vouchers/pending`) maupun daftar bon (`/vouchers`) bagi `SS`, `SAC`, dan `SM`, dilindungi penuh oleh **Rule 5 Universal Anti Self-Approval** (tidak ada role yang dapat menyetujui bon miliknya sendiri; diblokir di UI dan ditolak atomik di Action layer).
   - **Ekspor Massal (Bulk Export)**: Diizinkan pada daftar bon kas kecil (`/vouchers`) bagi role berewenang (`SAC`, `SS`, `SM`, `SYSTEM_ADMIN`) berdampingan dengan tombol Bulk Approve untuk mengunduh rekap Excel berdasarkan seleksi checkbox.
   - **DILARANG UNTUK BULK ACTION**:
     - *Cash Opname (`/opname`)*: Setiap sesi fisik wajib diverifikasi dan disetujui satu per satu (Rule 2, 3, 4).
     - *Mutasi Outflow BRI (`/bri-funds/pending`)*: Setiap pengeluaran bank pada antrean pending (legacy) wajib diverifikasi maker-checker secara terpisah dengan pengecekan running balance (Rule 6, 7).
     - *Audit Logs (`/admin/audit-logs`)*: Log bersifat *append-only* dan *strictly immutable* (Rule 10).

### Money Input Component
- Display: `Rp 5.000.000` (formatted with thousand separators)
- Storage: `500000000` (integer cents)
- Input: user types digits, auto-formats as they type
- No decimals (Rupiah only, no sen in daily cash operations)

### ImageUploader Component & Hardened Client-Side Compression (`ImageUploader.tsx` & `image-compressor.ts`)
1. **Opsi Kamera vs File/Galeri (Mobile-Friendly)**:
   - Area dropzone menyediakan 2 tombol aksi interaktif:
     - `[ 📷 Buka Kamera ]`: Menggunakan `capture="environment"` untuk mengaktifkan kamera belakang perangkat mobile secara instan.
     - `[ 📁 Pilih File / Galeri ]`: Menggunakan input file standar tanpa atribut `capture` sehingga perangkat mobile membuka sheet pemilihan sistem (Galeri foto, Media picker, Dokumen/Files) dan desktop membuka file explorer.
   - Mengetuk area kartu atau *drag & drop* mengarahkan ke pemilih berkas secara aman.
2. **Menu Ganti Berkas (`DropdownMenu`)**:
   - Saat foto/berkas telah terunggah, pengguna dapat mengganti foto langsung via menu dropdown ("Ambil Foto Baru" atau "Pilih dari Galeri/Berkas") tanpa harus menghapus terlebih dahulu.
3. **Dukungan Dokumen PDF Opsional (`allowPdf?: boolean`, `maxPdfSizeMB?: number`)**:
   - Pada formulir Bon Kas Kecil (`/vouchers/create` & `/vouchers/:id/edit`), uploader menerima berkas PDF (maksimal 5 MB) selain foto terkompresi untuk mengakomodasi invoice/nota elektronik berformat PDF.
   - Untuk berkas rekening koran bank BRI (`/opname/active`), uploader menerima berkas PDF (maksimal 2 MB) dengan kartu pratinjau dokumen khusus dan tautan untuk membuka PDF di tab baru.
4. **Hardened Client-Side Image Compression**:
   - Dimensi dibatasi maksimal proporsional $1280 \times 1920\text{ px}$.
   - Strict Size Guard ($\le 250\text{ KB}$):
     - Iterasi kualitas Canvas dari 0.85 turun bertahap hingga 0.3.
     - Jika pada kualitas 0.3 ukuran masih $> 250\text{ KB}$, kompresor otomatis melakukan *two-stage dimensional scaling* (skala turun 80% &rarr; 60%) hingga ukuran file wajib $\le 250\text{ KB}$.
   - Fallback Safari iOS: Jika `canvas.toBlob` tidak menghasilkan tipe `image/webp`, file otomatis disimpan sebagai format JPEG terkompresi dengan ekstensi `.jpg` yang valid (mencegah file JPEG yang dinamai `.webp` palsu).


### Denomination Numpad Traversal
- Input numerik besar dengan format font monospaced.
- <kbd>Enter</kbd> / <kbd>Panah Bawah</kbd> &rarr; loncat ke pecahan berikutnya dan langsung `select()`.
- <kbd>Panah Atas</kbd> &rarr; kembali ke pecahan sebelumnya.
- <kbd>Enter</kbd> pada baris pecahan terakhir &rarr; langsung memindahkan fokus ke tombol simpan.
- Debounce 800ms menyimpan otomatis tanpa mengganggu alur ketik kasir.

### Guided Workflow & Responsive Filter Components
1. **`ResponsiveFilterBar.tsx`**: Digunakan pada seluruh halaman daftar multi-filter (`Daftar Bon`, `Riwayat Rekap`, `Riwayat Opname`, `Riwayat Mutasi BRI`, `Log Aktivitas`). Di mobile (`< md`), tampil ringkas 1 baris (`[Cari...] + [Filter (N)]`) dengan **Bottom Sheet** berisi dropdown `w-full` dan input tanggal 2 kolom; di desktop (`>= md`), tampil inline dalam `<Card>` dengan seluruh `<SelectTrigger className="w-full">`.
2. **`QuickFilterTabs.tsx`**: Strip pill-tab horizontal yang dapat digulir untuk perpindahan cepat status/tipe transaksi.
3. **`WorkflowStepper.tsx`**: Bar progres multi-tahap untuk Detail Bon, Detail Rekap KKCL, dan Sesi Aktif Opname (termasuk cabang status ditolak/refund).
4. **`DataTableMobileList`**: Mendukung prop `breakpoint?: 'sm' | 'md' | 'lg'` (default `'md'`) agar tidak pernah ada layar kosong di rentang tablet `640px–767px`.
5. **`Pagination.tsx` & Radix `<Select>`**: `SelectContent` mempertahankan default `avoidCollisions = true` dan `Pagination` memakai `<SelectContent side="top">` agar opsi `20 / 50 / 100` selalu membuka penuh ke atas di tepi bawah layar. Tombol nomor halaman aktif tidak memakai `disabled` (diganti `aria-current="page"`, `tabIndex={-1}`, `pointer-events-none`) agar warna Primary Indigo (`#6366F1`) tetap pekat penuh.

### Notification Bell
- Bell icon in topbar with unread count badge (red circle, positioned cleanly at `-top-0.5 -right-0.5`)
- `modal={false}` pada `<DropdownMenu>` agar tidak memicu scroll-lock/layout shift di Windows
- Click → dropdown with recent 10 notifications
- Each notification: icon, title, time ago, read/unread indicator
- Click notification → navigate to relevant page
- "Tandai Semua Dibaca" link
- "Lihat Semua" link → full notification page

## 6. Responsive Breakpoints

| Breakpoint | Width | Behavior |
|---|---|---|
| Mobile | < 768px (`< md`) | `MobileBottomNav` (fixed) + Bottom Sheet `"Menu"`, `ResponsiveFilterBar` 1 baris + Filter Sheet, stacked cards |
| Tablet | 768px – 1023px (`md`–`< lg`) | `MobileBottomNav` + Bottom Sheet `"Menu"`, inline filter card, tabel/kartu adaptif via `breakpoint="lg"` |
| Desktop | ≥ 1024px (`lg+`) | Collapsible sidebar (Light Clean `#FFFFFF` / Dark Midnight `#0E1220`), inline filter card, full data tables, sticky Opname bar |
| Wide | ≥ 1440px | Wider content area, full columnar matrix view |

## 7. Print Styles

```css
@media print {
  /* Hide non-printable elements */
  nav, .sidebar, .topbar, button, .no-print { display: none !important; }

  /* Reset backgrounds and shadows */
  * { background: white !important; box-shadow: none !important; }

  /* Default A4 Portrait (BACO Cash Opname) */
  @page {
    size: A4 portrait;
    margin: 0.5in;
  }

  /* Specific A4 Landscape for KKCL Columnar Settlement Matrix */
  .settlement-print-landscape {
    @page {
      size: A4 landscape;
      margin: 8mm;
    }
  }

  /* Ensure tables don't break across pages */
  table { page-break-inside: avoid; }
  tr { page-break-inside: avoid; }
}
```
