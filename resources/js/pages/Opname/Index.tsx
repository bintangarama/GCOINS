import React, { useEffect, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Coins,
    Search,
    Filter,
    Calendar,
    Eye,
    ChevronLeft,
    ChevronRight,
    RotateCcw,
    CheckCircle2,
    Clock,
    ShieldCheck,
    FileText,
    ArrowUpRight,
    Lock,
    Scale,
    TrendingUp,
    TrendingDown,
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { StatusBadge, getOpnameStatusKey, getOpnameTypeLabel } from '@/components/shared/StatusBadge';
import { QuickFilterTabs } from '@/components/shared/QuickFilterTabs';
import { ResponsiveFilterBar } from '@/components/shared/ResponsiveFilterBar';
import { Badge } from '@/components/ui/badge';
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
import { Pagination } from '@/components/shared/Pagination';
import { getActivePerPageParam } from '@/lib/list-url-memory';
import { formatMoney } from '@/lib/money';
import { PaginatedOpnameSessions, CashOpnameSession } from '@/types/opname';
import { PageProps, Store } from '@/types/auth';

interface OpnameIndexProps {
    sessions: PaginatedOpnameSessions;
    stores?: Store[];
    filters: {
        status?: string;
        opname_type?: string;
        store_id?: string;
        date_from?: string;
        date_to?: string;
        search?: string;
        sort?: string;
        direction?: 'asc' | 'desc';
    };
    stats: {
        total_sessions: number;
        approved_count: number;
        pending_review: number;
        draft_count: number;
    };
    canCreate: boolean;
}

export default function OpnameIndexPage({
    sessions,
    stores = [],
    filters,
    stats,
    canCreate,
}: OpnameIndexProps) {
    const { auth } = usePage<PageProps>().props;
    const isSystemAdmin = auth.user?.role === 'SYSTEM_ADMIN';

    const [search, setSearch] = useState(filters.search || '');
    const [status, setStatus] = useState(filters.status || 'ALL');
    const [opnameType, setOpnameType] = useState(filters.opname_type || 'ALL');
    const [storeId, setStoreId] = useState(filters.store_id || 'ALL');
    const [dateFrom, setDateFrom] = useState(filters.date_from || '');
    const [dateTo, setDateTo] = useState(filters.date_to || '');

    useEffect(() => {
        setSearch(filters.search || '');
        setStatus(filters.status || 'ALL');
        setOpnameType(filters.opname_type || 'ALL');
        setStoreId(filters.store_id || 'ALL');
        setDateFrom(filters.date_from || '');
        setDateTo(filters.date_to || '');
    }, [filters.search, filters.status, filters.opname_type, filters.store_id, filters.date_from, filters.date_to]);

    const handleSort = (field: string) => {
        const currentSort = filters.sort || 'date';
        const isCurrent = currentSort === field;
        const nextDirection = isCurrent && filters.direction === 'asc' ? 'desc' : 'asc';
        router.get(
            '/opname',
            {
                search: search || undefined,
                status: status !== 'ALL' ? status : undefined,
                opname_type: opnameType !== 'ALL' ? opnameType : undefined,
                store_id: isSystemAdmin && storeId !== 'ALL' ? storeId : undefined,
                date_from: dateFrom || undefined,
                date_to: dateTo || undefined,
                sort: field,
                direction: nextDirection,
                per_page: getActivePerPageParam(),
            },
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            }
        );
    };

    const applyFilters = () => {
        router.get(
            '/opname',
            {
                search: search || undefined,
                status: status !== 'ALL' ? status : undefined,
                opname_type: opnameType !== 'ALL' ? opnameType : undefined,
                store_id: isSystemAdmin && storeId !== 'ALL' ? storeId : undefined,
                date_from: dateFrom || undefined,
                date_to: dateTo || undefined,
                sort: filters.sort || undefined,
                direction: filters.direction || undefined,
                per_page: getActivePerPageParam(),
            },
            {
                preserveState: true,
                replace: true,
            }
        );
    };

    const resetFilters = () => {
        setSearch('');
        setStatus('ALL');
        setOpnameType('ALL');
        setStoreId('ALL');
        setDateFrom('');
        setDateTo('');
        const perPage = getActivePerPageParam();
        router.get('/opname', perPage ? { per_page: perPage } : {});
    };

    const hasActiveFilters = Boolean(
        filters.search ||
            (filters.status && filters.status !== 'ALL') ||
            (filters.opname_type && filters.opname_type !== 'ALL') ||
            (isSystemAdmin && filters.store_id) ||
            filters.date_from ||
            filters.date_to
    );

    const handleQuickTypeChange = (nextType: string) => {
        setOpnameType(nextType);
        router.get(
            '/opname',
            {
                search: search || undefined,
                status: status !== 'ALL' ? status : undefined,
                opname_type: nextType !== 'ALL' ? nextType : undefined,
                store_id: isSystemAdmin && storeId !== 'ALL' ? storeId : undefined,
                date_from: dateFrom || undefined,
                date_to: dateTo || undefined,
                sort: filters.sort || undefined,
                direction: filters.direction || undefined,
                per_page: getActivePerPageParam(),
            },
            { preserveState: true, replace: true }
        );
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            applyFilters();
        }
    };

    const formatDateOnly = (dateStr?: string | null) => {
        if (!dateStr) return '-';
        try {
            const d = new Date(dateStr);
            if (Number.isNaN(d.getTime())) return dateStr;
            return d.toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
            });
        } catch {
            return dateStr;
        }
    };

    return (
        <AppLayout title="Riwayat Cash Opname">
            <Head title="Riwayat Cash Opname" />

            <div className="space-y-6">
                <PageHeader
                    title="Riwayat Cash Opname"
                    icon={Coins}
                    description="Riwayat sesi cash opname toko"
                >
                    {!isSystemAdmin && (
                        <Button asChild>
                            <Link href="/opname/active">
                                <Coins className="size-4 mr-1.5" />
                                Buka Sesi Aktif
                            </Link>
                        </Button>
                    )}
                </PageHeader>

                {/* Summary Metric Cards */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                    <Card>
                        <CardContent className="p-4 flex items-center justify-between">
                            <div>
                                <p className="text-xs text-muted-foreground font-medium">Total Sesi</p>
                                <p className="text-2xl font-bold num text-foreground mt-1">
                                    {stats.total_sessions}
                                </p>
                            </div>
                            <div className="p-2.5 rounded-lg bg-primary/10 text-primary">
                                <FileText className="size-5" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="p-4 flex items-center justify-between">
                            <div>
                                <p className="text-xs text-muted-foreground font-medium">Disetujui &amp; Dikunci</p>
                                <p className="text-2xl font-bold num text-emerald-600 dark:text-emerald-400 mt-1">
                                    {stats.approved_count}
                                </p>
                            </div>
                            <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400">
                                <ShieldCheck className="size-5" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="p-4 flex items-center justify-between">
                            <div>
                                <p className="text-xs text-muted-foreground font-medium">Menunggu Verifikasi</p>
                                <p className="text-2xl font-bold num text-amber-600 dark:text-amber-400 mt-1">
                                    {stats.pending_review}
                                </p>
                            </div>
                            <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400">
                                <Clock className="size-5" />
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="p-4 flex items-center justify-between">
                            <div>
                                <p className="text-xs text-muted-foreground font-medium">Draft Berjalan</p>
                                <p className="text-2xl font-bold num text-foreground mt-1">
                                    {stats.draft_count}
                                </p>
                            </div>
                            <div className="p-2.5 rounded-lg bg-muted text-muted-foreground">
                                <RotateCcw className="size-5" />
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Quick Filter Tabs by Opname Type */}
                <QuickFilterTabs
                    value={opnameType}
                    onChange={handleQuickTypeChange}
                    options={[
                        { value: 'ALL', label: 'Semua Tipe' },
                        { value: 'KAS_KECIL', label: 'Kas Kecil' },
                        { value: 'KAS_BESAR', label: 'Kas Besar' },
                        { value: 'ACTIVE_SELLING', label: 'Active Selling' },
                        { value: 'MATERAI', label: 'Stok Materai' },
                        { value: 'GIFT_VOUCHER', label: 'Gift Voucher' },
                    ]}
                />

                {/* Responsive Filter Bar */}
                <ResponsiveFilterBar
                    searchValue={search}
                    onSearchChange={setSearch}
                    onSearchSubmit={applyFilters}
                    searchPlaceholder="Cari nomor opname..."
                    activeFilterCount={
                        (isSystemAdmin && storeId !== 'ALL' ? 1 : 0) +
                        (status !== 'ALL' ? 1 : 0) +
                        (dateFrom ? 1 : 0) +
                        (dateTo ? 1 : 0)
                    }
                    hasAnyFilter={hasActiveFilters}
                    onApply={applyFilters}
                    onReset={resetFilters}
                    sheetTitle="Filter Riwayat Opname"
                    totalLabel={
                        <span>
                            Total <strong className="text-foreground num">{sessions.total}</strong> sesi
                        </span>
                    }
                    mobileFilters={
                        <>
                            {isSystemAdmin && stores.length > 0 && (
                                <div className="flex flex-col gap-1.5">
                                    <label className="text-xs font-semibold text-foreground">Toko</label>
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
                            <div className="flex flex-col gap-1.5">
                                <label className="text-xs font-semibold text-foreground">Status</label>
                                <Select value={status} onValueChange={setStatus}>
                                    <SelectTrigger className="w-full h-10 text-base">
                                        <SelectValue placeholder="Semua Status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ALL">Semua Status</SelectItem>
                                        <SelectItem value="DRAFT">Draft</SelectItem>
                                        <SelectItem value="SUBMITTED">Menunggu Konfirmasi PIC</SelectItem>
                                        <SelectItem value="CONFIRMED_PIC">Menunggu Persetujuan SS</SelectItem>
                                        <SelectItem value="VERIFIED_SS">Menunggu Mengetahui SM</SelectItem>
                                        <SelectItem value="APPROVED">Disetujui Final</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="grid grid-cols-2 gap-2.5">
                                <div className="flex flex-col gap-1.5">
                                    <label className="text-xs font-semibold text-foreground">Dari Tanggal</label>
                                    <Input
                                        type="date"
                                        value={dateFrom}
                                        onChange={(e) => setDateFrom(e.target.value)}
                                        className="h-10 text-sm"
                                    />
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <label className="text-xs font-semibold text-foreground">Sampai Tanggal</label>
                                    <Input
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
                        <div className={isSystemAdmin && stores.length > 0 ? 'grid grid-cols-2 lg:grid-cols-7 gap-3 items-end' : 'grid grid-cols-2 lg:grid-cols-6 gap-3 items-end'}>
                            <div className="col-span-2">
                                <label className="text-xs font-medium text-muted-foreground mb-1 block">
                                    Cari No. Opname
                                </label>
                                <div className="relative">
                                    <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                                    <Input
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        onKeyDown={handleKeyDown}
                                        placeholder="001/KKCL/..."
                                        className="text-xs pl-9 h-9"
                                    />
                                </div>
                            </div>

                            {isSystemAdmin && stores.length > 0 && (
                                <div>
                                    <label className="text-xs font-medium text-muted-foreground mb-1 block">
                                        Toko
                                    </label>
                                    <Select value={storeId} onValueChange={setStoreId}>
                                        <SelectTrigger className="w-full text-xs h-9">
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

                            <div>
                                <label className="text-xs font-medium text-muted-foreground mb-1 block">
                                    Status
                                </label>
                                <Select value={status} onValueChange={setStatus}>
                                    <SelectTrigger className="w-full text-xs h-9">
                                        <SelectValue placeholder="Semua Status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ALL">Semua Status</SelectItem>
                                        <SelectItem value="DRAFT">Draft</SelectItem>
                                        <SelectItem value="SUBMITTED">Menunggu Konfirmasi PIC</SelectItem>
                                        <SelectItem value="CONFIRMED_PIC">Menunggu Persetujuan SS</SelectItem>
                                        <SelectItem value="VERIFIED_SS">Menunggu Mengetahui SM</SelectItem>
                                        <SelectItem value="APPROVED">Disetujui Final</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div>
                                <label className="text-xs font-medium text-muted-foreground mb-1 block">
                                    Dari Tanggal
                                </label>
                                <Input
                                    type="date"
                                    value={dateFrom}
                                    onChange={(e) => setDateFrom(e.target.value)}
                                    className="text-xs h-9"
                                />
                            </div>

                            <div>
                                <label className="text-xs font-medium text-muted-foreground mb-1 block">
                                    Sampai Tanggal
                                </label>
                                <Input
                                    type="date"
                                    value={dateTo}
                                    onChange={(e) => setDateTo(e.target.value)}
                                    className="text-xs h-9"
                                />
                            </div>

                            <div className="flex items-end gap-2">
                                <Button
                                    onClick={applyFilters}
                                    size="sm"
                                    className="h-9 px-3 text-xs font-medium flex-1"
                                >
                                    Filter
                                </Button>
                                <Button
                                    onClick={resetFilters}
                                    variant="outline"
                                    size="icon"
                                    className="size-9 text-muted-foreground shrink-0"
                                    title="Reset filter"
                                    aria-label="Reset filter"
                                >
                                    <RotateCcw className="size-4" />
                                </Button>
                            </div>
                        </div>
                    }
                />

                {/* Single-Border Data Table (>= lg) & Mobile/Tablet Cards (< lg) */}
                <div className="flex flex-col gap-3">
                    <div className="hidden lg:block">
                        <DataTable>
                            <DataTableHead>
                                <tr>
                                    <DataTableHeaderCell
                                        sortable
                                        sortField="opname_number"
                                        currentSort={filters.sort || 'date'}
                                        currentDirection={filters.direction || 'desc'}
                                        onSort={handleSort}
                                    >
                                        No. Opname
                                    </DataTableHeaderCell>
                                    <DataTableHeaderCell
                                        sortable
                                        sortField="date"
                                        currentSort={filters.sort || 'date'}
                                        currentDirection={filters.direction || 'desc'}
                                        onSort={handleSort}
                                    >
                                        Tanggal
                                    </DataTableHeaderCell>
                                    <DataTableHeaderCell>Petugas</DataTableHeaderCell>
                                    <DataTableHeaderCell align="right">Kas Fisik</DataTableHeaderCell>
                                    <DataTableHeaderCell align="right">Bon Gantung</DataTableHeaderCell>
                                    <DataTableHeaderCell align="right">Saldo BRI</DataTableHeaderCell>
                                    <DataTableHeaderCell align="right">Total Aktual</DataTableHeaderCell>
                                    <DataTableHeaderCell align="right">Plafon / Target</DataTableHeaderCell>
                                    <DataTableHeaderCell
                                        align="right"
                                        sortable
                                        sortField="current_variance_cents"
                                        currentSort={filters.sort || 'date'}
                                        currentDirection={filters.direction || 'desc'}
                                        onSort={handleSort}
                                    >
                                        Selisih
                                    </DataTableHeaderCell>
                                    <DataTableHeaderCell
                                        align="center"
                                        sortable
                                        sortField="status"
                                        currentSort={filters.sort || 'date'}
                                        currentDirection={filters.direction || 'desc'}
                                        onSort={handleSort}
                                    >
                                        Status
                                    </DataTableHeaderCell>
                                    <DataTableHeaderCell align="center">Aksi</DataTableHeaderCell>
                                </tr>
                            </DataTableHead>
                            <DataTableBody>
                                {sessions.data.length === 0 ? (
                                    <DataTableEmpty
                                        colSpan={11}
                                        icon={<Coins className="size-10 text-muted-foreground/50 stroke-1" />}
                                        message="Tidak ada sesi cash opname yang ditemukan"
                                        description="Coba ubah kata kunci pencarian atau reset filter untuk melihat data lainnya."
                                        action={
                                            <div className="flex items-center gap-2 mt-1">
                                                {hasActiveFilters && (
                                                    <Button variant="outline" size="sm" onClick={resetFilters} className="text-xs h-9">
                                                        Reset Filter
                                                    </Button>
                                                )}
                                                {canCreate && (
                                                    <Button asChild size="sm" className="text-xs h-9 gap-1.5">
                                                        <Link href="/opname/active">Mulai Sesi Opname</Link>
                                                    </Button>
                                                )}
                                            </div>
                                        }
                                    />
                                ) : (
                                    sessions.data.map((session: CashOpnameSession) => (
                                        <DataTableRow key={session.id}>
                                            <DataTableCell className="font-mono font-bold text-foreground">
                                                <Link
                                                    href={`/opname/${session.id}`}
                                                    className="hover:text-blue-600 transition-colors hover:underline"
                                                >
                                                    {session.opname_number}
                                                </Link>
                                                {isSystemAdmin && session.store && (
                                                    <span className="block text-[10px] font-normal text-muted-foreground mt-0.5">
                                                        {session.store.code} · {session.store.name}
                                                    </span>
                                                )}
                                            </DataTableCell>
                                            <DataTableCell className="text-muted-foreground whitespace-nowrap">
                                                {formatDateOnly(session.date)}
                                            </DataTableCell>
                                            <DataTableCell>
                                                <div className="font-medium text-foreground">
                                                    {session.created_by?.name || 'SAC'}
                                                </div>
                                                <div className="text-[10px] text-muted-foreground">
                                                    {session.cash_holder ? `PIC: ${session.cash_holder.name}` : 'PIC: -'}
                                                    {session.verified_by_ss ? ` · SS: ${session.verified_by_ss.name}` : ''}
                                                </div>
                                            </DataTableCell>
                                            <DataTableCell align="right" mono className="text-emerald-600 dark:text-emerald-400 font-semibold whitespace-nowrap">
                                                {formatMoney(session.physical_total_cents)}
                                            </DataTableCell>
                                            <DataTableCell align="right" mono className="text-purple-600 dark:text-purple-400 whitespace-nowrap">
                                                {formatMoney(session.vouchers_total_cents)}
                                            </DataTableCell>
                                            <DataTableCell align="right" mono className="text-blue-600 dark:text-blue-400 whitespace-nowrap">
                                                {formatMoney(session.bri_clean_balance_cents)}
                                            </DataTableCell>
                                            <DataTableCell align="right" mono className="font-bold text-foreground whitespace-nowrap">
                                                {formatMoney(session.total_actual_cents)}
                                            </DataTableCell>
                                            <DataTableCell align="right" mono className="text-muted-foreground whitespace-nowrap">
                                                {formatMoney(session.target_reconciled_cents)}
                                            </DataTableCell>
                                            <DataTableCell align="right" whitespace-nowrap>
                                                <span
                                                    className={`font-mono font-extrabold ${
                                                        session.variance_status === 'BALANCED'
                                                            ? 'text-emerald-600 dark:text-emerald-400'
                                                            : session.variance_status === 'SURPLUS'
                                                            ? 'text-indigo-600 dark:text-indigo-400'
                                                            : 'text-red-600 dark:text-red-400'
                                                    }`}
                                                >
                                                    {session.current_variance_cents > 0 ? '+' : ''}
                                                    {formatMoney(session.current_variance_cents)}
                                                </span>
                                            </DataTableCell>
                                            <DataTableCell align="center" className="whitespace-nowrap">
                                                <StatusBadge status={getOpnameStatusKey(session.status)} />
                                            </DataTableCell>
                                            <DataTableCell align="center" className="whitespace-nowrap">
                                                <Button asChild variant="ghost" size="sm" className="h-8 px-2.5 text-xs text-primary hover:bg-primary/10 font-medium gap-1">
                                                    <Link href={`/opname/${session.id}`}>
                                                        <Eye className="size-3.5" />
                                                        Detail
                                                    </Link>
                                                </Button>
                                            </DataTableCell>
                                        </DataTableRow>
                                    ))
                                )}
                            </DataTableBody>
                        </DataTable>
                    </div>

                    {/* Mobile & Tablet View (< lg) */}
                    <div className="lg:hidden">
                        {sessions.data.length === 0 ? (
                            <div className="rounded-xl border border-border bg-card p-8 text-center flex flex-col items-center justify-center gap-2 shadow-xs">
                                <Coins className="size-10 text-muted-foreground/50 stroke-1 mb-1" />
                                <p className="text-sm font-semibold text-foreground">Tidak ada sesi cash opname yang ditemukan</p>
                                <p className="text-xs text-muted-foreground">Coba ubah kata kunci pencarian atau reset filter.</p>
                                <div className="flex items-center gap-2 mt-3">
                                    {hasActiveFilters && (
                                        <Button variant="outline" size="sm" onClick={resetFilters} className="text-xs h-10">
                                            Reset Filter
                                        </Button>
                                    )}
                                    {canCreate && (
                                        <Button asChild size="sm" className="text-xs h-10 gap-1.5">
                                            <Link href="/opname/active">Mulai Opname</Link>
                                        </Button>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <DataTableMobileList breakpoint="lg">
                                {sessions.data.map((session: CashOpnameSession) => (
                                    <DataTableMobileCard key={session.id}>
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span className="font-mono font-bold text-xs text-foreground">
                                                    {session.opname_number}
                                                </span>
                                                <Badge variant="secondary" className="text-[11px] font-medium">
                                                    {getOpnameTypeLabel(session.opname_type)}
                                                </Badge>
                                            </div>
                                            <StatusBadge status={session.status} />
                                        </div>
                                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                                            <span>{formatDateOnly(session.date)}</span>
                                            <span>{session.created_by?.name || 'Kasir'}</span>
                                        </div>
                                        <div className="grid grid-cols-2 gap-2 text-xs py-2 px-2.5 bg-muted/40 rounded-lg border border-border/60">
                                            <div>
                                                <span className="text-muted-foreground block text-[11px]">Total Aktual</span>
                                                <span className="font-mono num font-semibold text-foreground">
                                                    {formatMoney(session.total_actual_cents)}
                                                </span>
                                            </div>
                                            <div>
                                                <span className="text-muted-foreground block text-[11px]">Selisih</span>
                                                <span
                                                    className={`font-mono num font-bold ${
                                                        session.variance_status === 'BALANCED'
                                                            ? 'text-emerald-600 dark:text-emerald-400'
                                                            : session.variance_status === 'SURPLUS'
                                                            ? 'text-indigo-600 dark:text-indigo-400'
                                                            : 'text-red-600 dark:text-red-400'
                                                    }`}
                                                >
                                                    {session.current_variance_cents > 0 ? '+' : ''}
                                                    {formatMoney(session.current_variance_cents)}
                                                </span>
                                            </div>
                                        </div>
                                        <div className="flex items-center justify-end pt-1">
                                            <Button asChild variant="outline" size="sm" className="w-full h-10 text-xs gap-1.5 text-primary">
                                                <Link href={`/opname/${session.id}`}>
                                                    <Eye className="size-3.5" />
                                                    Lihat Detail Sesi
                                                </Link>
                                            </Button>
                                        </div>
                                    </DataTableMobileCard>
                                ))}
                            </DataTableMobileList>
                        )}
                    </div>

                    {/* Standardized Responsive Pagination */}
                    <div className="rounded-xl border border-border bg-card shadow-xs">
                        <Pagination
                            links={sessions.links}
                            currentPage={sessions.current_page}
                            lastPage={sessions.last_page}
                            from={sessions.from}
                            to={sessions.to}
                            total={sessions.total}
                            className="border-t-0"
                        />
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
