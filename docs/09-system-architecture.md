# 09 — System Architecture

## 1. High-Level Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    VPS (1 CPU / 2 GB RAM)                    │
│                     Ubuntu 22.04 LTS                         │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  Nginx (Reverse Proxy)                                  │  │
│  │  ├── SSL termination (Let's Encrypt)                    │  │
│  │  ├── gcoins.example.com → unix:/run/php-fpm.sock        │  │
│  │  ├── /storage/app/public → static file serve            │  │
│  │  └── client_max_body_size 10M                           │  │
│  └────────────────────────────────────────────────────────┘  │
│                         │                                    │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  PHP-FPM 8.4 (ondemand low-RAM pool)                    │  │
│  │  └── Laravel 13 Application                             │  │
│  │      ├── Inertia.js (server adapter)                    │  │
│  │      ├── Eloquent ORM                                   │  │
│  │      ├── Spatie Permission (RBAC)                       │  │
│  │      ├── Spatie Activitylog (audit)                     │  │
│  │      ├── Maatwebsite/Excel (export/import)              │  │
│  │      ├── Laravel Storage (file handling)                │  │
│  │      └── Session: database driver (SQLite)              │  │
│  └────────────────────────────────────────────────────────┘  │
│                         │                                    │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  SQLite Database (WAL mode)                             │  │
│  │  ├── database/gcoins.sqlite (~0 MB overhead)            │  │
│  │  ├── PRAGMA journal_mode = WAL                          │  │
│  │  ├── PRAGMA busy_timeout = 5000                         │  │
│  │  ├── PRAGMA synchronous = NORMAL                        │  │
│  │  ├── PRAGMA cache_size = -20000 (20MB)                  │  │
│  │  └── PRAGMA foreign_keys = ON                           │  │
│  └────────────────────────────────────────────────────────┘  │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐  │
│  │  Supervisor                                             │  │
│  │  └── Laravel Queue Worker (database driver)             │  │
│  │      ├── Excel generation (background)                  │  │
│  │      ├── Notification dispatching                       │  │
│  │      └── Audit log writing (async if needed)            │  │
│  └────────────────────────────────────────────────────────┘  │
│                                                              │
│  Memory Budget:                                              │
│  ├── OS + Nginx:          ~200 MB                           │
│  ├── PHP-FPM (3 workers):  ~180 MB                          │
│  ├── SQLite:               ~20 MB (cache only)              │
│  ├── Queue Worker:          ~60 MB                          │
│  ├── Available Buffer:    ~1,540 MB                         │
│  └── Total Used:           ~460 MB / 2,048 MB ✅            │
└─────────────────────────────────────────────────────────────┘
```

## 2. Application Architecture (Laravel)

### Pattern: Action Classes

Each business operation is encapsulated in a single-responsibility Action class:

```
app/
├── Actions/
│   ├── Auth/
│   │   ├── LoginAction.php
│   │   ├── LogoutAction.php
│   │   └── ChangePinAction.php
│   ├── Voucher/
│   │   ├── CreateVoucherAction.php
│   │   ├── UpdateVoucherAction.php
│   │   ├── SubmitVoucherAction.php
│   │   ├── RecallVoucherAction.php
│   │   ├── ReclassifyVoucherCategoryAction.php
│   │   ├── ApproveVoucherAction.php
│   │   ├── BulkApproveVouchersAction.php
│   │   ├── RejectVoucherAction.php
│   │   ├── DisburseVoucherAction.php
│   │   ├── BulkDisburseVouchersAction.php
│   │   ├── BatchSettleVouchersAction.php
│   │   ├── ConfirmSettlementReimbursementAction.php
│   │   ├── CancelSettlementAction.php
│   │   ├── CancelVoucherAction.php
│   │   ├── DeleteVoucherAction.php
│   │   ├── RefundVoucherAction.php
│   │   ├── ReissueVoucherAction.php
│   │   └── BulkReissueVouchersAction.php
│   ├── Category/
│   │   ├── CreateCategoryAction.php
│   │   └── UpdateCategoryAction.php
│   ├── Opname/
│   │   ├── OpenSessionAction.php
│   │   ├── UpdateDenominationsAction.php
│   │   ├── UpdateBriSubledgerAction.php
│   │   ├── UpdateCashHolderAction.php
│   │   ├── SubmitSessionAction.php
│   │   ├── ConfirmPicSessionAction.php
│   │   ├── VerifySessionAction.php
│   │   ├── RejectSessionAction.php
│   │   ├── SignOffSessionAction.php
│   │   └── UploadSignedBaScanAction.php
│   ├── Resolution/
│   │   ├── CreateResolutionAction.php
│   │   ├── ApproveResolutionAction.php
│   │   └── RejectResolutionAction.php
│   ├── BriFund/
│   │   ├── CreatePostingAction.php
│   │   ├── ApproveOutflowAction.php
│   │   └── RejectOutflowAction.php
│   ├── Store/
│   │   ├── CreateStoreAction.php
│   │   ├── UpdateStoreSettingsAction.php
│   │   ├── ToggleStoreStatusAction.php
│   │   └── ToggleOpnameConfigAction.php
│   ├── Notification/
│   │   ├── MarkAllNotificationsAsReadAction.php
│   │   ├── MarkNotificationAsReadAction.php
│   │   └── SendNotificationAction.php
│   ├── Import/
│   │   ├── ImportBriPostingsAction.php
│   │   ├── ImportCategoriesAction.php
│   │   ├── ImportUsersAction.php
│   │   └── ImportVouchersAction.php
│   └── User/
│       ├── CreateUserAction.php
│       ├── UpdateUserAction.php
│       ├── ResetPinAction.php
│       └── DeactivateUserAction.php
├── Services/
│   ├── DocumentNumberGenerator.php
│   ├── BriBalanceService.php
│   ├── StoreOpnameProvisioner.php
│   └── Opname/
│       ├── Contracts/OpnameReconcilerInterface.php
│       ├── OpnameReconcilerFactory.php
│       └── Reconcilers/
│           ├── AbstractOpnameReconciler.php
│           ├── ThreePocketsReconciler.php     # KAS_KECIL
│           ├── CashFlowReconciler.php         # KAS_BESAR
│           ├── ConsignmentReconciler.php      # ACTIVE_SELLING
│           ├── StockCountReconciler.php       # MATERAI
│           └── SerialStockReconciler.php      # GIFT_VOUCHER
├── Models/
│   ├── CashOpnameSession.php
│   ├── OpnameItemCount.php
│   ├── VarianceResolution.php
│   ├── OpnameReferenceLine.php
│   ├── BriSubLedger.php
│   ├── BriCustomAllocation.php
│   ├── BriFundPosting.php
│   ├── PettyCashCategory.php
│   ├── PettyCashSettlement.php
│   ├── PettyCashVoucher.php
│   ├── User.php
│   ├── Store.php
│   ├── Attachment.php
│   └── Notification.php
├── Scopes/
│   └── StoreScope.php
├── Http/Middleware/
│   ├── EnsureStoreScope.php
│   ├── EnsurePinIsChanged.php                  # Enforces must_change_pin redirect to /profile
│   └── HandleInertiaRequests.php
├── Rules/
│   └── StrongPinRule.php                       # Rejects NIK, identical digits, and sequential PINs
├── Policies/
│   ├── UserPolicy.php
│   ├── VoucherPolicy.php
│   ├── OpnameSessionPolicy.php
│   └── BriFundPostingPolicy.php
└── Exports/
    ├── BacoExport.php
    ├── VoucherRecapExport.php                  # Includes Column M: No. Rekap (KKCL)
    ├── PettyCashSettlementExport.php           # Columnar accounting matrix pivot
    ├── PettyCashCategoriesExport.php           # Master categories dataset
    └── PettyCashVoucherTemplateExport.php      # Multi-sheet import template with Category Catalog
```

### Why Action Classes?

1. **Single Responsibility**: Each action does exactly one thing
2. **Testable**: Easy to unit test individual business operations
3. **AI-Friendly**: AI agent can understand and modify one action without affecting others
4. **Business Rules**: All invariants (anti self-approval, anti-minus, etc.) live in the action, not in the controller
5. **Reusable**: Actions can be called from controllers, commands, or queued jobs

## 3. Multi-Tenancy Architecture

```
Request Flow:
1. User authenticates → session contains user_id
2. Middleware resolves user → gets store_id
3. StoreScope automatically applied to all queries
4. All data reads/writes scoped to user's store

Model Implementation:
- Trait: HasStoreScope
- Global Scope: StoreScope (auto WHERE store_id = ?)
- Middleware: EnsureStoreScope (sets current store in app context)
- SYSTEM_ADMIN: scope is bypassed for read operations only
```

## 4. File Storage Architecture

```
storage/
└── app/
    └── public/
        └── uploads/
            ├── vouchers/
            │   └── {store_code}/
            │       └── {YYYY}/{MM}/
            │           ├── {hash}.webp / .pdf
            │           └── {ulid}.webp (reissue clone)
            ├── bri-postings/
            │   └── {store_code}/
            │       └── {YYYY}/{MM}/
            │           └── {hash}.webp / .pdf
            ├── opname/
            │   └── {store_code}/
            │       └── {YYYY}/{MM}/
            │           ├── statement-scan.webp / .pdf
            │           └── signed-ba-scan.webp / .pdf
            └── resolutions/
                └── {store_code}/
                    └── {YYYY}/{MM}/
                        └── {hash}.webp
```

- All new uploads are automatically partitioned by `store_code/YYYY/MM` (legacy `/storage/vouchers/...`, `/storage/bri-postings/...`, `/storage/opnames/...` paths remain readable without file migration)
- Symlink: `php artisan storage:link` → `public/storage` → `storage/app/public`
- Nginx serves static files directly from `/storage/` path
- **Storage URL Strategy**: Disks `public` menggunakan URL relatif `env('STORAGE_URL', '/storage')`. Ini memastikan bahwa file gambar/lampiran dapat diakses oleh browser dari origin/domain/IP mana pun tanpa dependensi pada nilai `APP_URL=http://localhost` di file `.env`.
- **Legacy URL Sanitizer**: Model `PettyCashVoucher` memiliki accessor `receiptImageUrl` dan `itemPhotoUrl` yang otomatis menormalisasi URL lawas berawalan `http://localhost...` atau `http://127.0.0.1...` menjadi path relatif `/storage/...`.
- **VPS Deployment Checklist**:
  1. Konfigurasi Git filemode lintas OS: `git config core.fileMode false`
  2. Buat symbolic link storage: `php artisan storage:link`
  3. Kepemilikan bersama CLI & web server: `sudo chown -R $USER:www-data storage bootstrap/cache database`
  4. Izin tulis/baca grup & SGID inheritance: `sudo chmod -R ug+rwX storage bootstrap/cache database && sudo find storage bootstrap/cache database -type d -exec chmod g+s {} +`
  5. Build aset frontend di lokal (`npm run build`, ter-commit di `public/build`) atau di CI
  6. Jalankan `./deploy/deploy.sh` (`migrate --force`, `optimize:clear`, `optimize`, reload PHP-FPM)

## 5. Frontend Architecture (React + Inertia)

```
resources/
├── js/
│   ├── app.tsx                    # Inertia app entry
│   ├── types/                     # TypeScript type definitions
│   │   ├── index.d.ts
│   │   ├── models.ts              # DB model types (auto-generated from Laravel)
│   │   └── enums.ts               # Status, role, category enums
│   ├── components/
│   │   ├── ui/                    # shadcn/ui components
│   │   ├── layout/
│   │   │   ├── AppLayout.tsx      # Main layout (sidebar + topbar)
│   │   │   ├── Sidebar.tsx
│   │   │   ├── Topbar.tsx
│   │   │   └── MobileNav.tsx
│   │   ├── shared/
│   │   │   ├── DataTable.tsx      # Reusable data table
│   │   │   ├── StatusBadge.tsx    # Status color badges
│   │   │   ├── NotificationBell.tsx
│   │   │   ├── ImageUploader.tsx  # Drag-and-drop image uploader
│   │   │   └── MoneyInput.tsx     # Rupiah-formatted input
│   │   ├── opname/
│   │   │   ├── CountGrid.tsx             # Generic numpad traversal count grid
│   │   │   ├── DailyClosingSwitcher.tsx   # 5 opname types indicator switcher
│   │   │   ├── KasBesarForm.tsx          # POS Z-Report & deposit sub-panel
│   │   │   └── MobileApprovalCard.tsx    # Compact 1-column mobile approval card
│   │   ├── bri/
│   │   │   └── BreakdownModal.tsx # Category allocation breakdown
│   │   └── voucher/
│   │       └── ReclassifyCategoryDialog.tsx # Pre-settlement category correction modal
│   ├── pages/
│   │   ├── Auth/
│   │   │   └── Login.tsx
│   │   ├── Dashboard.tsx
│   │   ├── Voucher/
│   │   │   ├── Index.tsx
│   │   │   ├── Create.tsx
│   │   │   ├── Edit.tsx
│   │   │   ├── Show.tsx
│   │   │   ├── Pending.tsx
│   │   │   └── Settlement.tsx
│   │   ├── Opname/
│   │   │   ├── Index.tsx
│   │   │   ├── Active.tsx
│   │   │   ├── Show.tsx
│   │   │   └── Report.tsx
│   │   ├── BriFund/
│   │   │   ├── Overview.tsx
│   │   │   ├── Postings.tsx
│   │   │   ├── Create.tsx
│   │   │   ├── PendingOutflows.tsx
│   │   │   └── EntityDetail.tsx
│   │   ├── Admin/
│   │   │   ├── Users.tsx
│   │   │   ├── StoreSettings.tsx
│   │   │   ├── AuditLogs.tsx
│   │   │   └── ImportExport.tsx
│   │   ├── Notifications.tsx
│   │   └── Profile.tsx
│   └── lib/
│       ├── utils.ts
│       ├── money.ts               # Cents ↔ display conversion
│       └── image-compressor.ts    # Client-side 1280x1920 <=250KB WebP/JPEG compressor
├── css/
│   └── app.css                    # Tailwind + custom styles
└── views/
    └── app.blade.php              # Inertia root template
```

## 6. Backup Strategy & Multi-Store Sizing

Dikelola terpusat melalui [`deploy/cron-backup.sh`](../deploy/cron-backup.sh) (membaca `DB_DATABASE` secara dinamis dari `.env` dengan `umask 077` dan `trap` pembersih `/tmp`):

- **Database SQLite (Harian — Retensi 30 Hari)**:
  - Menggunakan `sqlite3 .backup` (WAL-safe, bukan `cp` mentah) + verifikasi `PRAGMA integrity_check;`.
  - Disimpan terkompresi di `/var/backups/gcoins/db/gcoins_db_YYYYMMDD_HHMMSS.tar.gz`.
- **Lampiran `storage/app/public` (Mingguan setiap Minggu — Retensi 4 Arsip Terbaru)**:
  - Di-stream langsung dengan `tar -czf` ke `/var/backups/gcoins/storage/gcoins_storage_YYYYMMDD_HHMMSS.tar.gz` **tanpa menduplikasi ke `/tmp`** agar disk VPS tidak penuh pada operasional multi-toko.
  - Mendukung flag manual `--include-storage` (backup penuh kapan saja) dan `--db-only`.
- **Sinkronisasi Offsite & Sizing 4–5 Toko**:
  - Disarankan menambahkan cron `rclone sync /var/backups/gcoins <remote>:gcoins-backups` setiap malam setelah backup lokal.
  - Untuk 1–3 toko, VPS 1 GB RAM + 2 GB Swap (`pm.max_children = 3`) memadai; untuk 4–5 toko aktif bersamaan saat tutup kasir, direkomendasikan 2 GB RAM dengan `pm.max_children = 5`.

```bash
# Crontab produksi (jam 02:00 WIB): DB harian (30 hari) + storage otomatis tiap Minggu (4 arsip)
0 2 * * * /var/www/gcoins/deploy/cron-backup.sh >> /var/log/gcoins-backup.log 2>&1

# Opsional: sinkronisasi offsite jam 02:30 WIB
30 2 * * * rclone sync /var/backups/gcoins gdrive:gcoins-backups --transfers 2 >> /var/log/gcoins-offsite.log 2>&1
```
