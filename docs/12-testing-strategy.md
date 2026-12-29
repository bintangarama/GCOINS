# 12 — Testing Strategy

## 1. Testing Framework

- **Backend**: Pest PHP (Laravel's recommended testing framework)
- **Type**: Feature tests (HTTP tests via Inertia Testing helpers) + Unit tests for calculations
- **Database**: In-memory SQLite for test speed (same driver as production)
- **Factories**: Laravel Model Factories for test data generation

## 2. Test Priority Matrix

### 🔴 Critical (Must Pass Before Deploy)

| Test ID | Description | Type |
|---|---|---|
| T-VAR-01 | Raw discrepancy: TotalActual - TargetAmount | Unit/Feature |
| T-VAR-02 | Cumulative resolved: sum of approved resolutions in variance ledger | Feature |
| T-VAR-03 | Outstanding variance: RawDiscrepancy + CumulativeResolved | Feature |
| T-VAR-04 | Carry-forward: new session carries forward unresolved outstanding variance | Feature |
| T-VAR-05 | BALANCED when OutstandingVariance = 0 | Unit |
| T-VAR-06 | SURPLUS when OutstandingVariance > 0, SHORTAGE when < 0 | Unit |
| T-STR-01 | ThreePocketsReconciler (KAS_KECIL): Safe fisik + Bon gantung + Net BRI | Feature |
| T-STR-02 | CashFlowReconciler (KAS_BESAR): Safe fisik vs (Opening + Z-Report - Deposits - Payouts) | Feature |
| T-STR-03 | ConsignmentReconciler (ACTIVE_SELLING): Kas fisik bazar vs (Modal Awal + Jual - Biaya - Setor) | Feature |
| T-STR-04 | StockCountReconciler (MATERAI): Keping fisik baik vs Saldo buku (Opening + In - Out - Damaged) | Feature |
| T-STR-05 | SerialStockReconciler (GIFT_VOUCHER): Fisik voucher vs Kartu stok / Rentang seri | Feature |
| T-SOD-01 | SAC cannot create user with role >= SS (403 Forbidden) | Feature |
| T-SOD-02 | SAC cannot edit user to role >= SS (403 Forbidden) | Feature |
| T-SOD-03 | User cannot change their own role (anti-privilege escalation) | Feature |
| T-SOD-04 | SAC cannot reset PIN of SS, SM, or SYSTEM_ADMIN | Feature |
| T-SAP-01 | Universal Anti Self-Approval: SAC, SS, or SM cannot approve/reject own voucher (`FORBIDDEN_SELF_APPROVAL`) | Feature |
| T-BAP-01 | Bulk Approve atomically rolls back entire batch if any voucher belongs to current approver (SAC/SS/SM) | Feature |
| T-SEC-01 | Import commit re-validates tampered JSON rows server-side & enforces SoD role hierarchy | Feature |
| T-SEC-02 | Deactivating user or resetting PIN revokes all DB sessions; changing own PIN revokes other device sessions & rotates `remember_token` | Feature |
| T-SEC-03 | Voucher file upload allows compressed images & `.pdf` (≤ 5 MB) while blocking non-whitelisted MIME/scripts | Feature |
| T-SEC-04 | Auth & PIN Hardening: `must_change_pin` middleware enforcement, `StrongPinRule` + `different:current_pin`, `pin-change` & multi-key `login` throttle (`nik\|ip` + `nik`), and disabled Fortify routes (`404`) | Feature |
| T-AMN-01 | Outflow rejected when amount > running balance (Zero-Deficit Guard) | Feature |
| T-DC-01 | Anti self-approval on legacy pending BRI outflow | Feature |
| T-DC-02 | Tiered Outflow: Legacy Outflow > Rp 500.000 requires SM approval (SS forbidden) | Feature |
| T-RES-01 | Tiered Write-Off: Write-off > Rp 1.000.000 requires SM approval (SS forbidden) | Feature |
| T-LCK-01 | APPROVED session cannot be modified (items, references, snapshots immutable) | Feature |
| T-VCH-01 | Mandatory receipt image guard on submit (HTTP 422 ValidationException) | Feature |
| T-CAT-01 | Dual-scope category governance (store user cannot edit global categories) | Feature |
| T-SET-01 | Settlement generation locks vouchers (`status=SETTLED`, `settlement_id` set) | Feature |
| T-BNK-01 | Pending bank admin fee banner & `clears_sub_ledger_id` binding strictly restricted to `SAC` (`VoucherBankFeeVisibilityTest`) | Feature |
| T-DSH-01 | Dashboard KPIs sync with $K_{\text{bon}}$ (unsettled + pending HO reimbursement), `BriBalanceService`, open opname sessions, and requester `REJECTED_REFUND_PENDING` (`DashboardSyncTest`) | Feature |

### 🟡 High Priority

| Test ID | Description | Type |
|---|---|---|
| T-STM-01 | Voucher: DRAFT → SUBMITTED valid | Feature |
| T-STM-02 | Voucher: SUBMITTED → APPROVED_SS valid | Feature |
| T-STM-03 | Voucher: APPROVED_SS → DISBURSED valid | Feature |
| T-STM-04 | Voucher: DISBURSED → SETTLED valid (KKCL settlement recap) | Feature |
| T-STM-05 | Voucher: invalid transition rejected | Feature |
| T-UDV-01 | Draft owner can edit `DRAFT` voucher fields/attachments & save or immediately submit (`UPDATE_VOUCHER` / `SUBMIT_VOUCHER`) | Feature |
| T-UDV-02 | Non-owner or non-`DRAFT` voucher edit attempt is blocked (403 / `VOUCHER_INVALID_STATE`) | Feature |
| T-RRC-01 | Requester can recall own `SUBMITTED` voucher back to `DRAFT` (`RECALL_VOUCHER`), blocked for non-owner or post-approval | Feature |
| T-RRC-02 | `SS`/`SAC`/`SM` can reclassify expense category on `SUBMITTED`/`APPROVED_SS`/`DISBURSED` (`RECLASSIFY_CATEGORY`), locked on `SETTLED` | Feature |
| T-VCH-01 | Voucher stores explicit receipt_date or defaults to today | Feature |
| T-VCH-02 | Legacy localhost storage URLs normalized to relative paths | Feature |
| T-SET-02 | Sequential numbering `{SEQ}/KKCL/{STORE}/{ROMAN_MONTH}/{YEAR}` | Feature |
| T-SET-03 | Columnar accounting matrix pivot calculation | Feature |
| T-CAT-02 | Toggle active status for store and global categories | Feature |
| T-IMP-01 | Dynamic category validation on voucher Excel import | Feature |
| T-EXP-01 | Voucher recap export includes Column M: No. Rekap (KKCL) | Feature |
| T-EXP-02 | Settlement matrix export with native Excel SUM formulas | Feature |
| T-STM-06 | Opname 4-stage: DRAFT → SUBMITTED → CONFIRMED_PIC → VERIFIED_SS → APPROVED (+ Strict PIC≠SS SoD) | Feature |
| T-STM-07 | Opname: PIC & SS reject → back to DRAFT with reason (resets `confirmed_pic_at`) | Feature |
| T-STM-08 | Opname: SM reject (including emergency escape hatch on `SUBMITTED`/`CONFIRMED_PIC`) → back to DRAFT | Feature |
| T-STM-09 | BRI: INFLOW immediately APPROVED | Feature |
| T-STM-10 | BRI: OUTFLOW immediately APPROVED under SAC operational control (Legacy: PENDING_SS → APPROVED) | Feature |
| T-RES-02 | Variance resolution: Store resolution (REPLACED / WRITE_OFF / FOUND) | Feature |
| T-RES-03 | Variance resolution: Reject resolution leaves variance unchanged | Feature |
| T-RBAC-01 | SOA cannot open opname session | Feature |
| T-RBAC-02 | SOA cannot disburse cash | Feature |
| T-RBAC-03 | SS cannot sign-off opname | Feature |
| T-RBAC-04 | SM can create/submit/recall vouchers (Anti Self-Approval enforced; SYSTEM_ADMIN forbidden) | Feature |
| T-RBAC-05 | SYSTEM_ADMIN cannot modify financial data | Feature |
| T-DEN-01 | Dynamic denominations: count × nominal = subtotal | Unit |
| T-DEN-02 | K_fisik = sum of all item subtotals | Unit |
| T-DEN-03 | Auto-heal: missing items created with count 0 | Feature |
| T-BRI-01 | Running balance = Σ INFLOW(approved) - Σ OUTFLOW(approved) | Unit |
| T-BRI-02 | K_bri = mutation - Σ allocations | Unit |
| T-BRI-03 | Legacy PENDING_SS outflow does NOT affect running balance until approved | Feature |

### 🟢 Medium Priority

| Test ID | Description | Type |
|---|---|---|
| T-AUTH-01 | Login with valid NIK + PIN succeeds | Feature |
| T-AUTH-02 | Login with invalid PIN fails | Feature |
| T-AUTH-03 | Inactive user cannot login | Feature |
| T-AUTH-04 | Session expires after 24h | Feature |
| T-AUTH-05 | Change PIN requires current PIN | Feature |
| T-MT-01 | User can only see their store's data | Feature |
| T-MT-02 | User cannot access another store's voucher | Feature |
| T-MT-03 | SYSTEM_ADMIN can see cross-store data | Feature |
| T-DEL-01 | Soft delete voucher DRAFT sets deleted_at | Feature |
| T-DEL-02 | Soft deleted voucher not shown in list | Feature |
| T-NTF-01 | Notification created on voucher submit | Feature |
| T-NTF-02 | Notification created on opname submit | Feature |
| T-XLS-01 | Excel export generates valid .xlsx file | Feature |
| T-XLS-02 | Excel contains correct formula cells | Feature |
| T-AUD-01 | Audit log created on voucher status change | Feature |
| T-AUD-02 | Audit log captures old and new values | Feature |
| T-NUM-01 | Voucher number format correct | Unit |
| T-NUM-02 | Sequential counter increments per month | Feature |
| T-NUM-03 | No duplicate voucher numbers | Feature |

## 3. Test File Structure

```
tests/
├── Unit/
│   ├── VarianceCalculationTest.php
│   ├── DenominationCalculationTest.php
│   ├── BriBalanceCalculationTest.php
│   ├── MoneyTest.php
│   └── DocumentNumberGeneratorTest.php
├── Feature/
│   ├── Auth/
│   │   ├── LoginTest.php
│   │   ├── LogoutTest.php
│   │   └── ChangePinTest.php
│   ├── User/
│   │   ├── UserManagementTest.php
│   │   └── UserSodSecurityTest.php
│   ├── Security/
│   │   └── SecurityHardeningTest.php
│   ├── Voucher/
│   │   ├── CreateVoucherTest.php
│   │   ├── UpdateDraftVoucherTest.php
│   │   ├── RecallAndReclassifyVoucherTest.php
│   │   ├── ApproveVoucherTest.php
│   │   ├── BulkApproveVouchersTest.php
│   │   ├── DisburseAndSettleVoucherTest.php
│   │   ├── SettlementRecapTest.php
│   │   ├── SelfApprovalPreventionTest.php
│   │   ├── VoucherSoftDeleteTest.php
│   │   └── VoucherStateTransitionTest.php
│   ├── Category/
│   │   └── CategoryManagementTest.php
│   ├── Opname/
│   │   ├── OpenSessionTest.php
│   │   ├── UpdateDenominationsTest.php
│   │   ├── UpdateBriSubledgerTest.php
│   │   ├── SignOffWorkflowTest.php
│   │   ├── ImmutableLockTest.php
│   │   ├── CarryForwardChainTest.php
│   │   ├── SessionHistoryTest.php
│   │   ├── SignedBaUploadTest.php
│   │   ├── BacoExcelExportTest.php
│   │   └── Strategy/
│   │       ├── ThreePocketsReconcilerTest.php
│   │       ├── CashFlowReconcilerTest.php
│   │       ├── ConsignmentReconcilerTest.php
│   │       ├── SerialStockReconcilerTest.php
│   │       └── StockCountReconcilerTest.php
│   ├── Resolution/
│   │   └── ApproveResolutionActionTest.php
│   ├── BriFund/
│   │   ├── CreateInflowTest.php
│   │   ├── CreateOutflowTest.php
│   │   ├── ApproveOutflowTest.php
│   │   ├── ZeroDeficitGuardTest.php
│   │   └── DualControlTest.php
│   ├── Rbac/
│   │   └── StoreScopeTest.php
│   ├── Report/
│   │   ├── BriPostingSummaryExportTest.php
│   │   └── VoucherRecapExportTest.php
│   ├── ImportExport/
│   │   └── ImportExportTest.php
│   ├── Notification/
│   │   └── NotificationTest.php
│   └── Admin/
│       └── StoreSettingsTest.php
└── TestCase.php
```

## 4. Test Data Factories

```php
// Key factories implemented:
StoreFactory::class               // Default store with config
UserFactory::class                // Per role variants (SYSTEM_ADMIN, SM, SS, SAC, SOA)
VoucherFactory::class             // Per status variants
PettyCashCategoryFactory::class   // Global vs custom store category variants
PettyCashSettlementFactory::class // Settlement header with bound vouchers
OpnameSessionFactory::class       // Per status & type variants (KAS_KECIL, KAS_BESAR, etc.)
BriFundPostingFactory::class      // INFLOW/OUTFLOW variants
ItemDefinitionFactory::class      // Configurable denomination & physical item items
VarianceResolutionFactory::class  // REPLACED, WRITE_OFF, FOUND variants
```

## 5. Running Tests

```bash
# Run all tests (Current suite: 242 tests, 931 assertions)
php artisan test --compact

# Run specific test file
php artisan test --filter=SettlementRecapTest

# Run only critical tests
php artisan test --group=critical

# Run with coverage
php artisan test --coverage --min=70
```

## 6. CI Validation Checklist

Before any deploy:
- [ ] All 🔴 Critical tests pass
- [ ] All 🟡 High Priority tests pass
- [ ] No PHP deprecation warnings
- [ ] No TypeScript compilation errors
- [ ] Database migration runs clean on fresh SQLite
