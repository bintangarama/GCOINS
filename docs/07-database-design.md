# 07 — Database Design

## Conventions

- **Primary Key**: CUID v2 (string, collision-resistant, time-sortable). Column: `id VARCHAR(32)`.
- **Money**: All monetary values stored as `INTEGER` (cents). Rp 5.000.000,00 → `500000000`. Column suffix: `_cents`.
- **Timestamps**: Stored as UTC. Displayed as WIB (UTC+7). Laravel auto-manages `created_at` / `updated_at`.
- **Soft Delete**: Tables with soft delete use `deleted_at DATETIME NULL`.
- **Multi-Tenancy**: Most tables have `store_id` FK for data isolation.
- **Naming**: snake_case for tables and columns. Singular table names avoided — use plural (Laravel convention).

---

## Table: `stores`

| Column | Type | Nullable | Default | Description |
|---|---|:---:|:---:|---|
| `id` | VARCHAR(32) | NO | CUID | PK |
| `code` | VARCHAR(10) | NO | — | Store code (e.g., `10435`). UNIQUE. |
| `name` | VARCHAR(150) | NO | — | Full store name |
| `city` | VARCHAR(100) | YES | NULL | Store city (displayed on KKCL signature dates) |
| `address` | TEXT | YES | NULL | Physical address |
| `is_active` | BOOLEAN | NO | TRUE | Store active status (blocks login & revokes sessions when FALSE) |
| `created_at` | DATETIME | NO | NOW() | |
| `updated_at` | DATETIME | NO | NOW() | |

**Indexes**: UNIQUE(`code`)

---

## Table: `store_opname_configs`

| Column | Type | Nullable | Default | Description |
|---|---|:---:|:---:|---|
| `id` | VARCHAR(32) | NO | CUID | PK |
| `store_id` | VARCHAR(32) | NO | — | FK → `stores.id` |
| `opname_type` | VARCHAR(20) | NO | — | `KAS_KECIL`, `KAS_BESAR`, `ACTIVE_SELLING`, `MATERAI`, `GIFT_VOUCHER` |
| `imprest_fund_cents` | INTEGER | NO | 500000000 | Plafon for this type (in cents) |
| `reconciliation_mode` | VARCHAR(20) | NO | `THREE_POCKETS` | `THREE_POCKETS`, `TWO_POCKETS`, `PHYSICAL_ONLY`, `CUSTOM` |
| `has_voucher_integration` | BOOLEAN | NO | TRUE | Whether this type tracks outstanding vouchers |
| `has_bank_reconciliation` | BOOLEAN | NO | TRUE | Whether this type has BRI bank component |
| `is_active` | BOOLEAN | NO | TRUE | Whether this type is active for this store |
| `config_json` | TEXT | YES | NULL | Additional JSON config (future-proof) |
| `created_at` | DATETIME | NO | NOW() | |
| `updated_at` | DATETIME | NO | NOW() | |

**Indexes**: UNIQUE(`store_id`, `opname_type`)

---

## Table: `opname_item_definitions`

| Column | Type | Nullable | Default | Description |
|---|---|:---:|:---:|---|
| `id` | VARCHAR(32) | NO | CUID | PK |
| `store_id` | VARCHAR(32) | NO | — | FK → `stores.id` |
| `opname_type` | VARCHAR(20) | NO | — | Same ENUM as store_opname_configs |
| `label` | VARCHAR(100) | NO | — | Display label (e.g., "Rp 100.000") |
| `nominal_cents` | INTEGER | NO | — | Item value in cents (e.g., 10000000 for Rp 100.000) |
| `unit` | VARCHAR(20) | NO | `Lembar` | "Lembar", "Keping", "Buah" |
| `group_label` | VARCHAR(50) | NO | — | "Uang Kertas", "Uang Logam", "Materai", "Voucher Gramedia" |
| `sort_order` | INTEGER | NO | 0 | Display order |
| `is_active` | BOOLEAN | NO | TRUE | |
| `created_at` | DATETIME | NO | NOW() | |
| `updated_at` | DATETIME | NO | NOW() | |

**Indexes**: UNIQUE(`store_id`, `opname_type`, `nominal_cents`, `group_label`), INDEX(`store_id`, `opname_type`, `is_active`)

---

## Table: `users`

| Column | Type | Nullable | Default | Description |
|---|---|:---:|:---:|---|
| `id` | VARCHAR(32) | NO | CUID | PK |
| `store_id` | VARCHAR(32) | YES | NULL | FK → `stores.id`. NULL for SYSTEM_ADMIN. |
| `nik` | VARCHAR(20) | NO | — | Employee ID. UNIQUE. |
| `name` | VARCHAR(100) | NO | — | Full name |
| `role` | VARCHAR(20) | NO | `SOA` | `SYSTEM_ADMIN`, `SM`, `SAC`, `SS`, `SOA`, `ME`, `CS`, `BM` |
| `pin_hash` | VARCHAR(255) | NO | — | bcrypt/Argon2id hash |
| `phone_number` | VARCHAR(20) | YES | NULL | WhatsApp contact |
| `is_active` | BOOLEAN | NO | TRUE | Account active status |
| `must_change_pin` | BOOLEAN | NO | FALSE | TRUE for newly created, imported, or PIN-reset users until PIN is updated |
| `remember_token` | VARCHAR(100) | YES | NULL | Rotated on PIN change, cleared on PIN reset |
| `created_at` | DATETIME | NO | NOW() | |
| `updated_at` | DATETIME | NO | NOW() | |

**Indexes**: UNIQUE(`nik`), INDEX(`store_id`, `role`, `is_active`)

---

## Table: `cash_opname_sessions`

| Column | Type | Nullable | Default | Description |
|---|---|:---:|:---:|---|
| `id` | VARCHAR(32) | NO | CUID | PK |
| `store_id` | VARCHAR(32) | NO | — | FK → `stores.id` |
| `opname_number` | VARCHAR(50) | NO | — | `001/KKCL/10435/IX/2026`. UNIQUE. |
| `opname_type` | VARCHAR(20) | NO | `KAS_KECIL` | `KAS_KECIL`, `KAS_BESAR`, `ACTIVE_SELLING`, `MATERAI`, `GIFT_VOUCHER` |
| `status` | VARCHAR(20) | NO | `DRAFT` | `DRAFT`, `SUBMITTED`, `CONFIRMED_PIC`, `VERIFIED_SS`, `APPROVED`, `REJECTED` |
| `date` | DATE | NO | TODAY() | Opname date |
| `imprest_fund_cents` | INTEGER | NO | 500000000 | Plafon / Target baseline at session creation |
| `previous_variance_cents` | INTEGER | NO | 0 | V_prev from last approved session |
| `physical_total_cents` | INTEGER | NO | 0 | K_fisik = sum of item counts |
| `vouchers_total_cents` | INTEGER | NO | 0 | K_bon = sum of DISBURSED vouchers (KAS_KECIL only) |
| `bri_clean_balance_cents` | INTEGER | NO | 0 | K_bri = net BRI petty cash portion (KAS_KECIL only) |
| `total_actual_cents` | INTEGER | NO | 0 | Total real actual count |
| `target_reconciled_cents` | INTEGER | NO | 500000000 | Target baseline ceiling |
| `current_variance_cents` | INTEGER | NO | 0 | Legacy compatibility variance |
| `raw_discrepancy_cents` | INTEGER | NO | 0 | Total_Actual - Target_Baseline |
| `cumulative_resolved_cents` | INTEGER | NO | 0 | Sum of approved variance resolutions |
| `outstanding_variance_cents` | INTEGER | NO | 0 | Raw_Discrepancy + Cumulative_Resolved |
| `variance_status` | VARCHAR(10) | NO | `BALANCED` | `BALANCED`, `SURPLUS`, `SHORTAGE` |
| `created_by_id` | VARCHAR(32) | NO | — | FK → `users.id` (SAC — Dibuat Oleh) |
| `cash_holder_id` | VARCHAR(32) | YES | NULL | FK → `users.id` (SS — Pemegang Kas / PIC, SET NULL on delete) |
| `confirmed_pic_at` | DATETIME | YES | NULL | PIC (SS) confirmation timestamp |
| `verified_by_ss_id` | VARCHAR(32) | YES | NULL | FK → `users.id` (SS lain — Disetujui, `!= cash_holder_id`) |
| `approved_by_sm_id` | VARCHAR(32) | YES | NULL | FK → `users.id` (SM — Mengetahui) |
| `verified_ss_at` | DATETIME | YES | NULL | SS verification timestamp |
| `approved_sm_at` | DATETIME | YES | NULL | SM sign-off timestamp (triggers lock) |
| `generated_excel_url` | VARCHAR(255) | YES | NULL | Path to generated .xlsx |
| `generated_pdf_url` | VARCHAR(255) | YES | NULL | Path to generated PDF |
| `signed_ba_scan_url` | VARCHAR(255) | YES | NULL | Path to signed document scan |
| `notes` | TEXT | YES | NULL | Operational notes |
| `created_at` | DATETIME | NO | NOW() | |
| `updated_at` | DATETIME | NO | NOW() | |

**Indexes**:
- UNIQUE(`opname_number`)
- INDEX(`store_id`, `opname_type`, `status`)
- INDEX(`store_id`, `opname_type`, `status`, `approved_sm_at`)
- Partial UNIQUE Index (SQLite/DB): `uq_active_opname_session` ON `cash_opname_sessions (store_id, opname_type)` WHERE `status IN ('DRAFT', 'SUBMITTED', 'CONFIRMED_PIC', 'VERIFIED_SS')`

---

## Table: `variance_resolutions`

Resolution ledger documenting accounting actions taken to resolve cash count variances.

| Column | Type | Nullable | Default | Description |
|---|---|:---:|:---:|---|
| `id` | VARCHAR(32) | NO | CUID | PK |
| `store_id` | VARCHAR(32) | NO | — | FK → `stores.id` |
| `session_id` | VARCHAR(32) | NO | — | FK → `cash_opname_sessions.id` (CASCADE) |
| `opname_type` | VARCHAR(20) | NO | — | `KAS_KECIL`, `KAS_BESAR`, `ACTIVE_SELLING`, `MATERAI`, `GIFT_VOUCHER` |
| `kind` | VARCHAR(20) | NO | — | `REPLACED` (ganti fisik), `WRITE_OFF` (penghapusan selisih), `FOUND` (ditemukan) |
| `amount_cents` | INTEGER | NO | 0 | Resolution amount in cents |
| `reason` | TEXT | NO | — | Explanation / rationale for the resolution |
| `proof_attachment_url` | VARCHAR(255) | YES | NULL | Slip setoran / nota bukti pendukung |
| `status` | VARCHAR(20) | NO | `PENDING` | `PENDING`, `APPROVED`, `REJECTED` |
| `created_by_id` | VARCHAR(32) | NO | — | FK → `users.id` (SAC / Pembuat) |
| `approved_by_id` | VARCHAR(32) | YES | NULL | FK → `users.id` (SS / SM penyetuju) |
| `approved_at` | DATETIME | YES | NULL | Timestamp of approval |
| `rejection_reason` | TEXT | YES | NULL | Mandatory reason if rejected |
| `created_at` | DATETIME | NO | NOW() | |
| `updated_at` | DATETIME | NO | NOW() | |

**Indexes**: INDEX(`store_id`, `opname_type`, `status`) (`idx_resolutions_store_type_status`), INDEX(`session_id`) (`idx_resolutions_session_id`)

---

## Table: `opname_reference_lines`

Polymorphic supporting documents for non-imprest opname sessions (e.g. POS register Z-Reports and bank cash deposits for KAS_BESAR, consignment tracking for ACTIVE_SELLING, serial ranges for GIFT_VOUCHER).

| Column | Type | Nullable | Default | Description |
|---|---|:---:|:---:|---|
| `id` | VARCHAR(32) | NO | CUID | PK |
| `session_id` | VARCHAR(32) | NO | — | FK → `cash_opname_sessions.id` (CASCADE) |
| `line_type` | VARCHAR(50) | NO | — | `Z_REPORT`, `BANK_DEPOSIT`, `PAYOUT`, `STOCK_OPENING`, `STOCK_RECEIVED`, `STOCK_USED`, `STOCK_DAMAGED`, `CONSIGNMENT_SALES`, `EVENT_EXPENSE`, `STORE_REMITTANCE`, `SERIAL_RANGE` |
| `reference_number` | VARCHAR(100) | YES | NULL | Z-Report Number, Register No, Slip No |
| `quantity` | INTEGER | NO | 0 | Unit quantity (items/vouchers/stamps) |
| `amount_cents` | INTEGER | NO | 0 | Amount in cents |
| `proof_attachment_url` | VARCHAR(255) | YES | NULL | Photo of physical receipt/slip |
| `notes` | TEXT | YES | NULL | Extra details (e.g., POS terminal name) |
| `meta_json` | TEXT/JSON | YES | NULL | Optional structured JSON payload |
| `created_at` | DATETIME | NO | NOW() | |
| `updated_at` | DATETIME | NO | NOW() | |

**Indexes**: INDEX(`session_id`), INDEX(`line_type`)

---

## Table: `opname_item_counts`

| Column | Type | Nullable | Default | Description |
|---|---|:---:|:---:|---|
| `id` | VARCHAR(32) | NO | CUID | PK |
| `session_id` | VARCHAR(32) | NO | — | FK → `cash_opname_sessions.id` (CASCADE) |
| `item_definition_id` | VARCHAR(32) | NO | — | FK → `opname_item_definitions.id` |
| `count` | INTEGER | NO | 0 | Number of items (≥ 0) |
| `condition` | VARCHAR(20) | NO | `GOOD` | Physical condition (`GOOD`, `DAMAGED`) |
| `expected_count` | INTEGER | NO | 0 | Expected book balance count (if stock-based) |
| `subtotal_cents` | INTEGER | NO | 0 | count × nominal_cents |
| `created_at` | DATETIME | NO | NOW() | |
| `updated_at` | DATETIME | NO | NOW() | |

**Indexes**: UNIQUE(`session_id`, `item_definition_id`)

---

## Table: `bri_sub_ledgers`

Snapshot of BRI allocation balances at the time of a cash opname session. Computed from `bri_fund_postings`.

| Column | Type | Nullable | Default | Description |
|---|---|:---:|:---:|---|
| `id` | VARCHAR(32) | NO | CUID | PK |
| `session_id` | VARCHAR(32) | NO | — | FK → `cash_opname_sessions.id` (CASCADE). UNIQUE. |
| `bri_mutation_total_cents` | INTEGER | NO | 0 | Manual input: BRI statement balance |
| `bank_admin_fee_cents` | INTEGER | NO | 0 | Unvouchered bank admin & transfer fees (auto carried-forward until cleared) |
| `bank_admin_fee_notes` | VARCHAR(255) | YES | NULL | Breakdown/description of bank admin fees (required when fee > 0) |
| `b2b_allocation_cents` | INTEGER | NO | 0 | Computed: running balance of B2B |
| `event_allocation_cents` | INTEGER | NO | 0 | Computed: running balance of EVENT |
| `aksel_allocation_cents` | INTEGER | NO | 0 | Computed: running balance of AKSEL |
| `anonymous_allocation_cents` | INTEGER | NO | 0 | Computed: running balance of ANONYMOUS |
| `custom_allocations_total_cents` | INTEGER | NO | 0 | Computed: sum of all CUSTOM |
| `statement_proof_url` | VARCHAR(255) | YES | NULL | Bank statement photo path |
| `net_kas_kecil_bri_cents` | INTEGER | NO | 0 | (mutation - all allocations) + bank_admin_fee |
| `cleared_by_voucher_id` | VARCHAR(32) | YES | NULL | FK → `petty_cash_vouchers.id` that cleared the pending bank admin fee |
| `cleared_at` | DATETIME | YES | NULL | Timestamp when pending bank admin fee was cleared by voucher disbursement |
| `created_at` | DATETIME | NO | NOW() | |
| `updated_at` | DATETIME | NO | NOW() | |

**Indexes**: UNIQUE(`session_id`)

---

## Table: `bri_custom_allocations`

| Column | Type | Nullable | Default | Description |
|---|---|:---:|:---:|---|
| `id` | VARCHAR(32) | NO | CUID | PK |
| `sub_ledger_id` | VARCHAR(32) | NO | — | FK → `bri_sub_ledgers.id` (CASCADE) |
| `name` | VARCHAR(100) | NO | — | Custom fund name |
| `amount_cents` | INTEGER | NO | 0 | Fund balance (≥ 0) |
| `notes` | VARCHAR(255) | YES | NULL | |
| `proof_attachment_url` | VARCHAR(255) | YES | NULL | |
| `created_at` | DATETIME | NO | NOW() | |

---

## Table: `bri_fund_postings`

| Column | Type | Nullable | Default | Description |
|---|---|:---:|:---:|---|
| `id` | VARCHAR(32) | NO | CUID | PK |
| `store_id` | VARCHAR(32) | NO | — | FK → `stores.id` |
| `category` | VARCHAR(20) | NO | — | `B2B`, `EVENT`, `AKSEL`, `ANONYMOUS`, `CUSTOM` |
| `custom_category_name` | VARCHAR(100) | YES | NULL | Name if category=CUSTOM |
| `entity_name` | VARCHAR(150) | NO | — | Partner/activity name |
| `type` | VARCHAR(10) | NO | — | `INFLOW` or `OUTFLOW` |
| `amount_cents` | INTEGER | NO | — | Posting amount (> 0) |
| `purpose` | VARCHAR(255) | NO | — | Description / destination account |
| `proof_attachment_url` | VARCHAR(255) | YES | NULL | Transfer slip photo |
| `status` | VARCHAR(15) | NO | — | `PENDING_SS`, `APPROVED`, `REJECTED` |
| `created_by_id` | VARCHAR(32) | NO | — | FK → `users.id` |
| `approved_by_id` | VARCHAR(32) | YES | NULL | FK → `users.id` |
| `approved_at` | DATETIME | YES | NULL | Approval timestamp |
| `rejection_reason` | VARCHAR(255) | YES | NULL | If rejected |
| `created_at` | DATETIME | NO | NOW() | |
| `updated_at` | DATETIME | NO | NOW() | |

**Indexes**: INDEX(`store_id`, `category`, `status`), INDEX(`store_id`, `entity_name`, `status`)

---

## Table: `petty_cash_categories`

Master catalog for petty cash expense categories supporting dual-scope governance (Global vs Store-Specific).

| Column | Type | Nullable | Default | Description |
|---|---|:---:|:---:|---|
| `id` | VARCHAR(32) | NO | CUID | PK |
| `store_id` | VARCHAR(32) | YES | NULL | FK → `stores.id` (NULL = Global Category) |
| `code` | VARCHAR(50) | NO | — | Unique identifier code (e.g. `ALAT_TULIS`, `KONSUMSI`) |
| `name` | VARCHAR(100) | NO | — | Display label (e.g. "Alat Tulis Kantor") |
| `description` | VARCHAR(255) | YES | NULL | Explanation of category scope |
| `sort_order` | INTEGER | NO | 0 | Display sequence order |
| `is_active` | BOOLEAN | NO | TRUE | Active status toggle |
| `created_at` | DATETIME | NO | NOW() | |
| `updated_at` | DATETIME | NO | NOW() | |

**Indexes**: INDEX(`store_id`, `code`) (`categories_store_code_idx`), INDEX(`store_id`, `is_active`, `sort_order`) (`categories_store_active_sort_idx`)

---

## Table: `petty_cash_settlements`

Document header for petty cash reimbursement recaps (KKCL) aggregating disbursed vouchers into a columnar accounting matrix.

| Column | Type | Nullable | Default | Description |
|---|---|:---:|:---:|---|
| `id` | VARCHAR(32) | NO | CUID | PK |
| `store_id` | VARCHAR(32) | NO | — | FK → `stores.id` |
| `settlement_number` | VARCHAR(50) | NO | — | `{SEQ}/KKCL/{STORE_CODE}/{ROMAN_MONTH}/{YEAR}`. UNIQUE. |
| `total_amount_cents` | BIGINT | NO | 0 | Total aggregated voucher amount in cents |
| `status` | VARCHAR(30) | NO | `SETTLED` | `SUBMITTED` (Menunggu Cair Pusat) → `SETTLED` (Dana Cair / Selesai) |
| `settled_by_id` | VARCHAR(32) | NO | — | FK → `users.id` (SAC who generated recap) |
| `notes` | TEXT | YES | NULL | Notes / memo regarding period expenses |
| `reimbursed_at` | TIMESTAMP | YES | NULL | Timestamp when HO reimbursement funds were confirmed received |
| `reimbursed_by_id` | VARCHAR(32) | YES | NULL | FK → `users.id` (SAC who confirmed reimbursement, SET NULL on delete) |
| `reimbursement_notes` | TEXT | YES | NULL | Optional bank transfer reference / notes upon reimbursement confirmation |
| `created_at` | DATETIME | NO | NOW() | |
| `updated_at` | DATETIME | NO | NOW() | |

**Indexes**: UNIQUE(`settlement_number`), INDEX(`store_id`, `created_at`) (`settlements_store_date_idx`), INDEX(`store_id`, `status`) (`settlements_store_status_idx`)

---

## Table: `petty_cash_vouchers`

| Column | Type | Nullable | Default | Description |
|---|---|:---:|:---:|---|
| `id` | VARCHAR(32) | NO | CUID | PK |
| `store_id` | VARCHAR(32) | NO | — | FK → `stores.id` |
| `settlement_id` | VARCHAR(32) | YES | NULL | FK → `petty_cash_settlements.id` (NULL when disbursed/unsettled) |
| `voucher_number` | VARCHAR(50) | NO | — | `2612-01` (`{YYMM}-{SEQ}`, legacy: `024/KKCL/10435/IX/2026`). UNIQUE per store. |
| `requester_id` | VARCHAR(32) | NO | — | FK → `users.id` |
| `amount_cents` | INTEGER | NO | — | > 0, ≤ imprest fund |
| `receipt_date` | DATE | YES | NULL | Actual purchase date on physical receipt/bon (defaults to today) |
| `purpose` | VARCHAR(255) | NO | — | Expenditure description |
| `category` | VARCHAR(50) | NO | `OPERASIONAL` | Category code referencing active `petty_cash_categories` |
| `status` | VARCHAR(30) | NO | `DRAFT` | `DRAFT`, `SUBMITTED`, `APPROVED_SS`, `DISBURSED`, `SETTLED`, `REJECTED`, `REJECTED_REFUND_PENDING`, `REFUNDED` |
| `receipt_image_url` | VARCHAR(255) | YES | NULL | Receipt photo (WebP/JPEG, mandatory on web submit `SUBMITTED`, optional/null for Excel import) |
| `item_photo_url` | VARCHAR(255) | YES | NULL | Item/delivery photo (WebP/JPEG) |
| `approved_by_id` | VARCHAR(32) | YES | NULL | FK → `users.id` (approver) |
| `approved_at` | DATETIME | YES | NULL | |
| `disbursed_by_id` | VARCHAR(32) | YES | NULL | FK → `users.id` (SAC) |
| `disbursed_at` | DATETIME | YES | NULL | Cash handover timestamp |
| `settled_at` | DATETIME | YES | NULL | Reimbursement timestamp |
| `clears_sub_ledger_id` | VARCHAR(32) | YES | NULL | FK → `bri_sub_ledgers.id` (SET NULL on delete) for auto-clearing pending bank admin fees upon disbursement |
| `reissued_from_voucher_id` | VARCHAR(32) | YES | NULL | Self-referencing FK → `petty_cash_vouchers.id` (SET NULL on delete) tracking reissue lineage from a `REFUNDED` voucher |
| `rejection_reason` | VARCHAR(255) | YES | NULL | |
| `deleted_at` | DATETIME | YES | NULL | Soft delete for DRAFT |
| `created_at` | DATETIME | NO | NOW() | |
| `updated_at` | DATETIME | NO | NOW() | |

**Indexes**: UNIQUE(`store_id`, `voucher_number`) (`vouchers_store_number_unique`), INDEX(`store_id`, `status`), INDEX(`store_id`, `requester_id`, `status`), INDEX(`settlement_id`) (`vouchers_settlement_idx`), INDEX(`reissued_from_voucher_id`) (`vouchers_reissued_from_idx`), INDEX(`receipt_date`) (`vouchers_receipt_date_idx`), INDEX(`deleted_at`)

---

## Table: `audit_logs`

| Column | Type | Nullable | Default | Description |
|---|---|:---:|:---:|---|
| `id` | VARCHAR(32) | NO | CUID | PK |
| `store_id` | VARCHAR(32) | YES | NULL | FK → `stores.id`. NULL for global actions. |
| `entity_name` | VARCHAR(50) | NO | — | Model class name |
| `entity_id` | VARCHAR(32) | NO | — | Target record ID |
| `action` | VARCHAR(50) | NO | — | e.g., `LOGIN`, `DISBURSE`, `SIGN_OFF_SM` |
| `performed_by_id` | VARCHAR(32) | NO | — | FK → `users.id` |
| `old_values` | TEXT | YES | NULL | JSON snapshot before |
| `new_values` | TEXT | YES | NULL | JSON snapshot after |
| `ip_address` | VARCHAR(45) | YES | NULL | |
| `created_at` | DATETIME | NO | NOW() | |

**Indexes**: INDEX(`store_id`, `entity_name`, `entity_id`), INDEX(`performed_by_id`, `created_at`)

---

## Table: `attachments`

| Column | Type | Nullable | Default | Description |
|---|---|:---:|:---:|---|
| `id` | VARCHAR(32) | NO | CUID | PK |
| `store_id` | VARCHAR(32) | NO | — | FK → `stores.id` |
| `entity_type` | VARCHAR(30) | NO | — | `VOUCHER`, `CASH_OPNAME_SESSION`, `BRI_SUB_LEDGER`, `BRI_CUSTOM_ALLOCATION`, `BRI_FUND_POSTING` |
| `entity_id` | VARCHAR(32) | NO | — | Parent record ID |
| `category` | VARCHAR(30) | NO | — | `RECEIPT_PHOTO`, `ITEM_PHOTO`, `BANK_STATEMENT`, etc. |
| `file_name` | VARCHAR(255) | NO | — | Original filename |
| `file_path` | VARCHAR(255) | NO | — | Server disk path |
| `file_size_bytes` | INTEGER | NO | — | Compressed file size |
| `mime_type` | VARCHAR(100) | NO | — | `image/webp`, `application/pdf`, etc. |
| `uploaded_by_id` | VARCHAR(32) | NO | — | FK → `users.id` |
| `created_at` | DATETIME | NO | NOW() | |

**Indexes**: INDEX(`entity_type`, `entity_id`), INDEX(`store_id`)

---

## Table: `notifications`

| Column | Type | Nullable | Default | Description |
|---|---|:---:|:---:|---|
| `id` | VARCHAR(32) | NO | CUID | PK |
| `store_id` | VARCHAR(32) | NO | — | FK → `stores.id` |
| `user_id` | VARCHAR(32) | NO | — | FK → `users.id` (recipient) |
| `type` | VARCHAR(50) | NO | — | `VOUCHER_SUBMITTED`, `VOUCHER_APPROVED`, `OPNAME_SUBMITTED`, etc. |
| `title` | VARCHAR(150) | NO | — | Notification title |
| `message` | TEXT | NO | — | Notification body |
| `entity_type` | VARCHAR(30) | YES | NULL | Related entity type |
| `entity_id` | VARCHAR(32) | YES | NULL | Related entity ID (for navigation) |
| `read_at` | DATETIME | YES | NULL | NULL = unread |
| `created_at` | DATETIME | NO | NOW() | |

**Indexes**: INDEX(`user_id`, `read_at`, `created_at`), INDEX(`store_id`)

---

## SQLite-Specific Notes

1. **No ENUM type**: Use VARCHAR with CHECK constraints or validate at application layer
2. **Foreign keys**: `PRAGMA foreign_keys = ON;` — must be enabled per connection
3. **WAL mode**: `PRAGMA journal_mode = WAL;` for concurrent read performance
4. **Busy timeout**: `PRAGMA busy_timeout = 5000;` (5s wait on lock)
5. **Integer cents**: All `_cents` columns are standard INTEGER — no precision issues
6. **JSON columns**: Use TEXT type, parse/serialize in application (Eloquent `$casts`)
7. **Boolean**: Stored as INTEGER (0/1) in SQLite — Laravel handles transparently
