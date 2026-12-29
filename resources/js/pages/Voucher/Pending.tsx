import React, { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import {
    Clock,
    CheckCircle,
    XCircle,
    Eye,
    ShieldAlert,
    AlertCircle,
    Check,
    Loader2,
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { PageHeader } from '@/components/shared/PageHeader';
import { NoticeBanner } from '@/components/shared/NoticeBanner';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { getRoleLabel } from '@/components/shared/StatusBadge';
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
import { PaginatedVouchers, PettyCashVoucher } from '@/types/voucher';

interface PendingApprovalsProps {
    vouchers: PaginatedVouchers;
    currentUserId: string;
    currentUserRole: string;
    filters?: {
        sort?: string;
        direction?: 'asc' | 'desc';
    };
}

export default function PendingApprovalsPage({
    vouchers,
    currentUserId,
    currentUserRole,
    filters = { sort: 'created_at', direction: 'desc' },
}: PendingApprovalsProps) {
    const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
    const [bulkConfirmOpen, setBulkConfirmOpen] = useState(false);
    const [approveTarget, setApproveTarget] = useState<PettyCashVoucher | null>(null);
    const [selectedVoucher, setSelectedVoucher] = useState<PettyCashVoucher | null>(null);
    const [rejectionReason, setRejectionReason] = useState('');
    const [rejectError, setRejectError] = useState('');
    const [isProcessing, setIsProcessing] = useState(false);
    const [selectedIds, setSelectedIds] = useState<string[]>([]);

    // Eligible vouchers for approval (Rule 5: universal anti self-approval across all roles)
    const eligibleVouchers = vouchers.data.filter(
        (v) => v.requester_id !== currentUserId
    );
    const hasOwnPendingVoucher = vouchers.data.some((v) => v.requester_id === currentUserId);

    const isAllEligibleSelected =
        eligibleVouchers.length > 0 &&
        eligibleVouchers.every((v) => selectedIds.includes(v.id));

    const selectedTotalAmount = vouchers.data
        .filter((v) => selectedIds.includes(v.id))
        .reduce((sum, v) => sum + v.amount_cents, 0);

    const handleSelectAll = () => {
        if (isAllEligibleSelected) {
            setSelectedIds([]);
        } else {
            setSelectedIds(eligibleVouchers.map((v) => v.id));
        }
    };

    const handleToggleRow = (id: string, isBlocked: boolean) => {
        if (isBlocked) return;
        setSelectedIds((prev) =>
            prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
        );
    };

    const handleSort = (field: string) => {
        const isCurrent = filters?.sort === field;
        const nextDirection = isCurrent && filters?.direction === 'asc' ? 'desc' : 'asc';
        router.get(
            '/vouchers/pending',
            {
                ...filters,
                sort: field,
                direction: nextDirection,
                per_page: getActivePerPageParam(),
            },
            { preserveState: true, preserveScroll: true }
        );
    };

    const confirmSingleApprove = () => {
        if (!approveTarget) return;
        setIsProcessing(true);
        router.post(`/vouchers/${approveTarget.id}/approve`, {}, {
            onSuccess: () => setApproveTarget(null),
            onFinish: () => setIsProcessing(false),
        });
    };

    const handleBulkApprove = () => {
        if (selectedIds.length === 0) return;

        setIsProcessing(true);
        router.post(
            '/vouchers/bulk-approve',
            { voucher_ids: selectedIds },
            {
                onSuccess: () => {
                    setSelectedIds([]);
                    setBulkConfirmOpen(false);
                },
                onFinish: () => setIsProcessing(false),
            }
        );
    };

    const handleReject = () => {
        if (!selectedVoucher || !rejectionReason.trim()) return;

        setRejectError('');
        setIsProcessing(true);
        router.post(
            `/vouchers/${selectedVoucher.id}/reject`,
            { reason: rejectionReason },
            {
                onSuccess: () => {
                    setRejectDialogOpen(false);
                    setSelectedVoucher(null);
                    setRejectionReason('');
                    setRejectError('');
                },
                onError: (errors) => {
                    setRejectError(errors.reason || 'Gagal menolak bon. Pastikan alasan sudah diisi.');
                },
                onFinish: () => setIsProcessing(false),
            }
        );
    };

    return (
        <AppLayout title="Antrean Persetujuan Bon">
            <Head title="Antrean Persetujuan Bon" />

            <div className={selectedIds.length > 0 ? 'flex flex-col gap-5 pb-24' : 'flex flex-col gap-5'}>
                <PageHeader
                    title="Antrean Persetujuan Bon"
                    icon={Clock}
                    description="Bon kas kecil menunggu persetujuan"
                >
                    <Badge
                        variant="outline"
                        className="text-xs font-medium px-2.5 py-1 rounded-full border-transparent bg-amber-500/12 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300"
                    >
                        {vouchers.total} Menunggu Persetujuan
                    </Badge>
                </PageHeader>

                {/* Contextual reminder only when user's own voucher is in the approval queue */}
                {hasOwnPendingVoucher && (
                    <NoticeBanner tone="neutral" icon={AlertCircle}>
                        Pengajuan bon milik Anda sendiri di daftar ini tidak dapat disetujui atau ditolak oleh Anda, dan menunggu pemeriksaan pejabat lain ({currentUserRole === 'SAC' ? 'SS atau SM' : currentUserRole === 'SM' ? 'SS atau SAC' : 'SAC, SS lain, atau SM'}).
                    </NoticeBanner>
                )}

                {/* Table — Single-border container */}
                <div className="flex flex-col gap-3">
                    {/* Desktop View (>= lg) */}
                    <div className="hidden lg:block">
                        <DataTable>
                            <DataTableHead>
                                <tr>
                                    <DataTableHeaderCell className="w-12 text-center">
                                        <Checkbox
                                            checked={isAllEligibleSelected}
                                            disabled={eligibleVouchers.length === 0}
                                            onCheckedChange={handleSelectAll}
                                            aria-label="Pilih semua bon yang memenuhi syarat"
                                        />
                                    </DataTableHeaderCell>
                                    <DataTableHeaderCell
                                        sortable
                                        sortField="voucher_number"
                                        currentSort={filters?.sort}
                                        currentDirection={filters?.direction}
                                        onSort={handleSort}
                                    >
                                        No. Bon
                                    </DataTableHeaderCell>
                                    <DataTableHeaderCell
                                        sortable
                                        sortField="created_at"
                                        currentSort={filters?.sort}
                                        currentDirection={filters?.direction}
                                        onSort={handleSort}
                                    >
                                        Tanggal Diajukan
                                    </DataTableHeaderCell>
                                    <DataTableHeaderCell>Pemohon</DataTableHeaderCell>
                                    <DataTableHeaderCell
                                        sortable
                                        sortField="category"
                                        currentSort={filters?.sort}
                                        currentDirection={filters?.direction}
                                        onSort={handleSort}
                                    >
                                        Kategori
                                    </DataTableHeaderCell>
                                    <DataTableHeaderCell>Keperluan</DataTableHeaderCell>
                                    <DataTableHeaderCell
                                        align="right"
                                        sortable
                                        sortField="amount_cents"
                                        currentSort={filters?.sort}
                                        currentDirection={filters?.direction}
                                        onSort={handleSort}
                                    >
                                        Nominal
                                    </DataTableHeaderCell>
                                    <DataTableHeaderCell align="center">Kewenangan</DataTableHeaderCell>
                                    <DataTableHeaderCell align="center">Aksi Cepat</DataTableHeaderCell>
                                </tr>
                            </DataTableHead>
                            <DataTableBody>
                                {vouchers.data.length === 0 ? (
                                    <DataTableEmpty
                                        colSpan={9}
                                        icon={<Check className="size-10 text-emerald-500 stroke-1" />}
                                        message="Semua bon telah diproses"
                                        description="Tidak ada antrean bon yang menunggu pemeriksaan atau persetujuan saat ini."
                                        action={
                                            <Button asChild variant="outline" size="sm" className="text-xs h-9">
                                                <Link href="/vouchers">Lihat Daftar Bon</Link>
                                            </Button>
                                        }
                                    />
                                ) : (
                                    vouchers.data.map((v) => {
                                        const isSelfApprovalBlocked = v.requester_id === currentUserId;
                                        const isSelected = selectedIds.includes(v.id);

                                        return (
                                            <DataTableRow
                                                key={v.id}
                                                selected={isSelected}
                                                onClick={() => handleToggleRow(v.id, isSelfApprovalBlocked)}
                                            >
                                                <DataTableCell className="text-center" onClick={(e) => e.stopPropagation()}>
                                                    <Checkbox
                                                        checked={isSelected}
                                                        disabled={isSelfApprovalBlocked}
                                                        onCheckedChange={() => handleToggleRow(v.id, isSelfApprovalBlocked)}
                                                        aria-label={`Pilih bon ${v.voucher_number}`}
                                                    />
                                                </DataTableCell>
                                                <DataTableCell className="font-mono font-semibold text-primary">
                                                    {v.voucher_number}
                                                </DataTableCell>
                                                <DataTableCell className="text-muted-foreground whitespace-nowrap">
                                                    {new Date(v.created_at).toLocaleDateString('id-ID', {
                                                        day: '2-digit',
                                                        month: 'short',
                                                        year: 'numeric',
                                                    })}
                                                </DataTableCell>
                                                <DataTableCell>
                                                    <div className="font-medium text-foreground">{v.requester?.name}</div>
                                                    <div className="text-xs text-muted-foreground">
                                                        {getRoleLabel(v.requester?.role)}
                                                    </div>
                                                </DataTableCell>
                                                <DataTableCell>
                                                    <Badge variant="secondary" className="text-xs font-medium">
                                                        {v.category.replaceAll('_', ' ')}
                                                    </Badge>
                                                </DataTableCell>
                                                <DataTableCell className="max-w-xs truncate text-muted-foreground" title={v.purpose}>
                                                    {v.purpose}
                                                </DataTableCell>
                                                <DataTableCell align="right" mono className="font-bold text-foreground whitespace-nowrap">
                                                    {formatMoney(v.amount_cents)}
                                                </DataTableCell>
                                                <DataTableCell align="center" className="whitespace-nowrap">
                                                    {isSelfApprovalBlocked ? (
                                                        <Badge variant="outline" className="text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-800 gap-1">
                                                            <ShieldAlert className="size-3" />
                                                            {currentUserRole === 'SAC'
                                                                ? 'Milik Sendiri (Perlu SS/SM)'
                                                                : currentUserRole === 'SM'
                                                                  ? 'Milik Sendiri (Perlu SS/SAC)'
                                                                  : 'Milik Sendiri (Perlu Pejabat Lain)'}
                                                        </Badge>
                                                    ) : (
                                                        <Badge variant="outline" className="text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800">
                                                            Siap Diperiksa
                                                        </Badge>
                                                    )}
                                                </DataTableCell>
                                                <DataTableCell align="center" onClick={(e) => e.stopPropagation()}>
                                                    <div className="flex items-center justify-center gap-1.5">
                                                        <Button asChild variant="ghost" size="icon" className="size-8" title="Lihat Detail Bon">
                                                            <Link href={`/vouchers/${v.id}`} aria-label={`Lihat detail ${v.voucher_number}`}>
                                                                <Eye className="size-4" />
                                                            </Link>
                                                        </Button>

                                                        {!isSelfApprovalBlocked && (
                                                            <>
                                                                <Button
                                                                    size="sm"
                                                                    disabled={isProcessing}
                                                                    onClick={() => setApproveTarget(v)}
                                                                    className="h-8 px-2.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                                                                >
                                                                    <CheckCircle className="size-3.5" />
                                                                    Setujui
                                                                </Button>

                                                                <Button
                                                                    variant="outline"
                                                                    size="icon"
                                                                    disabled={isProcessing}
                                                                    title="Tolak Bon"
                                                                    aria-label={`Tolak bon ${v.voucher_number}`}
                                                                    onClick={() => {
                                                                        setSelectedVoucher(v);
                                                                        setRejectError('');
                                                                        setRejectDialogOpen(true);
                                                                    }}
                                                                    className="size-8 text-destructive hover:bg-destructive/10"
                                                                >
                                                                    <XCircle className="size-4" />
                                                                </Button>
                                                            </>
                                                        )}
                                                    </div>
                                                </DataTableCell>
                                            </DataTableRow>
                                        );
                                    })
                                )}
                            </DataTableBody>
                        </DataTable>
                    </div>

                    {/* Mobile & Tablet View (< lg) */}
                    <div className="lg:hidden flex flex-col gap-2">
                        {eligibleVouchers.length > 0 && (
                            <div className="flex items-center justify-between px-1 text-xs text-muted-foreground">
                                <label className="inline-flex items-center gap-2 cursor-pointer py-1">
                                    <Checkbox
                                        checked={isAllEligibleSelected}
                                        onCheckedChange={handleSelectAll}
                                        aria-label="Pilih semua bon yang dapat disetujui"
                                    />
                                    <span>Pilih semua ({eligibleVouchers.length} bon)</span>
                                </label>
                                <span>Ketuk kartu untuk memilih</span>
                            </div>
                        )}
                        {vouchers.data.length === 0 ? (
                            <div className="rounded-xl border border-border bg-card p-8 text-center flex flex-col items-center justify-center gap-2 shadow-xs">
                                <Check className="size-10 text-emerald-500 stroke-1 mb-1" />
                                <p className="text-sm font-semibold text-foreground">Semua bon telah diproses</p>
                                <p className="text-xs text-muted-foreground">Tidak ada antrean bon saat ini.</p>
                                <Button asChild variant="outline" size="sm" className="text-xs h-10 mt-2">
                                    <Link href="/vouchers">Lihat Daftar Bon</Link>
                                </Button>
                            </div>
                        ) : (
                            <DataTableMobileList breakpoint="lg">
                                {vouchers.data.map((v) => {
                                    const isSelfApprovalBlocked = v.requester_id === currentUserId;
                                    const isSelected = selectedIds.includes(v.id);

                                    return (
                                        <DataTableMobileCard
                                            key={v.id}
                                            selected={isSelected}
                                            onClick={() => handleToggleRow(v.id, isSelfApprovalBlocked)}
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                                                    <Checkbox
                                                        checked={isSelected}
                                                        disabled={isSelfApprovalBlocked}
                                                        onCheckedChange={() => handleToggleRow(v.id, isSelfApprovalBlocked)}
                                                        aria-label={`Pilih bon ${v.voucher_number}`}
                                                    />
                                                    <span className="font-mono font-semibold text-xs text-primary">
                                                        {v.voucher_number}
                                                    </span>
                                                </div>
                                                {isSelfApprovalBlocked ? (
                                                    <Badge variant="outline" className="text-xs font-semibold text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border-amber-300 dark:border-amber-800 gap-1">
                                                        <ShieldAlert className="size-3" />
                                                        {currentUserRole === 'SAC'
                                                            ? 'Perlu SS/SM'
                                                            : currentUserRole === 'SM'
                                                              ? 'Perlu SS/SAC'
                                                              : 'Milik Sendiri'}
                                                    </Badge>
                                                ) : (
                                                    <Badge variant="outline" className="text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800">
                                                        Siap Diperiksa
                                                    </Badge>
                                                )}
                                            </div>
                                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                                <span className="font-medium text-foreground">{v.requester?.name}</span>
                                                <span>
                                                    {new Date(v.created_at).toLocaleDateString('id-ID', {
                                                        day: 'numeric',
                                                        month: 'short',
                                                    })}
                                                </span>
                                            </div>
                                            <p className="text-xs text-muted-foreground line-clamp-2">{v.purpose}</p>
                                            <div className="flex items-center justify-between pt-2 border-t border-border/60">
                                                <span className="font-mono num font-bold text-sm text-foreground">
                                                    {formatMoney(v.amount_cents)}
                                                </span>
                                                <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                                                    <Button asChild variant="outline" size="icon" className="size-9" title="Lihat Detail">
                                                        <Link href={`/vouchers/${v.id}`} aria-label={`Lihat detail ${v.voucher_number}`}>
                                                            <Eye className="size-4" />
                                                        </Link>
                                                    </Button>
                                                    {!isSelfApprovalBlocked && (
                                                        <>
                                                            <Button
                                                                size="sm"
                                                                disabled={isProcessing}
                                                                onClick={() => setApproveTarget(v)}
                                                                className="h-9 px-3 text-xs bg-emerald-600 hover:bg-emerald-700 text-white gap-1"
                                                            >
                                                                <CheckCircle className="size-3.5" />
                                                                Setujui
                                                            </Button>
                                                            <Button
                                                                variant="outline"
                                                                size="icon"
                                                                disabled={isProcessing}
                                                                title="Tolak Bon"
                                                                aria-label={`Tolak bon ${v.voucher_number}`}
                                                                onClick={() => {
                                                                    setSelectedVoucher(v);
                                                                    setRejectError('');
                                                                    setRejectDialogOpen(true);
                                                                }}
                                                                className="size-9 text-destructive hover:bg-destructive/10"
                                                            >
                                                                <XCircle className="size-4" />
                                                            </Button>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        </DataTableMobileCard>
                                    );
                                })}
                            </DataTableMobileList>
                        )}
                    </div>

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

                {/* Floating Bulk Action Bar */}
                <DataTableBulkBar
                    selectedCount={selectedIds.length}
                    totalAmountCents={selectedTotalAmount}
                    onClearSelection={() => setSelectedIds([])}
                >
                    <Button
                        size="sm"
                        disabled={isProcessing}
                        onClick={() => setBulkConfirmOpen(true)}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs text-xs h-9 gap-1.5"
                    >
                        <CheckCircle className="size-3.5" />
                        Setujui {selectedIds.length} Bon Terpilih
                    </Button>
                </DataTableBulkBar>
            </div>

            {/* Single Approve Confirmation Dialog */}
            <ConfirmDialog
                open={Boolean(approveTarget)}
                onOpenChange={(open) => !open && setApproveTarget(null)}
                variant="positive"
                title="Setujui Pengajuan Bon?"
                description={
                    approveTarget
                        ? `Setujui bon ${approveTarget.voucher_number} dari ${approveTarget.requester?.name || '-'} sebesar ${formatMoney(approveTarget.amount_cents)} agar siap dicairkan?`
                        : ''
                }
                confirmText="Ya, Setujui Bon"
                cancelText="Batal"
                isLoading={isProcessing}
                onConfirm={confirmSingleApprove}
            />

            {/* Bulk Approve Confirmation Dialog */}
            <ConfirmDialog
                open={bulkConfirmOpen}
                onOpenChange={setBulkConfirmOpen}
                variant="positive"
                title="Persetujuan Massal Bon Kas Kecil"
                description={`Apakah Anda yakin ingin menyetujui ${selectedIds.length} bon kas kecil terpilih dengan total nominal ${formatMoney(selectedTotalAmount)}?`}
                confirmText="Ya, Setujui Semua"
                cancelText="Batal"
                isLoading={isProcessing}
                onConfirm={handleBulkApprove}
            />

            {/* Reject Modal */}
            <Dialog open={rejectDialogOpen} onOpenChange={(open) => !isProcessing && setRejectDialogOpen(open)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-base text-destructive">Tolak Pengajuan Bon</DialogTitle>
                        <DialogDescription className="text-xs">
                            Masukkan alasan penolakan untuk bon{' '}
                            <strong className="font-mono text-foreground">{selectedVoucher?.voucher_number}</strong>.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex flex-col gap-2 py-2">
                        <Label htmlFor="reason" className="text-xs font-semibold">
                            Alasan Penolakan <span className="text-destructive">*</span>
                        </Label>
                        <Textarea
                            id="reason"
                            rows={3}
                            placeholder="Jelaskan alasan penolakan agar pemohon dapat memperbaiki..."
                            value={rejectionReason}
                            onChange={(e) => {
                                setRejectionReason(e.target.value);
                                if (rejectError) setRejectError('');
                            }}
                            disabled={isProcessing}
                            className="text-base sm:text-xs"
                        />
                        {rejectError && (
                            <p className="text-xs text-destructive font-medium">{rejectError}</p>
                        )}
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={isProcessing}
                            onClick={() => setRejectDialogOpen(false)}
                            className="h-10 sm:h-9 text-xs"
                        >
                            Batal
                        </Button>
                        <Button
                            variant="destructive"
                            size="sm"
                            disabled={!rejectionReason.trim() || isProcessing}
                            onClick={handleReject}
                            className="h-10 sm:h-9 text-xs gap-1.5"
                        >
                            {isProcessing && <Loader2 className="size-3.5 animate-spin" />}
                            {isProcessing ? 'Memproses...' : 'Konfirmasi Tolak'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
