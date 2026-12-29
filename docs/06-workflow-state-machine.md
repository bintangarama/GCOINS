# 06 — Workflow & State Machine

## 1. Voucher Bon Kas Kecil Lifecycle

```mermaid
stateDiagram-v2
    [*] --> DRAFT: SOA/SS/SAC/SM creates voucher

    DRAFT --> DRAFT: Owner edits draft\n(UPDATE_VOUCHER)
    DRAFT --> SUBMITTED: Owner attaches receipt (photo/PDF) & submits
    DRAFT --> [*]: Owner deletes draft (soft delete)

    SUBMITTED --> DRAFT: Owner recalls before approval\n(RECALL_VOUCHER)
    SUBMITTED --> APPROVED_SS: SS/SAC/SM approves\n(Universal Anti Self-Approval enforced)
    SUBMITTED --> REJECTED: SS/SAC/SM rejects\n(reason mandatory, Anti Self-Approval enforced)

    APPROVED_SS --> DISBURSED: SAC hands physical cash\n(enters K_bon)
    APPROVED_SS --> REJECTED: Cancelled before disbursement

    DISBURSED --> SETTLED: SAC groups into Rekap KKCL\n(reimbursement received, exits K_bon)
    SETTLED --> DISBURSED: SAC/SM cancels Rekap KKCL\n(UNSETTLE_VOUCHER, re-enters K_bon)
    DISBURSED --> REJECTED_REFUND_PENDING: Auditor rejects post-disbursement

    REJECTED_REFUND_PENDING --> REFUNDED: Staff returns cash to cashier\n(exits K_bon)

    REJECTED --> [*]: Terminal state (category locked)
    SETTLED --> [*]: Terminal state (category locked)
    REFUNDED --> [*]: Terminal state (category locked)
```

> **In-Place Category Reclassification (`RECLASSIFY_CATEGORY`)**: Selama voucher berstatus `SUBMITTED`, `APPROVED_SS`, atau `DISBURSED` (sebelum masuk ke `SETTLED`), `SS`, `SAC`, atau `SM` dapat mengoreksi `category` pos beban tanpa mengubah `status` maupun `amount_cents`, dengan pencatatan audit wajib `RECLASSIFY_CATEGORY`.

### Transition Table

| From | To | Actor | Conditions | Side Effects |
|---|---|---|---|---|
| - | DRAFT | SOA/SS/SAC/SM | — | Generate voucher number |
| DRAFT | DRAFT | Owner | Only own drafts (`status == DRAFT`) | Update fields/attachments, log `UPDATE_VOUCHER` |
| DRAFT | SUBMITTED | Owner | Bukti struk wajib (`receipt_image` foto/PDF != null) | Log `SUBMIT_VOUCHER`, notify SS/SAC |
| DRAFT | (deleted) | Owner | Only own drafts | Soft delete |
| SUBMITTED | DRAFT | Owner | Only own submitted voucher before approval/rejection | Clear `submitted_at`, log `RECALL_VOUCHER` |
| SUBMITTED | APPROVED_SS | SS/SAC/SM | Universal Anti Self-Approval (`requester_id != user.id`, single or bulk) | Log `APPROVE_VOUCHER`, notify SAC |
| SUBMITTED | REJECTED | SS/SAC/SM | Universal Anti Self-Approval + Reason text required | Log `REJECT_VOUCHER`, notify requester |
| SUBMITTED / APPROVED_SS / DISBURSED | *(same status)* | SS/SAC/SM | Reclassify active expense `category` only (blocked once `settlement_id != null`) | Update `category`, log `RECLASSIFY_CATEGORY` |
| APPROVED_SS | DISBURSED | SAC | — | Set disbursed_at, enters K_bon |
| APPROVED_SS | REJECTED | SAC/SM | — | Notify requester |
| DISBURSED (unbound) | DISBURSED (bound to `SUBMITTED` recap) | SAC | Grouped into `PettyCashSettlement` (`status = SUBMITTED`) | Set `settlement_id`, stays in K_bon (in-transit HO claim), locks category/cancel/double-recap, log `BIND_VOUCHER_TO_RECAP` |
| DISBURSED (bound) | SETTLED | SAC | HO reimbursement confirmed on recap (`SUBMITTED → SETTLED`) | Set `settled_at`, exits K_bon, syncs active DRAFT opname, log `SETTLE_VOUCHER` & `CONFIRM_SETTLEMENT_REIMBURSEMENT` |
| SETTLED / DISBURSED (bound) | DISBURSED (unbound) | SAC/SM/SYSTEM_ADMIN | Rekap KKCL dibatalkan dengan alasan tertulis (min. 5 chars) | Clear `settled_at` & `settlement_id`, delete settlement, syncs active DRAFT opname, log `UNSETTLE_VOUCHER` & `CANCEL_SETTLEMENT_RECAP` |
| DISBURSED (unbound) | REJECTED_REFUND_PENDING | SAC/SM | Blocked if `settlement_id != null` | Staff must return cash |
| REJECTED_REFUND_PENDING | REFUNDED | SAC | Cash returned confirmed | Exits K_bon |
| REFUNDED | *(immutable; spawns new voucher)* | Requester (`DRAFT`) / SAC,SM (`SUBMITTED`) | Single-leaf chain guard (`activeReissue() == null`); receipt required for direct `SUBMITTED` | New voucher number + `reissued_from_voucher_id`, clones storage files & `Attachment` rows, logs `REISSUE_VOUCHER` & `REISSUED_TO_NEW_VOUCHER` |
| (import) | SETTLED | SM/SAC | Excel commit with status `SETTLED` | `approved_by` & `disbursed_by` set to actor; backdated; exits K_bon |
| (import) | DISBURSED | SM/SAC | Excel commit with status `DISBURSED` | `approved_by` & `disbursed_by` set to actor; backdated; enters K_bon |

---

### 1.1. Petty Cash Settlement Recap (KKCL) Lifecycle

```mermaid
stateDiagram-v2
    [*] --> DRAFT_PREVIEW: SAC selects unbound DISBURSED vouchers
    DRAFT_PREVIEW --> SUBMITTED: SAC creates KKCL Recap (Menunggu Cair Pusat)
    state SUBMITTED {
        [*] --> GENERATE_DOC: Generate {SEQ}/KKCL/{STORE}/{MONTH}/{YEAR}
        GENERATE_DOC --> BIND_VOUCHERS: Set settlement_id (status stays DISBURSED in K_bon)
        BIND_VOUCHERS --> READY_EXPORT: Ready for A4 Landscape Print & Excel Export to HO
    }
    SUBMITTED --> SETTLED: SAC clicks "Konfirmasi Dana Cair" (HO funds received in BRI)
    state SETTLED {
        [*] --> MARK_SETTLED: Set reimbursed_at & transition bound vouchers to SETTLED
        MARK_SETTLED --> SYNC_OPNAME: Exits K_bon & syncs active DRAFT KAS_KECIL opname
    }
    SUBMITTED --> [*]: SAC/SM executes "Batalkan Rekap" (Unbinds vouchers)
    SETTLED --> [*]: SAC/SM executes "Batalkan Rekap" (Rollback vouchers to DISBURSED)
```

- **Two-Stage Reimbursement Lifecycle**: Rekap KKCL dibuat berstatus `SUBMITTED` (*Menunggu Cair Pusat*) agar dokumen dapat dicetak/diekspor ke pusat tanpa menimbulkan selisih kurang palsu pada Cash Opname ($K_{\text{bon}}$). Setelah dana pengganti benar-benar masuk rekening BRI toko, `SAC` mengonfirmasi pencairan (`SUBMITTED → SETTLED`).
- **Export & Print**: Siap cetak langsung A4 Landscape (CSS `@media print`) dan ekspor spreadsheet `.xlsx` dengan format matriks kolom kategori.

---

### 1.2. Master Petty Cash Category Lifecycle

```mermaid
stateDiagram-v2
    [*] --> ACTIVE: Admin/SAC creates category
    ACTIVE --> INACTIVE: Toggle status (deactivated)
    INACTIVE --> ACTIVE: Toggle status (reactivated)
```

- **Scope Rules**:
  - Global Category: Dibuat dan dikelola secara terpusat oleh `SYSTEM_ADMIN` (`store_id = NULL`).
  - Store-Specific Category: Dibuat oleh kasir/manager toko (`store_id = current_store_id`).
- **Active Filter**: Hanya kategori berstatus `is_active = true` yang muncul pada formulir pengajuan bon kas kecil dan pivot rekapitulasi.

---

## 2. Cash Opname Session Lifecycle

```mermaid
stateDiagram-v2
    [*] --> DRAFT: SAC opens session\n(auto-fetch V_prev, init items)

    state DRAFT {
        [*] --> InputItems: Count denomination items
        InputItems --> SyncBRI: Input BRI mutation,\nauto-sync allocations
        SyncBRI --> LiveVariance: Review live variance\npreview
    }

    DRAFT --> SUBMITTED: SAC assigns PIC (SS)\n& submits for PIC confirmation
    SUBMITTED --> CONFIRMED_PIC: Designated PIC (SS) confirms\nas Cash Holder
    SUBMITTED --> DRAFT: Designated PIC (SS) rejects\n(physical count mismatch)

    CONFIRMED_PIC --> VERIFIED_SS: Another SS (id != cash_holder_id)\napproves opname
    CONFIRMED_PIC --> DRAFT: Another SS rejects\n(clears PIC confirmation)

    VERIFIED_SS --> APPROVED: SM reviews & signs off\n(Mengetahui & final lock)
    VERIFIED_SS --> DRAFT: SM rejects\n(clears PIC & SS approvals)

    state APPROVED {
        [*] --> LOCKED: All values frozen\n(immutable snapshot)
        LOCKED --> CARRY_FORWARD: V_current becomes\nV_prev for next session
    }
```

### Transition Table

| From | To | Actor | Conditions | Side Effects |
|---|---|---|---|---|
| - | DRAFT | SAC | No existing active session (`DRAFT`/`SUBMITTED`/`CONFIRMED_PIC`/`VERIFIED_SS`) for type | Init items, fetch last approved variance |
| DRAFT | SUBMITTED | SAC | Active store `SS` assigned as `cash_holder_id`; all items counted. If KAS_BESAR: min 1 Z-Report & photo proof attached | Clear `confirmed_pic_at`, notify designated PIC (`toUser`), lock draft |
| SUBMITTED | CONFIRMED_PIC | Designated PIC (SS) | `actor.id == session.cash_holder_id` | Set `confirmed_pic_at`, log `CONFIRM_PIC_SESSION`, notify other active SS users (`excludeUserId = actor.id`) |
| SUBMITTED | DRAFT | Designated PIC (SS) or SM (escape hatch) | Reason text mandatory (legacy fallback: any store SS if `cash_holder_id` is null) | Clear `confirmed_pic_at`, log `REJECT_OPNAME`, notify SAC |
| CONFIRMED_PIC | VERIFIED_SS | Distinct SS (`!= cash_holder_id`) | Strict SoD enforced (`actor.id != session.cash_holder_id`) | Set `verified_by_ss_id`, `verified_ss_at`, log `VERIFY_SESSION_SS`, notify SM |
| CONFIRMED_PIC | DRAFT | Distinct SS (`!= cash_holder_id`) or SM (escape hatch) | Reason text mandatory | Clear `confirmed_pic_at`, log `REJECT_OPNAME`, notify SAC |
| VERIFIED_SS | APPROVED | SM | `confirm_understanding = true` | **LOCK ALL DATA (Immutable Snapshot including `cash_holder`)**, set `approved_by_sm_id`, `approved_sm_at`, record final outstanding variance |
| VERIFIED_SS | DRAFT | SM | Reason text mandatory | Clear `confirmed_pic_at`, `verified_by_ss_id`, `verified_ss_at`, log `REJECT_OPNAME`, notify SAC |

---

## 3. BRI Fund Posting Lifecycle (SAC Operational Control & Legacy Approvals)

```mermaid
stateDiagram-v2
    [*] --> APPROVED: SAC/SS records INFLOW\n(immediately approved)
    [*] --> APPROVED: SAC records OUTFLOW\n(immediately approved under operational control,\nzero-deficit validated)
    [*] --> PENDING_SS: Legacy OUTFLOW\n(unapproved historical postings)

    PENDING_SS --> APPROVED: SS (if ≤ Rp 500.000)\nSM (if > Rp 500.000)\n(balance deducted)
    PENDING_SS --> REJECTED: SS/SM rejects\n(reason mandatory, balance unchanged)

    state APPROVED {
        [*] --> BALANCE_UPDATED: Running balance\nrecalculated
    }
```

### Transition Table

| From | To | Actor | Conditions | Side Effects |
|---|---|---|---|---|
| - | APPROVED | SAC/SS | type=INFLOW, proof attached | Running balance increases |
| - | APPROVED | SAC | type=OUTFLOW, amount ≤ balance (Zero-Deficit Guard), proof attached | Running balance decreases immediately, notification sent to SS/SM |
| - | PENDING_SS | System / Legacy | Historical / legacy unapproved outflow | Awaiting supervisor sign-off |
| PENDING_SS | APPROVED | SS/SM | Dual control (not creator). If amount > Rp 500.000: **SM only** | Running balance decreases |
| PENDING_SS | REJECTED | SS/SM | Reason required | Balance unchanged |

---

## 4. Variance Resolution Ledger Lifecycle

```mermaid
stateDiagram-v2
    [*] --> PENDING: SAC/SS/SM records resolution\n(REPLACED / WRITE_OFF / FOUND)

    PENDING --> APPROVED: SS/SM (if ≤ Rp 1.000.000)\nSM (if > Rp 1.000.000)\n(amount added to cumulative_resolved)
    PENDING --> REJECTED: SS/SM rejects\n(reason mandatory)

    state APPROVED {
        [*] --> VARIANCE_NEUTRALIZED: Outstanding Variance\nrecalculated
    }
```

### Transition Table

| From | To | Actor | Conditions | Side Effects |
|---|---|---|---|---|
| - | PENDING | SAC/SS/SM | Valid session, reason and proof attached | Logged in resolution ledger |
| PENDING | APPROVED | SS / SM | If kind=WRITE_OFF and amount > Rp 1.000.000: **SM only** | Add to cumulative_resolved_cents, neutralize Outstanding Variance |
| PENDING | REJECTED | SS / SM | Reason text required | Variance unchanged |

---

## 5. Cross-Module Interactions

```mermaid
flowchart TD
    subgraph VoucherModule["Voucher Module"]
        V1[DISBURSED vouchers]
    end

    subgraph BRIModule["BRI Fund Module"]
        B1[Fund postings with APPROVED status]
    end

    subgraph OpnameModule["Cash Opname Module"]
        O1[K_fisik: denomination counts]
        O2[K_bon: sum of DISBURSED vouchers]
        O3[K_bri: net BRI after allocations]
        O4["Outstanding Variance Engine\n(Raw + CumulativeResolved)"]
    end

    subgraph LedgerModule["Resolution Ledger Module"]
        L1[Approved Resolutions: REPLACED / WRITE_OFF / FOUND]
    end

    V1 -->|"auto-sum to K_bon"| O2
    B1 -->|"auto-aggregate to allocations"| O3
    O1 --> O4
    O2 --> O4
    O3 --> O4
    L1 -->|"adds to CumulativeResolved"| O4
    O4 -->|"Outstanding Variance"| RESULT["BALANCED / SURPLUS / SHORTAGE"]
```

### Key Integration Points

1. **Voucher → Opname**: K_bon is the real-time sum of all DISBURSED vouchers for the current store. When a voucher is SETTLED or REFUNDED, K_bon decreases.

2. **BRI Postings → Opname**: BRI allocation values in the opname sub-ledger are computed from the aggregate running balances of all APPROVED fund postings, grouped by category.

3. **Outstanding Variance & Resolution Ledger → Next Session**: Sesi menghitung $RawDiscrepancy = TotalActual - TargetAmount$. Resolusi yang disetujui (`APPROVED`) menambah $CumulativeResolved$. $OutstandingVariance = RawDiscrepancy + CumulativeResolved$ menjadi penentu status `BALANCED` / `SURPLUS` / `SHORTAGE`. Nilai outstanding variance yang belum terselesaikan terbawa ke sesi berikutnya per tipe opname tanpa osilasi.

4. **Opname Approval → Snapshot**: At approval time, system snapshots:
   - All denomination and physical item counts
   - All reference lines (Z-Report, opening float, drops) and uploaded physical proofs
   - All BRI allocation balances at that moment
   - All DISBURSED voucher IDs and amounts at that moment
   - These snapshots are stored in related tables and become immutable
