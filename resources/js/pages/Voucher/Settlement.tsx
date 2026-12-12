import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    CheckCircle2,
    DollarSign,
    Layers,
    Receipt,
    Eye,
    FileSpreadsheet,
    History,
    ArrowRight,
    Pencil,
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Card } from '@/components/ui/card';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge, getCategoryLabel } from '@/components/shared/StatusBadge';
import {
    DataTable,
    DataTableHead,
    DataTableHeaderCell,
    DataTableBody,
    DataTableRow,
    DataTableCell,
    DataTableEmpty,
    DataTableMobileList,
    DataTableMobileCard,
    DataTableBulkBar,
} from '@/components/shared/DataTable';
import { formatMoney } from '@/lib/money';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { ReclassifyCategoryDialog } from '@/components/shared/ReclassifyCategoryDialog';
import { PageProps } from '@/types/auth';
import { PettyCashCategoryItem, PettyCashVoucher } from '@/types/voucher';

interface SettlementProps {
    vouchers: PettyCashVoucher[];
    categories?: (string | PettyCashCategoryItem)[];
}

export default function VoucherSettlementPage({ vouchers, categories = [] }: SettlementProps) {
    const { auth, flash } = usePage<PageProps & { flash: { settlement_id?: string; settlement_number?: string } }>().props;
    const canReclassify = auth.user?.role === 'SAC';
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [reclassifyTarget, setReclassifyTarget] = useState<PettyCashVoucher | null>(null);

    const toggleSelectAll = () => {
        if (selectedIds.length === vouchers.length) {
            setSelectedIds([]);
        } else {
            setSelectedIds(vouchers.map((v) => v.id));
        }
    };

    const toggleSelect = (id: string) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
        );
    };

    const selectedTotalCents = vouchers
        .filter((v) => selectedIds.includes(v.id))
        .reduce((sum, v) => sum + v.amount_cents, 0);

    const [showSettleConfirm, setShowSettleConfirm] = useState(false);

    const handleBatchSettle = () => {
        if (selectedIds.length === 0) return;
        setShowSettleConfirm(true);
    };

    const confirmBatchSettle = () => {
        setIsSubmitting(true);
        router.post(
            '/vouchers/batch-settle',
            { voucher_ids: selectedIds },
            {
                onSuccess: () => {
                    setSelectedIds([]);
                    setShowSettleConfirm(false);
                },
                onFinish: () => setIsSubmitting(false),
            }
        );
    };

    return (
        <AppLayout title="Penyelesaian Bon Kas Kecil">
            <Head title="Penyelesaian Bon Kas Kecil" />

            <div className={selectedIds.length > 0 ? 'flex flex-col gap-5 pb-24' : 'flex flex-col gap-5'}>
                <PageHeader
                    title="Penyelesaian Bon Kas Kecil"
                    icon={Layers}
                    description="Pilih bon cair untuk dibuatkan rekap KKCL"
                >
                    <div className="flex flex-wrap items-center gap-2">
                        <Button asChild variant="outline" size="sm" className="gap-2 h-9 shadow-xs">
                            <Link href="/vouchers/settlements">
                                <History className="size-4" />
                                Riwayat Rekap
                            </Link>
                        </Button>
                        <Button
                            size="sm"
                            disabled={selectedIds.length === 0 || isSubmitting}
                            onClick={handleBatchSettle}
                            className="gap-2 h-9 shadow-xs"
                        >
                            <CheckCircle2 className="size-4" />
                            Rekap Terpilih ({selectedIds.length})
                        </Button>
                    </div>
                </PageHeader>

                {/* Banner when a new settlement was just created */}
                {flash?.settlement_id && (
                    <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-4 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                        <div className="flex items-center gap-3">
                            <div className="size-9 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                                <CheckCircle2 className="size-5" />
                            </div>
                            <div>
                                <h4 className="text-sm font-semibold text-emerald-900 dark:text-emerald-100">
                                    Rekap Pengeluaran Kas Kecil Berhasil Dibuat
                                </h4>
                                <p className="text-xs text-emerald-700 dark:text-emerald-300 font-mono">
                                    No. Rekap: {flash.settlement_number || 'Dokumen Baru'}
                                </p>
                            </div>
                        </div>
                        <Link href={`/vouchers/settlements/${flash.settlement_id}`}>
                            <Button size="sm" className="gap-2 bg-emerald-600 hover:bg-emerald-700 text-white">
                                Buka & Cetak Rekap
                                <ArrowRight className="size-4" />
                            </Button>
                        </Link>
                    </div>
                )}

                {/* Info Card & Selected Summary */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <Card className="border shadow-sm p-4 flex items-center gap-3 bg-muted/20">
                        <div className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0">
                            <Receipt className="w-5 h-5" />
                        </div>
                        <div>
                            <span className="text-[11px] text-muted-foreground">Bon Belum Direkap</span>
                            <div className="text-base font-bold text-foreground">
                                {vouchers.length} Transaksi
                            </div>
                        </div>
                    </Card>

                    <Card className="p-4 flex items-center gap-3 bg-card">
                        <div className="size-10 rounded-full bg-blue-100 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                            <DollarSign className="size-5" />
                        </div>
                        <div>
                            <span className="text-[11px] text-muted-foreground">Total Nilai Bon Gantung</span>
                            <div className="text-base font-bold font-mono text-foreground">
                                {formatMoney(vouchers.reduce((acc, v) => acc + v.amount_cents, 0))}
                            </div>
                        </div>
                    </Card>

                    <Card className="border shadow-sm p-4 flex items-center gap-3 bg-primary/5 dark:bg-primary/10 border-primary/20 dark:border-primary/30">
                        <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center shrink-0 font-bold text-xs">
                            {selectedIds.length}
                        </div>
                        <div>
                            <span className="text-[11px] text-primary font-medium">
                                Siap Direkap (Tercentang)
                            </span>
                            <div className="text-base font-bold font-mono text-primary">
                                {formatMoney(selectedTotalCents)}
                            </div>
                        </div>
                    </Card>
                </div>

                {/* Single-Border Desktop Table (>= lg) & Mobile Cards (< lg) */}
                <div className="hidden lg:block">
                    <DataTable>
                        <DataTableHead>
                            <tr>
                                <DataTableHeaderCell align="center" className="w-12">
                                    <div className="flex items-center justify-center">
                                        <Checkbox
                                            checked={
                                                vouchers.length > 0 && selectedIds.length === vouchers.length
                                                    ? true
                                                    : selectedIds.length > 0
                                                    ? 'indeterminate'
                                                    : false
                                            }
                                            onCheckedChange={toggleSelectAll}
                                            aria-label="Pilih Semua"
                                        />
                                    </div>
                                </DataTableHeaderCell>
                                <DataTableHeaderCell>No. Bon</DataTableHeaderCell>
                                <DataTableHeaderCell>Tgl. Pencairan</DataTableHeaderCell>
                                <DataTableHeaderCell>Pemohon</DataTableHeaderCell>
                                <DataTableHeaderCell>Kategori</DataTableHeaderCell>
                                <DataTableHeaderCell>Keperluan</DataTableHeaderCell>
                                <DataTableHeaderCell align="right">Nominal</DataTableHeaderCell>
                                <DataTableHeaderCell align="center">Status</DataTableHeaderCell>
                                <DataTableHeaderCell align="center">Lihat</DataTableHeaderCell>
                            </tr>
                        </DataTableHead>
                        <DataTableBody>
                            {vouchers.length === 0 ? (
                                <DataTableEmpty
                                    colSpan={9}
                                    icon={<CheckCircle2 className="size-10 text-muted-foreground stroke-1" />}
                                    message="Tidak ada bon yang perlu direkap"
                                    description="Semua bon kas kecil yang sudah dicairkan telah masuk ke dokumen rekap."
                                    action={
                                        <Button asChild variant="outline" size="sm" className="text-xs h-9">
                                            <Link href="/vouchers">Kembali ke Daftar Bon</Link>
                                        </Button>
                                    }
                                />
                            ) : (
                                vouchers.map((v) => {
                                    const isSelected = selectedIds.includes(v.id);
                                    const catLabel = getCategoryLabel(v.category, categories);

                                    return (
                                        <DataTableRow
                                            key={v.id}
                                            selected={isSelected}
                                            onClick={() => toggleSelect(v.id)}
                                        >
                                            <DataTableCell align="center" onClick={(e: React.MouseEvent) => e?.stopPropagation()}>
                                                <div className="flex items-center justify-center">
                                                    <Checkbox
                                                        checked={isSelected}
                                                        onCheckedChange={() => toggleSelect(v.id)}
                                                        aria-label={`Pilih bon ${v.voucher_number}`}
                                                    />
                                                </div>
                                            </DataTableCell>
                                            <DataTableCell className="font-mono font-semibold text-primary">
                                                {v.voucher_number}
                                            </DataTableCell>
                                            <DataTableCell className="text-muted-foreground whitespace-nowrap">
                                                {v.disbursed_at
                                                    ? new Date(v.disbursed_at).toLocaleDateString('id-ID', {
                                                          day: '2-digit',
                                                          month: 'short',
                                                          year: 'numeric',
                                                      })
                                                    : '-'}
                                            </DataTableCell>
                                            <DataTableCell>
                                                <div className="font-medium text-foreground">{v.requester?.name}</div>
                                                <div className="text-xs text-muted-foreground font-mono">
                                                    {v.requester?.nik}
                                                </div>
                                            </DataTableCell>
                                            <DataTableCell onClick={(e: React.MouseEvent) => e?.stopPropagation()}>
                                                {canReclassify ? (
                                                    <button
                                                        type="button"
                                                        onClick={() => setReclassifyTarget(v)}
                                                        className="inline-flex items-center gap-1.5 text-xs bg-muted hover:bg-primary/10 hover:text-primary px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                                                        title="Klik untuk koreksi kategori biaya sebelum rekap"
                                                    >
                                                        <span>{catLabel}</span>
                                                        <Pencil className="size-3 opacity-70" />
                                                    </button>
                                                ) : (
                                                    <span className="text-xs bg-muted px-2.5 py-1 rounded-md">
                                                        {catLabel}
                                                    </span>
                                                )}
                                            </DataTableCell>
                                            <DataTableCell className="max-w-xs truncate text-muted-foreground" title={v.purpose}>
                                                {v.purpose}
                                            </DataTableCell>
                                            <DataTableCell align="right" mono className="font-bold text-foreground whitespace-nowrap">
                                                {formatMoney(v.amount_cents)}
                                            </DataTableCell>
                                            <DataTableCell align="center" className="whitespace-nowrap">
                                                <StatusBadge status={v.status} />
                                            </DataTableCell>
                                            <DataTableCell align="center" className="whitespace-nowrap" onClick={(e: React.MouseEvent) => e?.stopPropagation()}>
                                                <Button asChild variant="ghost" size="icon" className="size-8" title="Lihat Detail Bon">
                                                    <Link href={`/vouchers/${v.id}`} aria-label={`Lihat detail ${v.voucher_number}`}>
                                                        <Eye className="size-4 text-muted-foreground" />
                                                    </Link>
                                                </Button>
                                            </DataTableCell>
                                        </DataTableRow>
                                    );
                                })
                            )}
                        </DataTableBody>
                    </DataTable>
                </div>

                {/* Mobile & Tablet Card List (< lg) */}
                <div className="lg:hidden flex flex-col gap-2">
                    {vouchers.length > 0 && (
                        <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
                            <label className="inline-flex items-center gap-2 cursor-pointer py-1">
                                <Checkbox
                                    checked={vouchers.length > 0 && selectedIds.length === vouchers.length}
                                    onCheckedChange={toggleSelectAll}
                                    aria-label="Pilih semua bon"
                                />
                                <span>Pilih semua ({vouchers.length} bon)</span>
                            </label>
                            <span>Ketuk kartu untuk memilih</span>
                        </div>
                    )}
                    {vouchers.length === 0 ? (
                        <div className="rounded-xl border border-border bg-card p-8 text-center flex flex-col items-center gap-2 shadow-xs">
                            <CheckCircle2 className="size-10 text-muted-foreground stroke-1" />
                            <p className="text-sm font-semibold text-foreground">Tidak ada bon yang perlu direkap</p>
                            <p className="text-xs text-muted-foreground">Semua bon yang sudah dicairkan telah direkap.</p>
                            <Button asChild variant="outline" size="sm" className="text-xs h-10 mt-2">
                                <Link href="/vouchers">Kembali ke Daftar Bon</Link>
                            </Button>
                        </div>
                    ) : (
                        <DataTableMobileList breakpoint="lg">
                            {vouchers.map((v) => {
                                const isSelected = selectedIds.includes(v.id);
                                const catLabel = getCategoryLabel(v.category, categories);
                                return (
                                    <DataTableMobileCard key={v.id} selected={isSelected} onClick={() => toggleSelect(v.id)}>
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                                <Checkbox
                                                    checked={isSelected}
                                                    onCheckedChange={() => toggleSelect(v.id)}
                                                    aria-label={`Pilih bon ${v.voucher_number}`}
                                                />
                                                <span className="font-mono font-semibold text-xs text-primary">{v.voucher_number}</span>
                                            </div>
                                            <StatusBadge status={v.status} />
                                        </div>
                                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                                            <span className="font-medium text-foreground">{v.requester?.name}</span>
                                            <span>{catLabel}</span>
                                        </div>
                                        <p className="text-xs text-muted-foreground line-clamp-2">{v.purpose}</p>
                                        <div className="flex items-center justify-between pt-2 border-t border-border/60" onClick={(e) => e.stopPropagation()}>
                                            <span className="num font-bold text-sm text-foreground">{formatMoney(v.amount_cents)}</span>
                                            <div className="flex items-center gap-1.5">
                                                {canReclassify && (
                                                    <Button variant="outline" size="sm" className="h-9 text-xs gap-1" onClick={() => setReclassifyTarget(v)}>
                                                        <Pencil className="size-3.5" />
                                                        Kategori
                                                    </Button>
                                                )}
                                                <Button asChild variant="outline" size="sm" className="h-9 text-xs gap-1">
                                                    <Link href={`/vouchers/${v.id}`}>
                                                        <Eye className="size-3.5" />
                                                        Detail
                                                    </Link>
                                                </Button>
                                            </div>
                                        </div>
                                    </DataTableMobileCard>
                                );
                            })}
                        </DataTableMobileList>
                    )}
                </div>

                {/* Floating Bulk Bar for quick recap without scrolling back to top */}
                <DataTableBulkBar
                    selectedCount={selectedIds.length}
                    totalAmountCents={selectedTotalCents}
                    onClearSelection={() => setSelectedIds([])}
                >
                    <Button
                        size="sm"
                        disabled={isSubmitting}
                        onClick={handleBatchSettle}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs h-9 gap-1.5"
                    >
                        <CheckCircle2 className="size-3.5" />
                        Buat Rekap ({selectedIds.length} Bon)
                    </Button>
                </DataTableBulkBar>
            </div>

            <ConfirmDialog
                open={showSettleConfirm}
                onOpenChange={setShowSettleConfirm}
                variant="positive"
                title="Buat Rekap Pengeluaran Kas Kecil?"
                description={`Anda akan membukukan ${selectedIds.length} bon terpilih dengan total nominal ${formatMoney(selectedTotalCents)} ke dokumen rekap kas kecil baru.`}
                riskNote="Rekap dibuat dengan status Menunggu Cair Pusat. Nilai bon tetap masuk perhitungan bon gantung pada Cash Opname sampai dana pengganti dari pusat dikonfirmasi cair."
                confirmText="Ya, Buat Rekap"
                isLoading={isSubmitting}
                onConfirm={confirmBatchSettle}
            />

            <ReclassifyCategoryDialog
                open={Boolean(reclassifyTarget)}
                onOpenChange={(open) => {
                    if (!open) setReclassifyTarget(null);
                }}
                voucher={reclassifyTarget}
                categories={categories}
            />
        </AppLayout>
    );
}
