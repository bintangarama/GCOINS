# 04 — Users & Roles

## 1. Role Definitions

### SYSTEM_ADMIN — System Administrator
- **Scope**: Global (cross-store, `store_id = NULL`)
- **Purpose**: Technical/IT & regional oversight role for multi-store lifecycle management (add/toggle stores, assign/transfer users, manage global & store categories, toggle per-store opname types) and **read-only cross-store monitoring** (Multi-Store Dashboard, Vouchers, BRI Funds, Cash Opnames, KKCL Recaps, Audit Logs, Export/Import)
- **NOT a financial operator** — cannot create/approve/disburse vouchers, open/verify/approve opnames, or record BRI fund mutations

### SM — Store Manager
- **Scope**: Per-store
- **Purpose**: Top-level store authority. Final sign-off on cash opname, manages store users.

### SAC — Staff Administrative Clerk
- **Scope**: Per-store
- **Purpose**: Cashier and financial administrator. Holds safe keys, disburses cash, records BRI mutations, inputs opname data.

### SS — Sales Superintendent
- **Scope**: Per-store
- **Purpose**: Operations supervisor. Approves vouchers, witnesses physical cash counting, approves legacy BRI outflows.

### SOA — Store Operation Associate (dan Staf Pemohon Setara: ME, CS, BM)
- **Scope**: Per-store
- **Purpose**: Floor & facility staff across departments (`SOA`: Store Operation Associate, `ME`: Mechanical & Electrical, `CS`: Cleaning Service, `BM`: Building Maintenance). Can only submit petty cash voucher requests (`User::REQUESTER_ROLES`).

## 2. Role Hierarchy

```
SYSTEM_ADMIN (Global, Cross-Store)
    ├── Create/activate/deactivate stores & assign initial SM
    ├── Transfer users across stores (with active PIC anti-deadlock guard)
    ├── Manage Global & Store-Specific categories & per-store opname types
    └── Read-only oversight & export across all stores (Dashboard, Bon, BRI, Opname, KKCL, Audit)

SM (Per-store, top tier)
    ├── Final sign-off on opname sessions & emergency reject escape hatch
    ├── Approve/reject vouchers and legacy BRI outflows
    ├── Manage users within their store & toggle non-KAS_KECIL opname types
    └── Update store profile (name, city, address, imprest fund)

SAC (Per-store, financial operator)
    ├── Open and operate opname sessions
    ├── Disburse cash for approved vouchers
    ├── Record BRI fund postings (instant approved under operational control)
    └── Generate reports

SS (Per-store, operational supervisor)
    ├── Approve/reject voucher requests
    ├── Witness physical cash counting
    └── Approve/reject legacy BRI outflows

SOA (Per-store, basic)
    └── Submit petty cash voucher requests only
```

## 3. Permission Matrix

### Authentication & Account Management

| Action | SOA | SS | SAC | SM | SYSADMIN |
|---|:---:|:---:|:---:|:---:|:---:|
| Login via NIK + PIN | ✅ | ✅ | ✅ | ✅ | ✅ |
| Change own PIN | ✅ | ✅ | ✅ | ✅ | ✅ |
| Reset other user's PIN (role SOA / SAC) | ❌ | ❌ | ✅ | ✅ | ✅ |
| Reset PIN for user with role ≥ SS | ❌ | ❌ | ❌ | ✅ | ✅ |
| Create user (role SOA / SAC) | ❌ | ❌ | ✅ | ✅ | ✅ |
| Create user (role ≥ SS: SS, SM, SYSADMIN) | ❌ | ❌ | ❌ | ✅ | ✅ |
| Change user role (role ≥ SS) | ❌ | ❌ | ❌ | ✅ | ✅ |
| Self-role modification | ❌ | ❌ | ❌ | ❌ | ❌ |
| Create new store (+ auto-provision + optional initial SM) | ❌ | ❌ | ❌ | ❌ | ✅ |
| Activate / deactivate store (except last active store) | ❌ | ❌ | ❌ | ❌ | ✅ |
| Transfer user across stores (PIC anti-deadlock guarded) | ❌ | ❌ | ❌ | ❌ | ✅ |
| Toggle non-`KAS_KECIL` opname types per store | ❌ | ❌ | ❌ | ✅ (own store) | ✅ |
| View Multi-Store Aggregated & Per-Store Dashboard | ❌ | ❌ | ❌ | ❌ | ✅ |

### Voucher Bon Kas Kecil & Settlement Rekap (KKCL)

| Action | SOA | SS | SAC | SM | SYSADMIN |
|---|:---:|:---:|:---:|:---:|:---:|
| View own vouchers only (`Bon Saya`, `/vouchers` & `/vouchers/{id}`) | ✅ | ✅ | ✅ | ❌ | ❌ |
| View all store vouchers (excl. other users' ordinary `DRAFT`s) | ❌ | ✅ | ✅ | ✅ | ✅ |
| Create & edit own draft, upload photos/PDF | ✅ | ✅ | ✅ | ✅ | ❌ |
| Delete own draft (soft delete) | ✅ | ✅ | ✅ | ✅ | ❌ |
| Submit for review (foto/PDF struk wajib) | ✅ | ✅ | ✅ | ✅ | ❌ |
| Recall own `SUBMITTED` voucher back to `DRAFT` | ✅ | ✅ | ✅ | ✅ | ❌ |
| Reclassify voucher category (before `SETTLED`) | ❌ | ✅ | ✅ | ✅ | ❌ |
| Approve voucher (Anti Self-Approval for all roles) | ❌ | ✅* | ✅* | ✅* | ❌ |
| Reject voucher (reason required, Anti Self-Approval) | ❌ | ✅* | ✅* | ✅* | ❌ |
| Disburse cash (DISBURSED) | ❌ | ❌ | ✅ | ❌ | ❌ |
| Generate & Settle Rekap KKCL (SETTLED) | ❌ | ❌ | ✅ | ❌ | ❌ |
| Cancel Rekap KKCL (Undo Settlement) | ❌ | ❌ | ✅ | ✅ | ✅ |
| View Settlement Matrix & Archive | ❌ | ✅ | ✅ | ✅ | ✅ (read-only) |
| Print KKCL A4 Landscape & Export Excel | ❌ | ✅ | ✅ | ✅ | ✅ |
| Cancel post-disbursement | ❌ | ❌ | ✅ | ✅ | ❌ |
| Confirm refund (REFUNDED) | ❌ | ❌ | ✅ | ❌ | ❌ |

### Master Kategori Kas Kecil

| Action | SOA | SS | SAC | SM | SYSADMIN |
|---|:---:|:---:|:---:|:---:|:---:|
| View active categories (dropdowns) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Manage Master Categories Index | ❌ | ❌ | ✅ | ✅ | ✅ |
| Create/Edit Store-Specific Category | ❌ | ❌ | ✅ | ✅ | ✅ (target store) |
| Toggle Store-Specific Category Status | ❌ | ❌ | ✅ | ✅ | ✅ |
| Create/Edit Global Category | ❌ | ❌ | ❌ | ❌ | ✅ |
| Toggle Global Category Status | ❌ | ❌ | ❌ | ❌ | ✅ |

### Cash Opname Session & Resolution Ledger

| Action | SOA | SS | SAC | SM | SYSADMIN |
|---|:---:|:---:|:---:|:---:|:---:|
| View active opname workspace, history & session detail (`/opname*`) | ❌ | ✅ | ✅ | ✅ | ✅ |
| Open new opname session (5 Types) | ❌ | ❌ | ✅ | ❌ | ❌ |
| Input/edit counts & POS Z-Report | ❌ | ❌ | ✅ | ❌ | ❌ |
| Input BRI mutation & sub-ledger | ❌ | ❌ | ✅ | ❌ | ❌ |
| Assign Cash Holder / PIC (SS) & Submit to PIC | ❌ | ❌ | ✅ | ❌ | ❌ |
| Confirm as Cash Holder / PIC (`CONFIRMED_PIC`, designated SS only) | ❌ | ✅ | ❌ | ❌ | ❌ |
| Reject back to draft at Stage 2 (`reject-pic`, designated SS) | ❌ | ✅ | ❌ | ❌ | ❌ |
| Approve Opname (`VERIFIED_SS`, distinct SS `!= cash_holder_id`) | ❌ | ✅ | ❌ | ❌ | ❌ |
| Reject back to draft at Stage 3 (`reject-ss`, distinct SS) | ❌ | ✅ | ❌ | ❌ | ❌ |
| Final sign-off — Mengetahui (`APPROVED`) | ❌ | ❌ | ❌ | ✅ | ❌ |
| Reject session (`reject-sm` on `VERIFIED_SS` + emergency escape hatch on `SUBMITTED`/`CONFIRMED_PIC`) | ❌ | ❌ | ❌ | ✅ | ❌ |
| Create Variance Resolution | ❌ | ❌ | ✅ | ✅ | ❌ |
| Approve Resolution (≤ Rp 1.000.000) | ❌ | ✅ | ❌ | ✅ | ❌ |
| Approve Write-Off (> Rp 1.000.000) | ❌ | ❌ | ❌ | ✅ | ❌ |

### BRI Fund Postings & Outflow Management

| Action | SOA | SS | SAC | SM | SYSADMIN |
|---|:---:|:---:|:---:|:---:|:---:|
| Record INFLOW + proof (Instant APPROVED) | ❌ | ✅ | ✅ | ❌ | ❌ |
| Record OUTFLOW + proof (Instant APPROVED under SAC control) | ❌ | ✅ | ✅ | ❌ | ❌ |
| Approve Legacy OUTFLOW ≤ Rp 500.000 | ❌ | ✅ | ❌** | ✅ | ❌ |
| Approve Legacy OUTFLOW > Rp 500.000 | ❌ | ❌ | ❌** | ✅ | ❌ |
| Reject Legacy OUTFLOW | ❌ | ✅ | ❌ | ✅ | ❌ |
| View posting history & balances | ❌ | ✅ | ✅ | ✅ | ✅ (read-only) |

### Reports & Admin

| Action | SOA | SS | SAC | SM | SYSADMIN |
|---|:---:|:---:|:---:|:---:|:---:|
| Download BACO Excel (.xlsx) | ❌ | ✅ | ✅ | ✅ | ✅ |
| Download voucher recap (incl. KKCL col) | ❌ | ✅ | ✅ | ✅ | ✅ |
| Download settlement matrix Excel | ❌ | ✅ | ✅ | ✅ | ✅ |
| Print-friendly A4 view (BACO & KKCL) | ❌ | ✅ | ✅ | ✅ | ✅ |
| View audit logs | ❌ | ❌ | ✅ | ✅ | ✅ |
| Import/Export data (vouchers, cats, etc.)| ❌ | ❌ | ✅ | ✅ | ✅ |

## 4. Integrity & Security Rules (SoD)

### Rule 1: Universal Anti Self-Approval (*)
Approvers (`SS`, `SAC`, `SM`) can approve or reject vouchers submitted by **other** users. However, if any user submits a voucher for themselves (`requester_id == current_user.id`), the system **strictly prohibits self-approval or self-rejection across all roles** (both single and bulk approval). For example, a voucher created by `SM` must be approved by `SS` or `SAC`, a voucher created by `SAC` must be approved by `SS` or `SM`, and a voucher created by `SS` must be approved by `SAC`, another `SS`, or `SM`.

### Rule 2: SAC Operational Control & Tiered Dual Control on Legacy Outflows (**)
Sesuai kebutuhan operasional kasir toko (analogi dengan Rule 16 pada *Voucher Settlement*), SAC memegang kendali operasional penuh atas fisik kasir dan rekening pooling BRI toko. Mutasi penarikan dana (OUTFLOW) langsung berstatus `APPROVED` seketika saat dicatat oleh SAC dengan penegakan ketat **Rule 7 (Zero-Deficit Guard)** guna mencegah saldo negatif.

Untuk mutasi berstatus `PENDING_SS` (legacy/riwayat lampau), persetujuan tetap tunduk pada aturan Tiered Dual Control:
- **Nominal $\le \text{Rp } 500.000$**: Dapat disetujui oleh Store Supervisor (SS) atau Store Manager (SM).
- **Nominal $> \text{Rp } 500.000$**: **Wajib disetujui oleh Store Manager (SM)**.
- **Anti Self-Approval**: Pembuat mutasi DILARANG menyetujui mutasi `PENDING_SS` buatannya sendiri.

### Rule 3: Segregation of Duties (SoD) pada User Management
1. **Pencegahan Privilege Escalation**:
   - SAC DILARANG membuat atau mengedit user dengan role `SS`, `SM`, atau `SYSTEM_ADMIN`.
   - Hanya Store Manager (SM) dan `SYSTEM_ADMIN` yang berwenang menugaskan role $\ge \text{SS}$.
2. **Anti Self-Role Escalation**:
   - User DILARANG mengubah role-nya sendiri pada permintaan update profile/user.
3. **Pembatasan Reset PIN & Pencabutan Sesi Instan**:
   - SAC DILARANG me-reset PIN milik user dengan role `SS`, `SM`, atau `SYSTEM_ADMIN`.
   - User tidak diperbolehkan me-reset PIN akunnya sendiri melalui endpoint reset (wajib menggunakan alur ubah PIN dengan verifikasi PIN lama).
   - Panjang PIN awal/reset tepat 6 digit numerik (otomatis menandai `must_change_pin = true` sehingga user wajib mengganti PIN pada login berikutnya); ubah PIN mandiri menerima 6–14 digit numerik kuat (tidak sama dengan PIN lama/NIK, bukan angka identik atau deret berurutan) dengan throttle 5x/menit dan mencabut sesi perangkat lain.
   - Saat user dinonaktifkan (`is_active = false`) atau PIN-nya di-reset oleh admin, seluruh sesi login aktif user tersebut di tabel `sessions` dicabut seketika. Rate limiter login menerapkan batas kombinasi `nik|ip` (5/menit), per `nik` (10/menit), dan per `ip` (30/menit), serta seluruh route bawaan Fortify yang tidak digunakan dinonaktifkan.

### Rule 4: Store Isolation, Inactive Store Guard & Multi-Tenancy Transfer Safety
- Store users belong to exactly **one** store (`users.store_id` → `stores.id`); `SYSTEM_ADMIN` has `store_id = NULL`.
- All queries automatically scoped by `store_id` via Eloquent Global Scope (`HasStoreScope`); `SYSTEM_ADMIN` queries apply explicit `where('store_id', $storeId)` when filtering a single store.
- **Inactive Store Lock**: Deactivating a store revokes all store users' sessions & `remember_token` immediately; both `LoginAction` and `EnsureStoreScope` block access for users belonging to an inactive store.
- **User Transfer Safeguards (`UpdateUserAction`)**: Transferring a user across stores (or demoting an `SS`) is blocked if the user is the active `cash_holder_id` on a `SUBMITTED` opname session; otherwise `DRAFT` `cash_holder_id` references in the old store are cleared, sessions are revoked, old-store unread notifications are marked read, and notification views filter by active `store_id`.
- `SYSTEM_ADMIN` can view/export cross-store data (read-only) and manage stores/users, but cannot perform financial business operations.
- Cross-tenant data leakage dicegah di level database dan authorization policy.

### Rule 5: Dual-Scope Category Protection & Settlement Finality
1. **Isolasi Master Kategori Global vs Toko & Anti-Tabrakan Kode**:
   - Kategori Global (`store_id = NULL`) hanya boleh dikelola (create/update/toggle) oleh `SYSTEM_ADMIN`. Staf toko (`SAC`/`SM`) DILARANG mengubah nama, kode, atau status keaktifan kategori global.
   - Kategori Khusus Toko (`store_id != NULL`) dikelola oleh `SAC`/`SM` toko terkait atau `SYSTEM_ADMIN` (dengan memilih toko target).
   - **Bidirectional Code Collision Guard**: Kode kategori khusus toko tidak boleh bentrok dengan kode Global, dan kode kategori Global baru tidak boleh bentrok dengan kode kustom toko mana pun agar kolom matriks KKCL tidak pernah tertimpa.
2. **Finalitas Rekapitulasi 2-Tahap (KKCL Lock)**:
   - Voucher `DISBURSED` yang masuk ke rekap KKCL berstatus `SUBMITTED` (*Menunggu Cair Pusat*) langsung terkunci melalui `settlement_id` (anti double-recap, anti cancel, anti reklasifikasi kategori) sambil tetap berada di $K_{\text{bon}}$ sampai `SAC` mengonfirmasi dana cair pusat (`SETTLED`).
   - Voucher yang sudah memiliki `settlement_id` tidak dapat dimasukkan kembali ke rekapitulasi lain (*anti double-claim/double-settle*).

### Rule 6: Requester Data Isolation & Draft Privacy (*Least Privilege*)
1. **Isolasi Bon Milik Sendiri (`User::REQUESTER_ROLES`: `SOA`, `ME`, `CS`, `BM`)**:
   - Pada `GET /vouchers` dan `GET /vouchers/{voucher}` (`PettyCashVoucherPolicy::view`), peran pemohon hanya boleh melihat bon dengan `requester_id == current_user.id`. Manipulasi parameter query `requester_id` diabaikan di server, daftar `requesters` tidak dikirim, dan akses langsung ke bon staf lain mengembalikan HTTP `403 Forbidden`.
2. **Privasi Draft Bon**:
   - Bon berstatus `DRAFT` biasa (`reissued_from_voucher_id == null`) bersifat privat bagi pemohon asli dan disembunyikan dari daftar maupun akses langsung (`403`) bagi `SS`, `SAC`, dan `SM` hingga bon diajukan (`SUBMITTED`). Pengecualian berlaku untuk `DRAFT` hasil *reissue* (`reissued_from_voucher_id != null`) agar `SAC`/`SM` tetap dapat memantau bon pengganti tanpa struk.
3. **Larangan Akses Baca Cash Opname & Isolasi Payload Dashboard**:
   - Peran pemohon dilarang mengakses seluruh endpoint baca Cash Opname (`/opname`, `/opname/active`, `/opname/{session}` → `403 Forbidden` via `CashOpnameSessionPolicy`).
   - `DashboardController` tidak meng-query maupun mengirimkan data finansial toko (plafon, saldo BRI, opname, bon gantung, maupun feed `recent_activity` audit log) dalam payload Inertia bagi peran pemohon — hanya mengirim `my_recent_vouchers` dan `my_vouchers_summary`.
4. **Isolasi Dropdown Audit Log**:
   - Opsi filter `availableActions` dan `availableEntities` pada `AuditLogController` wajib di-scope ke `store_id` pengguna non-`SYSTEM_ADMIN`.
