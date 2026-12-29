import React, { useEffect, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Plus,
    Search,
    Filter,
    Receipt,
    Eye,
    RefreshCw,
    FileSpreadsheet,
    CheckCircle,
    ShieldAlert,
    Pencil,
    CopyPlus,
    Banknote,
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent } from '@/components/ui/card';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { StatusBadge, getCategoryLabel } from '@/components/shared/StatusBadge';
import { PageHeader } from '@/components/shared/PageHeader';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { QuickFilterTabs } from '@/components/shared/QuickFilterTabs';
import { ResponsiveFilterBar } from '@/components/shared/ResponsiveFilterBar';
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
import { Pagination } from '@/components/shared/Pagination';
import { getActivePerPageParam } from '@/lib/list-url-memory';
import { formatMoney } from '@/lib/money';
import { PaginatedVouchers, PettyCashCategoryItem } from '@/types/voucher';
import { isRequesterRole, PageProps, Store, User } from '@/types/auth';

interface VoucherIndexProps {
    vouchers: PaginatedVouchers;
    stores?: Store[];
    filters: {
        store_id?: string;
        status?: string;
        category?: string;
        requester_id?: string;
        date_from?: string;
        date_to?: string;
        search?: string;
        sort?: string;
        direction?: 'asc' | 'desc';
    };
    categories: (string | PettyCashCategoryItem)[];
    requesters: Pick<User, 'id' | 'name' | 'nik' | 'role'>[];
}

export default function VoucherIndexPage({
    vouchers,
    stores = [],
    filters,
    categories,
    requesters,
}: VoucherIndexProps) {
    const { auth } = usePage<PageProps>().props;
    const currentUser = auth.user;
    const isSystemAdmin = currentUser?.role === 'SYSTEM_ADMIN';
    const isRequester = isRequesterRole(currentUser?.role);
    const canCreateRole = Boolean(currentUser && (isRequester || ['SS', 'SAC', 'SM'].includes(currentUser.role)));
    const canViewSettlementRole = Boolean(currentUser && ['SAC', 'SS', 'SM', 'SYSTEM_ADMIN'].includes(currentUser.role));
    const canApproveRole = Boolean(currentUser && ['SS', 'SAC', 'SM'].includes(currentUser.role));
    const canExportRole = Boolean(currentUser && ['SAC', 'SS', 'SM', 'SYSTEM_ADMIN'].includes(currentUser.role));
    const canReissueBulkRole = Boolean(currentUser && ['SAC', 'SM'].includes(currentUser.role));
    const canDisburseRole = Boolean(currentUser && currentUser.role === 'SAC');
    const canSelectRows = canApproveRole || canExportRole || canReissueBulkRole || canDisburseRole;

    const [search, setSearch] = useState(filters.search || '');
    const [storeId, setStoreId] = useState(filters.store_id || 'ALL');
    const [status, setStatus] = useState(filters.status || 'ALL');
    const [category, setCategory] = useState(filters.category || 'ALL');
    const [requesterId, setRequesterId] = useState(filters.requester_id || 'ALL');
    const [dateFrom, setDateFrom] = useState(filters.date_from || '');
    const [dateTo, setDateTo] = useState(filters.date_to || '');
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
    const [isBulkApproving, setIsBulkApproving] = useState(false);
    const [bulkReissueConfirmOpen, setBulkReissueConfirmOpen] = useState(false);
    const [isBulkReissuing, setIsBulkReissuing] = useState(false);
    const [bulkDisburseConfirmOpen, setBulkDisburseConfirmOpen] = useState(false);
    const [isBulkDisbursing, setIsBulkDisbursing] = useState(false);

    useEffect(() => {
        setSearch(filters.search || '');
        setStoreId(filters.store_id || 'ALL');
        setStatus(filters.status || 'ALL');
        setCategory(filters.category || 'ALL');
        setRequesterId(filters.requester_id || 'ALL');
        setDateFrom(filters.date_from || '');
        setDateTo(filters.date_to || '');
        setSelectedIds([]);
    }, [
        vouchers.current_page,
        filters.store_id,
        filters.status,
        filters.category,
        filters.requester_id,
        filters.search,
        filters.date_from,
        filters.date_to,
    ]);

    const isAllSelected =
        vouchers.data.length > 0 &&
        vouchers.data.every((v) => selectedIds.includes(v.id));

    const selectedVouchers = vouchers.data.filter((v) => selectedIds.includes(v.id));

    const selectedTotalAmount = selectedVouchers.reduce((sum, v) => sum + v.amount_cents, 0);

    const approvableSelected = canApproveRole
        ? selectedVouchers.filter(
              (v) => v.status === 'SUBMITTED' && v.requester_id !== currentUser?.id
          )
        : [];

    const approvableTotalAmount = approvableSelected.reduce((sum, v) => sum + v.amount_cents, 0);

    const selfSubmittedSelectedCount = canApproveRole
        ? selectedVouchers.filter(
              (v) => v.status === 'SUBMITTED' && v.requester_id === currentUser?.id
          ).length
        : 0;

    const skippedApprovalCount = selectedVouchers.length - approvableSelected.length;

    const reissuableSelected = canReissueBulkRole
        ? selectedVouchers.filter(
              (v) =>
                  v.status === 'REFUNDED' &&
                  !v.active_reissue &&
                  Boolean(v.receipt_image_url)
          )
        : [];
    const reissuableTotalAmount = reissuableSelected.reduce((sum, v) => sum + v.amount_cents, 0);
    const skippedReissueCount = selectedVouchers.length - reissuableSelected.length;

    const disbursableSelected = canDisburseRole
        ? selectedVouchers.filter((v) => v.status === 'APPROVED_SS')
        : [];
    const disbursableTotalAmount = disbursableSelected.reduce((sum, v) => sum + v.amount_cents, 0);
    const skippedDisburseCount = selectedVouchers.length - disbursableSelected.length;

    const handleBulkApprove = () => {
        if (approvableSelected.length === 0) return;

        setIsBulkApproving(true);
        router.post(
            '/vouchers/bulk-approve',
            { voucher_ids: approvableSelected.map((v) => v.id) },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSelectedIds([]);
                    setBulkConfirmOpen(false);
                },
                onFinish: () => setIsBulkApproving(false),
            }
        );
    };

    const handleBulkReissue = () => {
        if (reissuableSelected.length === 0) return;

        setIsBulkReissuing(true);
        router.post(
            '/vouchers/bulk-reissue',
            { voucher_ids: reissuableSelected.map((v) => v.id) },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSelectedIds([]);
                    setBulkReissueConfirmOpen(false);
                },
                onFinish: () => setIsBulkReissuing(false),
            }
        );
    };

    const handleBulkDisburse = () => {
        if (disbursableSelected.length === 0) return;

        setIsBulkDisbursing(true);
        router.post(
            '/vouchers/bulk-disburse',
            { voucher_ids: disbursableSelected.map((v) => v.id) },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setSelectedIds([]);
                    setBulkDisburseConfirmOpen(false);
                },
                onFinish: () => setIsBulkDisbursing(false),
            }
        );
    };

    const handleSelectAll = () => {
        if (isAllSelected) {
            setSelectedIds([]);
        } else {
            setSelectedIds(vouchers.data.map((v) => v.id));
        }
    };

    const handleToggleRow = (id: string) => {
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const handleSort = (field: string) => {
        const currentSort = filters.sort || 'created_at';
        const isCurrent = currentSort === field;
        const nextDirection = isCurrent && filters.direction === 'asc' ? 'desc' : 'asc';
        router.get(
            '/vouchers',
            {
                search: search || undefined,
                store_id: isSystemAdmin && storeId !== 'ALL' ? storeId : undefined,
                status: status !== 'ALL' ? status : undefined,
                category: category !== 'ALL' ? category : undefined,
                requester_id: !isRequester && requesterId !== 'ALL' ? requesterId : undefined,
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
            '/vouchers',
            {
                search: search || undefined,
                store_id: isSystemAdmin && storeId !== 'ALL' ? storeId : undefined,
                status: status !== 'ALL' ? status : undefined,
                category: category !== 'ALL' ? category : undefined,
                requester_id: !isRequester && requesterId !== 'ALL' ? requesterId : undefined,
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
        setStoreId('ALL');
        setStatus('ALL');
        setCategory('ALL');
        setRequesterId('ALL');
        setDateFrom('');
        setDateTo('');
        setSelectedIds([]);
        const perPage = getActivePerPageParam();
        router.get('/vouchers', perPage ? { per_page: perPage } : {});
    };

    const handleQuickStatusChange = (nextStatus: string) => {
        setStatus(nextStatus);
        router.get(
            '/vouchers',
            {
                search: search || undefined,
                store_id: isSystemAdmin && storeId !== 'ALL' ? storeId : undefined,
                status: nextStatus !== 'ALL' ? nextStatus : undefined,
                category: category !== 'ALL' ? category : undefined,
                requester_id: !isRequester && requesterId !== 'ALL' ? requesterId : undefined,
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

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            applyFilters();
        }
    };

    return (
        <AppLayout>
            <Head title={isRequester ? 'Bon Saya' : 'Daftar Bon Kas Kecil'} />

            <div className={selectedIds.length > 0 ? 'flex flex-col gap-5 pb-24' : 'flex flex-col gap-5'}>
                <PageHeader
                    title={isRequester ? 'Bon Saya' : 'Daftar Bon Kas Kecil'}
                    icon={Receipt}
                    description={
                        isRequester
                            ? 'Riwayat pengajuan, status persetujuan, dan pencairan bon Anda'
                            : 'Pengajuan, persetujuan, dan pencairan bon kas kecil'
                    }
                >
                    {canExportRole && (
                        <Button asChild variant="outline" size="sm" className="gap-1.5 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950 font-semibold shadow-xs">
                            <a
                                href={`/vouchers/export?${new URLSearchParams({
                                    ...(isSystemAdmin && storeId !== 'ALL' ? { store_id: storeId } : {}),
                                    status: status !== 'ALL' ? status : '',
                                    category: category !== 'ALL' ? category : '',
                                    requester_id: requesterId !== 'ALL' ? requesterId : '',
                                    date_from: dateFrom,
                                    date_to: dateTo,
                                    search: search,
                                }).toString()}`}
                                download
                            >
                                <FileSpreadsheet className="size-4" />
                                Ekspor Excel
                            </a>
                        </Button>
                    )}
                    {canCreateRole && (
                        <Button asChild size="sm" className="gap-2 shadow-xs">
                            <Link href="/vouchers/create">
                                <Plus className="size-4" />
                                Ajukan Bon Baru
                            </Link>
                        </Button>
                    )}
                </PageHeader>

                {/* Quick Status Tabs */}
                <QuickFilterTabs
                    value={status}
                    onChange={handleQuickStatusChange}
                    options={[
                        { value: 'ALL', label: 'Semua' },
                        { value: 'DRAFT', label: 'Draft' },
                        { value: 'SUBMITTED', label: 'Menunggu' },
                        { value: 'APPROVED_SS', label: 'Siap Dicairkan' },
                        { value: 'DISBURSED', label: 'Sudah Dicairkan' },
                        { value: 'SETTLED', label: 'Selesai Direkap' },
                        { value: 'REJECTED', label: 'Ditolak' },
                        { value: 'REJECTED_REFUND_PENDING', label: 'Wajib Pengembalian' },
                        { value: 'REFUNDED', label: 'Dana Dikembalikan' },
                    ]}
                />

                {/* Responsive Filter Toolbar (Compact Search+Sheet on mobile, Inline Card on desktop) */}
                <ResponsiveFilterBar
                    searchValue={search}
                    onSearchChange={setSearch}
                    onSearchSubmit={applyFilters}
                    searchPlaceholder="Cari nomor bon atau keperluan..."
                    activeFilterCount={
                        (isSystemAdmin && storeId !== 'ALL' ? 1 : 0) +
                        (category !== 'ALL' ? 1 : 0) +
                        (!isRequester && requesterId !== 'ALL' ? 1 : 0) +
                        (dateFrom ? 1 : 0) +
                        (dateTo ? 1 : 0)
                    }
                    hasAnyFilter={Boolean(
                        search ||
                            (isSystemAdmin && storeId !== 'ALL') ||
                            status !== 'ALL' ||
                            category !== 'ALL' ||
                            (!isRequester && requesterId !== 'ALL') ||
                            dateFrom ||
                            dateTo
                    )}
                    onApply={applyFilters}
                    onReset={resetFilters}
                    sheetTitle="Filter Bon Kas Kecil"
                    totalLabel={
                        <span>
                            Ditemukan <strong className="text-foreground num">{vouchers.total}</strong> transaksi
                        </span>
                    }
                    mobileFilters={
                        <>
                            {isSystemAdmin && stores.length > 0 && (
                                <div className="flex flex-col gap-1.5">
                                    <Label htmlFor="voucher-store-m" className="text-xs font-semibold text-foreground">
                                        Toko
                                    </Label>
                                    <Select value={storeId} onValueChange={(val) => setStoreId(val)}>
                                        <SelectTrigger id="voucher-store-m" className="w-full h-10 text-base">
                                            <SelectValue placeholder="Semua Toko" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="ALL" className="text-xs font-medium">Semua Toko</SelectItem>
                                            {stores.map((s) => (
                                                <SelectItem key={s.id} value={s.id} className="text-xs">
                                                    {s.code} — {s.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}
                            <div className="flex flex-col gap-1.5">
                                <Label htmlFor="voucher-category-m" className="text-xs font-semibold text-foreground">
                                    Kategori
                                </Label>
                                <Select value={category} onValueChange={(val) => setCategory(val)}>
                                    <SelectTrigger id="voucher-category-m" className="w-full h-10 text-base">
                                        <SelectValue placeholder="Semua Kategori" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ALL" className="text-xs font-medium">Semua Kategori</SelectItem>
                                        {categories.map((c) => {
                                            const code = typeof c === 'string' ? c : c.code;
                                            const name = typeof c === 'string' ? c : c.name;
                                            return (
                                                <SelectItem key={code} value={code} className="text-xs">
                                                    {name}
                                                </SelectItem>
                                            );
                                        })}
                                    </SelectContent>
                                </Select>
                            </div>

                            {requesters.length > 0 && (
                                <div className="flex flex-col gap-1.5">
                                    <Label htmlFor="voucher-requester-m" className="text-xs font-semibold text-foreground">
                                        Pemohon
                                    </Label>
                                    <Select value={requesterId} onValueChange={(val) => setRequesterId(val)}>
                                        <SelectTrigger id="voucher-requester-m" className="w-full h-10 text-base">
                                            <SelectValue placeholder="Semua Pemohon" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="ALL" className="text-xs font-medium">Semua Pemohon</SelectItem>
                                            {requesters.map((req) => (
                                                <SelectItem key={req.id} value={req.id} className="text-xs">
                                                    {req.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-2.5">
                                <div className="flex flex-col gap-1.5">
                                    <Label htmlFor="voucher-date-from-m" className="text-xs font-semibold text-foreground">
                                        Dari Tanggal
                                    </Label>
                                    <Input
                                        id="voucher-date-from-m"
                                        type="date"
                                        value={dateFrom}
                                        onChange={(e) => setDateFrom(e.target.value)}
                                        className="h-10 text-sm"
                                    />
                                </div>
                                <div className="flex flex-col gap-1.5">
                                    <Label htmlFor="voucher-date-to-m" className="text-xs font-semibold text-foreground">
                                        Sampai Tanggal
                                    </Label>
                                    <Input
                                        id="voucher-date-to-m"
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
                            <div className="grid grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                                {/* Search */}
                                <div className={isSystemAdmin && stores.length > 0 ? 'col-span-2 lg:col-span-2 flex flex-col gap-1' : 'col-span-2 lg:col-span-4 flex flex-col gap-1'}>
                                    <Label htmlFor="voucher-search" className="text-xs font-medium text-muted-foreground">
                                        Cari Bon
                                    </Label>
                                    <div className="relative">
                                        <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                                        <Input
                                            id="voucher-search"
                                            placeholder="Nomor bon atau keperluan..."
                                            value={search}
                                            onChange={(e) => setSearch(e.target.value)}
                                            onKeyDown={handleKeyDown}
                                            className="pl-9 h-9 text-xs"
                                        />
                                    </div>
                                </div>

                                {isSystemAdmin && stores.length > 0 && (
                                    <div className="lg:col-span-2 flex flex-col gap-1">
                                        <Label htmlFor="voucher-store" className="text-xs font-medium text-muted-foreground">
                                            Toko
                                        </Label>
                                        <Select value={storeId} onValueChange={(val) => setStoreId(val)}>
                                            <SelectTrigger id="voucher-store" className="w-full h-9 text-xs">
                                                <SelectValue placeholder="Semua Toko" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="ALL" className="text-xs font-medium">Semua Toko</SelectItem>
                                                {stores.map((s) => (
                                                    <SelectItem key={s.id} value={s.id} className="text-xs">
                                                        {s.code} — {s.name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                )}

                                {/* Category Filter */}
                                <div className="lg:col-span-2 flex flex-col gap-1">
                                    <Label htmlFor="voucher-category" className="text-xs font-medium text-muted-foreground">
                                        Kategori
                                    </Label>
                                    <Select value={category} onValueChange={(val) => setCategory(val)}>
                                        <SelectTrigger id="voucher-category" className="w-full h-9 text-xs">
                                            <SelectValue placeholder="Semua Kategori" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="ALL" className="text-xs font-medium">Semua Kategori</SelectItem>
                                            {categories.map((c) => {
                                                const code = typeof c === 'string' ? c : c.code;
                                                const name = typeof c === 'string' ? c : c.name;
                                                return (
                                                    <SelectItem key={code} value={code} className="text-xs">
                                                        {name}
                                                    </SelectItem>
                                                );
                                            })}
                                        </SelectContent>
                                    </Select>
                                </div>

                                {/* Requester Filter */}
                                {requesters.length > 0 && (
                                    <div className="lg:col-span-2 flex flex-col gap-1">
                                        <Label htmlFor="voucher-requester" className="text-xs font-medium text-muted-foreground">
                                            Pemohon
                                        </Label>
                                        <Select value={requesterId} onValueChange={(val) => setRequesterId(val)}>
                                            <SelectTrigger id="voucher-requester" className="w-full h-9 text-xs">
                                                <SelectValue placeholder="Semua Pemohon" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="ALL" className="text-xs font-medium">Semua Pemohon</SelectItem>
                                                {requesters.map((req) => (
                                                    <SelectItem key={req.id} value={req.id} className="text-xs">
                                                        {req.name}
                                                    </SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                )}

                                {/* Date From */}
                                <div className={requesters.length > 0 ? 'lg:col-span-2 flex flex-col gap-1' : 'lg:col-span-3 flex flex-col gap-1'}>
                                    <Label htmlFor="voucher-date-from" className="text-xs font-medium text-muted-foreground">
                                        Dari Tanggal
                                    </Label>
                                    <Input
                                        id="voucher-date-from"
                                        type="date"
                                        value={dateFrom}
                                        onChange={(e) => setDateFrom(e.target.value)}
                                        className="h-9 text-xs"
                                    />
                                </div>

                                {/* Date To */}
                                <div className={requesters.length > 0 ? 'lg:col-span-2 flex flex-col gap-1' : 'lg:col-span-3 flex flex-col gap-1'}>
                                    <Label htmlFor="voucher-date-to" className="text-xs font-medium text-muted-foreground">
                                        Sampai Tanggal
                                    </Label>
                                    <Input
                                        id="voucher-date-to"
                                        type="date"
                                        value={dateTo}
                                        onChange={(e) => setDateTo(e.target.value)}
                                        className="h-9 text-xs"
                                    />
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
                                <span className="text-xs text-muted-foreground">
                                    Ditemukan <strong className="text-foreground num">{vouchers.total}</strong> transaksi
                                </span>
                                <div className="flex items-center gap-2">
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={resetFilters}
                                        className="text-xs h-9 gap-1.5"
                                    >
                                        <RefreshCw className="size-3.5" />
                                        Reset
                                    </Button>
                                    <Button
                                        size="sm"
                                        onClick={applyFilters}
                                        className="text-xs h-9 gap-1.5"
                                    >
                                        <Filter className="size-3.5" />
                                        Terapkan Filter
                                    </Button>
                                </div>
                            </div>
                        </>
                    }
                />

                {/* Voucher Data Table — Single-Border Container */}
                <div className="flex flex-col gap-3">
                    {/* Desktop Table View (>= lg) */}
                    <div className="hidden lg:block">
                        <DataTable>
                            <DataTableHead>
                                <tr>
                                    {canSelectRows && (
                                        <DataTableHeaderCell className="w-10 px-3">
                                            <Checkbox
                                                checked={isAllSelected}
                                                onCheckedChange={handleSelectAll}
                                                aria-label="Pilih semua baris"
                                            />
                                        </DataTableHeaderCell>
                                    )}
                                    <DataTableHeaderCell
                                        sortable
                                        sortField="voucher_number"
                                        currentSort={filters.sort || 'created_at'}
                                        currentDirection={filters.direction || 'desc'}
                                        onSort={handleSort}
                                    >
                                        No. Bon
                                    </DataTableHeaderCell>
                                    <DataTableHeaderCell
                                        sortable
                                        sortField="receipt_date"
                                        currentSort={filters.sort || 'created_at'}
                                        currentDirection={filters.direction || 'desc'}
                                        onSort={handleSort}
                                    >
                                        Tanggal
                                    </DataTableHeaderCell>
                                    {!isRequester && <DataTableHeaderCell>Pemohon</DataTableHeaderCell>}
                                    <DataTableHeaderCell
                                        sortable
                                        sortField="category"
                                        currentSort={filters.sort || 'created_at'}
                                        currentDirection={filters.direction || 'desc'}
                                        onSort={handleSort}
                                    >
                                        Kategori
                                    </DataTableHeaderCell>
                                    <DataTableHeaderCell>Keperluan</DataTableHeaderCell>
                                    <DataTableHeaderCell
                                        align="right"
                                        sortable
                                        sortField="amount_cents"
                                        currentSort={filters.sort || 'created_at'}
                                        currentDirection={filters.direction || 'desc'}
                                        onSort={handleSort}
                                    >
                                        Nominal
                                    </DataTableHeaderCell>
                                    <DataTableHeaderCell
                                        align="center"
                                        sortable
                                        sortField="status"
                                        currentSort={filters.sort || 'created_at'}
                                        currentDirection={filters.direction || 'desc'}
                                        onSort={handleSort}
                                    >
                                        Status
                                    </DataTableHeaderCell>
                                    <DataTableHeaderCell align="center">Aksi</DataTableHeaderCell>
                                </tr>
                            </DataTableHead>
                            <DataTableBody>
                                {vouchers.data.length === 0 ? (
                                    <DataTableEmpty
                                        colSpan={(canSelectRows ? 1 : 0) + (!isRequester ? 1 : 0) + 7}
                                        icon={<Receipt className="w-10 h-10 stroke-1" />}
                                        message={isRequester ? 'Belum ada pengajuan bon Anda' : 'Belum ada data bon kas kecil'}
                                        description={
                                            canCreateRole
                                                ? 'Sesuaikan filter pencarian atau buat pengajuan bon kas kecil baru.'
                                                : 'Sesuaikan filter pencarian untuk melihat data bon lainnya.'
                                        }
                                        action={
                                            <div className="flex items-center gap-2 mt-1">
                                                {(filters.search || filters.store_id || filters.status || filters.category || filters.requester_id || filters.date_from || filters.date_to) && (
                                                    <Button variant="outline" size="sm" onClick={resetFilters} className="text-xs h-8">
                                                        Reset Filter
                                                    </Button>
                                                )}
                                                {canCreateRole && (
                                                    <Button asChild size="sm" className="text-xs h-9 gap-1.5">
                                                        <Link href="/vouchers/create">
                                                            <Plus className="size-3.5" />
                                                            Ajukan Bon Baru
                                                        </Link>
                                                    </Button>
                                                )}
                                            </div>
                                        }
                                    />
                                ) : (
                                    vouchers.data.map((v) => {
                                        const isSelected = canSelectRows && selectedIds.includes(v.id);
                                        return (
                                            <DataTableRow key={v.id} selected={isSelected}>
                                                {canSelectRows && (
                                                    <DataTableCell className="w-10 px-3">
                                                        <Checkbox
                                                            checked={isSelected}
                                                            onCheckedChange={() => handleToggleRow(v.id)}
                                                            aria-label={`Pilih bon ${v.voucher_number}`}
                                                        />
                                                    </DataTableCell>
                                                )}
                                                <DataTableCell className="font-mono font-semibold text-primary">
                                                    <div>{v.voucher_number}</div>
                                                    {isSystemAdmin && v.store && (
                                                        <span className="block text-[10px] font-normal text-muted-foreground mt-0.5">
                                                            {v.store.code} · {v.store.name}
                                                        </span>
                                                    )}
                                                    {v.active_reissue && (
                                                        <Link
                                                            href={`/vouchers/${v.active_reissue.id}`}
                                                            className="block text-[10px] font-normal text-blue-600 dark:text-blue-400 hover:underline mt-0.5"
                                                            title={`Sudah diajukan ulang sebagai ${v.active_reissue.voucher_number}`}
                                                        >
                                                            → Pengganti: {v.active_reissue.voucher_number}
                                                        </Link>
                                                    )}
                                                    {v.reissued_from && (
                                                        <Link
                                                            href={`/vouchers/${v.reissued_from.id}`}
                                                            className="block text-[10px] font-normal text-muted-foreground hover:text-primary hover:underline mt-0.5"
                                                            title={`Pengajuan ulang dari ${v.reissued_from.voucher_number}`}
                                                        >
                                                            ↺ Ulang dari: {v.reissued_from.voucher_number}
                                                        </Link>
                                                    )}
                                                </DataTableCell>
                                                <DataTableCell className="text-muted-foreground whitespace-nowrap">
                                                    {new Date(v.receipt_date || v.created_at).toLocaleDateString('id-ID', {
                                                        day: '2-digit',
                                                        month: 'short',
                                                        year: 'numeric',
                                                    })}
                                                </DataTableCell>
                                                {!isRequester && (
                                                    <DataTableCell>
                                                        <div className="font-medium text-foreground">{v.requester?.name || '-'}</div>
                                                        <div className="text-[10px] text-muted-foreground font-mono">
                                                            {v.requester?.nik} ({v.requester?.role})
                                                        </div>
                                                    </DataTableCell>
                                                )}
                                                <DataTableCell>
                                                    <span className="font-mono text-[11px] bg-muted px-2 py-0.5 rounded">
                                                        {v.category}
                                                    </span>
                                                </DataTableCell>
                                                <DataTableCell className="max-w-xs truncate text-muted-foreground" title={v.purpose}>
                                                    {v.purpose}
                                                </DataTableCell>
                                                <DataTableCell align="right" mono className="font-bold text-foreground whitespace-nowrap">
                                                    {formatMoney(v.amount_cents)}
                                                </DataTableCell>
                                                <DataTableCell align="center" className="whitespace-nowrap">
                                                    <div className="flex flex-col items-center gap-0.5">
                                                        <StatusBadge status={v.status} />
                                                        {v.status === 'DISBURSED' && v.settlement && (
                                                            canViewSettlementRole ? (
                                                                <Link
                                                                    href={`/vouchers/settlements/${v.settlement.id}`}
                                                                    className="text-[11px] text-muted-foreground hover:text-primary transition-colors"
                                                                    title={`Tergabung dalam rekap ${v.settlement.settlement_number} (Menunggu Cair Pusat)`}
                                                                >
                                                                    Menunggu cair ·{' '}
                                                                    <span className="font-mono text-foreground/80">
                                                                        {v.settlement.settlement_number}
                                                                    </span>
                                                                </Link>
                                                            ) : (
                                                                <span className="text-[11px] text-muted-foreground">
                                                                    Menunggu cair ·{' '}
                                                                    <span className="font-mono text-foreground/80">
                                                                        {v.settlement.settlement_number}
                                                                    </span>
                                                                </span>
                                                            )
                                                        )}
                                                    </div>
                                                </DataTableCell>
                                                <DataTableCell align="center" className="whitespace-nowrap">
                                                    <div className="inline-flex items-center justify-center gap-1">
                                                        {v.status === 'DRAFT' && currentUser?.id === v.requester_id && (
                                                            <Button asChild variant="ghost" size="sm" className="h-8 px-2.5 text-xs gap-1">
                                                                <Link href={`/vouchers/${v.id}/edit`}>
                                                                    <Pencil className="size-3.5 text-muted-foreground" />
                                                                    Edit
                                                                </Link>
                                                            </Button>
                                                        )}
                                                        <Button asChild variant="ghost" size="sm" className="h-8 px-2.5 text-xs gap-1">
                                                            <Link href={`/vouchers/${v.id}`}>
                                                                <Eye className="size-3.5 text-muted-foreground" />
                                                                Detail
                                                            </Link>
                                                        </Button>
                                                    </div>
                                                </DataTableCell>
                                            </DataTableRow>
                                        );
                                    })
                                )}
                            </DataTableBody>
                        </DataTable>
                    </div>

                    {/* Mobile & Tablet Card List View (< lg) */}
                    <div className="lg:hidden flex flex-col gap-2">
                        {canSelectRows && vouchers.data.length > 0 && (
                            <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
                                <label className="inline-flex items-center gap-2 cursor-pointer py-1">
                                    <Checkbox
                                        checked={isAllSelected}
                                        onCheckedChange={handleSelectAll}
                                        aria-label="Pilih semua bon di halaman ini"
                                    />
                                    <span>Pilih semua ({vouchers.data.length} bon)</span>
                                </label>
                                <span>Ketuk kartu untuk memilih</span>
                            </div>
                        )}
                        {vouchers.data.length === 0 ? (
                            <div className="rounded-xl border border-border bg-card p-8 text-center flex flex-col items-center justify-center gap-2 shadow-xs">
                                <Receipt className="size-10 stroke-1 text-muted-foreground/60 mb-1" />
                                <p className="text-sm font-semibold text-foreground">
                                    {isRequester ? 'Belum ada pengajuan bon Anda' : 'Belum ada data bon kas kecil'}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    {canCreateRole
                                        ? 'Coba sesuaikan filter pencarian atau ajukan bon baru.'
                                        : 'Coba sesuaikan filter pencarian untuk melihat data bon lainnya.'}
                                </p>
                                <div className="flex items-center gap-2 mt-3">
                                    {(filters.search || filters.status || filters.category || filters.requester_id || filters.date_from || filters.date_to) && (
                                        <Button variant="outline" size="sm" onClick={resetFilters} className="text-xs h-10">
                                            Reset Filter
                                        </Button>
                                    )}
                                    {canCreateRole && (
                                        <Button asChild size="sm" className="text-xs h-10 gap-1.5">
                                            <Link href="/vouchers/create">
                                                <Plus className="size-3.5" />
                                                Ajukan Bon Baru
                                            </Link>
                                        </Button>
                                    )}
                                </div>
                            </div>
                        ) : (
                            <DataTableMobileList breakpoint="lg">
                                {vouchers.data.map((v) => {
                                    const isSelected = canSelectRows && selectedIds.includes(v.id);
                                    return (
                                        <DataTableMobileCard
                                            key={v.id}
                                            selected={isSelected}
                                            onClick={canSelectRows ? () => handleToggleRow(v.id) : undefined}
                                        >
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="flex items-start gap-2.5 min-w-0" onClick={(e) => e.stopPropagation()}>
                                                    {canSelectRows && (
                                                        <Checkbox
                                                            checked={isSelected}
                                                            onCheckedChange={() => handleToggleRow(v.id)}
                                                            aria-label={`Pilih bon ${v.voucher_number}`}
                                                            className="mt-0.5"
                                                        />
                                                    )}
                                                    <div className="min-w-0">
                                                        <Link
                                                            href={`/vouchers/${v.id}`}
                                                            className="font-mono font-semibold text-xs text-primary hover:underline block truncate"
                                                        >
                                                            {v.voucher_number}
                                                        </Link>
                                                        {v.active_reissue && (
                                                            <Link
                                                                href={`/vouchers/${v.active_reissue.id}`}
                                                                className="text-[11px] font-mono text-blue-600 dark:text-blue-400 hover:underline block"
                                                            >
                                                                → Pengganti: {v.active_reissue.voucher_number}
                                                            </Link>
                                                        )}
                                                        {v.reissued_from && (
                                                            <Link
                                                                href={`/vouchers/${v.reissued_from.id}`}
                                                                className="text-[11px] font-mono text-muted-foreground hover:text-primary hover:underline block"
                                                            >
                                                                ↺ Ulang dari: {v.reissued_from.voucher_number}
                                                            </Link>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="flex flex-col items-end gap-0.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                                                    <StatusBadge status={v.status} />
                                                    {v.status === 'DISBURSED' && v.settlement && (
                                                        canViewSettlementRole ? (
                                                            <Link
                                                                href={`/vouchers/settlements/${v.settlement.id}`}
                                                                className="text-[11px] text-muted-foreground hover:text-primary transition-colors"
                                                            >
                                                                Menunggu cair ·{' '}
                                                                <span className="font-mono text-foreground/80">
                                                                    {v.settlement.settlement_number}
                                                                </span>
                                                            </Link>
                                                        ) : (
                                                            <span className="text-[11px] text-muted-foreground">
                                                                Menunggu cair ·{' '}
                                                                <span className="font-mono text-foreground/80">
                                                                    {v.settlement.settlement_number}
                                                                </span>
                                                            </span>
                                                        )
                                                    )}
                                                </div>
                                            </div>
                                            <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                                                {!isRequester ? (
                                                    <span className="font-medium text-foreground truncate">{v.requester?.name || '-'}</span>
                                                ) : (
                                                    <span className="font-medium text-foreground truncate">
                                                        {getCategoryLabel(v.category, categories)}
                                                    </span>
                                                )}
                                                <span className="shrink-0">
                                                    {!isRequester && `${getCategoryLabel(v.category, categories)} · `}
                                                    {new Date(v.receipt_date || v.created_at).toLocaleDateString('id-ID', {
                                                        day: 'numeric',
                                                        month: 'short',
                                                    })}
                                                </span>
                                            </div>
                                            <p className="text-xs text-muted-foreground line-clamp-2">{v.purpose}</p>
                                            <div className="flex items-center justify-between pt-2 border-t border-border/60" onClick={(e) => e.stopPropagation()}>
                                                <span className="font-mono num font-bold text-sm text-foreground">
                                                    {formatMoney(v.amount_cents)}
                                                </span>
                                                <div className="flex items-center gap-1.5">
                                                    {v.status === 'DRAFT' && currentUser?.id === v.requester_id && (
                                                        <Button asChild variant="outline" size="sm" className="h-9 px-3 text-xs gap-1.5">
                                                            <Link href={`/vouchers/${v.id}/edit`}>
                                                                <Pencil className="size-3.5" />
                                                                Edit
                                                            </Link>
                                                        </Button>
                                                    )}
                                                    <Button asChild variant="outline" size="sm" className="h-9 px-3 text-xs gap-1.5">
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

                    {/* Standardized Responsive Pagination */}
                    <div className="rounded-xl border border-border bg-card shadow-xs">
                        <Pagination
                            links={vouchers.links}
                            currentPage={vouchers.current_page}
                            lastPage={vouchers.last_page}
                            from={vouchers.from}
                            to={vouchers.to}
                            total={vouchers.total}
                            className="border-t-0"
                        />
                    </div>
                </div>

                {/* Floating Bulk Action Bar for Selected Vouchers */}
                <DataTableBulkBar
                    selectedCount={selectedIds.length}
                    totalAmountCents={selectedTotalAmount}
                    onClearSelection={() => setSelectedIds([])}
                >
                    {canApproveRole && approvableSelected.length > 0 && (
                        <Button
                            size="sm"
                            disabled={isBulkApproving}
                            onClick={() => setBulkConfirmOpen(true)}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs h-8 gap-1.5 shadow-sm"
                        >
                            <CheckCircle className="size-3.5" />
                            Setujui Bon Terpilih ({approvableSelected.length})
                        </Button>
                    )}

                    {canDisburseRole && disbursableSelected.length > 0 && (
                        <Button
                            size="sm"
                            disabled={isBulkDisbursing}
                            onClick={() => setBulkDisburseConfirmOpen(true)}
                            className="bg-purple-600 hover:bg-purple-700 text-white font-semibold text-xs h-8 gap-1.5 shadow-sm"
                        >
                            <Banknote className="size-3.5" />
                            Cairkan Terpilih ({disbursableSelected.length})
                        </Button>
                    )}

                    {canReissueBulkRole && reissuableSelected.length > 0 && (
                        <Button
                            size="sm"
                            disabled={isBulkReissuing}
                            onClick={() => setBulkReissueConfirmOpen(true)}
                            className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs h-8 gap-1.5 shadow-sm"
                        >
                            <CopyPlus className="size-3.5" />
                            Ajukan Ulang Terpilih ({reissuableSelected.length})
                        </Button>
                    )}

                    {canApproveRole && approvableSelected.length === 0 && selfSubmittedSelectedCount > 0 && (
                        <Button
                            size="sm"
                            variant="secondary"
                            disabled
                            className="bg-amber-500/20 text-amber-300 border border-amber-500/40 font-semibold text-xs h-8 gap-1.5 opacity-95"
                            title="Anda tidak dapat menyetujui bon milik sendiri"
                        >
                            <ShieldAlert className="size-3.5" />
                            Milik Sendiri (Perlu Persetujuan Lain)
                        </Button>
                    )}

                    {canExportRole && (
                        <Button
                            asChild
                            size="sm"
                            variant={
                                (canApproveRole && approvableSelected.length > 0) ||
                                (canDisburseRole && disbursableSelected.length > 0) ||
                                (canReissueBulkRole && reissuableSelected.length > 0)
                                    ? 'outline'
                                    : 'default'
                            }
                            className={
                                (canApproveRole && approvableSelected.length > 0) ||
                                (canDisburseRole && disbursableSelected.length > 0) ||
                                (canReissueBulkRole && reissuableSelected.length > 0)
                                    ? 'border-slate-600 bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold text-xs h-8 gap-1.5 shadow-sm'
                                    : 'bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs h-8 gap-1.5 shadow-sm'
                            }
                        >
                            <a
                                href={`/vouchers/export?${new URLSearchParams({
                                    ...(isSystemAdmin && storeId !== 'ALL' ? { store_id: storeId } : {}),
                                    voucher_ids: selectedIds.join(','),
                                }).toString()}`}
                                download
                            >
                                <FileSpreadsheet className="size-3.5" />
                                Ekspor Excel Terpilih ({selectedIds.length})
                            </a>
                        </Button>
                    )}
                </DataTableBulkBar>

                {/* Bulk Approve Confirmation Dialog */}
                <ConfirmDialog
                    open={bulkConfirmOpen}
                    onOpenChange={setBulkConfirmOpen}
                    title="Persetujuan Massal Bon Kas Kecil"
                    description={
                        skippedApprovalCount > 0
                            ? `Apakah Anda yakin ingin menyetujui ${approvableSelected.length} bon yang memenuhi syarat dengan total nominal ${formatMoney(approvableTotalAmount)}? (${skippedApprovalCount} bon lain dalam pilihan Anda dilewati otomatis karena statusnya belum menunggu verifikasi atau merupakan bon milik sendiri).`
                            : `Apakah Anda yakin ingin menyetujui ${approvableSelected.length} bon kas kecil terpilih dengan total nominal ${formatMoney(approvableTotalAmount)}?`
                    }
                    confirmText={`Ya, Setujui (${approvableSelected.length})`}
                    cancelText="Batal"
                    isLoading={isBulkApproving}
                    onConfirm={handleBulkApprove}
                />

                {/* Bulk Reissue Confirmation Dialog */}
                <ConfirmDialog
                    open={bulkReissueConfirmOpen}
                    onOpenChange={setBulkReissueConfirmOpen}
                    title="Pengajuan Ulang Massal Bon Kas Kecil"
                    description={
                        skippedReissueCount > 0
                            ? `Sistem akan membuat ${reissuableSelected.length} bon baru (nomor baru) dengan total nominal ${formatMoney(reissuableTotalAmount)}, menyalin pemohon asli dan lampiran kuitansinya, lalu mengirimkannya ke antrean persetujuan. (${skippedReissueCount} bon lain dilewati karena bukan berstatus Dana Dikembalikan, sudah pernah diajukan ulang, atau tidak memiliki bukti kuitansi).`
                            : `Sistem akan membuat ${reissuableSelected.length} bon baru (nomor baru) dengan total nominal ${formatMoney(reissuableTotalAmount)}, menyalin pemohon asli dan lampiran kuitansinya, lalu mengirimkannya ke antrean persetujuan. Bon lama tetap tersimpan sebagai arsip.`
                    }
                    confirmText={`Ya, Ajukan Ulang (${reissuableSelected.length})`}
                    cancelText="Batal"
                    isLoading={isBulkReissuing}
                    onConfirm={handleBulkReissue}
                />

                {/* Bulk Disburse Confirmation Dialog */}
                <ConfirmDialog
                    open={bulkDisburseConfirmOpen}
                    onOpenChange={setBulkDisburseConfirmOpen}
                    title="Pencairan Massal Bon Kas Kecil"
                    description={
                        skippedDisburseCount > 0
                            ? `Apakah Anda yakin ingin mencairkan ${disbursableSelected.length} bon berstatus Disetujui (Siap Cair) dengan total nominal ${formatMoney(disbursableTotalAmount)}? (${skippedDisburseCount} bon lain dalam pilihan Anda dilewati karena belum berstatus Disetujui).`
                            : `Apakah Anda yakin ingin mencairkan ${disbursableSelected.length} bon kas kecil terpilih dengan total nominal ${formatMoney(disbursableTotalAmount)}?`
                    }
                    confirmText={`Ya, Cairkan (${disbursableSelected.length})`}
                    cancelText="Batal"
                    isLoading={isBulkDisbursing}
                    onConfirm={handleBulkDisburse}
                />
            </div>
        </AppLayout>
    );
}
