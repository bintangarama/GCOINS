# G-COINS Design System (Genesis)

> Sumber acuan visual utama G-COINS, diadaptasi dari **Genesis** (`docs/genesis-DESIGN.md`) untuk aplikasi operasional kas toko **Gramedia Cash Opname Internal System (G-COINS)** pada Desktop & Mobile (Light & Dark Mode).

## Overview

Antarmuka operasional presisi yang tenang, tegas, dan modern — tipografi display tegas (`General Sans`), teks UI bersih (`DM Sans`), angka finansial tabular (`JetBrains Mono`), ruang bernapas yang rapi, dan permukaan kartu *gallery-frame* datar berbasis border 1px tanpa shadow statis. Kepadatan informasi keuangan tinggi tetap mudah dipindai tanpa terasa kaku atau penuh dekorasi.

## Colors

### Light Mode (Genesis Clean)
- **Primary** (`#6366F1`): CTA utama, active states, links, focus rings, interactive highlights — indigo
- **Primary Hover** (`#4F46E5`): Indigo lebih gelap untuk state hover elemen primer
- **Background** (`#FAFAFA`): Kanvas halaman — light warm gray netral
- **Surface / Card / Sidebar** (`#FFFFFF`): Kartu, panel, modal, input, sidebar, dan topbar backdrop
- **Text Primary** (`#0A0A0A`): Heading, teks utama, label primer — near-black (bukan `#000000`)
- **Text Secondary** (`#6B6B6B`): Deskripsi, metadata, label sekunder, header tabel
- **Neutral / Muted** (`#9C9C9C`): Placeholder, timestamp, disabled states
- **Border** (`#E8E8EC`): Border kartu, divider, input, dan sidebar — tipis & resesif
- **Sidebar Active Surface** (`#EEF2FF` / `rgba(99, 102, 241, 0.10)`): Latar lembut item navigasi aktif dengan teks `#4F46E5` & aksen bar vertikal tipis `#6366F1`

### Dark Mode (Genesis Deep Midnight)
- **Background & Sidebar** (`#0E1220`): Kanvas halaman dan sidebar menyatu — deep midnight navy
- **Surface / Card** (`#171C2E`): Kartu, panel, tabel, input
- **Popover / Modal** (`#1B2136`): Dropdown, dialog, sheet
- **Text Primary** (`#F4F5F8`): Heading & teks utama — off-white (bukan `#FFFFFF`)
- **Text Secondary** (`#94A3B8`): Deskripsi, metadata, header tabel
- **Border** (`#262D42`): Border halus pemisah kartu & tabel
- **Primary** (`#6366F1`) / **Primary Hover** (`#818CF8`): CTA & aksen interaktif kontras tinggi
- **Sidebar Active Surface** (`#1A2138` / `rgba(99, 102, 241, 0.16)`): Item navigasi aktif dengan teks `#A5B4FC`

### Semantic Status Colors
- **Success** (`#10B981` Light / `#34D399` Dark): Disetujui, seimbang (`BALANCED`), dana cair
- **Warning** (`#F59E0B` Light / `#FBBF24` Dark): Menunggu persetujuan, siap dicairkan, peringatan
- **Error / Destructive** (`#EF4444` Light / `#F87171` Dark): Aksi destruktif, validasi error, ditolak, selisih kurang (`SHORTAGE`)
- **Surplus** (`#0284C7` Light / `#38BDF8` Dark): Selisih lebih kas (`SURPLUS`) pada Cash Opname G-COINS

## Typography

- **Display Font (`--font-display`)**: **General Sans** (500, 600 — self-hosted di `resources/fonts/`, fallback `DM Sans`)
- **Body Font (`--font-sans`)**: **DM Sans** (400, 500, 600 — via Vite Google Fonts)
- **Code & Numeric Font (`--font-mono`, `.num`)**: **JetBrains Mono** (400, 500, 600 — via Vite Google Fonts)

Aturan tipografi:
- Skala bobot global dikalibrasi halus (maksimal `600`, tanpa `700`/`800` yang terlalu tebal): **Body `400`**, **Label / Kontrol UI / Header Tabel / Badge `500`**, dan **Heading (`h1`–`h3`), Judul Dialog/Banner, Angka KPI & Penekanan (`strong`/`b`) `600`**.
- Heading (`h1`, `h2`, `h3`, judul kartu, judul dialog) menggunakan **General Sans** bobot `600` dengan tracking `-0.02em`.
- Teks body, label form, menu, dan tabel menggunakan **DM Sans** bobot `400` dan `500`.
- Seluruh nominal rupiah, NIK, nomor bon, dan angka opname menggunakan `.num` (`JetBrains Mono`, `tabular-nums slashed-zero`) agar selalu lurus vertikal.

## Elevation

- **Zero static shadow**: Kartu, tombol, tabel, dan input berdiri datar dengan border `1px` (`border-border`), tanpa `shadow-xs` atau `shadow-md` saat diam.
- **Hover lift**:
  - Tombol bergeser naik `1px` saat hover (`hover:-translate-y-[1px]`); tombol Primary mendapat glow indigo halus (`0 4px 12px rgba(99, 102, 241, 0.35)`).
  - Kartu interaktif (`.card-interactive`, mis. kartu KPI yang bisa diklik) bergeser naik `2px` dengan shadow hover (`0 8px 30px rgba(0, 0, 0, 0.08)` di Light / `0 8px 30px rgba(0, 0, 0, 0.35)` di Dark), transisi `200ms`.
- **Overlay & Topbar**: Topbar (`56px`) dan `MobileBottomNav` memakai `backdrop-blur-md` + border `1px` tanpa shadow. Dropdown, select menu, dan modal memakai `shadow-lg`.
- **Focus state**: Border indigo `#6366F1` + ring lembut `3px` (`rgba(99, 102, 241, 0.15)`).

## Components

- **Buttons**: Radius `6px` (`rounded-md`), bobot medium. Ukuran: `sm` (`32px`), `default` (`38px`), `lg` (`44px`).
  - *Primary*: Indigo fill `#6366F1`, teks putih, hover `#4F46E5` + tinted glow.
  - *Secondary / Outline*: Latar transparan + border `1px`.
  - *Ghost*: Tanpa border/latar, hover halus.
  - *Destructive*: Outlined merah (teks merah + border merah, latar tint lembut saat hover).
- **Cards**: Permukaan `bg-card`, border `1px`, radius `12px` (`rounded-xl`), tanpa shadow statis.
- **Inputs & Selects**: Permukaan solid `bg-card`, border `1px`, radius `6px`, padding nyaman (`px-3.5 py-2`), fokus border indigo + ring `3px`.
- **Badges & Status Chips**:
  - Inline tag / kode kecil: radius `4px` (`rounded-xs`).
  - Status chip (`StatusBadge`): **borderless soft tint + titik indikator `6px`** (`rounded-full`, `text-[11px] font-medium`) tanpa ikon Lucide berulang di setiap baris tabel.
  - Filter chip (`QuickFilterTabs`): bentuk pill (`rounded-full`) dengan warna muted saat diam dan Indigo saat aktif.
- **Notice Banners (`NoticeBanner`)**: Permukaan netral `bg-card border border-border` dengan **1 garis aksen kiri `3px`** (`border-l-[3px]`) berwarna semantik, ikon polos tanpa kotak warna berlapis, dan teks `#0A0A0A` / `#6B6B6B`.
- **Tables (`DataTable`)**: Header uppercase `11px` tracking lebar di atas latar `bg-muted/40`, garis pembatas `1px`, zebra striping lembut, tanpa shadow statis. Hanya kode/nomor dokumen atau nominal uang yang memakai `font-mono` (jangan mem-monospace kalimat bahasa Indonesia).

## Spacing & Border Radius

- **Base grid**: `4px` (skala 4, 8, 12, 16, 20, 24, 32, 40, 48, 64px).
- **Border Radius**:
  - `4px` (`rounded-xs`): Inline tags, kode singkat
  - `6px` (`rounded-md`): Tombol, input, select, textarea
  - `8px` (`rounded-lg`): Dropdown menu, popover, sub-panel
  - `12px` (`rounded-xl`): Card, tabel container, dialog/modal
  - `9999px` (`rounded-full`): Avatar, status badge pill, filter chip, dot indikator

## Do's and Don'ts

- **Do** gunakan Indigo (`#6366F1`) **hanya** untuk elemen interaktif (tombol, link, active state, focus ring) — jangan untuk ikon/teks dekoratif statis.
- **Do** jaga grid kelipatan `4px` dan konsistensi radius (`12px` card vs `6px` tombol/input vs `9999px` status pill).
- **Do** uji kontras di Light Mode dan Dark Mode setiap kali mengubah warna teks, badge, atau sidebar.
- **Do** pertahankan *focus-visible* ring yang jelas untuk navigasi keyboard kasir (numpad/Tab) dan *tap target* minimal `44px` di mobile.
- **Don't** gunakan hitam murni (`#000000`) atau putih murni (`#FFFFFF`) untuk teks utama — gunakan token `--foreground`.
- **Don't** menambahkan shadow pada elemen statis (`Card`, `Button`, `Input`, `DataTable`, `MobileBottomNav`).
- **Don't** memasang lebih dari satu tombol Primary (*filled indigo*) dalam satu area aksi (selaras Rule 16 *Single-CTA*).
- **Don't** menambahkan gradien dekoratif, *glow orb* (`blur-3xl`), atau ilustrasi hiasan di halaman operasional.
- **Don't** membuat banner *pastel-on-pastel* (latar pastel + kotak ikon pastel + badge pastel + teks berwarna senada) — selalu gunakan `<NoticeBanner />` di atas permukaan `bg-card`.
- **Don't** memasang kotak info biru "ceramah" permanen yang menjelaskan aturan umum ketika tidak ada kondisi kontekstual yang memicunya (contoh: catatan anti self-approval hanya tampil saat memang ada bon milik sendiri di antrean).

## Pengecualian Non-Kompromi G-COINS

Aturan operasional berikut tetap mengikat dan mengalahkan contoh generik *marketing/SaaS*:
1. **Rule 16 (UX Writing & Operasional Indonesia)**: Gunakan bahasa operasional toko (*"Bon Kas Kecil"*, *"Ekspor Excel"*), dilarang menampilkan ENUM mentah, rumus internal, atau label kurung redundan.
2. **Rule 18 (Shell & Mobile Navigation)**:
   - Sidebar desktop tetap ringkas (`GC` + `G-COINS` saja, tanpa kartu profil/upgrade di bawah) dan topbar kanan hanya berisi lonceng notifikasi + menu profil (`modal={false}`).
   - Mobile (`< lg`) menggunakan 1 sistem navigasi: `MobileBottomNav` + Bottom Sheet `"Menu"` (tanpa hamburger ganda), serta `ResponsiveFilterBar`.
   - `navBadges` hanya pada antrean yang membutuhkan aksi segera.
   - `overflow-x: clip` + `scrollbar-gutter: stable` wajib dipertahankan.
3. **Tabel & Akuntansi**: Checkbox multi-select tetap kotak standar `shadcn/ui`, tooltip menggunakan Radix `<Tooltip>`, dan `@media print` A4 pada Berita Acara Opname & Rekap KKCL tidak boleh terganggu.
