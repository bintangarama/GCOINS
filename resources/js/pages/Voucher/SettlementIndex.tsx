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
import { NoticeBanner } from '@/components/shared/NoticeBanner';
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
} from '@/components/shared/DataTable';
import { Label } from '@/components/ui/label';
import { QuickFilterTabs } from '@/components/shared/QuickFilterTabs';
import { ResponsiveFilterBar } from '@/components/shared/ResponsiveFilterBar';
import { StatusBadge, getSettlementStatusKey } from '@/components/shared/StatusBadge';
import { Pagination } from '@/components/shared/Pagination';
import { getActivePerPageParam } from '@/lib/list-url-memory';
import { formatMoney } from '@/lib/money';
import { PaginatedSettlements, PettyCashSettlement } from '@/types/voucher';
import { PageProps, Store } from '@/types/auth';
import { CancelSettlementDialog } from '@/components/voucher/CancelSettlementDialog';
import { ConfirmReimbursementDialog } from '@/components/voucher/ConfirmReimbursementDialog';

interface SettlementIndexProps {
    settlements: PaginatedSettlements;
    stores?: Store[];
    filters: {
        search?: string;
        status?: string;
        store_id?: string;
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
    stores = [],
    filters,
    pendingSummary = { count: 0, total_amount_cents: 0 },
    canConfirmReimbursement = false,
}: SettlementIndexProps) {
    const { auth } = usePage<PageProps>().props;
    const isSystemAdmin = auth.user?.role === 'SYSTEM_ADMIN';
    const isSAC = auth.user?.role === 'SAC';
    const canCancel = ['SAC', 'SM', 'SYSTEM_ADMIN'].includes(auth.user?.role || '');
    const [cancelTarget, setCancelTarget] = useState<PettyCashSettlement | null>(null);
    const [confirmTarget, setConfirmTarget] = useState<PettyCashSettlement | null>(null);

    const [search, setSearch] = useState(filters.search || '');
    const [statusFilter, setStatusFilter] = useState(filters.status || 'ALL');
    const [storeId, setStoreId] = useState(filters.store_id || 'ALL');
    const [dateFrom, setDateFrom] = useState(filters.date_from || '');
    const [dateTo, setDateTo] = useState(filters.date_to || '');

    useEffect(() => {
        setSearch(filters.search || '');
        setStatusFilter(filters.status || 'ALL');
        setStoreId(filters.store_id || 'ALL');
        setDateFrom(filters.date_from || '');
        setDateTo(filters.date_to || '');
    }, [filters.search, filters.status, filters.store_id, filters.date_from, filters.date_to]);

    const applyFilters = () => {
        router.get(
            '/vouchers/settlements',
            {
                search: search || undefined,
                status: statusFilter !== 'ALL' ? statusFilter : undefined,
                store_id: isSystemAdmin && storeId !== 'ALL' ? storeId : undefined,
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
                    title="Riwayat Rekap Kas Kecil"
                    icon={FileText}
                    description="Arsip rekap bon kas kecil (KKCL)"
                >
                    <div className="flex flex-wrap items-center gap-2">
                        <Button asChild variant="outline" size="sm" className="h-9 gap-1.5">
                            <a
                                href={`/admin/import-export/export/settlements?${new URLSearchParams({
                                    ...(isSystemAdmin && storeId !== 'ALL' ? { store_id: storeId } : {}),
                                    ...(search ? { search } : {}),
                                    ...(statusFilter !== 'ALL' ? { status: statusFilter } : {}),
                                    ...(dateFrom ? { date_from: dateFrom } : {}),
                                    ...(dateTo ? { date_to: dateTo } : {}),
                                }).toString()}`}
                            >
                                <Download className="size-3.5 text-primary" />
                                <span>Ekspor Excel</span>
                            </a>
                        </Button>
                        {isSAC && (
                            <Button asChild variant="outline" size="sm" className="h-9 gap-2">
                                <Link href="/vouchers/settlement">
                                    <ArrowLeft className="size-4" />
                                    Kembali ke Penyelesaian
                                </Link>
                            </Button>
                        )}
                    </div>
                </PageHeader>

                {/* Pending Reimbursement Summary Banner */}
                {pendingSummary.count > 0 && (
                    <NoticeBanner
                        tone="warning"
                        icon={Clock}
                        title={
                            <span className="inline-flex flex-wrap items-center gap-x-2">
                                <span>{pendingSummary.count} Rekap Menunggu Pencairan Pusat</span>
                                <span className="font-mono text-xs font-medium text-muted-foreground">
                                    · {formatMoney(pendingSummary.total_amount_cents)}
                                </span>
                            </span>
                        }
                        action={
                            statusFilter !== 'SUBMITTED' ? (
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => {
                                        setStatusFilter('SUBMITTED');
                                        router.get(
                                            '/vouchers/settlements',
                                            {
                                                status: 'SUBMITTED',
                                                store_id: isSystemAdmin && storeId !== 'ALL' ? storeId : undefined,
                                                per_page: getActivePerPageParam(),
                                            },
                                            { preserveState: true }
                                        );
                                    }}
                                    className="text-xs h-8"
                                >
                                    Lihat Menunggu Cair ({pendingSummary.count})
                                </Button>
                            ) : undefined
                        }
                    >
                        Nilai rekap yang menunggu cair tetap diperhitungkan dalam bon gantung Cash Opname. Klik{' '}
                        <strong className="text-foreground">Konfirmasi Cair</strong> setelah transfer dari pusat masuk ke rekening BRI.
                    </NoticeBanner>
                )}

                {/* Quick Status Tabs */}
                <QuickFilterTabs
                    value={statusFilter}
                    onChange={(nextVal) => {
                        setStatusFilter(nextVal);
                        router.get(
                            '/vouchers/settlements',
                            {
                                search: search || undefined,
                                status: nextVal !== 'ALL' ? nextVal : undefined,
                                store_id: isSystemAdmin && storeId !== 'ALL' ? storeId : undefined,
                                date_from: dateFrom || undefined,
                                date_to: dateTo || undefined,
                                per_page: getActivePerPageParam(),
                            },
                            { preserveState: true }
                        );
                    }}
                    options={[
                        { value: 'ALL', label: 'Semua Rekap' },
                        { value: 'SUBMITTED', label: 'Menunggu Cair Pusat', count: pendingSummary.count },
                        { value: 'SETTLED', label: 'Dana Cair & Selesai' },
                    ]}
                />

                {/* Responsive Filter Toolbar */}
                <ResponsiveFilterBar
                    searchValue={search}
                    onSearchChange={setSearch}
                    onSearchSubmit={applyFilters}
                    searchPlaceholder="Cari nomor rekap (026/KKCL/...)"
                    activeFilterCount={(isSystemAdmin && storeId !== 'ALL' ? 1 : 0) + (dateFrom ? 1 : 0) + (dateTo ? 1 : 0)}
                    hasAnyFilter={Boolean(search || statusFilter !== 'ALL' || (isSystemAdmin && storeId !== 'ALL') || dateFrom || dateTo)}
                    onApply={applyFilters}
                    onReset={() => {
                        setSearch('');
                        setStatusFilter('ALL');
                        setStoreId('ALL');
                        setDateFrom('');
                        setDateTo('');
                        const perPage = getActivePerPageParam();
                        router.get('/vouchers/settlements', perPage ? { per_page: perPage } : {});
                    }}
                    sheetTitle="Filter Riwayat Rekap"
                    totalLabel={
                        <span>
                            Total <strong className="text-foreground num">{settlements.total}</strong> rekap
                        </span>
                    }
                    mobileFilters={
                        <>
                            {isSystemAdmin && stores.length > 0 && (
                                <div className="flex flex-col gap-1.5">
                                    <Label className="text-xs font-semibold text-foreground">Toko</Label>
                                    <Select value={storeId} onValueChange={setStoreId}>
                                        <SelectTrigger className="w-full h-10 text-base">
                                            <SelectValue placeholder="Semua Toko" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="ALL">Semua Toko</SelectItem>
                                            {stores.map((s) => (
                                                <SelectItem key={s.id} value={s.id}>
                                                    {s.code} — {s.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}
                            <div className="grid grid-cols-2 gap-2.5">
                                <div className="flex flex-col gap-1.5">
                                    <Label htmlFor="settlement-date-from-m" className="text-xs font-semibold text-foreground">
                                        Dari Tanggal
                                    </Label>
                                    <Input
                                        id="settlement-date-from-m"
                                        type="date"
                                        value={dateFrom}
                                        onChange={(e) => setDateFrom(e.target.value)}
                                        className="h-10 text-sm"
                                    />
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <Label htmlFor="settlement-date-to-m" className="text-xs font-semibold text-foreground">
                                        Sampai Tanggal
                                    </Label>
                                    <Input
                                        id="settlement-date-to-m"
                                        type="date"
                                        value={dateTo}
                                        onChange={(e) => setDateTo(e.target.value)}
                                        className="h-10 text-sm"
                                    />
                                </div>
                            </div>
                        </>
                    }
                    desktopFilters={
                        <>
                            <div className={isSystemAdmin && stores.length > 0 ? 'grid grid-cols-2 lg:grid-cols-5 gap-3 items-end' : 'grid grid-cols-2 lg:grid-cols-4 gap-3 items-end'}>
                                <div className="col-span-2 flex flex-col gap-1">
                                    <Label htmlFor="settlement-search" className="text-xs font-medium text-muted-foreground">
                                        Cari Nomor Rekap
                                    </Label>
                                    <div className="relative">
                                        <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                                        <Input
                                            id="settlement-search"
                                            placeholder="Cari nomor rekap (026/KKCL/...)"
                                            value={search}
                                            onChange={(e) => setSearch(e.target.value)}
                                            onKeyDown={handleKeyDown}
                                            className="pl-9 h-9 text-xs"
                                        />
                                    </div>
                                </div>

                                {isSystemAdmin && stores.length > 0 && (
                                    <div className="flex flex-col gap-1">
                                        <Label className="text-xs font-medium text-muted-foreground">
                                            Toko
                                        </Label>
                                        <Select value={storeId} onValueChange={setStoreId}>
                                            <SelectTrigger className="w-full h-9 text-xs">
                                                <SelectValue placeholder="Semua Toko" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="ALL">Semua Toko</SelectItem>
                                                {stores.map((s) => (
                                                    <SelectItem key={s.id} value={s.id}>
                                                        {s.code} — {s.name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                )}

                                <div className="flex flex-col gap-1">
                                    <Label htmlFor="settlement-date-from" className="text-xs font-medium text-muted-foreground">
                                        Dari Tanggal
                                    </Label>
                                    <Input
                                        id="settlement-date-from"
                                        type="date"
                                        value={dateFrom}
                                        onChange={(e) => setDateFrom(e.target.value)}
                                        className="h-9 text-xs"
                                    />
                                </div>

                                <div className="flex flex-col gap-1">
                                    <Label htmlFor="settlement-date-to" className="text-xs font-medium text-muted-foreground">
                                        Sampai Tanggal
                                    </Label>
                                    <Input
                                        id="settlement-date-to"
                                        type="date"
                                        value={dateTo}
                                        onChange={(e) => setDateTo(e.target.value)}
                                        className="h-9 text-xs"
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
                                        setStoreId('ALL');
                                        setDateFrom('');
                                        setDateTo('');
                                        const perPage = getActivePerPageParam();
                                        router.get('/vouchers/settlements', perPage ? { per_page: perPage } : {});
                                    }}
                                    className="text-xs h-9"
                                >
                                    Reset Filter
                                </Button>
                                <Button size="sm" onClick={applyFilters} className="text-xs h-9 gap-1.5">
                                    <Search className="size-3.5" />
                                    Terapkan Filter
                                </Button>
                            </div>
                        </>
                    }
                />

                {/* Single-Border Desktop Table (>= lg) & Mobile Cards (< lg) */}
                <div className="flex flex-col gap-3">
                    <div className="hidden lg:block">
                        <DataTable>
                            <DataTableHead>
                                <tr>
                                    <DataTableHeaderCell align="center" className="w-12">No</DataTableHeaderCell>
                                    <DataTableHeaderCell>No. Rekap</DataTableHeaderCell>
                                    <DataTableHeaderCell>Tanggal Dibuat</DataTableHeaderCell>
                                    <DataTableHeaderCell>Penyusun</DataTableHeaderCell>
                                    <DataTableHeaderCell align="center">Jumlah Bon</DataTableHeaderCell>
                                    <DataTableHeaderCell align="right">Total Pengeluaran</DataTableHeaderCell>
                                    <DataTableHeaderCell align="center">Status</DataTableHeaderCell>
                                    <DataTableHeaderCell align="center" className="w-44">Aksi</DataTableHeaderCell>
                                </tr>
                            </DataTableHead>
                            <DataTableBody>
                                {settlements.data.length === 0 ? (
                                    <DataTableEmpty
                                        colSpan={8}
                                        icon={<FileText className="size-10 text-muted-foreground stroke-1" />}
                                        message="Belum ada riwayat rekap pengeluaran"
                                        description="Dokumen rekap pengeluaran kas kecil terbentuk saat kasir membuat rekap bon."
                                        action={
                                            isSAC ? (
                                                <Button asChild size="sm" className="text-xs h-9 gap-2">
                                                    <Link href="/vouchers/settlement">
                                                        <Layers className="size-4" />
                                                        Buka Penyelesaian Bon
                                                    </Link>
                                                </Button>
                                            ) : undefined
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
                                                {isSystemAdmin && item.store && (
                                                    <span className="block text-[10px] font-normal text-muted-foreground mt-0.5">
                                                        {item.store.code} · {item.store.name}
                                                    </span>
                                                )}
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
                                                <div className="text-xs text-muted-foreground font-mono">
                                                    {item.settled_by?.nik}
                                                </div>
                                            </DataTableCell>
                                            <DataTableCell align="center" mono className="font-semibold">
                                                {item.vouchers_count ?? item.vouchers?.length ?? 0} Bon
                                            </DataTableCell>
                                            <DataTableCell align="right" mono className="font-bold text-foreground">
                                                {formatMoney(item.total_amount_cents)}
                                            </DataTableCell>
                                            <DataTableCell align="center" className="whitespace-nowrap">
                                                <div className="flex flex-col items-center gap-0.5">
                                                    <StatusBadge status={getSettlementStatusKey(item.status)} />
                                                    {item.status !== 'SUBMITTED' && item.reimbursed_at && (
                                                        <span className="text-[11px] text-muted-foreground font-mono">
                                                            {new Date(item.reimbursed_at).toLocaleDateString('id-ID', {
                                                                day: '2-digit',
                                                                month: 'short',
                                                            })}
                                                        </span>
                                                    )}
                                                </div>
                                            </DataTableCell>
                                            <DataTableCell align="center" className="whitespace-nowrap">
                                                <div className="flex items-center justify-center gap-1.5">
                                                    {canConfirmReimbursement && item.status === 'SUBMITTED' && (
                                                        <Button
                                                            size="sm"
                                                            onClick={() => setConfirmTarget(item)}
                                                            className="h-8 text-xs gap-1 px-2.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                                                            title="Konfirmasi Dana Pengganti Sudah Cair dari Pusat"
                                                        >
                                                            <CheckCircle2 className="size-3.5" />
                                                            Cair
                                                        </Button>
                                                    )}
                                                    <Button asChild variant="outline" size="sm" className="h-8 text-xs gap-1 px-2.5">
                                                        <Link href={`/vouchers/settlements/${item.id}`}>
                                                            <Eye className="size-3.5" />
                                                            Lihat
                                                        </Link>
                                                    </Button>
                                                    <Button asChild variant="ghost" size="icon" className="size-8 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40">
                                                        <a
                                                            href={`/vouchers/settlements/${item.id}/export-excel`}
                                                            title="Ekspor Excel"
                                                            aria-label={`Ekspor Excel ${item.settlement_number}`}
                                                            download
                                                        >
                                                            <FileSpreadsheet className="size-4" />
                                                        </a>
                                                    </Button>
                                                    {canCancel && (
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => setCancelTarget(item)}
                                                            className="size-8 text-destructive/75 hover:text-destructive hover:bg-destructive/10"
                                                            title="Batalkan Rekapitulasi"
                                                            aria-label={`Batalkan ${item.settlement_number}`}
                                                        >
                                                            <RotateCcw className="size-4" />
                                                        </Button>
                                                    )}
                                                </div>
                                            </DataTableCell>
                                        </DataTableRow>
                                    ))
                                )}
                            </DataTableBody>
                        </DataTable>
                    </div>

                    {/* Mobile & Tablet Cards (< lg) */}
                    <div className="lg:hidden">
                        {settlements.data.length === 0 ? (
                            <div className="rounded-xl border border-border bg-card p-8 text-center flex flex-col items-center gap-2 shadow-xs">
                                <FileText className="size-10 text-muted-foreground stroke-1" />
                                <p className="text-sm font-semibold text-foreground">Belum ada riwayat rekap pengeluaran</p>
                                {isSAC && (
                                    <Button asChild size="sm" className="text-xs h-10 mt-2 gap-1.5">
                                        <Link href="/vouchers/settlement">
                                            <Layers className="size-4" />
                                            Buka Penyelesaian Bon
                                        </Link>
                                    </Button>
                                )}
                            </div>
                        ) : (
                            <DataTableMobileList breakpoint="lg">
                                {settlements.data.map((item) => (
                                    <DataTableMobileCard key={item.id}>
                                        <div className="flex items-start justify-between gap-2">
                                            <Link
                                                href={`/vouchers/settlements/${item.id}`}
                                                className="font-mono font-semibold text-xs text-primary hover:underline"
                                            >
                                                {item.settlement_number}
                                            </Link>
                                            <StatusBadge status={getSettlementStatusKey(item.status)} />
                                        </div>
                                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                                            <span className="font-medium text-foreground">{item.settled_by?.name || '-'}</span>
                                            <span>{item.vouchers_count ?? item.vouchers?.length ?? 0} Bon</span>
                                        </div>
                                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60">
                                            <span className="num font-bold text-sm text-foreground">
                                                {formatMoney(item.total_amount_cents)}
                                            </span>
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                {canConfirmReimbursement && item.status === 'SUBMITTED' && (
                                                    <Button
                                                        size="sm"
                                                        onClick={() => setConfirmTarget(item)}
                                                        className="h-9 text-xs gap-1 bg-emerald-600 hover:bg-emerald-700 text-white"
                                                    >
                                                        <CheckCircle2 className="size-3.5" />
                                                        Konfirmasi Cair
                                                    </Button>
                                                )}
                                                <Button asChild variant="outline" size="sm" className="h-9 text-xs gap-1">
                                                    <Link href={`/vouchers/settlements/${item.id}`}>
                                                        <Eye className="size-3.5" />
                                                        Detail
                                                    </Link>
                                                </Button>
                                                <Button asChild variant="outline" size="icon" className="size-9 text-emerald-600 dark:text-emerald-400">
                                                    <a
                                                        href={`/vouchers/settlements/${item.id}/export-excel`}
                                                        aria-label={`Ekspor Excel ${item.settlement_number}`}
                                                        download
                                                    >
                                                        <FileSpreadsheet className="size-4" />
                                                    </a>
                                                </Button>
                                                {canCancel && (
                                                    <Button
                                                        variant="outline"
                                                        size="icon"
                                                        onClick={() => setCancelTarget(item)}
                                                        aria-label={`Batalkan ${item.settlement_number}`}
                                                        className="size-9 text-destructive"
                                                    >
                                                        <RotateCcw className="size-4" />
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    </DataTableMobileCard>
                                ))}
                            </DataTableMobileList>
                        )}
                    </div>

                    {/* Pagination */}
                    <div className="rounded-xl border border-border bg-card shadow-xs">
                        <Pagination
                            currentPage={settlements.current_page}
                            lastPage={settlements.last_page}
                            from={settlements.from}
                            to={settlements.to}
                            total={settlements.total}
                            links={settlements.links}
                            className="border-t-0"
                        />
                    </div>
                </div>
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
