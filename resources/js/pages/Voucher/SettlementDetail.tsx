import React, { useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import {
    Printer,
    FileSpreadsheet,
    ArrowLeft,
    CheckCircle2,
    Calendar,
    Layers,
    RotateCcw,
    Clock,
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { formatMoney } from '@/lib/money';
import { PettyCashSettlement, PettyCashVoucher } from '@/types/voucher';
import { PageProps, User } from '@/types/auth';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge, getSettlementStatusKey } from '@/components/shared/StatusBadge';
import { WorkflowStepper } from '@/components/shared/WorkflowStepper';
import { CancelSettlementDialog } from '@/components/voucher/CancelSettlementDialog';
import { ConfirmReimbursementDialog } from '@/components/voucher/ConfirmReimbursementDialog';
import { resolveRememberedListUrl } from '@/lib/list-url-memory';

interface SettlementDetailProps {
    settlement: PettyCashSettlement;
    categories: { code: string; name: string }[];
    storeManager?: User | null;
    canConfirmReimbursement?: boolean;
}

export default function SettlementDetailPage({
    settlement,
    categories,
    storeManager,
    canConfirmReimbursement = false,
}: SettlementDetailProps) {
    const { auth } = usePage<PageProps>().props;
    const canCancel = ['SAC', 'SM', 'SYSTEM_ADMIN'].includes(auth.user?.role || '');
    const [showCancelDialog, setShowCancelDialog] = useState(false);
    const [showConfirmDialog, setShowConfirmDialog] = useState(false);
    const isPendingReimbursement = settlement.status === 'SUBMITTED';

    const handlePrint = () => {
        window.print();
    };

    const store = settlement.store;
    const storeName = store?.name || 'Gramedia World Karawang';
    const storeAddress = store?.address || 'Kavling Komersial blok V, Jl. Galuh Mas Raya';
    const rawStoreCode = store?.code || 'GAM435';
    const storeCode =
        rawStoreCode.startsWith('10') && rawStoreCode.length === 5
            ? `GAM${rawStoreCode.slice(2)}`
            : rawStoreCode;
    const vouchers: PettyCashVoucher[] = settlement.vouchers || [];

    // Calculate sum per category column
    const categoryTotals: Record<string, number> = {};
    categories.forEach((cat) => {
        categoryTotals[cat.code] = vouchers
            .filter((v) => v.category === cat.code)
            .reduce((sum, v) => sum + v.amount_cents, 0);
    });

    const formatNumberOnly = (cents: number) => {
        if (!cents) return '';
        return (cents / 100).toLocaleString('id-ID');
    };

    const formatDateShort = (dateStr?: string | null) => {
        if (!dateStr) return '-';
        const d = new Date(dateStr);
        const day = String(d.getDate()).padStart(2, '0');
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
        const month = months[d.getMonth()];
        const year = String(d.getFullYear()).slice(-2);
        return `${day}-${month}-${year}`;
    };

    const formatDateLong = (dateStr?: string | null) => {
        if (!dateStr) return '';
        const d = new Date(dateStr);
        return d.toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'long',
            year: 'numeric',
        });
    };

    // Extract city name from store name or default
    let cityName = 'Karawang';
    const cityMatch = storeName.match(/(Jakarta|Bandung|Surabaya|Semarang|Yogyakarta|Karawang|Bekasi|Bogor|Depok|Tangerang|Palembang|Medan|Denpasar|Makassar)/i);
    if (cityMatch) {
        cityName = cityMatch[1];
    }

    const sacName = settlement.settled_by?.name || 'AULIA NUR ENDAYANI';
    const smName = storeManager?.name || 'ENY SUSANTI';

    return (
        <AppLayout title={`Rekap Kas Kecil - ${settlement.settlement_number}`}>
            <Head title={`Rekap Kas Kecil - ${settlement.settlement_number}`} />

            <div className="flex flex-col gap-5">
                {/* Standardized PageHeader (Hidden on print) */}
                <PageHeader
                    title="Rekap Pengeluaran Kas Kecil"
                    description={settlement.settlement_number}
                    backHref="/vouchers/settlements"
                    backLabel="Kembali ke Riwayat Rekap"
                    badge={<StatusBadge status={getSettlementStatusKey(settlement.status)} />}
                    className="print:hidden mb-0"
                >
                    {canCancel && (
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setShowCancelDialog(true)}
                            className="h-9 gap-2 text-destructive hover:text-destructive hover:bg-destructive/10 border-destructive/30 shadow-xs"
                        >
                            <RotateCcw className="size-4" />
                            Batalkan Rekap
                        </Button>
                    )}

                    <Button
                        variant="outline"
                        size="sm"
                        asChild
                        className="h-9 gap-2 text-emerald-700 dark:text-emerald-400 hover:text-emerald-800 border-emerald-200 dark:border-emerald-800"
                    >
                        <a
                            href={`/vouchers/settlements/${settlement.id}/export-excel`}
                            download
                        >
                            <FileSpreadsheet className="size-4" />
                            Ekspor Excel
                        </a>
                    </Button>

                    <Button
                        size="sm"
                        onClick={handlePrint}
                        className="h-9 gap-2 shadow-xs"
                    >
                        <Printer className="size-4" />
                        Cetak Dokumen
                    </Button>
                </PageHeader>

                {/* Guided Workflow Stepper for 2-Stage KKCL Settlement */}
                <WorkflowStepper
                    className="print:hidden"
                    title="Tahapan Rekap Kas Kecil"
                    steps={[
                        { key: 'CREATED', label: 'Rekap Dibuat', shortLabel: 'Dibuat' },
                        { key: 'SUBMITTED', label: 'Menunggu Cair Pusat', shortLabel: 'Proses Pusat' },
                        { key: 'SETTLED', label: 'Dana Cair & Selesai', shortLabel: 'Cair' },
                    ]}
                    currentStepIndex={isPendingReimbursement ? 1 : 2}
                />

                {/* Mobile Summary View (< md, hidden on print) so phone users can inspect without panning 950px matrix */}
                <Card className="md:hidden print:hidden p-4 flex flex-col gap-3">
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-border">
                        <div>
                            <p className="text-xs text-muted-foreground">Total Pengeluaran Rekap</p>
                            <p className="text-lg font-bold num text-primary">
                                {formatMoney(settlement.total_amount_cents)}
                            </p>
                        </div>
                        <Badge variant="secondary" className="num text-xs">
                            {vouchers.length} Bon
                        </Badge>
                    </div>
                    <div className="divide-y divide-border max-h-72 overflow-y-auto">
                        {vouchers.map((v) => (
                            <div key={v.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                                <div className="min-w-0">
                                    <p className="font-mono font-semibold text-foreground">{v.voucher_number}</p>
                                    <p className="text-muted-foreground line-clamp-2 mt-0.5">{v.purpose}</p>
                                </div>
                                <span className="num font-bold text-foreground shrink-0">
                                    {formatMoney(v.amount_cents)}
                                </span>
                            </div>
                        ))}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                        Geser matriks akuntansi di bawah secara horizontal untuk melihat rincian kolom kategori atau cetak dalam format A4 Landscape.
                    </p>
                </Card>

                {/* Status Info Banner (Hidden on print) */}
                {isPendingReimbursement ? (
                    <div className="rounded-lg border border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
                        <div className="flex items-start gap-2.5">
                            <Clock className="size-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                            <div>
                                <p className="font-semibold">Menunggu Pencairan Dana Pengganti dari Kantor Pusat</p>
                                <p className="text-amber-800/90 dark:text-amber-300/90 mt-0.5">
                                    Dokumen rekap sudah siap dicetak / diekspor ke Excel untuk dikirim ke pusat. Selama dana belum masuk ke rekening BRI toko, nilai bon dalam rekap ini tetap dihitung dalam bon gantung pada Cash Opname agar saldo tetap seimbang.
                                </p>
                            </div>
                        </div>
                        {canConfirmReimbursement && (
                            <Button
                                size="sm"
                                onClick={() => setShowConfirmDialog(true)}
                                className="shrink-0 gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-8"
                            >
                                <CheckCircle2 className="size-3.5" />
                                Konfirmasi Dana Cair
                            </Button>
                        )}
                    </div>
                ) : (
                    settlement.reimbursed_at && (
                        <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 text-xs text-emerald-900 dark:text-emerald-200 flex items-start gap-2.5 print:hidden">
                            <CheckCircle2 className="size-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                            <div>
                                <p className="font-semibold">
                                    Dana Pengganti Sudah Cair pada {formatDateLong(settlement.reimbursed_at)}
                                    {settlement.reimbursed_by?.name ? ` (dikonfirmasi oleh ${settlement.reimbursed_by.name})` : ''}
                                </p>
                                {settlement.reimbursement_notes && (
                                    <p className="text-emerald-800/90 dark:text-emerald-300/90 mt-0.5">
                                        Catatan: {settlement.reimbursement_notes}
                                    </p>
                                )}
                            </div>
                        </div>
                    )
                )}

                {/* Document Sheet (Styled for Screen & Crisp A4 Landscape Print) */}
                <Card className="border shadow-md bg-white text-slate-900 p-6 md:p-8 print:p-0 print:border-none print:shadow-none overflow-x-auto">
                    <div className="min-w-[950px] space-y-4 text-xs font-sans">
                        {/* Store Letterhead */}
                        <div className="flex justify-between items-start border-b pb-3 border-slate-200">
                            <div>
                                <h1 className="text-base font-bold text-slate-900 tracking-tight uppercase">
                                    {storeName}
                                </h1>
                                <p className="text-[11px] text-slate-600">
                                    {storeAddress}
                                </p>
                                <p className="text-[11px] text-slate-500 font-mono">
                                    Kode Toko: {storeCode}
                                </p>
                            </div>
                            <div className="text-right">
                                <span
                                    className={`inline-block px-2.5 py-1 font-sans text-[11px] font-bold rounded border ${
                                        isPendingReimbursement
                                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                                            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    }`}
                                >
                                    {isPendingReimbursement ? 'Menunggu Cair Pusat' : 'Dana Cair (Selesai)'}
                                </span>
                            </div>
                        </div>

                        {/* Title and Invoice Number Bar */}
                        <div className="flex justify-between items-baseline pt-2">
                            <div>
                                <h2 className="text-sm font-bold text-slate-900 capitalize">
                                    Rekap pengeluaran kas kecil
                                </h2>
                            </div>
                            <div>
                                <span className="font-mono font-bold text-xs text-slate-900">
                                    No. inv : {settlement.settlement_number}
                                </span>
                            </div>
                        </div>

                        {/* Columnar Matrix Table */}
                        <div className="overflow-x-auto border border-slate-300 rounded-sm">
                            <table className="w-full text-left border-collapse text-[10.5px]">
                                <thead>
                                    <tr className="bg-slate-100 border-b border-slate-300 divide-x divide-slate-300 font-bold text-slate-800">
                                        <th className="py-2 px-2 text-center w-20 whitespace-nowrap">Tanggal</th>
                                        <th className="py-2 px-2 text-left w-36 whitespace-nowrap">Employee Id</th>
                                        {categories.map((cat) => (
                                            <th
                                                key={cat.code}
                                                className="py-2 px-2 text-right min-w-[70px] whitespace-normal leading-tight font-semibold"
                                                title={cat.name}
                                            >
                                                {cat.name}
                                            </th>
                                        ))}
                                        <th className="py-2 px-2.5 text-left min-w-[200px]">Keterangan</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-200">
                                    {vouchers.length === 0 ? (
                                        <tr>
                                            <td
                                                colSpan={3 + categories.length}
                                                className="text-center py-6 text-slate-400 italic"
                                            >
                                                Tidak ada transaksi dalam rekap ini.
                                            </td>
                                        </tr>
                                    ) : (
                                        vouchers.map((voucher) => {
                                            const approver = voucher.approved_by ?? voucher.requester;
                                            const firstName = approver?.name?.trim().split(/\s+/)[0] || '';
                                            const employeeIdStr = approver
                                                ? `${firstName}${approver.nik ? ` ${approver.nik}` : ''}`
                                                : '-';
                                            const employeeIdFullTitle = approver
                                                ? `${approver.name}${approver.nik ? ` ${approver.nik}` : ''}`
                                                : '-';

                                            return (
                                                <tr
                                                    key={voucher.id}
                                                    className="divide-x divide-slate-200 hover:bg-slate-50/60 print:hover:bg-transparent"
                                                >
                                                    <td className="py-1 px-2 text-center text-slate-600 font-mono whitespace-nowrap">
                                                        {formatDateShort(voucher.receipt_date || voucher.disbursed_at || voucher.created_at)}
                                                    </td>
                                                    <td className="py-1 px-2 text-slate-800 whitespace-nowrap max-w-[150px] truncate" title={employeeIdFullTitle}>
                                                        {employeeIdStr}
                                                    </td>
                                                    {categories.map((cat) => {
                                                        const isMatch = voucher.category === cat.code;
                                                        return (
                                                            <td
                                                                key={cat.code}
                                                                className="py-1 px-2 text-right font-mono font-medium text-slate-800 whitespace-nowrap"
                                                            >
                                                                {isMatch ? formatNumberOnly(voucher.amount_cents) : ''}
                                                            </td>
                                                        );
                                                    })}
                                                    <td className="py-1 px-2.5 text-slate-700 leading-snug">
                                                        {voucher.purpose}
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}

                                    {/* Bottom TOTAL row */}
                                    <tr className="bg-slate-100 border-t-2 border-slate-300 divide-x divide-slate-300 font-bold text-slate-900">
                                        <td colSpan={2} className="py-2 px-3 text-center uppercase tracking-wider text-xs">
                                            TOTAL
                                        </td>
                                        {categories.map((cat) => {
                                            const total = categoryTotals[cat.code] || 0;
                                            return (
                                                <td
                                                    key={cat.code}
                                                    className="py-2 px-2 text-right font-mono text-[11px] whitespace-nowrap"
                                                >
                                                    {total > 0 ? formatNumberOnly(total) : ''}
                                                </td>
                                            );
                                        })}
                                        <td className="py-2 px-2.5 text-right font-mono font-extrabold text-xs text-indigo-800 whitespace-nowrap">
                                            {formatMoney(settlement.total_amount_cents)}
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>

                        {/* Signatures & Footer block */}
                        <div className="pt-6 grid grid-cols-2 max-w-lg text-slate-800 text-[11px]">
                            {/* Date Line */}
                            <div className="col-span-2 pb-2">
                                <span>
                                    {cityName}, {formatDateLong(settlement.created_at)}
                                </span>
                            </div>

                            {/* SAC / Penyusun Signature */}
                            <div className="space-y-16">
                                <div>
                                    <span className="font-medium">Penyusun</span>
                                </div>
                                <div>
                                    <div className="font-bold underline uppercase tracking-tight text-slate-900">
                                        {sacName}
                                    </div>
                                    <div className="text-[10px] text-slate-600 font-medium">
                                        Store Administrative Clerk
                                    </div>
                                </div>
                            </div>

                            {/* SM / Mengetahui Signature */}
                            <div className="space-y-16">
                                <div>
                                    <span className="font-medium">Mengetahui</span>
                                </div>
                                <div>
                                    <div className="font-bold underline uppercase tracking-tight text-slate-900">
                                        {smName}
                                    </div>
                                    <div className="text-[10px] text-slate-600 font-medium">
                                        Store Manager
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </Card>
            </div>

            <CancelSettlementDialog
                open={showCancelDialog}
                onOpenChange={setShowCancelDialog}
                settlement={{
                    id: settlement.id,
                    settlement_number: settlement.settlement_number,
                    total_amount_cents: settlement.total_amount_cents,
                    status: settlement.status,
                    voucher_count: vouchers.length,
                }}
            />

            <ConfirmReimbursementDialog
                open={showConfirmDialog}
                onOpenChange={setShowConfirmDialog}
                settlement={{
                    id: settlement.id,
                    settlement_number: settlement.settlement_number,
                    total_amount_cents: settlement.total_amount_cents,
                    voucher_count: vouchers.length,
                }}
            />

            {/* Custom Print Styling */}
            <style>{`
                @media print {
                    @page {
                        size: A4 landscape;
                        margin: 10mm;
                    }
                    body {
                        background: white !important;
                        color: black !important;
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }
                    header, aside, nav, button, .print\\:hidden {
                        display: none !important;
                    }
                    .shadow-sm, .shadow-md, .shadow-xs {
                        box-shadow: none !important;
                    }
                    table {
                        font-size: 9.5px !important;
                    }
                    th, td {
                        border-color: #cbd5e1 !important;
                    }
                }
            `}</style>
        </AppLayout>
    );
}
