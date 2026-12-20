# 00 — Project Overview

## Project Identity

| Field | Value |
|---|---|
| **Project Name** | G-COINS (Gramedia Cash Opname Internal System) |
| **Organization** | PT Gramedia Asri Media — Multi-Store Retail Operations (unit awal: `10435` Gramedia World Karawang) |
| **Store Scope** | Multi-Store (Single DB, `store_id` isolation, direkomendasikan 2–5 unit toko per instance SQLite WAL) |
| **Version** | 2.2.0 (Multi-Store Production Ready, `SYSTEM_ADMIN` Oversight & Blindspot Hardened) |
| **Document Version** | 1.2.0 |

## Purpose

G-COINS automates the daily cash reconciliation (*cash opname*) process for Gramedia retail stores. It replaces error-prone manual spreadsheet workflows with a high-integrity web application that ensures mathematical precision, complete audit traceability, polymorphic opname engines, and role-based segregation of duties.

## Goals & Success Criteria

1. **Zero floating-point errors** in all financial calculations (using integer cents)
2. **Complete audit trail** for every financial state change
3. **Role-based access control** strictly enforcing segregation of duties (SoD) & anti-escalation
4. **Immutable snapshots** of approved cash opname sessions
5. **Precision accounting**: Outstanding Variance + Resolution Ledger model guaranteeing zero-oscillation across periods
6. **Multi-store ready** architecture with strict store scoping
7. **Full 5 Item Cash Opname Scope**: Polymorphic engine supporting `KAS_KECIL`, `KAS_BESAR`, `ACTIVE_SELLING`, `MATERAI`, and `GIFT_VOUCHER`

## Target Users

| Role | User Type | Device |
|---|---|---|
| SOA, ME, CS, BM (`REQUESTER_ROLES`) | Store floor & facility staff (pemohon bon kas kecil) | Mobile phone |
| SS (Sales Superintendent) | Operations supervisor (persetujuan bon, PIC / verifikator opname) | Mobile / Desktop |
| SAC (Staff Administrative Clerk) | Cashier / Admin (pencairan, rekap KKCL, mutasi BRI, opname) | Desktop PC (numpad) |
| SM (Store Manager) | Store leader (sign-off opname, manajemen user & tipe opname toko) | Desktop / Mobile |
| SYSTEM_ADMIN | IT / System administrator (manajemen multi-toko & pengawasan *read-only* lintas toko) | Desktop |

## Tech Stack Summary

| Layer | Technology |
|---|---|
| Frontend | React 19 + TypeScript, Inertia.js v2/v3, shadcn/ui + Tailwind CSS v4 |
| Backend | Laravel 13 (PHP 8.4+), Eloquent ORM |
| Database | SQLite (WAL mode, INTEGER cents) |
| Auth | Cookie-based session (24h TTL, database driver) |
| RBAC | Spatie Laravel-Permission |
| Audit | Spatie Laravel-Activitylog |
| Excel | Maatwebsite/Excel |
| AI Tooling | Laravel Boost, shadcn Skills |
| Infrastructure | VPS 1CPU/2GB, Nginx, PHP-FPM, Supervisor |

## Scope — Implemented Modules

**Full Production-Ready Multi-Store Scope (5 Item Cash Count Engine & Cross-Store Oversight):**

Includes:
- Multi-Store Lifecycle & `SYSTEM_ADMIN` Oversight:
  - Manajemen unit toko (tambah toko baru + auto-provision 5 tipe opname & 40 item pecahan + opsi buat akun `SM` pertama, field `city` untuk dokumen, aktif/nonaktif toko dengan pencabutan sesi instan)
  - Toggle aktif/nonaktif tipe opname non-`KAS_KECIL` per toko (`StoreOpnameConfig.is_active`)
  - Dashboard Multi-Toko `SYSTEM_ADMIN` (mode agregat Semua Toko + mode Detail 1 Toko) & pengawasan *read-only* lintas modul dengan filter `?store_id=`
- Authentication, User Management, Multi-Store Transfer Safeguards & Strict Segregation of Duties (SoD)
- Voucher bon kas kecil (nomor `YYMM-XX`, full lifecycle dengan anti self-approval universal, edit draft, recall, reklasifikasi kategori, reissue bon `REFUNDED`, kompresi WebP/PDF, & KKCL 2-Tahap: *Menunggu Cair Pusat* → *Dana Cair*)
- BRI fund posting & sub-ledger per `(entity_name, category)` dengan Zero-Deficit Guard
- Polymorphic Cash Opname Engine (4-Stage BACO Sign-Off: `SAC → PIC (SS) → SS Lain → SM`):
  - `KAS_KECIL` (Three Pockets Strategy: Safe Fisik + Bon Gantung + Net BRI Pooling + carry-forward biaya admin bank)
  - `KAS_BESAR` (Cash Flow Turnover Strategy: Safe Fisik POS vs Z-Report + Opening Float - Setoran/DRO)
  - `ACTIVE_SELLING` (Consignment Strategy: Kas fisik bazar vs Modal Awal + Hasil Jual Konsinyasi - Biaya Event - Setor Toko)
  - `MATERAI` (Stock Count Strategy: Keping fisik materai kondisi baik vs Saldo Buku Opening + Received - Used - Damaged)
  - `GIFT_VOUCHER` (Serial Stock Strategy: Lembar fisik voucher vs Kartu Stok / Rentang Nomor Seri)
- Dynamic Reference Lines (Z-Report, Modal Awal, Setoran Bank/DRO, Mutasi) & physical Z-Report photo proof
- Precision Accounting: Outstanding Variance + Resolution Ledger (`REPLACED`, `WRITE_OFF`, `FOUND`) with tiered write-off approval (SS ≤ 1jt, SM > 1jt)
- Modular Workspace UX (`<CountGrid>`, `<DailyClosingSwitcher>`, `<KasBesarForm>`, `<MobileApprovalCard>`) with numpad traversal, 800ms debounce autosave, and multi-tier image compression
- Excel BACO & KKCL Matrix export (100% dinamis per toko tanpa hardcode) + `@media print` reports
- Store-scoped in-app notifications, per-store upload directory (`uploads/{modul}/{storeCode}/YYYY/MM`), disk-safe split VPS backup, & comprehensive activity audit logs
