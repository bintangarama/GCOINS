import React from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Coins,
    Receipt,
    Building2,
    CalendarCheck,
    ArrowUpRight,
    PlusCircle,
    Users,
    CheckCircle2,
    Clock,
    Activity,
    FileText,
    AlertTriangle,
    AlertCircle,
    ArrowRight,
    Wallet,
    TrendingUp,
    XCircle,
    Sparkles,
    Settings,
    Eye,
    Store as StoreIcon,
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/shared/PageHeader';
import { NoticeBanner } from '@/components/shared/NoticeBanner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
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
import { StatusBadge, getOpnameStatusKey, getRoleLabel } from '@/components/shared/StatusBadge';
import { isRequesterRole, PageProps, REQUESTER_ROLES, Role } from '@/types/auth';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';
import usersRoutes from '@/routes/admin/users';

interface CategoryBreakdownItem {
    code: string;
    category: string;
    amount_cents: number;
    percentage: number;
}

interface MyRecentVoucher {
    id: string;
    voucher_number: string;
    purpose: string;
    amount_cents: number;
    status: string;
    rejection_reason: string | null;
    created_at: string;
}

interface DashboardData {
    imprest_cents: number;
    pending_vouchers_count: number;
    ready_disburse_count: number;
    pending_outflows_count: number;
    total_bri_allocation_cents: number;
    active_bri_entities_count: number;
    last_opname: {
        id: string;
        session_number: string;
        status: string;
        variance_status: string;
        opname_type?: string;
        physical_total_cents?: number;
        current_variance_cents?: number;
        date: string;
        date_formatted: string;
    } | null;
    recent_activity: {
        id: string;
        action: string;
        entity_name: string;
        entity_id: string;
        performer: string;
        performer_nik: string | null;
        store_code?: string | null;
        store_name?: string | null;
        created_at: string;
    }[];
    disbursed_pending_settlement_cents: number;
    unsettled_vouchers_count: number;
    pending_reimbursement_cents: number;
    pending_reimbursement_settlements_count: number;
    total_outstanding_bon_cents: number;
    estimated_physical_cash_cents: number;
    burn_rate_percentage: number;
    today_opname: {
        id: string;
        session_number: string;
        status: string;
        variance_status: string;
        physical_total_cents?: number;
        current_variance_cents: number;
        opname_type: string;
        date_formatted?: string;
        is_today?: boolean;
    } | null;
    aging_vouchers_count: number;
    aging_vouchers_amount_cents: number;
    category_breakdown: CategoryBreakdownItem[];
    my_recent_vouchers: MyRecentVoucher[];
    my_vouchers_summary: {
        approved_ready: number;
        in_review: number;
        rejected: number;
        refund_pending?: number;
    };
}

interface StoreOption {
    id: string;
    code: string;
    name: string;
    city?: string | null;
    is_active: boolean;
}

interface StoreSummaryRow extends StoreOption {
    imprest_cents: number;
    total_outstanding_bon_cents: number;
    estimated_physical_cash_cents: number;
    burn_rate_percentage: number;
    pending_vouchers_count: number;
    total_bri_allocation_cents: number;
    active_users_count: number;
    today_opname: {
        id: string;
        session_number: string;
        status: string;
        variance_status: string;
        opname_type: string;
        date_formatted?: string;
        is_today?: boolean;
    } | null;
}

interface MultiStoreOverview {
    total_stores: number;
    active_stores_count: number;
    total_imprest_cents: number;
    total_outstanding_bon_cents: number;
    total_estimated_physical_cash_cents: number;
    total_bri_allocation_cents: number;
    total_pending_vouchers_count: number;
    stores_with_open_opname_count: number;
    stores_with_approved_today_count: number;
    stores_summary: StoreSummaryRow[];
}

interface DashboardPageProps {
    dashboardData?: DashboardData;
    stores?: StoreOption[];
    selectedStoreId?: string | null;
    selectedStore?: StoreOption | null;
    multiStoreOverview?: MultiStoreOverview | null;
}

export default function Dashboard({
    dashboardData,
    stores = [],
    selectedStoreId = null,
    selectedStore = null,
    multiStoreOverview = null,
}: DashboardPageProps) {
    const { auth } = usePage<PageProps>().props;
    const user = auth.user;

    const data: DashboardData = dashboardData ?? {
        imprest_cents: 0,
        pending_vouchers_count: 0,
        ready_disburse_count: 0,
        pending_outflows_count: 0,
        total_bri_allocation_cents: 0,
        active_bri_entities_count: 0,
        last_opname: null,
        recent_activity: [],
        disbursed_pending_settlement_cents: 0,
        unsettled_vouchers_count: 0,
        pending_reimbursement_cents: 0,
        pending_reimbursement_settlements_count: 0,
        total_outstanding_bon_cents: 0,
        estimated_physical_cash_cents: 0,
        burn_rate_percentage: 0,
        today_opname: null,
        aging_vouchers_count: 0,
        aging_vouchers_amount_cents: 0,
        category_breakdown: [],
        my_recent_vouchers: [],
        my_vouchers_summary: {
            approved_ready: 0,
            in_review: 0,
            rejected: 0,
            refund_pending: 0,
        },
    };

    const isSOA = isRequesterRole(user?.role);
    const isSAC = user?.role === 'SAC';
    const isSS = user?.role === 'SS';
    const isSM = user?.role === 'SM';
    const isSystemAdmin = user?.role === 'SYSTEM_ADMIN';
    const isMultiStoreAllMode = isSystemAdmin && Boolean(multiStoreOverview);
    const adminStoreQuery = isSystemAdmin && selectedStoreId ? `?store_id=${encodeURIComponent(selectedStoreId)}` : '';
    const adminStoreParam = isSystemAdmin && selectedStoreId ? `&store_id=${encodeURIComponent(selectedStoreId)}` : '';

    const handleAdminStoreChange = (nextVal: string) => {
        if (nextVal === 'ALL') {
            router.get('/dashboard', {}, { preserveState: true });
        } else {
            router.get('/dashboard', { store_id: nextVal }, { preserveState: true });
        }
    };

    const formatRelativeTime = (dateStr: string) => {
        try {
            const diff = Math.floor((new Date().getTime() - new Date(dateStr).getTime()) / 1000);
            if (diff < 60) return 'Baru saja';
            if (diff < 3600) return `${Math.floor(diff / 60)} mnt lalu`;
            if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
            return `${Math.floor(diff / 86400)} hari lalu`;
        } catch {
            return dateStr;
        }
    };

    const getActivityIcon = (entityName: string) => {
        const name = entityName.toUpperCase();
        if (name.includes('VOUCHER') || name.includes('SETTLEMENT')) {
            return <Receipt className="size-3.5 text-muted-foreground" />;
        }
        if (name.includes('OPNAME') || name.includes('SESSION')) {
            return <Coins className="size-3.5 text-emerald-600 dark:text-emerald-400" />;
        }
        if (name.includes('BRI')) {
            return <Building2 className="size-3.5 text-amber-600 dark:text-amber-400" />;
        }
        if (name.includes('USER')) {
            return <Users className="size-3.5 text-indigo-600 dark:text-indigo-400" />;
        }
        return <Activity className="size-3.5 text-muted-foreground" />;
    };

    const formatActivityAction = (action: string): string => {
        const labels: Record<string, string> = {
            CREATE_VOUCHER: 'Membuat bon baru',
            UPDATE_VOUCHER: 'Memperbarui draft bon',
            SUBMIT_VOUCHER: 'Mengajukan bon kas kecil',
            APPROVE_VOUCHER: 'Menyetujui bon kas kecil',
            BULK_APPROVE_VOUCHER: 'Menyetujui bon secara massal',
            REJECT_VOUCHER: 'Menolak pengajuan bon',
            DISBURSE_VOUCHER: 'Mencairkan dana bon tunai',
            CANCEL_VOUCHER: 'Membatalkan pencairan bon',
            CONFIRM_REFUND: 'Mengonfirmasi pengembalian dana',
            SETTLE_VOUCHER: 'Menyelesaikan rekap bon',
            UNSETTLE_VOUCHER: 'Melepas bon dari rekap',
            RECLASSIFY_CATEGORY: 'Mengubah kategori bon',
            RECALL_VOUCHER: 'Menarik bon kembali ke draft',
            REISSUE_VOUCHER: 'Menerbitkan ulang bon',
            CREATE_SETTLEMENT_RECAP: 'Membuat rekap kas kecil',
            CONFIRM_SETTLEMENT_REIMBURSEMENT: 'Mengonfirmasi dana cair pusat',
            CANCEL_SETTLEMENT_RECAP: 'Membatalkan rekap kas kecil',
            OPEN_OPNAME_SESSION: 'Membuka sesi cash opname',
            UPDATE_CASH_HOLDER: 'Menentukan Pemegang Kas (PIC)',
            SUBMIT_OPNAME_SESSION: 'Mengajukan sesi opname ke PIC',
            SUBMIT_SESSION: 'Mengajukan sesi opname ke PIC',
            CONFIRM_PIC_SESSION: 'Konfirmasi Pemegang Kas (PIC)',
            VERIFY_OPNAME_SESSION: 'Menyetujui sesi opname (SS)',
            VERIFY_SESSION_SS: 'Menyetujui sesi opname (SS)',
            APPROVE_OPNAME_SESSION: 'Menyetujui final sesi opname (SM)',
            SIGN_OFF_SM: 'Menyetujui final sesi opname (SM)',
            REJECT_OPNAME_SESSION: 'Mengembalikan sesi opname',
            REJECT_OPNAME: 'Mengembalikan sesi opname',
            CREATE_BRI_INFLOW: 'Mencatat dana masuk BRI',
            CREATE_BRI_OUTFLOW: 'Mencatat pengeluaran BRI',
            APPROVE_BRI_OUTFLOW: 'Menyetujui pengeluaran BRI',
            REJECT_BRI_OUTFLOW: 'Menolak pengeluaran BRI',
        };
        return labels[action] ?? action.replaceAll('_', ' ').toLowerCase();
    };

    const formatActivityEntity = (entityName: string): string => {
        const map: Record<string, string> = {
            PettyCashVoucher: 'Bon Kas Kecil',
            PettyCashSettlement: 'Rekap Kas Kecil',
            CashOpnameSession: 'Cash Opname',
            BriFundPosting: 'Mutasi BRI',
            User: 'Pengguna',
            Store: 'Pengaturan Toko',
            PettyCashCategory: 'Kategori Kas Kecil',
        };
        return map[entityName] ?? entityName;
    };

    // Color palette for category breakdown
    const categoryColors = [
        'bg-blue-500',
        'bg-emerald-500',
        'bg-purple-500',
        'bg-amber-500',
        'bg-rose-500',
    ];

    return (
        <AppLayout title="Dashboard">
            <Head title="Dashboard" />

            <div className="space-y-6">
                {/* Welcome PageHeader */}
                <PageHeader
                    eyebrow={{
                        label: isSystemAdmin
                            ? selectedStore
                                ? `${selectedStore.code} · ${selectedStore.name}`
                                : 'Pemantauan Lintas Toko'
                            : user?.store
                              ? user.store.name.replace(/^Toko\s+/i, '')
                              : 'Administrator Pusat',
                    }}
                    title={`Halo, ${user?.name}`}
                >
                    <div className="flex flex-wrap items-center gap-2">
                        {isSystemAdmin && stores.length > 0 && (
                            <Select
                                value={selectedStoreId || 'ALL'}
                                onValueChange={handleAdminStoreChange}
                            >
                                <SelectTrigger className="w-60 h-9 text-xs font-medium">
                                    <SelectValue placeholder="Pilih Toko" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="ALL" className="text-xs font-medium">
                                        Semua Toko ({stores.length})
                                    </SelectItem>
                                    {stores.map((s) => (
                                        <SelectItem key={s.id} value={s.id} className="text-xs">
                                            <span className="font-mono">{s.code}</span> — {s.name}
                                            {!s.is_active ? ' (Nonaktif)' : ''}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        )}
                        <StatusBadge status={user?.role || 'SOA'} />
                    </div>
                </PageHeader>

                {/* ==================================================================================== */}
                {/* SYSTEM_ADMIN ALL-STORES OVERVIEW MODE                                                */}
                {/* ==================================================================================== */}
                {isMultiStoreAllMode && multiStoreOverview && (
                    <>
                        {/* 4 Aggregate KPI Cards */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                            <Link
                                href="/admin/store-settings"
                                className="group block focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary rounded-xl"
                            >
                                <Card className="h-full card-interactive hover:border-primary/50 cursor-pointer">
                                    <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                                        <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider group-hover:text-primary transition-colors">
                                            Unit Toko Aktif
                                        </CardTitle>
                                        <div className="flex items-center gap-1.5">
                                            <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                                                <StoreIcon className="w-4 h-4" />
                                            </div>
                                            <ArrowUpRight className="size-3.5 text-muted-foreground/40 group-hover:text-primary group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                                        </div>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="text-xl sm:text-2xl font-bold font-mono text-foreground">
                                            {multiStoreOverview.active_stores_count}
                                            <span className="text-sm font-medium text-muted-foreground">
                                                {' '}
                                                / {multiStoreOverview.total_stores} toko
                                            </span>
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-1.5">
                                            Total plafon:{' '}
                                            <strong className="font-mono text-foreground">
                                                {formatMoney(multiStoreOverview.total_imprest_cents)}
                                            </strong>
                                        </p>
                                    </CardContent>
                                </Card>
                            </Link>

                            <Link
                                href="/vouchers"
                                className="group block focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary rounded-xl"
                            >
                                <Card className="h-full card-interactive hover:border-primary/50 cursor-pointer">
                                    <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                                        <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider group-hover:text-primary transition-colors">
                                            Total Bon Gantung
                                        </CardTitle>
                                        <div className="flex items-center gap-1.5">
                                            <div className="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                                                <Receipt className="w-4 h-4" />
                                            </div>
                                            <ArrowUpRight className="size-3.5 text-muted-foreground/40 group-hover:text-primary group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                                        </div>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="text-xl sm:text-2xl font-bold font-mono text-foreground">
                                            {formatMoney(multiStoreOverview.total_outstanding_bon_cents)}
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-1.5">
                                            <strong className="text-primary font-mono">
                                                {multiStoreOverview.total_pending_vouchers_count}
                                            </strong>{' '}
                                            bon menunggu persetujuan
                                        </p>
                                    </CardContent>
                                </Card>
                            </Link>

                            <Link
                                href="/bri-funds"
                                className="group block focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary rounded-xl"
                            >
                                <Card className="h-full card-interactive hover:border-primary/50 cursor-pointer">
                                    <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                                        <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider group-hover:text-primary transition-colors">
                                            Total Dana Titipan BRI
                                        </CardTitle>
                                        <div className="flex items-center gap-1.5">
                                            <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                                                <Building2 className="w-4 h-4" />
                                            </div>
                                            <ArrowUpRight className="size-3.5 text-muted-foreground/40 group-hover:text-primary group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                                        </div>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="text-xl sm:text-2xl font-bold font-mono text-foreground">
                                            {formatMoney(multiStoreOverview.total_bri_allocation_cents)}
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-1.5">
                                            Akumulasi saldo alokasi seluruh toko aktif
                                        </p>
                                    </CardContent>
                                </Card>
                            </Link>

                            <Link
                                href="/opname"
                                className="group block focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary rounded-xl"
                            >
                                <Card className="h-full card-interactive hover:border-primary/50 cursor-pointer">
                                    <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                                        <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider group-hover:text-primary transition-colors">
                                            Opname Harian Cabang
                                        </CardTitle>
                                        <div className="flex items-center gap-1.5">
                                            <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                                                <Coins className="w-4 h-4" />
                                            </div>
                                            <ArrowUpRight className="size-3.5 text-muted-foreground/40 group-hover:text-primary group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                                        </div>
                                    </CardHeader>
                                    <CardContent>
                                        <div className="text-xl sm:text-2xl font-bold font-mono text-foreground">
                                            {multiStoreOverview.stores_with_approved_today_count}
                                            <span className="text-sm font-medium text-muted-foreground">
                                                {' '}
                                                / {multiStoreOverview.active_stores_count} selesai
                                            </span>
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-1.5">
                                            <strong className="font-mono text-amber-600 dark:text-amber-400">
                                                {multiStoreOverview.stores_with_open_opname_count}
                                            </strong>{' '}
                                            toko memiliki sesi opname terbuka
                                        </p>
                                    </CardContent>
                                </Card>
                            </Link>
                        </div>

                        {/* Per-Store Comparison Table */}
                        <Card>
                            <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3">
                                <div>
                                    <CardTitle className="text-base font-bold text-foreground">
                                        Ringkasan Operasional Per Toko
                                    </CardTitle>
                                    <CardDescription className="text-xs text-muted-foreground mt-0.5">
                                        Pilih salah satu cabang untuk melihat rincian plafon, bon, dan aktivitas harian
                                    </CardDescription>
                                </div>
                                <Button asChild variant="outline" size="sm" className="h-9 text-xs gap-1.5 self-start sm:self-auto">
                                    <Link href="/admin/store-settings">
                                        <Settings className="size-3.5" />
                                        Kelola &amp; Tambah Toko
                                    </Link>
                                </Button>
                            </CardHeader>
                            <CardContent>
                                <div className="hidden lg:block">
                                    <DataTable>
                                        <DataTableHead>
                                            <tr>
                                                <DataTableHeaderCell>Toko</DataTableHeaderCell>
                                                <DataTableHeaderCell>Status</DataTableHeaderCell>
                                                <DataTableHeaderCell align="right">Sisa / Plafon</DataTableHeaderCell>
                                                <DataTableHeaderCell align="right">Bon Gantung</DataTableHeaderCell>
                                                <DataTableHeaderCell align="right">Saldo BRI</DataTableHeaderCell>
                                                <DataTableHeaderCell>Opname Terakhir</DataTableHeaderCell>
                                                <DataTableHeaderCell align="center">Staf</DataTableHeaderCell>
                                                <DataTableHeaderCell align="right">Aksi</DataTableHeaderCell>
                                            </tr>
                                        </DataTableHead>
                                        <DataTableBody>
                                            {multiStoreOverview.stores_summary.length === 0 ? (
                                                <DataTableEmpty
                                                    colSpan={8}
                                                    icon={<StoreIcon className="size-8 text-muted-foreground/40" />}
                                                    message="Belum ada toko terdaftar"
                                                />
                                            ) : (
                                                multiStoreOverview.stores_summary.map((s) => (
                                                    <DataTableRow key={s.id}>
                                                        <DataTableCell>
                                                            <div className="font-semibold text-foreground">{s.name}</div>
                                                            <div className="text-xs text-muted-foreground flex items-center gap-1.5 mt-0.5">
                                                                <span className="font-mono">{s.code}</span>
                                                                {s.city && <span>· {s.city}</span>}
                                                            </div>
                                                        </DataTableCell>
                                                        <DataTableCell>
                                                            <Badge
                                                                variant="outline"
                                                                className={
                                                                    s.is_active
                                                                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                                                                        : 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800'
                                                                }
                                                            >
                                                                {s.is_active ? 'Aktif' : 'Nonaktif'}
                                                            </Badge>
                                                        </DataTableCell>
                                                        <DataTableCell align="right">
                                                            <div className="font-mono font-semibold text-foreground">
                                                                {formatMoney(s.estimated_physical_cash_cents)}
                                                            </div>
                                                            <div className="text-[11px] text-muted-foreground font-mono">
                                                                Plafon {formatMoney(s.imprest_cents)} ({s.burn_rate_percentage}%)
                                                            </div>
                                                        </DataTableCell>
                                                        <DataTableCell align="right">
                                                            <div className="font-mono font-semibold text-foreground">
                                                                {formatMoney(s.total_outstanding_bon_cents)}
                                                            </div>
                                                            {s.pending_vouchers_count > 0 && (
                                                                <div className="text-[11px] text-primary font-medium">
                                                                    {s.pending_vouchers_count} menunggu ACC
                                                                </div>
                                                            )}
                                                        </DataTableCell>
                                                        <DataTableCell align="right" mono className="font-semibold text-foreground">
                                                            {formatMoney(s.total_bri_allocation_cents)}
                                                        </DataTableCell>
                                                        <DataTableCell>
                                                            {s.today_opname ? (
                                                                <div className="space-y-0.5">
                                                                    <StatusBadge status={getOpnameStatusKey(s.today_opname.status)} />
                                                                    <div className="text-[11px] text-muted-foreground">
                                                                        {s.today_opname.date_formatted}
                                                                    </div>
                                                                </div>
                                                            ) : (
                                                                <span className="text-xs text-muted-foreground">Belum mulai</span>
                                                            )}
                                                        </DataTableCell>
                                                        <DataTableCell align="center" mono className="text-foreground">
                                                            {s.active_users_count}
                                                        </DataTableCell>
                                                        <DataTableCell align="right">
                                                            <div className="flex items-center justify-end gap-1.5">
                                                                <Button
                                                                    type="button"
                                                                    variant="outline"
                                                                    size="sm"
                                                                    onClick={() => handleAdminStoreChange(s.id)}
                                                                    className="h-8 text-xs gap-1"
                                                                >
                                                                    <Eye className="size-3.5" />
                                                                    Pantau
                                                                </Button>
                                                                <Button
                                                                    asChild
                                                                    variant="ghost"
                                                                    size="icon"
                                                                    className="size-8 text-muted-foreground"
                                                                    title={`Pengaturan ${s.name}`}
                                                                >
                                                                    <Link href={`/admin/store-settings?store_id=${s.id}`}>
                                                                        <Settings className="size-3.5" />
                                                                    </Link>
                                                                </Button>
                                                            </div>
                                                        </DataTableCell>
                                                    </DataTableRow>
                                                ))
                                            )}
                                        </DataTableBody>
                                    </DataTable>
                                </div>

                                <div className="lg:hidden">
                                    <DataTableMobileList breakpoint="lg">
                                        {multiStoreOverview.stores_summary.map((s) => (
                                            <DataTableMobileCard key={s.id}>
                                                <div className="flex items-start justify-between gap-2">
                                                    <div>
                                                        <div className="font-semibold text-sm text-foreground">{s.name}</div>
                                                        <div className="text-xs text-muted-foreground font-mono">
                                                            {s.code}
                                                            {s.city ? ` · ${s.city}` : ''}
                                                        </div>
                                                    </div>
                                                    <Badge
                                                        variant="outline"
                                                        className={
                                                            s.is_active
                                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                                                                : 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800'
                                                        }
                                                    >
                                                        {s.is_active ? 'Aktif' : 'Nonaktif'}
                                                    </Badge>
                                                </div>
                                                <div className="grid grid-cols-2 gap-2 pt-2 text-xs">
                                                    <div>
                                                        <span className="text-muted-foreground block">Sisa Plafon</span>
                                                        <span className="font-mono font-semibold text-foreground">
                                                            {formatMoney(s.estimated_physical_cash_cents)}
                                                        </span>
                                                    </div>
                                                    <div>
                                                        <span className="text-muted-foreground block">Bon Gantung</span>
                                                        <span className="font-mono font-semibold text-foreground">
                                                            {formatMoney(s.total_outstanding_bon_cents)}
                                                        </span>
                                                    </div>
                                                    <div>
                                                        <span className="text-muted-foreground block">Saldo BRI</span>
                                                        <span className="font-mono font-semibold text-foreground">
                                                            {formatMoney(s.total_bri_allocation_cents)}
                                                        </span>
                                                    </div>
                                                    <div>
                                                        <span className="text-muted-foreground block">Opname</span>
                                                        {s.today_opname ? (
                                                            <StatusBadge status={getOpnameStatusKey(s.today_opname.status)} />
                                                        ) : (
                                                            <span className="text-muted-foreground">Belum mulai</span>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                                                    <Button
                                                        asChild
                                                        variant="outline"
                                                        size="sm"
                                                        className="h-9 text-xs"
                                                    >
                                                        <Link href={`/admin/store-settings?store_id=${s.id}`}>
                                                            Pengaturan
                                                        </Link>
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        onClick={() => handleAdminStoreChange(s.id)}
                                                        className="h-9 text-xs gap-1"
                                                    >
                                                        <Eye className="size-3.5" />
                                                        Pantau Toko
                                                    </Button>
                                                </div>
                                            </DataTableMobileCard>
                                        ))}
                                    </DataTableMobileList>
                                </div>
                            </CardContent>
                        </Card>
                    </>
                )}

                {/* ==================================================================================== */}
                {/* 1. OPERATIONAL NOTIFICATIONS (SAC, SS, SM, SYSTEM_ADMIN single-store mode)           */}
                {/* ==================================================================================== */}
                {!isSOA && !isMultiStoreAllMode && (
                    <div className="space-y-3">
                        {/* A. Peringatan Bon Kas Kecil Gantung (> 3 Hari Belum Direkap) */}
                        {data.aging_vouchers_count > 0 && (
                            <NoticeBanner
                                tone="warning"
                                icon={AlertTriangle}
                                title={
                                    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
                                        <span>{data.aging_vouchers_count} Bon Gantung &gt; 3 Hari Belum Direkap</span>
                                        <span className="text-xs font-mono font-medium text-muted-foreground">
                                            · {formatMoney(data.aging_vouchers_amount_cents)}
                                        </span>
                                    </span>
                                }
                                action={
                                    <Button
                                        asChild
                                        size="sm"
                                        variant={
                                            data.today_opname?.status === 'APPROVED' && isSAC
                                                ? 'default'
                                                : 'outline'
                                        }
                                        className="text-xs h-9"
                                    >
                                        <Link
                                            href={
                                                isSAC
                                                    ? '/vouchers/settlement'
                                                    : `/vouchers?status=DISBURSED${adminStoreParam}`
                                            }
                                        >
                                            {isSAC ? 'Rekap Bon Sekarang' : 'Lihat Bon Gantung'}
                                            <ArrowRight className="size-3.5 ml-1.5" />
                                        </Link>
                                    </Button>
                                }
                            >
                                Terdapat bon yang sudah dicairkan namun belum dibukukan ke rekap kas kecil. Pastikan nota fisik asli sudah diterima kasir.
                            </NoticeBanner>
                        )}

                        {/* B. Status Kesiapan Opname Harian / Sesi Terbuka */}
                        {data.today_opname ? (
                            <NoticeBanner
                                tone={
                                    data.today_opname.status === 'APPROVED'
                                        ? 'success'
                                        : data.today_opname.is_today === false
                                          ? 'warning'
                                          : 'info'
                                }
                                icon={CalendarCheck}
                                title={
                                    <span className="inline-flex flex-wrap items-center gap-2">
                                        <span>
                                            {data.today_opname.is_today === false
                                                ? `Sesi Cash Opname Masih Terbuka: ${data.today_opname.session_number}`
                                                : `Sesi Cash Opname Hari Ini: ${data.today_opname.session_number}`}
                                        </span>
                                        <StatusBadge status={getOpnameStatusKey(data.today_opname.status)} />
                                        <StatusBadge status={data.today_opname.variance_status} />
                                    </span>
                                }
                                action={
                                    <Button
                                        asChild
                                        size="sm"
                                        variant={data.today_opname.status === 'APPROVED' ? 'outline' : 'default'}
                                        className="text-xs h-9"
                                    >
                                        <Link
                                            href={
                                                isSystemAdmin
                                                    ? `/opname/${data.today_opname.id}`
                                                    : `/opname/active?type=${encodeURIComponent(data.today_opname.opname_type || 'KAS_KECIL')}`
                                            }
                                        >
                                            {isSystemAdmin || data.today_opname.status === 'APPROVED'
                                                ? 'Lihat Sesi Opname'
                                                : 'Lanjutkan Opname'}
                                            <ArrowRight className="size-3.5 ml-1.5" />
                                        </Link>
                                    </Button>
                                }
                            >
                                {data.today_opname.status === 'APPROVED'
                                    ? 'Sesi opname hari ini telah disetujui Store Manager dan dikunci.'
                                    : data.today_opname.status === 'VERIFIED_SS'
                                      ? 'Sudah disetujui Supervisor (SS), menunggu pengesahan akhir Store Manager.'
                                      : data.today_opname.status === 'CONFIRMED_PIC'
                                        ? 'Sudah dikonfirmasi Pemegang Kas (PIC), menunggu persetujuan Supervisor (SS) lain.'
                                        : data.today_opname.status === 'SUBMITTED'
                                          ? 'Sudah diajukan Kasir, menunggu konfirmasi Pemegang Kas (PIC).'
                                          : data.today_opname.date_formatted
                                            ? `Sesi tanggal ${data.today_opname.date_formatted} sedang dalam pengisian pecahan fisik.`
                                            : 'Sesi sedang dalam pengisian pecahan fisik.'}
                            </NoticeBanner>
                        ) : (
                            <NoticeBanner
                                tone="neutral"
                                icon={Clock}
                                title="Belum Ada Sesi Opname Hari Ini"
                                action={
                                    <Button
                                        asChild
                                        size="sm"
                                        variant={isSAC ? 'default' : 'outline'}
                                        className="text-xs h-9"
                                    >
                                        <Link href={isSystemAdmin ? `/opname${adminStoreQuery}` : '/opname/active'}>
                                            {isSAC ? 'Buka Cash Opname' : isSystemAdmin ? 'Riwayat Opname' : 'Periksa Opname'}
                                            <ArrowRight className="size-3.5 ml-1.5" />
                                        </Link>
                                    </Button>
                                }
                            >
                                {isSAC
                                    ? 'Buka sesi cash opname untuk menghitung fisik kas hari ini sebelum tutup toko.'
                                    : 'Menunggu Kasir Utama (SAC) membuka sesi penghitungan fisik hari ini.'}
                            </NoticeBanner>
                        )}
                    </div>
                )}

                {/* ==================================================================================== */}
                {/* 2. STATS KPI CARDS                                                                   */}
                {/* ==================================================================================== */}
                {isSOA ? (
                    /* Specific KPI Cards for SOA (Staff Pemohon) */
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {/* SOA Card 1: Buat Bon Baru */}
                        <Link
                            href="/vouchers/create"
                            className="group block focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary rounded-xl"
                        >
                            <Card className="h-full border-primary/30 card-interactive hover:border-primary cursor-pointer bg-primary/5">
                                <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                                    <CardTitle className="text-xs font-semibold text-primary uppercase tracking-wider">
                                        Ajukan Bon Kas Kecil
                                    </CardTitle>
                                    <div className="flex items-center gap-1.5">
                                        <div className="w-8 h-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
                                            <PlusCircle className="w-4 h-4" />
                                        </div>
                                        <ArrowUpRight className="size-3.5 text-primary group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <div className="text-xl sm:text-2xl font-bold text-foreground">
                                        + Form Baru
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Upload nota &amp; struk belanja operasional
                                    </p>
                                </CardContent>
                            </Card>
                        </Link>

                        {/* SOA Card 2: Siap Ambil Uang di Kasir */}
                        <Link
                            href="/vouchers?status=APPROVED_SS"
                            className="group block focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary rounded-xl"
                        >
                            <Card className="h-full card-interactive hover:border-emerald-500/50 cursor-pointer">
                                <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                                    <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider group-hover:text-emerald-600 transition-colors">
                                        Siap Diambil di Kasir
                                    </CardTitle>
                                    <div className="flex items-center gap-1.5">
                                        <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                                            <Coins className="w-4 h-4" />
                                        </div>
                                        <ArrowUpRight className="size-3.5 text-muted-foreground/40 group-hover:text-emerald-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <div className="text-xl sm:text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
                                        {data.my_vouchers_summary.approved_ready}
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Bon disetujui, ambil uang tunai di SAC
                                    </p>
                                </CardContent>
                            </Card>
                        </Link>

                        {/* SOA Card 3: Menunggu Review SS */}
                        <Link
                            href="/vouchers?status=SUBMITTED"
                            className="group block focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary rounded-xl"
                        >
                            <Card className="h-full card-interactive hover:border-blue-500/50 cursor-pointer">
                                <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                                    <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider group-hover:text-blue-600 transition-colors">
                                        Menunggu Review SS
                                    </CardTitle>
                                    <div className="flex items-center gap-1.5">
                                        <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                                            <Clock className="w-4 h-4" />
                                        </div>
                                        <ArrowUpRight className="size-3.5 text-muted-foreground/40 group-hover:text-blue-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <div className="text-xl sm:text-2xl font-bold font-mono text-foreground">
                                        {data.my_vouchers_summary.in_review}
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Dalam proses verifikasi supervisor
                                    </p>
                                </CardContent>
                            </Card>
                        </Link>

                        {/* SOA Card 4: Ditolak */}
                        <Link
                            href="/vouchers?status=REJECTED"
                            className="group block focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary rounded-xl"
                        >
                            <Card className="h-full card-interactive hover:border-red-500/50 cursor-pointer">
                                <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                                    <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider group-hover:text-red-600 transition-colors">
                                        Perlu Revisi / Ditolak
                                    </CardTitle>
                                    <div className="flex items-center gap-1.5">
                                        <div className="w-8 h-8 rounded-lg bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center">
                                            <XCircle className="w-4 h-4" />
                                        </div>
                                        <ArrowUpRight className="size-3.5 text-muted-foreground/40 group-hover:text-red-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <div className="text-xl sm:text-2xl font-bold font-mono text-red-600 dark:text-red-400">
                                        {data.my_vouchers_summary.rejected}
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        {data.my_vouchers_summary.rejected > 0 ? 'Periksa alasan penolakan di bawah' : 'Semua pengajuan lancar'}
                                    </p>
                                </CardContent>
                            </Card>
                        </Link>
                    </div>
                ) : !isMultiStoreAllMode ? (
                    /* Operational KPI Cards for SAC, SS, SM, SYSTEM_ADMIN (single-store view) */
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {/* Card 1: Sisa Plafon Kas Kecil (100% sinkron dengan Plafon - Total Bon Gantung) */}
                        <Link
                            href={
                                isSystemAdmin
                                    ? `/admin/store-settings${adminStoreQuery}`
                                    : isSM
                                      ? '/admin/store-settings'
                                      : isSAC
                                        ? '/opname/active'
                                        : '/vouchers'
                            }
                            className="group block focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary rounded-xl"
                        >
                            <Card className="h-full card-interactive hover:border-primary/50 cursor-pointer">
                                <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                                    <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider group-hover:text-primary transition-colors">
                                        Sisa Plafon Kas Kecil
                                    </CardTitle>
                                    <div className="flex items-center gap-1.5">
                                        <div className="w-8 h-8 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                                            <Wallet className="w-4 h-4" />
                                        </div>
                                        <ArrowUpRight className="size-3.5 text-muted-foreground/40 group-hover:text-primary group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <div className="text-xl sm:text-2xl font-bold font-mono text-foreground">
                                        {formatMoney(data.estimated_physical_cash_cents)}
                                    </div>
                                    <div className="mt-2 space-y-1">
                                        <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                                            <span>Plafon: {formatMoney(data.imprest_cents)}</span>
                                            <span className={cn(
                                                'font-semibold',
                                                data.burn_rate_percentage >= 80
                                                    ? 'text-red-600 dark:text-red-400'
                                                    : data.burn_rate_percentage >= 50
                                                      ? 'text-amber-600 dark:text-amber-400'
                                                      : 'text-emerald-600 dark:text-emerald-400'
                                            )}>
                                                {data.burn_rate_percentage}% terpakai
                                            </span>
                                        </div>
                                        <div className="h-1.5 w-full rounded-full bg-muted overflow-hidden">
                                            <div
                                                className={cn(
                                                    'h-full transition-all duration-300',
                                                    data.burn_rate_percentage >= 80
                                                        ? 'bg-red-500'
                                                        : data.burn_rate_percentage >= 50
                                                          ? 'bg-amber-500'
                                                          : 'bg-emerald-500'
                                                )}
                                                style={{ width: `${Math.min(100, Math.max(0, data.burn_rate_percentage))}%` }}
                                            />
                                        </div>
                                        {data.today_opname && (data.today_opname.physical_total_cents ?? 0) > 0 && (
                                            <p className="text-[11px] text-muted-foreground pt-0.5">
                                                Fisik brankas opname:{' '}
                                                <strong className="font-mono text-foreground">
                                                    {formatMoney(data.today_opname.physical_total_cents ?? 0)}
                                                </strong>
                                            </p>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        </Link>

                        {/* Card 2: Total Bon Kas Kecil Gantung (Sinkron dengan K_bon Opname) */}
                        <Link
                            href={
                                isSystemAdmin
                                    ? `/vouchers${adminStoreQuery}`
                                    : isSAC && data.unsettled_vouchers_count > 0
                                      ? '/vouchers/settlement'
                                      : data.pending_vouchers_count > 0 && ['SS', 'SM', 'SAC'].includes(user?.role || '')
                                        ? '/vouchers/pending'
                                        : '/vouchers'
                            }
                            className="group block focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary rounded-xl"
                        >
                            <Card className="h-full card-interactive hover:border-primary/50 cursor-pointer">
                                <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                                    <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider group-hover:text-primary transition-colors">
                                        Bon Kas Kecil Gantung
                                    </CardTitle>
                                    <div className="flex items-center gap-1.5">
                                        <div className="w-8 h-8 rounded-lg bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                                            <Receipt className="w-4 h-4" />
                                        </div>
                                        <ArrowUpRight className="size-3.5 text-muted-foreground/40 group-hover:text-primary group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <div className="text-xl sm:text-2xl font-bold font-mono text-foreground">
                                        {formatMoney(data.total_outstanding_bon_cents)}
                                    </div>
                                    <div className="mt-1.5 space-y-0.5 text-xs text-muted-foreground">
                                        {data.pending_reimbursement_cents > 0 && (
                                            <p className="text-[11px] truncate">
                                                Belum rekap <strong className="font-mono text-foreground">{formatMoney(data.disbursed_pending_settlement_cents)}</strong>
                                                {' · '}Cair pusat <strong className="font-mono text-amber-600 dark:text-amber-400">{formatMoney(data.pending_reimbursement_cents)}</strong>
                                            </p>
                                        )}
                                        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                                            <span>
                                                <strong className="text-primary">{data.pending_vouchers_count}</strong> menunggu ACC
                                            </span>
                                            {isSAC && data.ready_disburse_count > 0 && (
                                                <span className="text-amber-600 dark:text-amber-400 font-medium">
                                                    · {data.ready_disburse_count} siap cair
                                                </span>
                                            )}
                                        </p>
                                    </div>
                                </CardContent>
                            </Card>
                        </Link>

                        {/* Card 3: Saldo Dana Titipan BRI (Sinkron 100% dengan BriFund/Overview) */}
                        <Link
                            href={
                                isSystemAdmin
                                    ? `/bri-funds${adminStoreQuery}`
                                    : data.pending_outflows_count > 0 && ['SS', 'SM'].includes(user?.role || '')
                                      ? '/bri-funds/pending'
                                      : '/bri-funds'
                            }
                            className="group block focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary rounded-xl"
                        >
                            <Card className="h-full card-interactive hover:border-primary/50 cursor-pointer">
                                <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                                    <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider group-hover:text-primary transition-colors">
                                        Saldo Dana Titipan BRI
                                    </CardTitle>
                                    <div className="flex items-center gap-1.5">
                                        <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                                            <Building2 className="w-4 h-4" />
                                        </div>
                                        <ArrowUpRight className="size-3.5 text-muted-foreground/40 group-hover:text-primary group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <div className="text-xl sm:text-2xl font-bold font-mono text-foreground">
                                        {formatMoney(data.total_bri_allocation_cents)}
                                    </div>
                                    <p className="text-xs text-muted-foreground mt-1.5">
                                        {data.pending_outflows_count > 0 ? (
                                            <span className="text-amber-600 dark:text-amber-400 font-medium">
                                                {data.pending_outflows_count} penarikan menunggu ACC
                                            </span>
                                        ) : (
                                            <span>
                                                <strong className="text-foreground">{data.active_bri_entities_count}</strong> rekanan bersaldo aktif
                                            </span>
                                        )}
                                    </p>
                                </CardContent>
                            </Card>
                        </Link>

                        {/* Card 4: Status Cash Opname Terakhir */}
                        <Link
                            href={
                                isSystemAdmin
                                    ? data.last_opname
                                        ? `/opname/${data.last_opname.id}`
                                        : `/opname${adminStoreQuery}`
                                    : '/opname/active'
                            }
                            className="group block focus:outline-hidden focus-visible:ring-2 focus-visible:ring-primary rounded-xl"
                        >
                            <Card className="h-full card-interactive hover:border-primary/50 cursor-pointer">
                                <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
                                    <CardTitle className="text-xs font-semibold text-muted-foreground uppercase tracking-wider group-hover:text-primary transition-colors">
                                        Sesi Opname Terakhir
                                    </CardTitle>
                                    <div className="flex items-center gap-1.5">
                                        <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                                            <Coins className="w-4 h-4" />
                                        </div>
                                        <ArrowUpRight className="size-3.5 text-muted-foreground/40 group-hover:text-primary group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all" />
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    {data.last_opname ? (
                                        <>
                                            <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
                                                <StatusBadge status={data.last_opname.status} />
                                                {data.last_opname.variance_status && (
                                                    <StatusBadge status={data.last_opname.variance_status} />
                                                )}
                                            </div>
                                            {data.last_opname.current_variance_cents !== undefined &&
                                                data.last_opname.current_variance_cents !== 0 && (
                                                    <p
                                                        className={cn(
                                                            'text-xs font-mono font-bold',
                                                            data.last_opname.current_variance_cents > 0
                                                                ? 'text-indigo-600 dark:text-indigo-400'
                                                                : 'text-red-600 dark:text-red-400'
                                                        )}
                                                    >
                                                        Selisih: {data.last_opname.current_variance_cents > 0 ? '+' : ''}
                                                        {formatMoney(data.last_opname.current_variance_cents)}
                                                    </p>
                                                )}
                                            <p className="text-xs text-muted-foreground mt-0.5 truncate">
                                                {data.last_opname.session_number} ({data.last_opname.date_formatted})
                                            </p>
                                        </>
                                    ) : (
                                        <>
                                            <div className="text-sm font-bold text-foreground">Belum Ada Sesi</div>
                                            <p className="text-xs text-muted-foreground mt-1">
                                                {isSAC ? 'Buka sesi cash opname' : 'Sesi harian toko'}
                                            </p>
                                        </>
                                    )}
                                </CardContent>
                            </Card>
                        </Link>
                    </div>
                ) : null}

                {/* ==================================================================================== */}
                {/* 3. SECONDARY OPERATIONAL WIDGETS ROW                                                 */}
                {/* ==================================================================================== */}
                {isSOA ? (
                    /* Specific Section for SOA: Riwayat Pengajuan Saya & Panduan */
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                        {/* Left: 4 Recent Vouchers by Current Staff */}
                        <div className="lg:col-span-2">
                            <Card className="h-full">
                                <CardHeader className="flex flex-row items-center justify-between pb-3">
                                    <div>
                                        <CardTitle className="text-base font-bold text-foreground flex items-center gap-2">
                                            <Receipt className="size-4 text-muted-foreground" />
                                            <span>Pengajuan Bon Terakhir Saya</span>
                                        </CardTitle>
                                        <CardDescription className="text-xs text-muted-foreground mt-0.5">
                                            Pantau status persetujuan &amp; instruksi pencairan uang tunai
                                        </CardDescription>
                                    </div>
                                    <Link href="/vouchers">
                                        <Button variant="ghost" size="sm" className="text-xs h-8 text-primary">
                                            Lihat Semua Bon
                                            <ArrowRight className="size-3.5 ml-1" />
                                        </Button>
                                    </Link>
                                </CardHeader>
                                <CardContent>
                                    {data.my_recent_vouchers.length === 0 ? (
                                        <div className="py-10 text-center space-y-3">
                                            <FileText className="size-10 mx-auto text-muted-foreground/30" />
                                            <div>
                                                <p className="text-sm font-semibold text-foreground">Belum Ada Pengajuan Bon</p>
                                                <p className="text-xs text-muted-foreground mt-0.5">
                                                    Anda belum mengajukan pengeluaran kas kecil. Klik tombol di bawah untuk membuat bon.
                                                </p>
                                            </div>
                                            <Link href="/vouchers/create">
                                                <Button size="sm" className="text-xs mt-2">
                                                    <PlusCircle className="size-3.5 mr-1.5" />
                                                    Buat Pengajuan Bon
                                                </Button>
                                            </Link>
                                        </div>
                                    ) : (
                                        <div className="divide-y divide-border">
                                            {data.my_recent_vouchers.map((v) => (
                                                <Link
                                                    key={v.id}
                                                    href={`/vouchers/${v.id}`}
                                                    className="block py-3.5 first:pt-0 last:pb-0 -mx-2 px-2 rounded-lg hover:bg-muted/40 transition-colors space-y-2"
                                                >
                                                    <div className="flex items-start justify-between gap-3">
                                                        <div className="min-w-0 flex-1">
                                                            <div className="flex items-center gap-2 flex-wrap">
                                                                <span className="font-mono text-xs font-bold text-foreground">
                                                                    {v.voucher_number}
                                                                </span>
                                                                <StatusBadge status={v.status} />
                                                            </div>
                                                            <p className="text-sm text-foreground mt-1 line-clamp-1 font-medium">
                                                                {v.purpose}
                                                            </p>
                                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                                Diajukan pada {v.created_at}
                                                            </p>
                                                        </div>
                                                        <div className="text-right shrink-0">
                                                            <div className="font-mono text-sm font-bold text-foreground num">
                                                                {formatMoney(v.amount_cents)}
                                                            </div>
                                                            {['APPROVED', 'APPROVED_SS'].includes(v.status) && (
                                                                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400 block mt-0.5">
                                                                    Siap Ambil di Kasir
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>

                                                    {/* Alert if rejected so staff immediately sees why */}
                                                    {v.status === 'REJECTED' && v.rejection_reason && (
                                                        <div className="rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 p-2.5 text-xs text-red-800 dark:text-red-300 flex items-start gap-2">
                                                            <AlertCircle className="size-4 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
                                                            <div>
                                                                <span className="font-semibold">Alasan Penolakan: </span>
                                                                <span>{v.rejection_reason}</span>
                                                            </div>
                                                        </div>
                                                    )}
                                                </Link>
                                            ))}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </div>

                        {/* Right: Panduan Staf Pemohon */}
                        <div>
                            <Card className="h-full">
                                <CardHeader>
                                    <div className="flex items-center gap-2">
                                        <Sparkles className="size-4 text-amber-500" />
                                        <CardTitle className="text-base font-bold text-foreground">
                                            Alur Pengajuan Bon
                                        </CardTitle>
                                    </div>
                                    <CardDescription className="text-xs text-muted-foreground">
                                        Langkah operasional klaim kas kecil toko
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-3.5 text-xs">
                                    <div className="flex items-start gap-3">
                                        <div className="w-6 h-6 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/60 dark:text-blue-300 flex items-center justify-center font-bold text-xs shrink-0">
                                            1
                                        </div>
                                        <div>
                                            <p className="font-semibold text-foreground">Buat Form Pengajuan</p>
                                            <p className="text-muted-foreground text-[11px] mt-0.5">
                                                Isi nominal, keperluan, dan upload foto nota/struk belanja yang jelas.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex items-start gap-3">
                                        <div className="w-6 h-6 rounded-full bg-purple-100 text-purple-700 dark:bg-purple-900/60 dark:text-purple-300 flex items-center justify-center font-bold text-xs shrink-0">
                                            2
                                        </div>
                                        <div>
                                            <p className="font-semibold text-foreground">Verifikasi Supervisor (SS)</p>
                                            <p className="text-muted-foreground text-[11px] mt-0.5">
                                                Supervisor memeriksa kesesuaian anggaran operasional toko.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex items-start gap-3">
                                        <div className="w-6 h-6 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-900/60 dark:text-emerald-300 flex items-center justify-center font-bold text-xs shrink-0">
                                            3
                                        </div>
                                        <div>
                                            <p className="font-semibold text-foreground">Ambil Uang di Kasir SAC</p>
                                            <p className="text-muted-foreground text-[11px] mt-0.5">
                                                Setelah disetujui, sebutkan nomor bon ke kasir utama (SAC) untuk pencairan fisik.
                                            </p>
                                        </div>
                                    </div>

                                    <div className="flex items-start gap-3">
                                        <div className="w-6 h-6 rounded-full bg-amber-100 text-amber-700 dark:bg-amber-900/60 dark:text-amber-300 flex items-center justify-center font-bold text-xs shrink-0">
                                            4
                                        </div>
                                        <div>
                                            <p className="font-semibold text-foreground">Serahkan Struk Asli</p>
                                            <p className="text-muted-foreground text-xs mt-0.5">
                                                Serahkan fisik nota belanja asli ke kasir untuk proses rekap kas kecil.
                                            </p>
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                ) : !isMultiStoreAllMode ? (
                    /* Operational Dashboard: Likuiditas & Komposisi Kategori (SAC, SS, SM, SYSTEM_ADMIN single-store) */
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                        {/* Left: Likuiditas Kas Kecil & Burn Rate Monitor */}
                        <Card>
                            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <Wallet className="size-4 text-primary" />
                                        <CardTitle className="text-base font-bold text-foreground">
                                            Pemakaian Dana Kas Kecil
                                        </CardTitle>
                                    </div>
                                    <CardDescription className="text-xs text-muted-foreground mt-0.5">
                                        Posisi uang fisik brankas dan bon gantung terhadap plafon
                                    </CardDescription>
                                </div>
                                <Badge
                                    variant="outline"
                                    className={cn(
                                        'text-xs font-semibold px-2.5 py-0.5',
                                        data.burn_rate_percentage >= 80
                                            ? 'border-red-300 bg-red-50 text-red-700 dark:border-red-800 dark:bg-red-950/50 dark:text-red-300'
                                            : data.burn_rate_percentage >= 50
                                              ? 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                                              : 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                                    )}
                                >
                                    {data.burn_rate_percentage >= 80
                                        ? 'Kas Kritis'
                                        : data.burn_rate_percentage >= 50
                                          ? 'Waspada'
                                          : 'Likuiditas Sehat'}
                                </Badge>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                {/* Visual Burn Rate Bar */}
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between text-xs">
                                        <span className="font-semibold text-foreground">
                                            Pemakaian Dana: {data.burn_rate_percentage}%
                                        </span>
                                        <span className="text-muted-foreground">
                                            Plafon {formatMoney(data.imprest_cents)}
                                        </span>
                                    </div>
                                    <div className="h-3 w-full rounded-full bg-muted overflow-hidden flex">
                                        <div
                                            className={cn(
                                                'h-full transition-all duration-300',
                                                data.burn_rate_percentage >= 80
                                                    ? 'bg-red-500'
                                                    : data.burn_rate_percentage >= 50
                                                      ? 'bg-amber-500'
                                                      : 'bg-emerald-500'
                                            )}
                                            style={{ width: `${Math.min(100, data.burn_rate_percentage)}%` }}
                                        />
                                    </div>
                                </div>

                                {/* Metric Breakdown */}
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                                    <div className="p-3 rounded-xl bg-muted/40 border border-border">
                                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                            <span className="size-2 rounded-full bg-emerald-500" />
                                            <span>Sisa Uang Fisik</span>
                                        </div>
                                        <div className="text-base sm:text-lg font-bold num text-foreground mt-1">
                                            {formatMoney(data.estimated_physical_cash_cents)}
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-0.5">
                                            Harus ada di brankas
                                        </p>
                                    </div>

                                    <div className="p-3 rounded-xl bg-muted/40 border border-border">
                                        <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                            <span className="size-2 rounded-full bg-amber-500" />
                                            <span>Bon Gantung</span>
                                        </div>
                                        <div className="text-base sm:text-lg font-bold num text-foreground mt-1">
                                            {formatMoney(data.disbursed_pending_settlement_cents)}
                                        </div>
                                        <p className="text-xs text-muted-foreground mt-0.5">
                                            Menunggu rekap & pencairan pusat
                                        </p>
                                    </div>
                                </div>

                                {/* Quick action button */}
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
                                    <p className="text-xs text-muted-foreground">
                                        {isSAC
                                            ? 'Buat rekap kas kecil saat bon terpakai mencapai ambang batas.'
                                            : 'Pantau penggantian fisik uang kas kecil secara berkala.'}
                                    </p>
                                    {isSAC && (
                                        <Button asChild size="sm" variant="outline" className="text-xs h-9 shrink-0 self-start sm:self-center">
                                            <Link href="/vouchers/settlement">
                                                Rekap Kas Kecil
                                                <ArrowRight className="size-3.5 ml-1" />
                                            </Link>
                                        </Button>
                                    )}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Right: Komposisi Pengeluaran Kas per Kategori (Bulan Ini) */}
                        <Card>
                            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <TrendingUp className="size-4 text-primary" />
                                        <CardTitle className="text-base font-bold text-foreground">
                                            Pengeluaran per Kategori
                                        </CardTitle>
                                    </div>
                                    <CardDescription className="text-xs text-muted-foreground mt-0.5">
                                        Komposisi pengeluaran kas kecil bulan berjalan
                                    </CardDescription>
                                </div>
                                <Badge variant="secondary" className="text-[10px] font-mono">
                                    Bulan Ini
                                </Badge>
                            </CardHeader>
                            <CardContent>
                                {data.category_breakdown.length === 0 ? (
                                    <div className="py-8 text-center space-y-2">
                                        <Receipt className="size-8 mx-auto text-muted-foreground/30" />
                                        <p className="text-xs text-muted-foreground font-medium">
                                            Belum ada pengeluaran kas kecil yang dicairkan bulan ini
                                        </p>
                                    </div>
                                ) : (
                                    <div className="space-y-3.5">
                                        {data.category_breakdown.map((item, idx) => (
                                            <div key={item.code || item.category} className="space-y-1">
                                                <div className="flex items-center justify-between text-xs">
                                                    <span className="font-medium text-foreground truncate max-w-[200px]">
                                                        {item.category}
                                                    </span>
                                                    <div className="flex items-center gap-2 font-mono shrink-0">
                                                        <span className="font-semibold text-foreground">
                                                            {formatMoney(item.amount_cents)}
                                                        </span>
                                                        <span className="text-muted-foreground text-[11px] w-9 text-right">
                                                            {item.percentage}%
                                                        </span>
                                                    </div>
                                                </div>
                                                <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
                                                    <div
                                                        className={cn(
                                                            'h-full transition-all duration-300',
                                                            categoryColors[idx % categoryColors.length]
                                                        )}
                                                        style={{ width: `${item.percentage}%` }}
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                ) : null}

                {/* ==================================================================================== */}
                {/* ==================================================================================== */}
                {/* 4. ACTIONS & RECENT ACTIVITY                                                         */}
                {/* ==================================================================================== */}
                <div className={cn('grid grid-cols-1 gap-6', !isSOA && 'lg:grid-cols-2')}>
                    {/* Quick Actions Panel */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base font-bold text-foreground">Aksi Cepat</CardTitle>
                            <CardDescription className="text-xs text-muted-foreground">
                                Pintasan sesuai wewenang peran — {getRoleLabel(user?.role)}
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="grid grid-cols-1 gap-3">
                                {[...REQUESTER_ROLES, 'SS', 'SAC', 'SM'].includes((user?.role || '') as Role) && (
                                    <Link
                                        href="/vouchers/create"
                                        className="p-4 rounded-xl border border-border hover:border-primary/50 hover:bg-muted/40 transition-all flex items-start gap-3 group"
                                    >
                                        <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                                            <PlusCircle className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                                                Ajukan Bon Kas Kecil
                                            </h4>
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                Upload nota belanja operasional
                                            </p>
                                        </div>
                                    </Link>
                                )}

                                {['SS', 'SM'].includes(user?.role || '') && (
                                    <Link
                                        href="/vouchers/pending"
                                        className="p-4 rounded-xl border border-border hover:border-purple-500/50 hover:bg-purple-50/20 dark:hover:bg-purple-950/20 transition-all flex items-start gap-3 group"
                                    >
                                        <div className="w-10 h-10 rounded-lg bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 flex items-center justify-center shrink-0 group-hover:bg-purple-600 group-hover:text-white transition-colors">
                                            <Receipt className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                                                Antrean Persetujuan Bon
                                            </h4>
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                Tinjau &amp; setujui pengajuan bon staf
                                            </p>
                                        </div>
                                    </Link>
                                )}

                                {user?.role === 'SAC' && (
                                    <Link
                                        href="/opname/active"
                                        className="p-4 rounded-xl border border-border hover:border-emerald-500/50 hover:bg-emerald-50/20 dark:hover:bg-emerald-950/20 transition-all flex items-start gap-3 group"
                                    >
                                        <div className="w-10 h-10 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                                            <Coins className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-semibold text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                                                Buka Cash Opname
                                            </h4>
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                Input 11 pecahan uang fisik harian
                                            </p>
                                        </div>
                                    </Link>
                                )}

                                {user?.role === 'SS' && (
                                    <Link
                                        href="/opname/active"
                                        className="p-4 rounded-xl border border-border hover:border-emerald-500/50 hover:bg-emerald-50/20 dark:hover:bg-emerald-950/20 transition-all flex items-start gap-3 group"
                                    >
                                        <div className="w-10 h-10 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                                            <Coins className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-semibold text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                                                Verifikasi Sesi Opname
                                            </h4>
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                Saksikan hitung fisik brankas (SS)
                                            </p>
                                        </div>
                                    </Link>
                                )}

                                {user?.role === 'SM' && (
                                    <Link
                                        href="/opname/active"
                                        className="p-4 rounded-xl border border-border hover:border-emerald-500/50 hover:bg-emerald-50/20 dark:hover:bg-emerald-950/20 transition-all flex items-start gap-3 group"
                                    >
                                        <div className="w-10 h-10 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center shrink-0 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                                            <Coins className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-semibold text-foreground group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors">
                                                Sign-Off Cash Opname
                                            </h4>
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                Persetujuan akhir &amp; kunci sesi toko (SM)
                                            </p>
                                        </div>
                                    </Link>
                                )}

                                {['SS', 'SAC', 'SM', 'SYSTEM_ADMIN'].includes(user?.role || '') && (
                                    <Link
                                        href={`/bri-funds${adminStoreQuery}`}
                                        className="p-4 rounded-xl border border-border hover:border-indigo-500/50 hover:bg-indigo-50/20 dark:hover:bg-indigo-950/20 transition-all flex items-start gap-3 group"
                                    >
                                        <div className="w-10 h-10 rounded-lg bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0 group-hover:bg-indigo-600 group-hover:text-white transition-colors">
                                            <Building2 className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-semibold text-foreground group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                                                Mutasi Bank BRI
                                            </h4>
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                {isSystemAdmin
                                                    ? 'Pantau saldo titipan dan mutasi BRI cabang'
                                                    : 'Pencatatan alokasi B2B, Event, Aksel'}
                                            </p>
                                        </div>
                                    </Link>
                                )}

                                {isSystemAdmin && (
                                    <Link
                                        href={`/admin/store-settings${adminStoreQuery}`}
                                        className="p-4 rounded-xl border border-border hover:border-primary/50 hover:bg-muted/40 transition-all flex items-start gap-3 group"
                                    >
                                        <div className="w-10 h-10 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                                            <Settings className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                                                Pengaturan &amp; Tambah Toko
                                            </h4>
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                Tambah cabang baru, atur kota dan plafon kas kecil
                                            </p>
                                        </div>
                                    </Link>
                                )}

                                {['SAC', 'SM', 'SYSTEM_ADMIN'].includes(user?.role || '') && (
                                    <Link
                                        href={
                                            isSystemAdmin && selectedStoreId
                                                ? `${usersRoutes.index.url()}?store_id=${encodeURIComponent(selectedStoreId)}`
                                                : usersRoutes.index.url()
                                        }
                                        className="p-4 rounded-xl border border-border hover:border-slate-400 dark:hover:border-slate-600 hover:bg-muted/40 transition-all flex items-start gap-3 group"
                                    >
                                        <div className="w-10 h-10 rounded-lg bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 flex items-center justify-center shrink-0 group-hover:bg-slate-800 dark:group-hover:bg-slate-700 group-hover:text-white transition-colors">
                                            <Users className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <h4 className="text-sm font-semibold text-foreground">
                                                {isSystemAdmin ? 'Kelola Pengguna Lintas Toko' : 'Kelola Pengguna Toko'}
                                            </h4>
                                            <p className="text-xs text-muted-foreground mt-0.5">
                                                Daftar akun staf, reset PIN, status
                                            </p>
                                        </div>
                                    </Link>
                                )}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Recent Activity Feed */}
                    {!isSOA && (
                        <Card>
                            <CardHeader>
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <Activity className="w-4 h-4 text-primary" />
                                        <CardTitle className="text-base font-bold text-foreground">Aktivitas Terbaru</CardTitle>
                                    </div>
                                    {['SAC', 'SM', 'SYSTEM_ADMIN'].includes(user?.role || '') && (
                                        <Link
                                            href={`/admin/audit-logs${adminStoreQuery}`}
                                            className="text-xs font-medium text-primary hover:underline"
                                        >
                                            Lihat Semua
                                        </Link>
                                    )}
                                </div>
                            </CardHeader>
                            <CardContent>
                                {data.recent_activity.length === 0 ? (
                                    <div className="py-6 text-center">
                                        <FileText className="w-8 h-8 mx-auto mb-2 text-muted-foreground/40" />
                                        <p className="text-xs text-muted-foreground font-medium">Belum ada aktivitas tercatat</p>
                                    </div>
                                ) : (
                                    <div className="space-y-0 -mt-1">
                                        {data.recent_activity.map((item) => (
                                            <div key={item.id} className="flex items-start gap-3 py-2.5 border-b border-border last:border-0">
                                                <div className="p-1.5 rounded-md bg-muted/60 shrink-0 mt-0.5">
                                                    {getActivityIcon(item.entity_name)}
                                                </div>
                                                <div className="min-w-0 flex-1">
                                                    <p className="text-xs font-medium text-foreground leading-snug">
                                                        <span className="font-semibold">{item.performer}</span>
                                                        {' · '}
                                                        <span className="text-muted-foreground">{formatActivityAction(item.action)}</span>
                                                    </p>
                                                    <p className="text-xs text-muted-foreground mt-0.5 truncate">
                                                        {formatActivityEntity(item.entity_name)}
                                                        {isMultiStoreAllMode && item.store_code && (
                                                            <span className="ml-1.5 font-mono text-[10px] px-1.5 py-0.5 rounded bg-muted text-foreground">
                                                                {item.store_code}
                                                            </span>
                                                        )}
                                                    </p>
                                                    <div className="flex items-center gap-1 mt-0.5 text-[10px] text-muted-foreground/80">
                                                        <Clock className="w-3 h-3" />
                                                        <span>{formatRelativeTime(item.created_at)}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </CardContent>
                        </Card>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
