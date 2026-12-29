# 02 — Functional Requirements

## Module 1: Authentication & User Management

### FR-AUTH-01: Login
- User logs in with NIK (employee ID, auto-normalized uppercase di frontend & backend) + PIN
- PIN awal/reset tepat 6 digit angka; PIN hasil ubahan 6–14 digit angka (endpoint login menerima hingga 64 karakter untuk kompatibilitas akun lama tanpa risiko DoS bcrypt), di-hash dengan bcrypt/Argon2id
- Multi-key rate limiting (`throttle:login`): 5 percobaan/menit per `nik|ip`, 10/menit per `nik`, dan 30/menit per `ip` (mencegah satu staf mengunci satu toko pada Wi-Fi bersama sekaligus menahan brute-force lintas IP)
- Route autentikasi bawaan Fortify/Passkeys yang tidak digunakan (`/register`, `/forgot-password`, `/reset-password`, `/passkeys/*`) dinonaktifkan penuh (`404`)
- On success: create session cookie (HTTP-Only, 24h TTL); jika `user.must_change_pin === true`, langsung diarahkan ke `/profile`
- On failure: show error, no hint about which field is wrong

### FR-AUTH-02: Logout
- Destroy session cookie, redirect to login page (tetap dapat diakses saat `must_change_pin === true`)

### FR-AUTH-03: Session Check, Forced PIN Change & Immediate Revocation
- Every page load validates active session and verifies `user.is_active === true` **serta** `user.store.is_active === true` (untuk pengguna non-`SYSTEM_ADMIN`) via `EnsureStoreScope` middleware (dan dicek ulang pada `LoginAction` saat login)
- Auto-redirect to login if session expired, account is deactivated mid-session, or user's store is deactivated (session immediately invalidated)
- `EnsurePinIsChanged` (`pin.changed`) middleware memaksa pengguna dengan `must_change_pin === true` kembali ke `/profile` untuk setiap rute selain `profile.show`, `profile.update-pin`, dan `logout`

### FR-AUTH-04: Change PIN
- Authenticated user can change their own PIN (`PUT /profile/pin`, dilindungi `throttle:pin-change` 5 percobaan/menit per `user_id|ip`)
- Requires current PIN verification before change
- PIN baru wajib 6–14 digit angka, berbeda dari PIN saat ini (`different:current_pin`), dan lolos `StrongPinRule` (tidak sama dengan NIK, bukan semua angka identik seperti `000000`, dan bukan deret angka berurutan naik/turun seperti `123456` atau `654321`)
- Saat berhasil: mereset `must_change_pin = false`, merotasi `remember_token`, menghapus seluruh sesi aktif perangkat lain di tabel `sessions`, meregenerasi session ID saat ini, dan mengarahkan ke `/dashboard` jika sebelumnya berada dalam status wajib ganti PIN

### FR-AUTH-05: User CRUD, Multi-Store Transfer Safeguards & Segregation of Duties (SoD)
- Create user: NIK, name, role, initial PIN (tepat 6 digit angka, default `123456`), phone number (optional), dan `store_id` (wajib dipilih oleh `SYSTEM_ADMIN` untuk peran toko; otomatis `null` untuk peran `SYSTEM_ADMIN`); otomatis menandai `must_change_pin = true` (termasuk user baru hasil impor Excel)
- Edit user (`UpdateUserAction`): name, role, phone number, `store_id` (`SYSTEM_ADMIN` only), active status
- **Multi-Store User Transfer Safeguards (`UpdateUserAction`)**:
  - **Anti-Deadlock PIC Opname**: Memindahkan user ke toko lain atau mengubah peran keluar dari `SS` **DITOLAK** (`ValidationException`) apabila user masih tercatat sebagai Pemegang Kas / PIC (`cash_holder_id`) pada sesi Cash Opname berstatus `SUBMITTED` di toko asal.
  - **Pembersihan Draft Lama**: Jika user pindah toko / keluar dari `SS` saat hanya tertaut pada sesi `DRAFT`, kolom `cash_holder_id` pada draft toko lama otomatis dikosongkan (`null`).
  - **Pencabutan Sesi & Notifikasi Toko Lama**: Saat `store_id` berubah, seluruh sesi login aktif & `remember_token` langsung dicabut, notifikasi belum dibaca di toko lama ditandai terbaca (`read_at = now()`), dan pesan sukses menyertakan catatan non-blokir jika user meninggalkan bon yang belum selesai di toko sebelumnya.
- **Segregation of Duties (SoD) & Policy-Aligned UI**:
  - SAC DILARANG membuat, mengedit, mereset PIN, atau menonaktifkan user dengan role `SS`, `SM`, atau `SYSTEM_ADMIN`. Hanya SM dan SYSTEM_ADMIN yang berwenang mengelola role $\ge$ SS.
  - User DILARANG mengubah role, mereset PIN, atau menonaktifkan dirinya sendiri (anti-privilege escalation).
  - Halaman Manajemen Pengguna (`Admin/Users.tsx`) menyediakan filter toko khusus `SYSTEM_ADMIN` (`Semua Toko`, `Global / Pusat`, per unit cabang) dan menyembunyikan tombol aksi (*Edit*, *Reset PIN*, *Nonaktifkan/Aktifkan*) pada baris akun sendiri dan baris di luar kewenangan peran aktor (selaras dengan `UserPolicy`).
- Deactivate user: soft — set `is_active = false` dan langsung menghapus seluruh sesi aktif (`sessions` table purge) milik user tersebut. User tidak bisa menonaktifkan dirinya sendiri.
- **PIN Reset Safeguards**:
  - SAC hanya boleh me-reset PIN user dengan role pemohon (`SOA`, `ME`, `CS`, `BM`) atau sesama `SAC` di toko yang sama.
  - SAC DILARANG me-reset PIN milik `SS`, `SM`, atau `SYSTEM_ADMIN`.
  - User tidak boleh me-reset PIN miliknya sendiri via endpoint admin.
  - Reset PIN wajib tepat 6 digit angka sementara tanpa mencetak PIN terbuka di response/flash message, menandai `must_change_pin = true`, mereset `remember_token`, serta otomatis mencabut seluruh sesi aktif user target di tabel `sessions`.

### FR-AUTH-06: Multi-Store Lifecycle & Per-Store Opname Configuration
- **Tambah Toko Baru (`CreateStoreAction` — `SYSTEM_ADMIN` only)**: input kode toko (unik), nama toko, kota (`city`, digunakan pada tanda tangan KKCL), alamat, dan plafon kas kecil awal; otomatis men-seed 5 `StoreOpnameConfig` + 40 `OpnameItemDefinition` standar melalui `StoreOpnameProvisioner::provision()`, serta opsi membuat akun **Store Manager (`SM`) pertama** (`must_change_pin = true`).
- **Aktifkan / Nonaktifkan Toko (`ToggleStoreStatusAction` — `SYSTEM_ADMIN` only)**: melarang penonaktifan satu-satunya toko yang masih aktif; saat dinonaktifkan, seluruh sesi login aktif dan `remember_token` staf toko tersebut langsung dicabut dan login baru ditolak.
- **Toggle Tipe Opname Per Toko (`ToggleOpnameConfigAction` — `SM` toko sendiri & `SYSTEM_ADMIN`)**: mengaktifkan/menonaktifkan 4 tipe opname opsional (`KAS_BESAR`, `ACTIVE_SELLING`, `MATERAI`, `GIFT_VOUCHER`) secara independen per toko. `KAS_KECIL` bersifat wajib aktif dan tidak dapat dinonaktifkan; tipe yang sedang memiliki sesi terbuka (`DRAFT`/`SUBMITTED`/`CONFIRMED_PIC`/`VERIFIED_SS`) juga ditolak dinonaktifkan. Status `is_active` dihormati oleh `OpenSessionAction`, `OpnameController::active()`, dan `DailyClosingSwitcher`.
- **Dashboard & Pengawasan Multi-Toko (`SYSTEM_ADMIN`)**: `SYSTEM_ADMIN` memiliki mode **Semua Toko** (KPI agregat + tabel ringkasan per toko) dan mode **Detail 1 Toko** (`/dashboard?store_id=...`) serta filter `?store_id=` *read-only* di Daftar Bon, Mutasi BRI, Riwayat Opname, Riwayat Rekap KKCL, Log Aktivitas, dan Ekspor/Impor.

---

## Module 2: Voucher Bon Kas Kecil (Petty Cash Voucher)

### FR-VCH-01: Create & Edit Draft
- Roles: SOA (dan peran pemohon setara: ME, CS, BM), SS, SAC, SM
- Fields: amount (> 0, ≤ imprest fund), receipt_date (optional, default: today), purpose, category, receipt attachment (photo/PDF), item attachment (photo/PDF)
- Auto-generate voucher number: `{YYMM}-{SEQ}` (misal `2612-01`, unik per toko, reset bulanan; bon historis tetap mempertahankan format `{SEQ}/KKCL/...`)
- Status: `DRAFT`
- Photos compressed client-side to WebP (≤ 250KB); PDF documents supported up to 5 MB; dual mobile actions (kamera langsung & galeri/file)
- **Edit Draft (`GET /vouchers/{voucher}/edit`, `PUT /vouchers/{voucher}`)**: Pemohon asli (`requester_id == current_user.id`) dapat mengubah nominal, tanggal bon, keperluan, kategori, serta mempertahankan/mengganti/menghapus berkas bukti selama status masih `DRAFT` (mencatat `UPDATE_VOUCHER`), atau langsung menyimpan sekaligus mengajukan (`SUBMIT_VOUCHER`).

### FR-VCH-02: Delete Draft
- Only draft owner can delete their own draft
- Soft delete (`deleted_at` timestamp)

### FR-VCH-03: Submit for Review & Recall to Draft (`DRAFT ⇄ SUBMITTED`)
- Owner submits draft → status becomes `SUBMITTED`
- Appears in approval queue for SS/SAC/SM
- **Recall to Draft (`POST /vouchers/{voucher}/recall`)**: Selama bon masih berstatus `SUBMITTED` (belum disetujui/ditolak), pemohon asli (`requester_id == current_user.id`) dapat menarik kembali bon ke status `DRAFT` untuk merevisi data/lampiran dengan pencatatan audit `RECALL_VOUCHER`.

### FR-VCH-04: Approve Voucher
- Roles: SS, SAC, SM
- **Universal Anti Self-Approval (Rule 5)**: Pembuat bon (`requester_id == current_user.id`) DILARANG menyetujui bon miliknya sendiri pada seluruh role (`SAC`, `SS`, maupun `SM`). Bon harus disetujui oleh approver lain yang berwenang.
- Status: `SUBMITTED` → `APPROVED_SS`
- Triggers in-app notification to SAC for disbursement

### FR-VCH-05: Reject Voucher
- Roles: SS, SAC, SM (terikat **Universal Anti Self-Approval**: pemohon dilarang menolak bon miliknya sendiri)
- Rejection reason is **mandatory**
- Status: `SUBMITTED` → `REJECTED`
- Triggers in-app notification to requester

### FR-VCH-06: Disburse Cash
- Role: SAC only
- SAC hands physical cash to requester
- Status: `APPROVED_SS` → `DISBURSED`
- Records `disbursed_by_id` and `disbursed_at`
- Voucher now counts as **active outstanding voucher (K_bon)**

### FR-VCH-07: Batch Settlement
- Role: SAC only
- Multi-select DISBURSED vouchers → mark as `SETTLED`
- Records `settled_at`
- Vouchers exit K_bon calculation

### FR-VCH-08: Post-Disbursement Cancellation
- Roles: SAC, SM
- Status: `DISBURSED` → `REJECTED_REFUND_PENDING`
- Staff must return physical cash to cashier

### FR-VCH-09: Confirm Refund
- Role: SAC only
- Status: `REJECTED_REFUND_PENDING` → `REFUNDED`
- Voucher exits K_bon

### FR-VCH-10: Voucher List & Filter
- **Role-Based Visibility Scoping (Least Privilege)**:
  - Peran pemohon (`User::REQUESTER_ROLES`: `SOA`, `ME`, `CS`, `BM`) hanya melihat bon miliknya sendiri (`requester_id == current_user.id`) dengan judul halaman **Bon Saya**; parameter filter `requester_id` diabaikan di server, kolom/filter *Pemohon* dan checkbox aksi massal disembunyikan.
  - Peran operasional/manajemen (`SS`, `SAC`, `SM`) melihat seluruh bon tokonya **kecuali `DRAFT` biasa (`reissued_from_voucher_id = null`) milik pengguna lain**; `DRAFT` hasil *reissue* (`reissued_from_voucher_id != null`) tetap dapat dilihat agar alur pengajuan ulang bon tanpa struk tetap konsisten.
  - `SYSTEM_ADMIN` memiliki akses baca *read-only* lintas toko dengan filter `?store_id=` dan penanda kode toko di baris bon serta header detail (tanpa tombol buat/edit/setujui/cairkan).
- Filterable by: status, date range, requester (non-pemohon), category, store (`SYSTEM_ADMIN`)
- Searchable by: voucher number, purpose
- Paginated (default 20 per page; opsi 20 / 50 / 100)
- Sortable by: date, amount, status

### FR-VCH-11: Voucher Detail View
- **Access Guard (`PettyCashVoucherPolicy::view`)**: Peran pemohon (`SOA`, `ME`, `CS`, `BM`) hanya dapat membuka detail bon miliknya sendiri (`403 Forbidden` untuk bon orang lain); `DRAFT` biasa milik pengguna lain juga ditolak (`403`) bagi `SS`/`SAC`/`SM` sampai diajukan.
- Full voucher info + attached photos/PDF (zoomable)
- Status timeline with timestamps and actor names
- Action buttons & settlement recap links shown strictly based on current user's role and voucher status (peran pemohon melihat nomor rekap KKCL sebagai teks statis tanpa tautan `/vouchers/settlements/{id}`)

### FR-VCH-12: Master Kategori Kas Kecil (Expense Categories)
- **Roles**: `SYSTEM_ADMIN` (Global Nasional & kustom toko target), `SAC`/`SM` (Custom Store)
- **10 Kategori Standar Gramedia**: `BDL`, `BBM_MOBIL`, `BBM_MOTOR`, `KERTAS_FORMULIR`, `BIAYA_PEMASARAN`, `IKLAN`, `ONGKIR`, `EMBALLAGE`, `KEP_RT`, `LAINNYA`
- **Scope Isolation & Bidirectional Collision Guard**: Store SAC/SM can only add/edit categories belonging to their store (`store_id`). Kode kategori toko dilarang menimpa kode kategori Global, dan kode kategori Global baru dilarang bentrok dengan kode kustom toko mana pun (berlaku pada `CreateCategoryAction` dan `ImportCategoriesAction`). Dua toko berbeda tetap dapat memiliki kode kustom non-global masing-masing.
- **Ordering**: Kolom `sort_order` untuk menentukan urutan kolom pada tabel matriks rekap
- **Status Toggle**: Aktif / Nonaktif tanpa menghapus data historis voucher yang ada

### FR-VCH-13: Rekapitulasi Kas Kecil 2-Tahap (KKCL Columnar Matrix Settlement)
- **Role**: SAC only (pembuatan & konfirmasi cair pusat); `SS`/`SM`/`SYSTEM_ADMIN` dapat memantau & mengekspor
- **Tahap 1 — Pembuatan Rekap (`SUBMITTED` / Menunggu Cair Pusat)**:
  - Memilih bon `DISBURSED` yang belum terikat rekap (`settlement_id = null`) secara massal untuk dibuatkan dokumen KKCL
  - Penomoran dokumen otomatis format resmi `{SEQ}/KKCL/{STORE_CODE}/{ROMAN_MONTH}/{YEAR}`
  - Seluruh bon terpilih diikat ke `settlement_id` (terkunci dari rekap ganda, pembatalan, maupun reklasifikasi kategori) sambil **tetap berstatus `DISBURSED`** agar tetap dihitung dalam $K_{\text{bon}}$ Cash Opname selama menunggu transfer pengganti dari pusat
- **Tahap 2 — Konfirmasi Dana Cair (`POST /vouchers/settlements/{settlement}/confirm-reimbursement`)**:
  - Khusus `SAC` melalui dialog konfirmasi ringan (tanggal dana masuk + catatan referensi mutasi opsional)
  - Mengubah rekap & seluruh bon terikat ke `SETTLED` (`reimbursed_at`, `reimbursed_by_id`, `settled_at`), mengeluarkan bon dari $K_{\text{bon}}$, dan otomatis menyinkronkan sesi Cash Opname `DRAFT` aktif jika ada
- **Dual Format Output (100% Dinamis Per Toko)**:
  - Kop nama toko, alamat, kode unit, kota tanda tangan (`stores.city`), serta nama penyusun (`SAC`) dan `SM` aktif diambil dinamis dari database toko terkait tanpa nilai hardcode.
  - Direct Web Print A4 Landscape (`@media print`)
  - Excel Columnar Matrix Pivot (`.xlsx`) dengan formula `=SUM()` dan kotak tanda tangan SAC & SM

### FR-VCH-14: Validasi Bukti Pengajuan (Receipt Evidence Guard)
- Pengajuan langsung (`is_submit: true` atau tombol "Ajukan Sekarang" baik saat buat baru maupun edit draft) **WAJIB** melampirkan foto atau dokumen PDF kuitansi/struk fisik (`jpg,jpeg,png,webp,pdf` ≤ 5 MB)
- Pembuatan atau penyimpanan draft (`is_submit: false` atau tombol "Simpan Sebagai Draft") mengizinkan penyimpanan tanpa berkas bukti
- Validasi FormRequest (`StoreVoucherRequest` & `UpdateVoucherRequest`) mengembalikan error HTTP 422 (*Foto kuitansi/bukti wajib dilampirkan sebelum pengajuan.*) dan ditampilkan langsung di bawah input uploader tanpa menyebabkan crash 500
- Action layer dilindungi dengan `ValidationException` jika dipanggil di luar FormRequest

### FR-VCH-15: Tanggal Bon Fisik (Receipt Date)
- Field `receipt_date` (DATE nullable, default otomatis: tanggal hari ini `YYYY-MM-DD`)
- Staf pengaju (SOA/ME/CS/BM/SS/SAC/SM) dapat menentukan tanggal aktual belanja fisik saat pengajuan (mendukung pencatatan tanggal mundur/back-dated)
- Filter daftar voucher (`date_from`, `date_to`) memprioritaskan tanggal bon fisik (`receipt_date`), dengan fallback ke `created_at` untuk data historis
- Ditampilkan secara konsisten pada antarmuka tabel daftar voucher, detail voucher, ekspor Excel rekapitulasi voucher (`VoucherRecapExport`), serta rekap matriks KKCL (`PettyCashMatrixRecapExport`)
- Impor data voucher historis dari Excel otomatis memetakan tanggal dokumen ke kolom `receipt_date`

### FR-VCH-16: Persetujuan Massal Bon (Bulk Approval)
- **Roles**: SS, SAC, SM
- **Endpoint**: `POST /vouchers/bulk-approve`
- **Fitur**: Multi-select voucher berstatus `SUBMITTED` baik dari antrean `/vouchers/pending` maupun langsung dari daftar `/vouchers` (berdampingan dengan tombol Export Excel).
- **Universal Anti Self-Approval Enforcement**: Berlaku untuk seluruh role approver (`SS`, `SAC`, `SM`). Sistem memblokir persetujuan voucher milik sendiri di UI (checkbox disabled pada `/vouchers/pending` atau indikator nonaktif `Milik Sendiri (Anti Self-Approve)` pada `/vouchers`) dan memvalidasi ketat di Action layer (`BulkApproveVouchersAction`).
- **Atomicity Guard**: Seluruh batch voucher dieksekusi dalam satu transaksi database (`DB::transaction`). Jika ditemukan 1 saja voucher milik sendiri atau berstatus invalid, seluruh batch dibatalkan secara atomik dan mengembalikan HTTP 403 `ForbiddenSelfApprovalException`.
- **Audit Trail**: Setiap voucher yang disetujui dalam batch otomatis mencatat entri log audit tersendiri (`APPROVE_VOUCHER`).

### FR-VCH-17: Ekspor Excel Selektif (Bulk Export)
- **Roles**: SAC, SS, SM, SYSTEM_ADMIN (`PettyCashVoucherPolicy::export`; SOA tidak memiliki akses ekspor)
- **Endpoint**: `GET /vouchers/export?voucher_ids={id1,id2,...}`
- **Fitur**: Pengguna yang berwenang dapat mencentang voucher tertentu pada daftar `/vouchers` dan mengklik "Export Excel Terpilih" pada `DataTableBulkBar` (berdampingan dengan tombol "Setujui Bon Terpilih" jika terdapat bon `SUBMITTED` milik user lain yang dicentang) untuk mengunduh rekap spreadsheet (.xlsx) hanya dari voucher yang dipilih.

### FR-VCH-18: Reklasifikasi Kategori Pos Beban Sebelum Rekap
- **Roles**: SS, SAC, SM
- **Endpoint**: `PUT /vouchers/{voucher}/category`
- **Status Diizinkan**: `SUBMITTED`, `APPROVED_SS`, atau `DISBURSED` yang belum terikat rekap (`settlement_id = null`) — tersedia pada halaman Detail Bon `/vouchers/{voucher}` serta tabel persiapan Rekap KKCL `/vouchers/settlement`.
- **Integritas Finansial & Audit**: Hanya memutakhirkan kolom `category` (tanpa mengubah `amount_cents`, `status`, maupun berkas lampiran) untuk mengoreksi salah pilih pos beban sebelum direkap, dengan pencatatan wajib `RECLASSIFY_CATEGORY` di `audit_logs`. Terkunci permanen begitu terikat `settlement_id` atau berstatus `SETTLED`, `REJECTED`, atau `REFUNDED`.

### FR-VCH-19: Pembatalan Rekapitulasi Kas Kecil (Undo / Cancel Settlement)
- **Roles**: SAC, SM, SYSTEM_ADMIN (`PettyCashSettlementPolicy` / otorisasi controller & action)
- **Endpoint**: `DELETE /vouchers/settlements/{settlement}`
- **Input Form**: `reason` (string, wajib, min: 5, max: 500 karakter)
- **Perilaku Transaksional (`DB::transaction`)**:
  - Mendukung pembatalan rekap berstatus `SUBMITTED` (*Menunggu Cair Pusat*) maupun `SETTLED` (*Dana Cair*).
  - Memastikan seluruh bon terikat berada pada status `DISBURSED` dengan `settlement_id = null` dan `settled_at = null`.
  - Menghapus entitas dokumen `PettyCashSettlement` dan menyinkronkan ulang sesi Cash Opname `DRAFT` aktif jika ada.
  - Seluruh bon muncul kembali pada antrean `/vouchers/settlement`.
- **Audit Trail**: Merekam entri `UNSETTLE_VOUCHER` pada masing-masing bon dan `CANCEL_SETTLEMENT_RECAP` pada entitas settlement lengkap dengan status sebelumnya, alasan pembatalan, nomor dokumen, total nominal, dan ID aktor.

### FR-VCH-20: Pengajuan Ulang Bon `REFUNDED` (Satuan & Massal)
- **Roles**: Pemohon asli (satuan → `DRAFT`) atau `SAC` / `SM` (satuan & massal → `SUBMITTED` jika bukti kuitansi tersedia)
- **Endpoints**: `POST /vouchers/{voucher}/reissue`, `POST /vouchers/bulk-reissue`
- **Integritas Audit & Anti Double-Claim**:
  - Terbatas ketat pada status `REFUNDED`; bon lama tetap terkunci permanen (*immutable*).
  - Menerbitkan bon baru dengan nomor dokumen baru (`reissued_from_voucher_id`), menyalin file fisik lampiran & record `Attachment`, mempertahankan `requester_id` asli (jika aktif), memverifikasi `clears_sub_ledger_id` belum cleared, dan mencatat `REISSUE_VOUCHER` serta `REISSUED_TO_NEW_VOUCHER` di `audit_logs`.
  - Menegakkan *single-leaf chain invariant* agar tidak terjadi klaim ganda lintas rantai `#1 → #2 → #3`.

### FR-VCH-21: Pencairan Massal Bon Kas Kecil (Bulk Disburse)
- **Role**: SAC only
- **Endpoint**: `POST /vouchers/bulk-disburse`
- **Fitur**: Mencairkan beberapa bon berstatus `APPROVED_SS` sekaligus dari Daftar Bon (`/vouchers`) secara atomik melalui `DisburseVoucherAction` agar setiap bon tetap mencatat `DISBURSE_VOUCHER` di `audit_logs` dan menyelesaikan biaya admin bank tertunda.


---

## Module 3: BRI Fund Posting (Bank Sub-Ledger)

### FR-BRI-01: Record INFLOW
- Roles: SAC, SS
- Fields: entity name (smart searchable selector or new entity creation), category (auto-filled & locked when selecting an existing registered entity; editable with quick-pick `CUSTOM` sub-category chips when creating a new entity), amount (> 0), purpose, proof attachment
- Status: immediately `APPROVED`
- Running balance increases instantly
- Supports `"Simpan & Catat Lagi"` (`create_another: true`) for rapid sequential mutations

### FR-BRI-02: Record OUTFLOW
- Roles: SAC, SS
- Fields: entity name (searchable dropdown filtered strictly to registered entities with `running_balance_cents > 0`), auto-locked category & custom sub-category name, amount (> 0, with 1-click `"Tarik Semua Saldo (100%)"` helper), destination account/purpose, proof attachment
- Validation: amount ≤ entity's current running balance (Zero-Deficit Guard)
- Status: immediately `APPROVED` under SAC operational control (Rule 6)
- Running balance decreases immediately upon creation
- Notification: Informational notification (`BRI_OUTFLOW_RECORDED`) dispatched to SS and SM
- Supports `"Simpan & Catat Lagi"` (`create_another: true`) for rapid sequential mutations

### FR-BRI-03: Approve OUTFLOW (Legacy & Pending Approval Queue)
- Scope: Berlaku untuk antrean mutasi penarikan berstatus `PENDING_SS` (misalnya mutasi legacy/lampau).
- Roles: SS, SM
- **Tiered Dual Control & Anti Self-Approval**:
  - Creator DILARANG meng-approve outflow buatannya sendiri (anti self-approval).
  - Outflow $\le$ Rp 500.000: dapat disetujui oleh **SS** atau **SM**.
  - Outflow > Rp 500.000: **WAJIB SM** (Store Manager). Upaya approval oleh SS akan ditolak (403 Forbidden).
- Status: `PENDING_SS` → `APPROVED`
- Running balance decreases

### FR-BRI-04: Reject OUTFLOW (Legacy & Pending Approval Queue)
- Scope: Berlaku untuk mutasi penarikan dalam antrean `PENDING_SS`.
- Roles: SS, SM
- Rejection reason mandatory
- Status: `PENDING_SS` → `REJECTED`
- Running balance unchanged

### FR-BRI-05: Balance Overview Dashboard & Quick Mutation Shortcuts
- Show running balance per category (B2B, EVENT, AKSEL, ANONYMOUS, CUSTOM total)
- Show per-entity breakdown within each category (deduplicated by `(entity_name, category)`)
- Direct `+ Masuk` (Inflow) and `- Tarik` (Outflow, when balance > 0) action buttons on every entity row in Overview Saldo and Breakdown Alokasi modal, navigating to `/bri-funds/create?type=...&entity=...&category=...` with pre-filled entity and locked category
- Auto-refreshed when postings change

### FR-BRI-06: Posting History
- Filterable by: category, entity, type (INFLOW/OUTFLOW), status, date range
- Paginated, sortable

### FR-BRI-07: Entity Detail
- Drill-down view showing all postings for a specific entity, including `custom_category_name` metadata
- Running balance calculation visible
- Pre-filled `+ Tambah Pemasukan` and `- Tarik Dana (Outflow)` shortcut buttons in page header

---

## Module 4: Polymorphic Cash Opname Engine & Resolution Ledger

### FR-OPN-01: Open Session (Polymorphic Engine)
- Role: SAC only
- Mendukung 5 tipe kas opname: `KAS_KECIL`, `KAS_BESAR`, `ACTIVE_SELLING`, `MATERAI`, `GIFT_VOUCHER`
- Resume existing DRAFT session jika ada di tanggal dan tipe yang sama (didukung SQLite partial unique index)
- Auto-fetch unresolved outstanding variance dari sesi APPROVED sebelumnya per tipe opname
- Inisialisasi item counts (sesuai `opname_item_definitions` toko)
- Inisialisasi dynamic reference lines (Z-Report, Modal Awal, Setoran DRO)

### FR-OPN-02: Input Denomination & Item Counts
- Role: SAC only (selama status DRAFT)
- Menampilkan item counts secara dinamis berdasarkan `group_label` dan tipe opname:
  - Uang Kertas & Uang Logam (KAS_KECIL, KAS_BESAR, ACTIVE_SELLING)
  - Keping Materai 10k/6k (MATERAI) dengan status kondisi Fisik Baik / Rusak
  - Lembar Gift Voucher (GIFT_VOUCHER)
- Keyboard traversal kasir: Enter / Panah Bawah otomatis berpindah dan menyeleksi (`select()`) input berikutnya
- Debounce autosave 800ms: perubahan nominal tersimpan otomatis di latar belakang tanpa refresh

### FR-OPN-03: Strategy Reconcilers & Reference Lines
- **Strategy Pattern Reconciler** mengeksekusi rekonsiliasi sesuai tipe:
  1. `ThreePocketsReconciler` (`KAS_KECIL`): Fisik safe + Bon gantung (DISBURSED) + Net BRI pooling vs Plafon Imprest
  2. `CashFlowReconciler` (`KAS_BESAR`): Fisik safe vs (Opening Float + Sales Z-Report - Bank Drops - Payouts)
  3. `ConsignmentReconciler` (`ACTIVE_SELLING`): Fisik safe vs (Modal Awal + Hasil Jual Konsinyasi - Biaya Event - Setor Toko)
  4. `StockCountReconciler` (`MATERAI`): Fisik materai kondisi baik vs Saldo buku (Opening + Received - Used - Damaged)
  5. `SerialStockReconciler` (`GIFT_VOUCHER`): Fisik lembar voucher vs Kartu stok / Rentang nomor seri
- **Reference Lines**: Input dinamis baris referensi (Z-Report, Modal Awal, Setoran Bank/DRO)
- **Bukti Fisik Z-Report**: Pada `KAS_BESAR`, wajib menginput minimal 1 Z-Report dan mengunggah foto struk Z-Report fisik sebelum submit

### FR-OPN-04: Precision Accounting (Outstanding Variance & Resolution Ledger)
- Menghilangkan bug osilasi variance dengan formula akuntansi standar buku besar:
  - $\text{RawDiscrepancy} = \text{TotalActual} - \text{TargetAmount}$
  - $\text{CumulativeResolved} = \sum \text{approved resolutions}$
  - $\text{OutstandingVariance} = \text{RawDiscrepancy} + \text{CumulativeResolved}$
- Status variance dievaluasi murni dari $\text{OutstandingVariance}$:
  - `BALANCED` ($\text{OutstandingVariance} = 0$)
  - `SURPLUS` ($\text{OutstandingVariance} > 0$)
  - `SHORTAGE` ($\text{OutstandingVariance} < 0$)

### FR-OPN-05: Variance Resolution Management
- SAC dapat mengajukan penyelesaian selisih (`REPLACED`, `WRITE_OFF`, `FOUND`)
- **Tiered Write-Off Approval**:
  - Write-off $\le$ Rp 1.000.000: dapat disetujui oleh **SS** atau **SM**
  - Write-off > Rp 1.000.000: **WAJIB SM** (Store Manager)
- Resolusi yang disetujui (`APPROVED`) langsung menambah `cumulative_resolved_cents` dan menetralkan outstanding variance

### FR-OPN-06: Submit to Cash Holder / PIC (Stage 1 → 2)
- Role: SAC
- Validasi: semua item telah diisi, **Pemegang Kas / PIC (`cash_holder_id`, user `SS` aktif di toko yang sama) wajib dipilih**. Jika `KAS_BESAR`, minimal 1 Z-report dan foto bukti fisik telah diunggah
- Status: `DRAFT` → `SUBMITTED`
- Triggers in-app notification langsung ke user PIC (`SS`) yang ditunjuk

### FR-OPN-06B: Cash Holder / PIC Confirmation (Stage 2)
- Role: SS yang ditunjuk sebagai `cash_holder_id` pada sesi tersebut
- PIC mengonfirmasi kesesuaian perhitungan fisik kas bersama SAC
- Status: `SUBMITTED` → `CONFIRMED_PIC`
- Rekam `confirmed_pic_at` dan kirim notifikasi ke seluruh `SS` aktif lain (mengecualikan PIC)
- Jika tidak sesuai: Reject (`reject-pic`) → kembali ke `DRAFT` dengan alasan wajib

### FR-OPN-07: SS Approval — Distinct Supervisor (Stage 3)
- Role: SS lain (`actor.id != session.cash_holder_id`, Strict SoD)
- Supervisor (SS) penyetuju memeriksa ulang hasil opname yang telah dikonfirmasi PIC
- Status: `CONFIRMED_PIC` → `VERIFIED_SS`
- Rekam `verified_by_ss_id` dan `verified_ss_at`
- Jika tidak sesuai: Reject (`reject-ss`) → kembali ke `DRAFT` dengan alasan wajib (me-reset `confirmed_pic_at`)

### FR-OPN-08: SM Sign-Off — Mengetahui & Immutable Lock (Stage 4)
- Role: SM only
- SM meninjau rekonsiliasi, reference lines, foto bukti, dan resolusi selisih
- Wajib mencentang persetujuan `confirm_understanding: true`
- Status: `VERIFIED_SS` → `APPROVED`
- **Permanent Lock**: Semua data item counts, reference lines, metadata `cash_holder`, dan resolusi terkunci permanen
- **Anti-Deadlock Escape Hatch**: SM juga berwenang menolak (`reject-sm`) sesi pada status `SUBMITTED`, `CONFIRMED_PIC`, maupun `VERIFIED_SS` kembali ke `DRAFT` apabila PIC atau SS berhalangan/dinonaktifkan
- Outstanding variance yang belum selesai terbawa ke sesi berikutnya per tipe opname

### FR-OPN-09: Session History & Detail View
- Filter riwayat sesi berdasarkan status, rentang tanggal, dan 5 tipe opname
- Tampilan detail read-only lengkap dengan tab reference lines, audit timeline, dan resolusi selisih

### FR-OPN-10: Client-Side Resilience & UX Enhancements
- **Multi-tier WebP Compressor & Dual Input**:
  - Kompresi foto bukti di browser (max 1280x1920 px, $\le$ 250KB WebP) dengan fallback penskalaan dimensi
  - Antarmuka upload fleksibel: opsi buka kamera langsung (`capture="environment"`) atau pilih file/galeri lokal
  - Dukungan dokumen PDF (hingga 2MB) pada upload rekening koran bank BRI
  - Menu ganti foto langsung via `DropdownMenu` ("Ambil Foto Baru" / "Pilih dari Galeri/Berkas")
- **Unsaved Changes Guard**: Peringatan `beforeunload` jika user bernavigasi saat autosave sedang berlangsung

---

## Module 5: Reports & Excel Export

### FR-RPT-01: BACO Excel Export
- Generate Berita Acara Cash Opname as .xlsx
- Native Excel formulas (=SUM, =C×D)
- Accounting format: `"Rp "#,##0`
- A4 portrait, narrow margins, fit-to-page
- Sign-off section with 4 signature columns (`Dibuat Oleh = SAC`, `Pemegang Kas = PIC/SS`, `Disetujui = SS`, `Mengetahui = SM`) including names, NIKs, and timestamps
- Voucher numbers written explicitly as `DataType::TYPE_STRING` so `YYMM-XX` codes (e.g., `2612-01`) are not coerced into Excel dates

### FR-RPT-02: Print View (HTML)
- `@media print` optimized A4 layout
- No navigation/buttons visible when printing
- Ctrl+P shortcut compatible

### FR-RPT-03: Voucher Recap Report
- Export list of vouchers as .xlsx/.csv
- Filterable by date range, status, category
- **Kolom M (Nomor Rekap KKCL)**: Menyertakan nomor dokumen settlement bagi voucher yang sudah direkap

### FR-RPT-04: BRI Fund Summary Report
- Export posting history and running balances

### FR-RPT-05: Signed BA Scan Upload
- Upload scanned signed Berita Acara (physical document with wet signatures)
- Attached to the opname session

### FR-RPT-06: Petty Cash Matrix Recap Export (.xlsx)
- Export dokumen KKCL dalam format matriks akuntansi berkolom
- Pivot horizontal kategori pos beban toko
- Format akuntansi `#,##0`, formula `=SUM()`, tanggal cetak, dan kotak tanda tangan SAC & SM

### FR-RPT-07: Petty Cash Settlements List Export (.xlsx)
- Export daftar seluruh arsip dokumen rekapitulasi kas kecil toko

### FR-RPT-08: Master Categories Export (.xlsx)
- Export seluruh daftar master kategori pos beban (Global & Khusus Toko)

---

## Module 6: Notifications

### FR-NTF-01: In-App Notification Center
- Bell icon in topbar with unread count badge (scoped ke `store_id` aktif pengguna agar mutasi antar-toko tidak menampilkan tautan toko lama yang 403)
- Dropdown list of recent notifications (maks. 10 terbaru dari toko aktif)
- Click to navigate to relevant page
- Mark as read (individual or all, scoped ke toko aktif)

### FR-NTF-02: Notification Triggers
- Voucher submitted → notify SS/SAC (approvers)
- Voucher approved → notify SAC (for disbursement)
- Voucher rejected → notify requester
- BRI outflow created → notify SS/SM (for approval)
- Opname submitted → notify SS
- Opname verified → notify SM
- Opname approved → notify SAC

---

## Module 7: Import/Export

### FR-IMP-01: Data Export (All Modules)
- Export vouchers, BRI postings, users, audit logs, categories, settlements as .xlsx
- Respect current store scope and query filters (`SYSTEM_ADMIN` memilih **Toko Target** melalui `?store_id=`)

### FR-IMP-02: Data Import (Migration Support)
- Import users from .xlsx/.csv (with validation preview)
- Import historical vouchers from .xlsx (multi-sheet template dengan Sheet 1 Format Data & Sheet 2 Katalog Kategori Referensi):
  - Mendukung pilihan status `SETTLED` (arsip pembukuan lampau/tutup buku, tidak masuk $K_{bon}$ opname) dan `DISBURSED` (bon cair aktif, masuk $K_{bon}$, dapat direkap ke KKCL baru).
  - Foto bukti struk/kuitansi fisik (`receipt_image_url`) bersifat opsional/null pada file Excel; struk fisik asli diarsipkan pada ordner binder toko.
  - Otorisasi data impor (`approved_by_id`, `disbursed_by_id`) otomatis dicatat atas nama pengguna yang mengeksekusi commit (SM atau SAC), dengan tanggal persetujuan disinkronkan ke tanggal transaksi.
- Import BRI fund postings from .xlsx
- Import master categories from .xlsx (kode unik, lingkup toko/global, urutan kolom)
- Preview dengan row-by-row validation sebelum commit ke database (terlindungi proteksi CSRF header `X-CSRF-TOKEN` / cookie `X-XSRF-TOKEN`)
- **Server-Side Commit Re-Validation & SoD Guard**: Endpoint `/admin/import-export/commit` memvalidasi ulang seluruh payload baris di sisi server (anti-tampering) serta menegakkan hierarki role (SAC diblokir mengimpor user dengan role $\ge$ `SS` atau kategori global)
- Error rows highlighted dengan penyebab kesalahan detail

---

## Module 8: Audit Logs

### FR-AUD-01: Automatic Logging
- Every status change on voucher, opname session, BRI posting → logged
- Every user action (login, logout, create, update, delete) → logged
- Captures: who, what, when, old values, new values, IP address

### FR-AUD-02: Audit Log Viewer
- Roles: SAC, SM, SYSTEM_ADMIN
- Filterable by: store (`SYSTEM_ADMIN`), entity type, entity ID, action, actor, date range
- Searchable by actor name
- Paginated, sortable by date, dengan penanda kode toko bagi `SYSTEM_ADMIN`

---

## Module 9: Data Tables & Interactive Operational UX

### FR-TBL-01: Universal Interactive Column Sorting
- **Cakupan Modul**: Seluruh tabel operasional utama (`Voucher/Index`, `Voucher/Pending`, `BriFund/Postings`, `Opname/Index`, `Admin/Users`, `Admin/AuditLogs`).
- **Fitur Interaksi**:
  - Klik header memicu pengurutan bolak-balik: Ascending (A-Z / terkecil) &rarr; Descending (Z-A / terbesar).
  - Indikator visual panah aktif (`ArrowUp` / `ArrowDown`) dan netral (`ArrowUpDown`).
  - Terintegrasi penuh dengan URL query parameters (`sort` & `direction`) sehingga tautan tabel dapat dibagikan atau di-bookmark dengan urutan tetap tersimpan.
  - Whitelist ketat di sisi backend mencegah SQL Injection / invalid column order.

### FR-TBL-02: Floating Bulk Action Bar (Glassmorphic)
- **Komponen**: `DataTableBulkBar`
- **Fitur Interaksi**:
  - Melayang di tengah bawah layar ketika ada satu atau lebih baris data yang dicentang.
  - Menampilkan badge penghitung item terpilih dan kalkulasi akumulasi nominal Rupiah secara real-time.
  - Memuat tombol aksi massal kontekstual (Bulk Approve, Bulk Export) dan tombol pembatalan pilihan.
