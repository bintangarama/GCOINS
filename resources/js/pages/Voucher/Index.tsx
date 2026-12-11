import React, { useEffect, useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Plus,
    Search,
    Filter,
    Calendar,
    Receipt,
    Eye,
    ChevronLeft,
    ChevronRight,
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
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { PageHeader } from '@/components/shared/PageHeader';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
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
import { PaginatedVouchers, PettyCashCategoryItem, VoucherStatus } from '@/types/voucher';
import { PageProps, User } from '@/types/auth';

interface VoucherIndexProps {
    vouchers: PaginatedVouchers;
    filters: {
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
    filters,
    categories,
    requesters,
}: VoucherIndexProps) {
    const { auth } = usePage<PageProps>().props;
    const currentUser = auth.user;
    const canApproveRole = Boolean(currentUser && ['SS', 'SAC', 'SM'].includes(currentUser.role));
    const canExportRole = Boolean(currentUser && ['SAC', 'SS', 'SM', 'SYSTEM_ADMIN'].includes(currentUser.role));
    const canReissueBulkRole = Boolean(currentUser && ['SAC', 'SM'].includes(currentUser.role));
    const canDisburseRole = Boolean(currentUser && currentUser.role === 'SAC');

    const [search, setSearch] = useState(filters.search || '');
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
        setStatus(filters.status || 'ALL');
        setCategory(filters.category || 'ALL');
        setRequesterId(filters.requester_id || 'ALL');
        setDateFrom(filters.date_from || '');
        setDateTo(filters.date_to || '');
        setSelectedIds([]);
    }, [
        vouchers.current_page,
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
                status: status !== 'ALL' ? status : undefined,
                category: category !== 'ALL' ? category : undefined,
                requester_id: requesterId !== 'ALL' ? requesterId : undefined,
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
                status: status !== 'ALL' ? status : undefined,
                category: category !== 'ALL' ? category : undefined,
                requester_id: requesterId !== 'ALL' ? requesterId : undefined,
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
        setCategory('ALL');
        setRequesterId('ALL');
        setDateFrom('');
        setDateTo('');
        setSelectedIds([]);
        const perPage = getActivePerPageParam();
        router.get('/vouchers', perPage ? { per_page: perPage } : {});
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            applyFilters();
        }
    };

    return (
        <AppLayout>
            <Head title="Daftar Bon Kas Kecil" />

            <div className="space-y-6">
                <PageHeader
                    title="Daftar Bon Kas Kecil"
                    icon={Receipt}
                    description="Kelola riwayat pengeluaran kas kecil, status persetujuan, dan pencairan"
                >
                    {canExportRole && (
                        <Button asChild variant="outline" size="sm" className="gap-1.5 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950 font-semibold shadow-xs">
                            <a
                                href={`/vouchers/export?${new URLSearchParams({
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
                    <Button asChild size="sm" className="gap-2 shadow-xs">
                        <Link href="/vouchers/create">
                            <Plus className="size-4" />
                            Ajukan Bon Baru
                        </Link>
                    </Button>
                </PageHeader>

                {/* Filter Toolbar */}
                <Card className="border shadow-sm">
                    <CardContent className="p-4 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
                            {/* Search */}
                            <div className="lg:col-span-2 relative">
                                <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted-foreground pointer-events-none" />
                                <Input
                                    placeholder="Cari nomor bon atau keperluan..."
                                    value={search}
                                    onChange={(e) => setSearch(e.target.value)}
                                    onKeyDown={handleKeyDown}
                                    className="pl-9 h-9 text-xs"
                                />
                            </div>

                            {/* Status Filter */}
                            <div>
                                <Select value={status} onValueChange={(val) => setStatus(val)}>
                                    <SelectTrigger className="h-9 text-xs">
                                        <SelectValue placeholder="Semua Status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ALL" className="text-xs font-medium">Semua Status</SelectItem>
                                        <SelectItem value="DRAFT" className="text-xs">Draft</SelectItem>
                                        <SelectItem value="SUBMITTED" className="text-xs">Menunggu Verifikasi</SelectItem>
                                        <SelectItem value="APPROVED_SS" className="text-xs">Disetujui (Siap Cair)</SelectItem>
                                        <SelectItem value="DISBURSED" className="text-xs">Sudah Dicairkan</SelectItem>
                                        <SelectItem value="SETTLED" className="text-xs">Selesai Direkap</SelectItem>
                                        <SelectItem value="REJECTED" className="text-xs">Ditolak</SelectItem>
                                        <SelectItem value="REJECTED_REFUND_PENDING" className="text-xs">Batal (Wajib Refund)</SelectItem>
                                        <SelectItem value="REFUNDED" className="text-xs">Dana Dikembalikan</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Category Filter */}
                            <div>
                                <Select value={category} onValueChange={(val) => setCategory(val)}>
                                    <SelectTrigger className="h-9 text-xs">
                                        <SelectValue placeholder="Semua Kategori" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ALL" className="text-xs font-medium">Semua Kategori</SelectItem>
                                        {categories.map((c) => {
                                            const code = typeof c === 'string' ? c : c.code;
                                            const name = typeof c === 'string' ? c : c.name;
                                            return (
                                                <SelectItem key={code} value={code} className="text-xs">
                                                    {name} ({code})
                                                </SelectItem>
                                            );
                                        })}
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
                                    placeholder="Dari tgl"
                                />
                            </div>

                            {/* Date To */}
                            <div>
                                <Input
                                    type="date"
                                    value={dateTo}
                                    onChange={(e) => setDateTo(e.target.value)}
                                    className="h-9 text-xs"
                                    placeholder="Sampai tgl"
                                />
                            </div>
                        </div>

                        <div className="flex items-center justify-between pt-1 border-t">
                            <span className="text-xs text-muted-foreground">
                                Ditemukan <b>{vouchers.total}</b> transaksi
                            </span>
                            <div className="flex items-center gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={resetFilters}
                                    className="text-xs h-8 gap-1.5"
                                >
                                    <RefreshCw className="w-3 h-3" />
                                    Reset
                                </Button>
                                <Button
                                    size="sm"
                                    onClick={applyFilters}
                                    className="text-xs h-8 gap-1.5"
                                >
                                    <Filter className="w-3 h-3" />
                                    Terapkan Filter
                                </Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Voucher Data Table */}
                <Card className="border shadow-sm overflow-hidden">
                    {/* Desktop Table View */}
                    <div className="hidden sm:block">
                        <DataTable>
                            <DataTableHead>
                                <tr>
                                    <DataTableHeaderCell className="w-10 px-3">
                                        <Checkbox
                                            checked={isAllSelected}
                                            onCheckedChange={handleSelectAll}
                                            aria-label="Pilih semua baris"
                                        />
                                    </DataTableHeaderCell>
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
                                    <DataTableHeaderCell>Pemohon</DataTableHeaderCell>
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
                                        colSpan={9}
                                        icon={<Receipt className="w-10 h-10 stroke-1" />}
                                        message="Belum ada data bon kas kecil"
                                        description="Sesuaikan filter pencarian atau buat pengajuan bon kas kecil baru."
                                        action={
                                            <div className="flex items-center gap-2 mt-1">
                                                {(filters.search || filters.status || filters.category || filters.requester_id || filters.date_from || filters.date_to) && (
                                                    <Button variant="outline" size="sm" onClick={resetFilters} className="text-xs h-8">
                                                        Reset Filter
                                                    </Button>
                                                )}
                                                <Link href="/vouchers/create">
                                                    <Button size="sm" className="text-xs h-8 gap-1.5">
                                                        <Plus className="w-3.5 h-3.5" />
                                                        Ajukan Bon Baru
                                                    </Button>
                                                </Link>
                                            </div>
                                        }
                                    />
                                ) : (
                                    vouchers.data.map((v) => {
                                        const isSelected = selectedIds.includes(v.id);
                                        return (
                                            <DataTableRow key={v.id} selected={isSelected}>
                                                <DataTableCell className="w-10 px-3">
                                                    <Checkbox
                                                        checked={isSelected}
                                                        onCheckedChange={() => handleToggleRow(v.id)}
                                                        aria-label={`Pilih voucher ${v.voucher_number}`}
                                                    />
                                                </DataTableCell>
                                                <DataTableCell className="font-mono font-semibold text-primary">
                                                    <div>{v.voucher_number}</div>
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
                                                <DataTableCell>
                                                    <div className="font-medium text-foreground">{v.requester?.name || '-'}</div>
                                                    <div className="text-[10px] text-muted-foreground font-mono">
                                                        {v.requester?.nik} ({v.requester?.role})
                                                    </div>
                                                </DataTableCell>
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
                                                            <Link
                                                                href={`/vouchers/settlements/${v.settlement.id}`}
                                                                className="text-[10px] font-mono text-amber-700 dark:text-amber-400 hover:underline"
                                                                title={`Tergabung dalam rekap ${v.settlement.settlement_number} (Menunggu Cair Pusat)`}
                                                            >
                                                                Menunggu Cair ({v.settlement.settlement_number})
                                                            </Link>
                                                        )}
                                                    </div>
                                                </DataTableCell>
                                                <DataTableCell align="center" className="whitespace-nowrap">
                                                    <div className="inline-flex items-center justify-center gap-1">
                                                        {v.status === 'DRAFT' && currentUser?.id === v.requester_id && (
                                                            <Link href={`/vouchers/${v.id}/edit`}>
                                                                <Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1">
                                                                    <Pencil className="size-3.5 text-muted-foreground" />
                                                                    Edit
                                                                </Button>
                                                            </Link>
                                                        )}
                                                        <Link href={`/vouchers/${v.id}`}>
                                                            <Button variant="ghost" size="sm" className="h-7 px-2 text-xs gap-1">
                                                                <Eye className="w-3.5 h-3.5 text-muted-foreground" />
                                                                Detail
                                                            </Button>
                                                        </Link>
                                                    </div>
                                                </DataTableCell>
                                            </DataTableRow>
                                        );
                                    })
                                )}
                            </DataTableBody>
                        </DataTable>
                    </div>

                    {/* Mobile Card List View */}
                    <div className="sm:hidden">
                        {vouchers.data.length === 0 ? (
                            <div className="p-8 text-center flex flex-col items-center justify-center gap-2">
                                <Receipt className="w-10 h-10 stroke-1 text-muted-foreground/60 mb-1" />
                                <p className="text-sm font-semibold text-foreground">Tidak ada voucher yang ditemukan</p>
                                <p className="text-xs text-muted-foreground">Coba sesuaikan filter pencarian atau buat pengajuan baru.</p>
                                <div className="flex items-center gap-2 mt-3">
                                    {(filters.search || filters.status || filters.category || filters.requester_id || filters.date_from || filters.date_to) && (
                                        <Button variant="outline" size="sm" onClick={resetFilters} className="text-xs h-9">
                                            Reset
                                        </Button>
                                    )}
                                    <Link href="/vouchers/create">
                                        <Button size="sm" className="text-xs h-9 gap-1.5">
                                            <Plus className="w-3.5 h-3.5" />
                                            Buat Baru
                                        </Button>
                                    </Link>
                                </div>
                            </div>
                        ) : (
                            <DataTableMobileList>
                                {vouchers.data.map((v) => {
                                    const isSelected = selectedIds.includes(v.id);
                                    return (
                                        <DataTableMobileCard key={v.id} selected={isSelected}>
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-2">
                                                    <Checkbox
                                                        checked={isSelected}
                                                        onCheckedChange={() => handleToggleRow(v.id)}
                                                        aria-label={`Pilih bon ${v.voucher_number}`}
                                                    />
                                                    <div>
                                                        <span className="font-mono font-semibold text-xs text-primary block">
                                                            {v.voucher_number}
                                                        </span>
                                                        {v.active_reissue && (
                                                            <Link
                                                                href={`/vouchers/${v.active_reissue.id}`}
                                                                className="text-[10px] font-mono text-blue-600 dark:text-blue-400 hover:underline block"
                                                            >
                                                                → Pengganti: {v.active_reissue.voucher_number}
                                                            </Link>
                                                        )}
                                                        {v.reissued_from && (
                                                            <Link
                                                                href={`/vouchers/${v.reissued_from.id}`}
                                                                className="text-[10px] font-mono text-muted-foreground hover:text-primary hover:underline block"
                                                            >
                                                                ↺ Ulang dari: {v.reissued_from.voucher_number}
                                                            </Link>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="flex flex-col items-end gap-0.5">
                                                    <StatusBadge status={v.status} />
                                                    {v.status === 'DISBURSED' && v.settlement && (
                                                        <Link
                                                            href={`/vouchers/settlements/${v.settlement.id}`}
                                                            className="text-[10px] font-mono text-amber-700 dark:text-amber-400 hover:underline"
                                                        >
                                                            Menunggu Cair ({v.settlement.settlement_number})
                                                        </Link>
                                                    )}
                                                </div>
                                            </div>
                                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                                <span className="font-medium text-foreground">{v.requester?.name || '-'}</span>
                                                <span>
                                                    {new Date(v.receipt_date || v.created_at).toLocaleDateString('id-ID', {
                                                        day: 'numeric',
                                                        month: 'short',
                                                    })}
                                                </span>
                                            </div>
                                            <p className="text-xs text-muted-foreground line-clamp-2">{v.purpose}</p>
                                            <div className="flex items-center justify-between pt-1 border-t border-border/60">
                                                <span className="font-mono num font-bold text-sm text-foreground">
                                                    {formatMoney(v.amount_cents)}
                                                </span>
                                                <div className="flex items-center gap-1.5">
                                                    {v.status === 'DRAFT' && currentUser?.id === v.requester_id && (
                                                        <Link href={`/vouchers/${v.id}/edit`}>
                                                            <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5">
                                                                <Pencil className="size-3.5" />
                                                                Edit
                                                            </Button>
                                                        </Link>
                                                    )}
                                                    <Link href={`/vouchers/${v.id}`}>
                                                        <Button variant="outline" size="sm" className="h-8 text-xs gap-1.5">
                                                            <Eye className="w-3.5 h-3.5" />
                                                            Detail
                                                        </Button>
                                                    </Link>
                                                </div>
                                            </div>
                                        </DataTableMobileCard>
                                    );
                                })}
                            </DataTableMobileList>
                        )}
                    </div>

                    {/* Standardized Responsive Pagination */}
                    <Pagination
                        links={vouchers.links}
                        currentPage={vouchers.current_page}
                        lastPage={vouchers.last_page}
                        from={vouchers.from}
                        to={vouchers.to}
                        total={vouchers.total}
                    />
                </Card>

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
                            Milik Sendiri (Perlu Approver Lain)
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
