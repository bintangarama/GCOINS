# 01 — Business Process

## 1. Imprest Fund System (Dana Tetap)

Gramedia retail stores operate a **fixed petty cash fund** (Imprest Fund System). The fund ceiling is **configurable per store** (default: Rp 5.000.000,00).

At any point in time, the total value of all petty cash components must equal the imprest fund ceiling (adjusted by any carried-forward variance from the previous period).

## 2. Three Pockets Model (Model 3 Kantong)

The petty cash fund is distributed across three financial "pockets":

```
┌────────────────────────────────────────────────────────────────────────┐
│                   IMPREST FUND CEILING (configurable)                  │
└───────────────────────────────────┬────────────────────────────────────┘
                                    │
         ┌──────────────────────────┼──────────────────────────┐
         ▼                          ▼                          ▼
┌──────────────────┐       ┌──────────────────┐       ┌──────────────────┐
│    POCKET 1      │       │    POCKET 2      │       │    POCKET 3      │
│  Physical Cash   │       │   Outstanding    │       │  Petty Cash      │
│    (K_fisik)     │       │   Vouchers       │       │  Portion in BRI  │
│                  │       │    (K_bon)       │       │     (K_bri)      │
│                  │       │                  │       │                  │
│ Bills & coins in │       │ Sum of DISBURSED │       │ Net BRI balance  │
│ the cashier safe │       │ vouchers not yet │       │ after deducting  │
│ counted via 11   │       │ reimbursed       │       │ non-petty-cash   │
│ denominations    │       │                  │       │ fund allocations │
└──────────────────┘       └──────────────────┘       └──────────────────┘
```

### Pocket 1 — Physical Cash in Safe (K_fisik)

Actual currency (bills and coins) stored in the cashier's safe. Counted by tallying 11 standard Rupiah denominations (configurable per opname type).

```
K_fisik = Σ (count_j × nominal_j) for j = 1..11
```

### Pocket 2 — Outstanding Vouchers (K_bon)

Accumulated value of petty cash vouchers that have been disbursed (cash handed to requester) but not yet reimbursed by head office.

```
K_bon = Σ voucher.amount WHERE voucher.status = 'DISBURSED'
```

### Pocket 3 — Petty Cash Portion in BRI Bank (K_bri)

The store's BRI operational bank account is a **pooling account** containing multiple fund types. The petty cash portion is isolated by subtracting all non-petty-cash allocations, plus any unvouchered bank administrative and transfer fees (*lihat [15 — SOP Biaya Admin Bank Opname](15-sop-biaya-admin-bank-opname.md)*):

```
K_bri = (BRI_mutation_balance - (S_b2b + S_event + S_aksel + S_anonymous + Σ S_custom)) + Bank_Admin_Fee
```

Where each `S_category` is the **running balance** of that fund category, calculated from incremental BRI fund postings (INFLOW - OUTFLOW), and `Bank_Admin_Fee` is the pending unvouchered bank fee.

## 3. BRI Pooling Account — Sub-Ledger Architecture

The BRI bank account pools multiple fund types:

| Fund Category | Code | Description |
|---|---|---|
| Kas Operasional | (petty cash) | Isolated via subtraction |
| B2B Transactions | `B2B` | School/corporate book sales |
| Events & Exhibitions | `EVENT` | Mall bazaars, book fairs |
| Active Selling | `AKSEL` | Mobile selling program |
| Anonymous Funds | `ANONYMOUS` | Unidentified incoming transfers |
| Custom Allocations | `CUSTOM` | Ad-hoc items (booth rental, etc.) |

### Sub-Ledger Posting Rules

1. **INFLOW** (incoming fund): Status immediately `APPROVED`. Running balance increases.
2. **OUTFLOW** (fund withdrawal): Status immediately `APPROVED` under SAC operational control (Rule 6). Running balance decreases immediately upon creation, subject strictly to the Zero-Deficit Guard. Legacy `PENDING_SS` records remain actionable via the approval queue.
3. **Zero-Deficit Guard**: Outflow amount must not exceed the entity's current running balance.
4. **Running Balance Formula**:
   ```
   S_entity = Σ INFLOW_approved - Σ OUTFLOW_approved
   S_category = Σ S_entity for all entities in category
   ```

### Auto-Population to Cash Opname

When a cash opname session is opened:
- System automatically calculates aggregate running balances from all `APPROVED` postings
- Values are injected into the BRI reconciliation form
- Manual sync button available as fallback
- Breakdown modal shows per-entity detail

## 4. Outstanding Variance Engine & Resolution Ledger

### Mathematical Model (Anti-Oscillation)

Model rekonsiliasi G-COINS menggunakan model akuntansi presisi berbasis buku besar resolusi:

```
1. RawDiscrepancy      = Total_Actual - Target_Baseline
2. CumulativeResolved  = Σ (amount WHERE resolution.status = 'APPROVED')
3. OutstandingVariance = RawDiscrepancy + CumulativeResolved
```

Dimana:
- **`Total_Actual`**: Total nilai aktual yang dihitung (sesuai mode rekonsiliasi tipe opname).
- **`Target_Baseline`**: Plafon dana tetap (imprest fund) atau saldo harapan kasir.
- **`RawDiscrepancy`**: Selisih mentah sebelum resolusi audit disahkan.
- **`CumulativeResolved`**: Akumulasi nilai tindakan penyelesaian yang telah disetujui resmi.
- **`OutstandingVariance`**: Nilai selisih bersih yang belum terselesaikan dan menjadi dasar status audit.

### Variance Status

Status opname ditentukan secara langsung oleh `OutstandingVariance`:

| Outstanding Variance | Status | Arti Akuntansi |
|---|---|---|
| = 0 | `BALANCED` | Kas fisik dan administrasi seimbang sempurna |
| > 0 | `SURPLUS` | Kelebihan kas fisik terhadap catatan administrasi |
| < 0 | `SHORTAGE` | Kekurangan kas fisik terhadap catatan administrasi |

### Resolution Ledger Lifecycle

Jika terjadi selisih (`SURPLUS` atau `SHORTAGE`), selisih dicatat dan diselesaikan melalui entitas `variance_resolutions`:

1. **Jenis Resolusi (`kind`)**:
   - `REPLACED`: Kasir mengganti kekurangan uang tunai ke dalam brankas.
   - `WRITE_OFF`: Penghapusan selisih atas persetujuan pimpinan (toleransi selisih kasir).
   - `FOUND`: Penemuan uang atau struk bukti transaksi yang sebelumnya tertinggal/terselip.
2. **Ambang Batas Wewenang Approval Write-Off**:
   - Write-off $\le \text{Rp } 1.000.000$: Dapat disetujui oleh Store Supervisor (SS) atau Store Manager (SM).
   - Write-off $> \text{Rp } 1.000.000$: **Wajib disetujui oleh Store Manager (SM)**.
3. Setelah resolusi disetujui (`status = APPROVED`), nilai `amount_cents` langsung diakumulasikan ke `cumulative_resolved_cents`, menetralkan `OutstandingVariance`.

## 5. Five Opname Types (Fully Implemented Engine)

Sistem G-COINS mendukung 5 tipe cash count harian secara polimorfik tanpa skema database terfragmentasi:

| Tipe | Kode Enum | Dokumen | Strategi Reconciler | Komponen yang Dihitung |
|---|---|---|---|---|
| Kas Kecil (Imprest) | `KAS_KECIL` | KKCL | `ThreePocketsReconciler` | Kantong 1 (Kas Fisik) + Kantong 2 (Bon Gantung) + Kantong 3 (Net BRI) |
| Kas Besar (Turnover) | `KAS_BESAR` | KBSR | `CashFlowReconciler` | Fisik Brankas vs. (Saldo Awal + Register POS Z-Report - Setoran Bank) |
| Kas Bazar / Event | `ACTIVE_SELLING` | AKSL | `ConsignmentReconciler` | Kas Fisik Bazar vs. (Modal Awal + Penjualan Tunai - Setoran Kasir) |
| Bea Materai Toko | `MATERAI` | MTR | `StockCountReconciler` | Stok Fisik Materai (keping/lembar kondisi baik) vs. Saldo Buku Materai Toko |
| Gift Voucher Gramedia | `GIFT_VOUCHER` | GVCH | `SerialStockReconciler` | Stok Fisik Lembar Voucher Gramedia vs. Kartu Stok / Rentang Nomor Seri |

### Karakteristik Bersama Semua Tipe:
- Menggunakan siklus workflow 4 tahap yang sama: `DRAFT` → `SUBMITTED` → `CONFIRMED_PIC` → `VERIFIED_SS` → `APPROVED`.
- Pengesahan berjenjang 4 penandatangan BACO: Dibuat Oleh (`SAC`) → Pemegang Kas / PIC (`SS` ditunjuk) → Disetujui (`SS` lain, wajib berbeda orang) → Mengetahui (`SM`).
- `CountGrid` generik dengan numpad traversal, autosave 800ms, dan dynamic item grouping.
- Kunci permanen tidak dapat diubah setelah approval (`Rule 4: Immutable Snapshot`).
- Ekspor Berita Acara (BACO) Excel & PDF cetak.

---

## 6. Petty Cash Settlement Recap & Expense Categories (BP-04)

Sesuai dokumen operasional fisik toko **Gramedia World Karawang (`GAM435`)**, siklus pengeluaran dan rekapitulasi kas kecil dimodelkan dalam bentuk **Matriks Akuntansi Berkolom (Columnar Accounting Matrix)**:

### 1. Struktur Kategori Pos Beban Kas Kecil
- **Kategori Global Nasional (`store_id = NULL`)**: Berlaku di seluruh unit toko Gramedia di Indonesia. Dikelola oleh `SYSTEM_ADMIN`. Terdapat 10 kategori standar:
  1. `BDL`: Beban Dinas Luar
  2. `BBM_MOBIL`: Bahan Bakar Mobil Operasional
  3. `BBM_MOTOR`: Bahan Bakar Sepeda Motor Ekspedisi Toko
  4. `KERTAS_FORMULIR`: Kertas Struk Kasir, Continuous Form, ATK Kantor
  5. `BIAYA_PEMASARAN`: Promosi & Marketing Toko
  6. `IKLAN`: Biaya Iklan & Publikasi Lokal
  7. `ONGKIR`: Ekspedisi & Jasa Pengiriman Barang
  8. `EMBALLAGE`: Perlengkapan Packing (Lakban, Bubble Wrap, Kardus)
  9. `KEP_RT`: Keperluan Rumah Tangga Toko (Sanitasi, Konsumsi, Pantry)
  10. `LAINNYA`: Pengeluaran Kas Kecil Lainnya
- **Kategori Khusus Toko (`store_id = store_id`)**: Setiap toko dapat menambahkan pos beban spesifik lokal (misal: Retribusi Sampah Mall, Parkir Langganan) yang dikelola oleh SAC/SM toko terkait.

### 2. Alur Pengajuan Bon Kas Kecil & Validasi Foto Bukti
1. Pemohon (SOA/SAC/SS) mengisi nominal pengeluaran, keperluan, kategori pos beban, dan **wajib melampirkan foto kuitansi/struk fisik** jika langsung diajukan (`is_submit = true`).
2. Validasi FormRequest menolak pengajuan tanpa foto kuitansi dengan pesan HTTP 422 (*Foto kuitansi/bukti wajib dilampirkan sebelum pengajuan*).
3. Pembuatan draft (`is_submit = false`) diizinkan tanpa foto struk.

### 3. Alur Rekapitulasi Kas Kecil 2-Tahap (Settlement Recap KKCL)
1. Seluruh bon berstatus `DISBURSED` yang belum masuk rekap (`settlement_id = NULL`) dikelompokkan pada menu **Penyelesaian Bon**.
2. **Tahap 1 — Pembuatan & Pengiriman Rekap ke Pusat (`SUBMITTED` / Menunggu Cair Pusat)**:
   - Kasir (SAC) memilih bon yang akan direkapitulasi secara massal (*batch settle*).
   - Sistem secara atomik:
     - Membuat entitas `PettyCashSettlement` baru dengan status `SUBMITTED` (*Menunggu Cair Pusat*).
     - Menerbitkan nomor dokumen invoice unik format Gramedia: `{SEQ}/KKCL/{STORE_CODE}/{ROMAN_MONTH}/{YEAR}` (contoh: `026/KKCL/GAM435/X/2026`).
     - Mengaitkan foreign key `settlement_id` pada seluruh bon terpilih (terkunci dari rekap ganda, pembatalan bon, maupun reklasifikasi kategori), **namun mempertahankan status bon di `DISBURSED`** agar nilainya tetap terhitung pada Kantong 2 ($K_{\text{bon}}$) Cash Opname selama dana pengganti dari pusat belum cair ke rekening BRI.
     - Menghitung total pengeluaran dalam satuan integer sen (`total_amount_cents`) dan merekam log audit (`CREATE_SETTLEMENT_RECAP` & `BIND_VOUCHER_TO_RECAP`).
   - Dokumen KKCL sudah langsung bisa dicetak atau diekspor ke Excel untuk dikirim ke Finance Pusat.
3. **Tahap 2 — Konfirmasi Dana Cair dari Pusat (`SETTLED` / Dana Cair)**:
   - Ketika transfer penggantian (*reimbursement / dropping kas*) dari pusat benar-benar masuk ke mutasi rekening BRI toko, SAC menekan tombol **"Konfirmasi Dana Cair"** pada halaman Detail atau Riwayat Rekap (mengisi tanggal dana masuk dan catatan mutasi opsional).
   - Sistem secara atomik mengubah status rekap & seluruh bon terikat ke `SETTLED` (`reimbursed_at`, `reimbursed_by_id`, `settled_at`), mengeluarkan nilainya dari $K_{\text{bon}}$ tepat bersamaan dengan naiknya $K_{\text{bri}}$, menyinkronkan sesi Cash Opname `DRAFT` aktif jika ada, dan mencatat log audit (`CONFIRM_SETTLEMENT_REIMBURSEMENT` & `SETTLE_VOUCHER`).

### 4. Format Output Ganda Dokumen Rekapitulasi (KKCL)
- **Cetak Langsung Fisik Web (`@media print` A4 Landscape)**:
  - Tata letak dokumen 1:1 mereplikasi lembar fisik Gramedia Karawang: kop surat toko, nomor invoice, tanggal pengeluaran, nomor bon, keterangan, kolom pivot horizontal pos beban akuntansi, total per baris bon, total per pos beban (vertikal), grand total pengeluaran, serta kotak tanda tangan Penyusun (SAC) dan Mengetahui (Store Manager).
- **Ekspor Excel (.xlsx)**:
  - File spreadsheet berkolom matriks akuntansi dengan styling border, format mata uang `#,##0`, formula penjumlahan `=SUM()`, dan layout siap cetak landscape.

### 5. Alur Pembatalan Rekapitulasi Kas Kecil (Undo / Rollback Settlement)
1. Jika kasir (SAC) atau Store Manager (SM) mendapati kesalahan dalam pengelompokan kas kecil (baik saat masih berstatus `SUBMITTED` / *Menunggu Cair Pusat* maupun setelah `SETTLED` / *Dana Cair*):
   - SAC atau SM dapat menekan tombol **"Batalkan Rekap"** dari halaman Detail Rekap atau Riwayat Rekap (`/vouchers/settlements`).
   - Pengguna wajib memasukkan alasan pembatalan tertulis (minimal 5 karakter).
2. Sistem secara atomik (`DB::transaction`):
   - Memastikan seluruh bon terikat berada pada status `DISBURSED`.
   - Mengosongkan kaitan `settlement_id = NULL` dan `settled_at = NULL`.
   - Mencatat log audit `UNSETTLE_VOUCHER` pada masing-masing bon dan `CANCEL_SETTLEMENT_RECAP` pada dokumen rekapitulasi.
   - Menghapus entitas `PettyCashSettlement` dan menyinkronkan ulang sesi Cash Opname `DRAFT` aktif jika ada.
3. Dampak rekonsiliasi kas:
   - Seluruh bon otomatis kembali muncul di menu **Penyelesaian Bon** (`/vouchers/settlement`) untuk dapat direkapitulasi ulang atau direklasifikasi pos bebannya.
   - Jika rekap yang dibatalkan berstatus `SETTLED`, seluruh bon tersebut seketika **kembali terhitung pada Kantong 2 ($K_{\text{bon}}$)** pada sesi Cash Opname Kas Kecil toko; jika berstatus `SUBMITTED`, total $K_{\text{bon}}$ tidak berubah (hanya melepas ikatan rekap).


