import React, { useEffect, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    FileText,
    Search,
    Calendar,
    Eye,
    FileSpreadsheet,
    Layers,
    ArrowLeft,
    CheckCircle2,
    Download,
    RotateCcw,
    Clock,
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Card, CardContent } from '@/components/ui/card';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { PageHeader } from '@/components/shared/PageHeader';
import {
    DataTable,
    DataTableHead,
    DataTableHeaderCell,
    DataTableBody,
    DataTableRow,
    DataTableCell,
    DataTableEmpty,
} from '@/components/shared/DataTable';
import { Pagination } from '@/components/shared/Pagination';
import { getActivePerPageParam } from '@/lib/list-url-memory';
import { formatMoney } from '@/lib/money';
import { PaginatedSettlements, PettyCashSettlement } from '@/types/voucher';
import { PageProps } from '@/types/auth';
import { CancelSettlementDialog } from '@/components/voucher/CancelSettlementDialog';
import { ConfirmReimbursementDialog } from '@/components/voucher/ConfirmReimbursementDialog';

interface SettlementIndexProps {
    settlements: PaginatedSettlements;
    filters: {
        search?: string;
        status?: string;
        date_from?: string;
        date_to?: string;
    };
    pendingSummary?: {
        count: number;
        total_amount_cents: number;
    };
    canConfirmReimbursement?: boolean;
}

export default function SettlementIndexPage({
    settlements,
    filters,
    pendingSummary = { count: 0, total_amount_cents: 0 },
    canConfirmReimbursement = false,
}: SettlementIndexProps) {
    const { auth } = usePage<PageProps>().props;
    const canCancel = ['SAC', 'SM', 'SYSTEM_ADMIN'].includes(auth.user?.role || '');
    const [cancelTarget, setCancelTarget] = useState<PettyCashSettlement | null>(null);
    const [confirmTarget, setConfirmTarget] = useState<PettyCashSettlement | null>(null);

    const [search, setSearch] = useState(filters.search || '');
    const [statusFilter, setStatusFilter] = useState(filters.status || 'ALL');
    const [dateFrom, setDateFrom] = useState(filters.date_from || '');
    const [dateTo, setDateTo] = useState(filters.date_to || '');

    useEffect(() => {
        setSearch(filters.search || '');
        setStatusFilter(filters.status || 'ALL');
        setDateFrom(filters.date_from || '');
        setDateTo(filters.date_to || '');
    }, [filters.search, filters.status, filters.date_from, filters.date_to]);

    const applyFilters = () => {
        router.get(
            '/vouchers/settlements',
            {
                search: search || undefined,
                status: statusFilter !== 'ALL' ? statusFilter : undefined,
                date_from: dateFrom || undefined,
                date_to: dateTo || undefined,
                per_page: getActivePerPageParam(),
            },
            { preserveState: true }
        );
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter') {
            applyFilters();
        }
    };

    return (
        <AppLayout title="Riwayat Rekap Kas Kecil">
            <Head title="Riwayat Rekap Kas Kecil" />

            <div className="space-y-6">
                <PageHeader
                    title="Riwayat Rekap Pengeluaran Kas Kecil"
                    icon={FileText}
                    description="Arsip dokumen rekapitulasi pengeluaran kas kecil (KKCL) yang telah diselesaikan"
                >
                    <div className="flex items-center gap-2">
                        <a
                            href={`/admin/import-export/export/settlements?${new URLSearchParams({
                                ...(search ? { search } : {}),
                                ...(dateFrom ? { date_from: dateFrom } : {}),
                                ...(dateTo ? { date_to: dateTo } : {}),
                            }).toString()}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-muted text-xs font-medium text-foreground transition-colors shadow-2xs"
                        >
                            <Download className="size-3.5 text-blue-600" />
                            <span>Ekspor Excel</span>
                        </a>
                        <Link href="/vouchers/settlement">
                            <Button variant="outline" size="sm" className="gap-2 shadow-xs">
                                <ArrowLeft className="size-4" />
                                Kembali ke Penyelesaian
                            </Button>
                        </Link>
                    </div>
                </PageHeader>

                {/* Pending Reimbursement Summary Banner */}
                {pendingSummary.count > 0 && (
                    <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-3">
                            <div className="p-2 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-400 shrink-0">
                                <Clock className="size-4" />
                            </div>
                            <div className="text-xs">
                                <p className="font-semibold text-amber-950 dark:text-amber-200">
                                    {pendingSummary.count} Rekap Menunggu Pencairan Dana dari Pusat — Total{' '}
                                    <span className="font-mono font-bold">
                                        {formatMoney(pendingSummary.total_amount_cents)}
                                    </span>
                                </p>
                                <p className="text-amber-800/90 dark:text-amber-300/90 mt-0.5">
                                    Nilai rekap yang menunggu cair tetap diperhitungkan dalam bon gantung Cash Opname. Klik <strong>Konfirmasi Cair</strong> setelah transfer dari pusat masuk ke rekening BRI.
                                </p>
                            </div>
                        </div>
                        {statusFilter !== 'SUBMITTED' && (
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                    setStatusFilter('SUBMITTED');
                                    router.get(
                                        '/vouchers/settlements',
                                        { status: 'SUBMITTED', per_page: getActivePerPageParam() },
                                        { preserveState: true }
                                    );
                                }}
                                className="shrink-0 text-xs h-8 border-amber-400/60 text-amber-900 dark:text-amber-200 hover:bg-amber-500/10"
                            >
                                Lihat Menunggu Cair ({pendingSummary.count})
                            </Button>
                        )}
                    </div>
                )}

                {/* Filter Toolbar */}
                <Card className="border shadow-sm">
                    <CardContent className="p-4 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-5 gap-2.5">
                            {/* Search */}
                            <div className="sm:col-span-2 relative">
                                <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground pointer-events-none" />
                                <Input
                                    placeholder="Cari nomor rekap invoice (misal: 026/KKCL/...)"
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    onKeyDown={handleKeyDown}
                                    className="pl-9 h-9 text-xs"
                                />
                            </div>

                            {/* Status Filter */}
                            <div>
                                <Select value={statusFilter} onValueChange={setStatusFilter}>
                                    <SelectTrigger className="h-9 text-xs">
                                        <SelectValue placeholder="Semua Status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ALL" className="text-xs font-medium">Semua Status</SelectItem>
                                        <SelectItem value="SUBMITTED" className="text-xs">Menunggu Cair Pusat</SelectItem>
                                        <SelectItem value="SETTLED" className="text-xs">Dana Cair (Selesai)</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Date From */}
                            <div>
                                <Input
                                    type="date"
                                    value={dateFrom}
                                    onChange={(e) => setDateFrom(e.target.value)}
                                    className="h-9 text-xs"
                                    placeholder="Dari tanggal"
                                />
                            </div>

                            {/* Date To */}
                            <div>
                                <Input
                                    type="date"
                                    value={dateTo}
                                    onChange={(e) => setDateTo(e.target.value)}
                                    className="h-9 text-xs"
                                    placeholder="Sampai tanggal"
                                />
                            </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-1">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    setSearch('');
                                    setStatusFilter('ALL');
                                    setDateFrom('');
                                    setDateTo('');
                                    const perPage = getActivePerPageParam();
                                    router.get('/vouchers/settlements', perPage ? { per_page: perPage } : {});
                                }}
                                className="text-xs h-8"
                            >
                                Reset Filter
                            </Button>
                            <Button size="sm" onClick={applyFilters} className="text-xs h-8 gap-1.5">
                                <Search className="w-3.5 h-3.5" />
                                Terapkan Filter
                            </Button>
                        </div>
                    </CardContent>
                </Card>

                {/* Table */}
                <Card className="border shadow-sm overflow-hidden">
                    <DataTable>
                        <DataTableHead>
                            <tr>
                                <DataTableHeaderCell align="center" className="w-12">No</DataTableHeaderCell>
                                <DataTableHeaderCell>No. Rekap Invoice</DataTableHeaderCell>
                                <DataTableHeaderCell>Tanggal Dibuat</DataTableHeaderCell>
                                <DataTableHeaderCell>Penyusun (SAC)</DataTableHeaderCell>
                                <DataTableHeaderCell align="center">Jumlah Bon</DataTableHeaderCell>
                                <DataTableHeaderCell align="right">Total Pengeluaran</DataTableHeaderCell>
                                <DataTableHeaderCell align="center">Status</DataTableHeaderCell>
                                <DataTableHeaderCell align="center" className="w-40">Aksi</DataTableHeaderCell>
                            </tr>
                        </DataTableHead>
                        <DataTableBody>
                            {settlements.data.length === 0 ? (
                                <DataTableEmpty
                                    colSpan={8}
                                    icon={<FileText className="w-10 h-10 text-muted-foreground stroke-1" />}
                                    message="Belum ada riwayat rekap pengeluaran"
                                    description="Dokumen rekap pengeluaran kas kecil akan otomatis terbentuk saat SAC melakukan penyelesaian voucher."
                                    action={
                                        <Link href="/vouchers/settlement">
                                            <Button size="sm" className="text-xs h-8 gap-2">
                                                <Layers className="size-4" />
                                                Buka Halaman Settlement
                                            </Button>
                                        </Link>
                                    }
                                />
                            ) : (
                                settlements.data.map((item, idx) => (
                                    <DataTableRow key={item.id}>
                                        <DataTableCell align="center" className="text-muted-foreground">
                                            {(settlements.current_page - 1) * settlements.per_page + idx + 1}
                                        </DataTableCell>
                                        <DataTableCell className="font-mono font-semibold text-primary">
                                            <Link
                                                href={`/vouchers/settlements/${item.id}`}
                                                className="hover:underline"
                                            >
                                                {item.settlement_number}
                                            </Link>
                                        </DataTableCell>
                                        <DataTableCell className="text-muted-foreground whitespace-nowrap">
                                            {item.created_at
                                                ? new Date(item.created_at).toLocaleDateString('id-ID', {
                                                      day: '2-digit',
                                                      month: 'short',
                                                      year: 'numeric',
                                                      hour: '2-digit',
                                                      minute: '2-digit',
                                                  })
                                                : '-'}
                                        </DataTableCell>
                                        <DataTableCell>
                                            <div className="font-medium text-foreground">
                                                {item.settled_by?.name || '-'}
                                            </div>
                                            <div className="text-[10px] text-muted-foreground font-mono">
                                                {item.settled_by?.nik}
                                            </div>
                                        </DataTableCell>
                                        <DataTableCell align="center" mono className="font-semibold">
                                            {item.vouchers_count ?? item.vouchers?.length ?? 0} Transaksi
                                        </DataTableCell>
                                        <DataTableCell align="right" mono className="font-bold text-foreground">
                                            {formatMoney(item.total_amount_cents)}
                                        </DataTableCell>
                                        <DataTableCell align="center" className="whitespace-nowrap">
                                            {item.status === 'SUBMITTED' ? (
                                                <Badge className="bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-800 gap-1 font-medium text-[10px]">
                                                    <Clock className="size-3" />
                                                    Menunggu Cair
                                                </Badge>
                                            ) : (
                                                <div className="flex flex-col items-center gap-0.5">
                                                    <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 gap-1 font-medium text-[10px]">
                                                        <CheckCircle2 className="size-3" />
                                                        Dana Cair
                                                    </Badge>
                                                    {item.reimbursed_at && (
                                                        <span className="text-[10px] text-muted-foreground font-mono">
                                                            {new Date(item.reimbursed_at).toLocaleDateString('id-ID', {
                                                                day: '2-digit',
                                                                month: 'short',
                                                            })}
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </DataTableCell>
                                        <DataTableCell align="center" className="whitespace-nowrap">
                                            <div className="flex items-center justify-center gap-1.5">
                                                {canConfirmReimbursement && item.status === 'SUBMITTED' && (
                                                    <Button
                                                        size="sm"
                                                        onClick={() => setConfirmTarget(item)}
                                                        className="h-7 text-xs gap-1 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                                                        title="Konfirmasi Dana Pengganti Sudah Cair dari Pusat"
                                                    >
                                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                                        Cair
                                                    </Button>
                                                )}
                                                <Link href={`/vouchers/settlements/${item.id}`}>
                                                    <Button variant="outline" size="sm" className="h-7 text-xs gap-1 px-2.5">
                                                        <Eye className="w-3.5 h-3.5" />
                                                        Lihat
                                                    </Button>
                                                </Link>
                                                <Button asChild variant="ghost" size="sm" className="h-7 w-7 p-0 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40">
                                                    <a
                                                        href={`/vouchers/settlements/${item.id}/export-excel`}
                                                        title="Download Excel Matriks"
                                                        download
                                                    >
                                                        <FileSpreadsheet className="w-4 h-4" />
                                                    </a>
                                                </Button>
                                                {canCancel && (
                                                    <Button
                                                        variant="ghost"
                                                        size="sm"
                                                        onClick={() => setCancelTarget(item)}
                                                        className="h-7 w-7 p-0 text-destructive/70 hover:text-destructive hover:bg-destructive/10"
                                                        title="Batalkan Rekapitulasi"
                                                    >
                                                        <RotateCcw className="w-3.5 h-3.5" />
                                                    </Button>
                                                )}
                                            </div>
                                        </DataTableCell>
                                    </DataTableRow>
                                ))
                            )}
                        </DataTableBody>
                    </DataTable>

                    {/* Pagination */}
                    <Pagination
                        currentPage={settlements.current_page}
                        lastPage={settlements.last_page}
                        from={settlements.from}
                        to={settlements.to}
                        total={settlements.total}
                        links={settlements.links}
                    />
                </Card>
            </div>

            <CancelSettlementDialog
                open={!!cancelTarget}
                onOpenChange={(open) => !open && setCancelTarget(null)}
                settlement={
                    cancelTarget
                        ? {
                              id: cancelTarget.id,
                              settlement_number: cancelTarget.settlement_number,
                              total_amount_cents: cancelTarget.total_amount_cents,
                              status: cancelTarget.status,
                              voucher_count: cancelTarget.vouchers_count ?? cancelTarget.vouchers?.length ?? 0,
                          }
                        : null
                }
            />

            <ConfirmReimbursementDialog
                open={!!confirmTarget}
                onOpenChange={(open) => !open && setConfirmTarget(null)}
                settlement={
                    confirmTarget
                        ? {
                              id: confirmTarget.id,
                              settlement_number: confirmTarget.settlement_number,
                              total_amount_cents: confirmTarget.total_amount_cents,
                              voucher_count: confirmTarget.vouchers_count ?? confirmTarget.vouchers?.length ?? 0,
                          }
                        : null
                }
            />
        </AppLayout>
    );
}
