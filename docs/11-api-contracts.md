# 11 — API Contracts (Controller & Inertia Routes)

> Since we use **Inertia.js**, there are no traditional REST API endpoints. Controllers return `Inertia::render()` for pages and redirect responses for actions. This document defines the controller contracts.

## 1. Response Conventions

### Success (Page Render)
```php
return Inertia::render('Voucher/Show', [
    'voucher' => $voucher->load('requester', 'approver'),
    'canApprove' => $user->can('approve', $voucher),
]);
```

### Success (Action with Redirect)
```php
return redirect()->route('vouchers.show', $voucher)
    ->with('success', 'Voucher berhasil disetujui.');
```

### Validation Error
```php
// Automatic via Form Request — Inertia handles errors natively
// Errors available as `$page.props.errors` in React
```

### Authorization Error
```php
// Via Policy — Laravel returns 403 automatically
// Custom message via abort(403, 'Anda tidak berwenang.')
```

## 2. Standard Error Codes

These are used in flash messages and policy rejections:

| Code | Message |
|---|---|
| `UNAUTHENTICATED` | Silakan login terlebih dahulu |
| `FORBIDDEN_ROLE` | Anda tidak memiliki wewenang untuk aksi ini |
| `FORBIDDEN_SELF_APPROVAL` | Anda tidak dapat menyetujui pengajuan milik sendiri |
| `SESSION_LOCKED` | Sesi opname telah disahkan dan bersifat read-only |
| `VOUCHER_INVALID_STATE` | Status voucher tidak mengizinkan transisi ini |
| `INSUFFICIENT_RUNNING_BALANCE` | Saldo berjalan tidak mencukupi untuk penarikan ini |
| `NOT_FOUND` | Data tidak ditemukan |

## 3. Route Definitions

### Authentication
| Method | URI | Controller | Action |
|---|---|---|---|
| GET | `/login` | `Auth\AuthController@create` | Show login form |
| POST | `/login` | `Auth\AuthController@store` | Authenticate (`throttle:login`: `nik\|ip`, `nik`, `ip`; redirects to `/profile` if `must_change_pin`) |
| POST | `/logout` | `Auth\AuthController@destroy` | Logout |

### Dashboard
| Method | URI | Controller | Action |
|---|---|---|---|
| GET | `/dashboard` | `DashboardController` | Main overview dashboard (supports `?store_id=` for `SYSTEM_ADMIN`: All-Store Overview vs Single-Store Detail) |

### Profile
| Method | URI | Controller | Action |
|---|---|---|---|
| GET | `/profile` | `ProfileController@show` | View profile and change PIN form |
| PUT | `/profile/pin` | `ProfileController@updatePin` | Update PIN (`throttle:pin-change`, 6–14 digits, `StrongPinRule`, revokes other sessions & rotates `remember_token`) |

### Vouchers & Settlement Rekap (KKCL)
| Method | URI | Controller | Action |
|---|---|---|---|
| GET | `/vouchers` | `VoucherController@index` | List with filters, sorting & dual bulk actions |
| GET | `/vouchers/create` | `VoucherController@create` | Create form (loads active categories) |
| POST | `/vouchers` | `VoucherController@store` | Save draft/submit (`receipt_date`, photo/PDF ≤ 5 MB, receipt guard enforced) |
| GET | `/vouchers/{voucher}` | `VoucherController@show` | Detail view & timeline |
| GET | `/vouchers/{voucher}/edit` | `VoucherController@edit` | Edit draft form (draft owner only) |
| PUT | `/vouchers/{voucher}` | `VoucherController@update` | Update draft or save & submit (draft owner only) |
| DELETE | `/vouchers/{voucher}` | `VoucherController@destroy` | Soft delete draft (draft owner only) |
| POST | `/vouchers/{voucher}/submit` | `VoucherController@submit` | Submit draft for review |
| POST | `/vouchers/{voucher}/recall` | `VoucherController@recall` | Recall own `SUBMITTED` voucher back to `DRAFT` |
| PUT | `/vouchers/{voucher}/category` | `VoucherController@reclassifyCategory` | Reclassify expense category prior to `SETTLED` (`SS`/`SAC`/`SM`) |
| POST | `/vouchers/{voucher}/approve` | `VoucherController@approve` | Approve (Universal Anti Self-Approval enforced for all roles) |
| POST | `/vouchers/bulk-approve` | `VoucherController@bulkApprove` | Atomic bulk approval (Universal Anti Self-Approval enforced) |
| POST | `/vouchers/bulk-disburse` | `VoucherController@bulkDisburse` | Atomic bulk disbursement of `APPROVED_SS` vouchers (SAC only) |
| POST | `/vouchers/bulk-reissue` | `VoucherController@bulkReissue` | Atomic bulk reissue of `REFUNDED` vouchers with receipts directly to `SUBMITTED` (SAC/SM only) |
| POST | `/vouchers/{voucher}/reject` | `VoucherController@reject` | Reject (reason mandatory, Universal Anti Self-Approval enforced) |
| POST | `/vouchers/{voucher}/disburse` | `VoucherController@disburse` | Disburse cash (SAC only) |
| POST | `/vouchers/{voucher}/cancel` | `VoucherController@cancel` | Cancel post-disburse |
| POST | `/vouchers/{voucher}/refund` | `VoucherController@refund` | Confirm refund (SAC only) |
| POST | `/vouchers/{voucher}/reissue` | `VoucherController@reissue` | Reissue a `REFUNDED` voucher as a new voucher with cloned attachments (original requester → `DRAFT`, SAC/SM → `SUBMITTED`) |
| GET | `/vouchers/pending` | `VoucherController@pending` | Approval queue (`Gate::authorize` protected) |
| GET | `/vouchers/settlements` | `PettyCashSettlementController@index` | Settlement archive list |
| POST | `/vouchers/settlements` | `PettyCashSettlementController@store` | Generate KKCL & instant settle |
| GET | `/vouchers/settlements/{settlement}` | `PettyCashSettlementController@show` | Columnar matrix workspace (A4 print) & reimbursement confirmation |
| POST | `/vouchers/settlements/{settlement}/confirm-reimbursement` | `PettyCashSettlementController@confirmReimbursement` | Confirm HO reimbursement received (`SUBMITTED → SETTLED`, SAC only) |
| DELETE | `/vouchers/settlements/{settlement}` | `PettyCashSettlementController@destroy` | Cancel/undo KKCL recap, revert vouchers to DISBURSED (SAC/SM/SYSADMIN) |
| GET | `/vouchers/settlements/{settlement}/export` | `PettyCashSettlementController@exportExcel` | Export matrix spreadsheet (.xlsx) |
| GET | `/vouchers/settlement` | `VoucherController@settlement` | Pending `DISBURSED` settlement workspace (supports inline category reclassification) |
| POST | `/vouchers/batch-settle` | `VoucherController@batchSettle` | Legacy batch settle |
| GET | `/vouchers/export` | `VoucherController@export` | Export filtered/selected vouchers (.xlsx/.csv, authorized via `export` policy) |

### Cash Opname, Reference Lines & Resolutions
| Method | URI | Controller | Action |
|---|---|---|---|
| GET | `/opname` | `OpnameController@index` | Session history |
| POST | `/opname/start` | `OpnameController@start` | Open/resume session (supports `opname_type`) |
| GET | `/opname/active` | `OpnameController@active` | Active session workspace (supports `?type=`) |
| GET | `/opname/{session}` | `OpnameController@show` | Session detail (read-only) |
| PUT | `/opname/{session}/denominations` | `OpnameController@updateDenominations` | Save item counts & conditions |
| PUT | `/opname/{session}/bri-subledger` | `OpnameController@updateBriSubledger` | Save BRI data |
| POST | `/opname/{session}/bri-sync` | `OpnameController@syncBri` | Auto-sync BRI allocations |
| POST | `/opname/{session}/reference-lines` | `OpnameController@storeReferenceLine` | Add Z-Report / deposit / float line |
| DELETE | `/opname/{session}/reference-lines/{referenceLine}` | `OpnameController@destroyReferenceLine` | Delete reference line |
| POST | `/opname/{session}/resolutions` | `OpnameController@storeResolution` | Create resolution (REPLACED/WRITE_OFF/FOUND) |
| POST | `/opname/resolutions/{resolution}/approve` | `OpnameController@approveResolution` | Approve resolution (tier limit enforced) |
| POST | `/opname/resolutions/{resolution}/reject` | `OpnameController@rejectResolution` | Reject resolution (reason mandatory) |
| POST | `/opname/{session}/signed-ba` | `OpnameController@uploadSignedBa` | Upload signed physical BACO |
| PUT | `/opname/{session}/cash-holder` | `OpnameController@updateCashHolder` | Assign/update Cash Holder / PIC (SS) during DRAFT |
| POST | `/opname/{session}/submit` | `OpnameController@submit` | Submit to designated PIC (SS) (PIC & Z-report guard enforced) |
| POST | `/opname/{session}/confirm-pic` | `OpnameController@confirmPic` | Stage 2: Designated PIC (SS) confirmation (`SUBMITTED → CONFIRMED_PIC`) |
| POST | `/opname/{session}/reject-pic` | `OpnameController@rejectPic` | Stage 2: Designated PIC (SS) reject to draft |
| POST | `/opname/{session}/verify` | `OpnameController@verify` | Stage 3: Another SS (`!= cash_holder_id`) approval (`CONFIRMED_PIC → VERIFIED_SS`) |
| POST | `/opname/{session}/reject-ss` | `OpnameController@rejectSs` | Stage 3: Another SS reject to draft (clears PIC confirmation) |
| POST | `/opname/{session}/sign-off` | `OpnameController@signOff` | Stage 4: SM Mengetahui & sign-off (immutable snapshot lock) |
| POST | `/opname/{session}/reject-sm` | `OpnameController@rejectSm` | Stage 4: SM reject to draft (clears PIC & SS approvals) |
| GET | `/opname/{session}/report` | `OpnameController@report` | Print-friendly A4 BACO view |
| GET | `/opname/{session}/export-excel` | `OpnameController@exportExcel` | Download BACO Excel .xlsx |

### BRI Fund Postings
| Method | URI | Controller | Action |
|---|---|---|---|
| GET | `/bri-funds` | `BriFundController@overview` | Balance overview with quick `+ Masuk` / `- Tarik` shortcuts |
| GET | `/bri-funds/postings` | `BriFundController@postings` | Posting history |
| GET | `/bri-funds/create` | `BriFundController@create` | Create form (supports `?type=&entity=&category=` pre-fill via `initialData`) |
| POST | `/bri-funds` | `BriFundController@store` | Save posting (INFLOW & OUTFLOW immediately APPROVED under SAC control; Zero-Deficit Guard enforced; supports `create_another` redirect) |
| GET | `/bri-funds/pending` | `BriFundController@pending` | Pending outflows queue (legacy approval) |
| POST | `/bri-funds/{posting}/approve` | `BriFundController@approve` | Approve outflow (legacy pending queue; tier limit enforced: SS ≤ 500k, SM > 500k) |
| POST | `/bri-funds/{posting}/reject` | `BriFundController@reject` | Reject outflow (legacy pending queue) |
| GET | `/bri-funds/entity/{entityName}` | `BriFundController@entityDetail` | Entity detail drill-down (includes `customCategoryName`) |
| GET | `/bri-funds/balances` | `BriFundController@balances` | JSON: current balances for opname form |
| GET | `/bri-funds/export` | `BriFundController@export` | Export posting summary |

### Master Kategori Kas Kecil (Expense Categories)
| Method | URI | Controller | Action |
|---|---|---|---|
| GET | `/admin/categories` | `PettyCashCategoryController@index` | Categories catalog list |
| POST | `/admin/categories` | `PettyCashCategoryController@store` | Create category (Scope enforced) |
| PUT | `/admin/categories/{category}` | `PettyCashCategoryController@update` | Update category (Scope protected) |
| POST | `/admin/categories/{category}/toggle-status` | `PettyCashCategoryController@toggleStatus` | Activate / deactivate category |

### Administration & Settings
| Method | URI | Controller | Action |
|---|---|---|---|
| GET | `/admin/users` | `UserController@index` | User management list (supports `?store_id=` filter for `SYSTEM_ADMIN`) |
| POST | `/admin/users` | `UserController@store` | Create user (SoD enforced; `store_id` assignable by `SYSTEM_ADMIN`) |
| PUT | `/admin/users/{user}` | `UserController@update` | Update user via `UpdateUserAction` (anti-escalation + store-transfer active PIC anti-deadlock guard + session/notification cleanup) |
| POST | `/admin/users/{user}/reset-pin` | `UserController@resetPin` | Reset user PIN (SoD protected) |
| POST | `/admin/users/{user}/toggle-status` | `UserController@toggleStatus` | Activate/deactivate user |
| GET | `/admin/store-settings` | `StoreSettingsController@show` | View store configuration (supports `?store_id=` for `SYSTEM_ADMIN`) |
| PUT | `/admin/store-settings` | `StoreSettingsController@update` | Update store configuration (`name`, `city`, `address`, `imprest_fund_cents`) |
| POST | `/admin/store-settings/opname-configs/{config}/toggle` | `StoreSettingsController@toggleOpnameConfig` | Toggle active/inactive status of non-`KAS_KECIL` opname type (`SM` own store / `SYSTEM_ADMIN`, blocks if open session exists) |
| POST | `/admin/stores` | `StoreSettingsController@store` | Create new store (`SYSTEM_ADMIN` only; auto-provisions 5 opname configs & 40 items + optional initial `SM`) |
| POST | `/admin/stores/{store}/toggle-status` | `StoreSettingsController@toggleStatus` | Activate/deactivate store (`SYSTEM_ADMIN` only; forbids last active store; revokes all store sessions) |
| GET | `/admin/audit-logs` | `AuditLogController@index` | Audit log viewer (supports `?store_id=` filter for `SYSTEM_ADMIN`) |
| GET | `/admin/audit-logs/export` | `AuditLogController@export` | Export audit log dataset (respects `?store_id=`) |

### Import & Export Center
| Method | URI | Controller | Action |
|---|---|---|---|
| GET | `/admin/import-export` | `ImportExportController@index` | Import/Export workspace |
| GET | `/admin/import-export/export/users` | `ImportExportController@exportUsers` | Export user accounts |
| GET | `/admin/import-export/export/vouchers` | `ImportExportController@exportVouchers` | Export vouchers dataset |
| GET | `/admin/import-export/export/categories` | `ImportExportController@exportCategories` | Export expense categories catalog |
| GET | `/admin/import-export/export/settlements` | `ImportExportController@exportSettlements` | Export settlement recaps |
| GET | `/admin/import-export/export/bri-postings` | `ImportExportController@exportBriPostings` | Export BRI ledger |
| GET | `/admin/import-export/export/audit-logs` | `ImportExportController@exportAuditLogs` | Export activity logs |
| GET | `/admin/import-export/template/{type}` | `ImportExportController@downloadTemplate` | Download multi-sheet Excel template |
| POST | `/admin/import-export/preview` | `ImportExportController@preview` | Validate uploaded Excel (dynamic categories) |
| POST | `/admin/import-export/commit` | `ImportExportController@commit` | Commit validated rows to database |

> **Catatan Proteksi CSRF & Re-Validasi Server Import**: Request AJAX `/admin/import-export/preview` dan `/commit` memvalidasi CSRF token melalui header `X-CSRF-TOKEN` atau `X-XSRF-TOKEN`. Saat `/commit`, server wajib memvalidasi ulang seluruh struktur dan aturan bisnis setiap baris (anti-tampering) serta menegakkan hierarki SoD (misal `SAC` ditolak mengimpor akun dengan role $\ge$ `SS`).

### Notifications
| Method | URI | Controller | Action |
|---|---|---|---|
| GET | `/notifications` | `NotificationController@index` | All notifications page (scoped to user's active `store_id`) |
| POST | `/notifications/{notification}/read` | `NotificationController@markAsRead` | Mark notification as read |
| POST | `/notifications/read-all` | `NotificationController@markAllAsRead` | Mark all notifications in active store as read |
| DELETE | `/notifications/{notification}` | `NotificationController@destroy` | Delete notification |

> **Catatan Multi-Toko `SYSTEM_ADMIN` (`?store_id=`)**: Seluruh rute pemantauan lintas toko (`/dashboard`, `/vouchers`, `/vouchers/export`, `/vouchers/settlements`, `/opname`, `/bri-funds`, `/bri-funds/postings`, `/bri-funds/entity/{entityName}`, `/bri-funds/export`, `/admin/users`, `/admin/store-settings`, `/admin/audit-logs`, `/admin/audit-logs/export`, dan seluruh rute `/admin/import-export/*`) mendukung parameter `?store_id=` khusus untuk `SYSTEM_ADMIN`.

> **Catatan Media & File Upload**: Tidak ada rute umum `/upload`. Seluruh pengunggahan dokumen (foto/PDF nota struk, foto/PDF barang, scan rekening koran, foto struk Z-Report, dan scan BACO fisik) dikompresi di sisi klien untuk gambar (WebP $\le$ 250 KB) serta mendukung dokumen `.pdf` (hingga 5 MB pada Bon Kas Kecil dan 2 MB pada rekening koran BRI) dengan antarmuka ganda (Kamera Langsung & Pilih File / Galeri), dikirim langsung sebagai *multipart form payload* ke rute entitas masing-masing, dan disimpan terpisah per kode toko di `storage/app/public/uploads/{modul}/{storeCode}/{YYYY}/{MM}/`.

> **Unread Notification Count**: Disediakan secara terpusat oleh server di setiap response Inertia melalui shared props `$page.props.notifications` (`unread_count` dan `recent`, tersaring ke `store_id` aktif pengguna) via `HandleInertiaRequests` middleware.

## 4. Validation Rules (Form Requests)

### StoreVoucherRequest & UpdateVoucherRequest
```php
[
    'amount_cents' => ['required', 'integer', 'min:1', "max:{$imprestFundCents}"],
    'receipt_date' => ['nullable', 'date'],
    'purpose' => ['required', 'string', 'max:255'],
    'category' => ['required', 'string', Rule::in($validCategories)],
    'receipt_image' => [
        ($isSubmit && ! $hasExistingReceipt) ? 'required' : 'nullable',
        'file',
        'mimes:jpg,jpeg,png,webp,pdf',
        'max:5120', // 5 MB
    ],
    'item_photo' => ['nullable', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
    'remove_receipt_image' => ['nullable', 'boolean'], // UpdateVoucherRequest only
    'remove_item_photo' => ['nullable', 'boolean'],    // UpdateVoucherRequest only
    'is_submit' => ['nullable', 'boolean'],
]
```

### ReclassifyVoucherCategoryRequest
```php
[
    'category' => ['required', 'string', Rule::in($validCategories)],
    'reason' => ['nullable', 'string', 'max:255'],
]
```

### StoreSettlementRequest
```php
[
    'voucher_ids' => 'required|array|min:1',
    'voucher_ids.*' => 'required|string|exists:petty_cash_vouchers,id',
    'notes' => 'nullable|string|max:1000',
]
```

### CategoryRequest
```php
[
    'name' => 'required|string|max:100',
    'code' => 'nullable|string|max:50',
    'description' => 'nullable|string|max:255',
    'sort_order' => 'nullable|integer|min:0',
]
```

### UpdateDenominationsRequest
```php
[
    'items' => 'required|array',
    'items.*.item_definition_id' => 'required|exists:opname_item_definitions,id',
    'items.*.count' => 'required|integer|min:0',
]
```

### CreateBriPostingRequest
```php
[
    'category' => 'required|in:B2B,EVENT,AKSEL,ANONYMOUS,CUSTOM',
    'custom_category_name' => 'required_if:category,CUSTOM|max:100',
    'entity_name' => 'required|string|max:150',
    'type' => 'required|in:INFLOW,OUTFLOW',
    'amount' => 'required|integer|min:1',
    'purpose' => 'required|string|max:255',
    'proof_attachment' => 'nullable|file|mimes:webp,jpg,png|max:2048',
]
```

### RejectRequest (shared)
```php
[
    'reason' => 'required|string|max:255',
]
```
