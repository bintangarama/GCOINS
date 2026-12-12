import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    CheckCircle,
    XCircle,
    Banknote,
    Clock,
    FileText,
    Trash2,
    Send,
    ZoomIn,
    RotateCcw,
    ShieldAlert,
    AlertCircle,
    Pencil,
    Undo2,
    Tags,
    CopyPlus,
    ArrowRight,
    Loader2,
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { StatusBadge, getRoleLabel } from '@/components/shared/StatusBadge';
import { PageHeader } from '@/components/shared/PageHeader';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { ReclassifyCategoryDialog } from '@/components/shared/ReclassifyCategoryDialog';
import { WorkflowStepper } from '@/components/shared/WorkflowStepper';
import { formatMoney } from '@/lib/money';
import { PageProps } from '@/types/auth';
import { PettyCashCategoryItem, PettyCashVoucher } from '@/types/voucher';

interface VoucherShowProps {
    voucher: PettyCashVoucher;
    categories?: (string | PettyCashCategoryItem)[];
    can: {
        update: boolean;
        delete: boolean;
        submit: boolean;
        recall?: boolean;
        reclassifyCategory?: boolean;
        approve: boolean;
        reject: boolean;
        disburse: boolean;
        settle: boolean;
        cancel: boolean;
        refund: boolean;
        reissue?: boolean;
    };
}

export default function VoucherShowPage({ voucher, categories = [], can }: VoucherShowProps) {
    const { auth } = usePage<PageProps>().props;
    const currentUser = auth.user;
    const isOwnSubmittedVoucher =
        voucher.status === 'SUBMITTED' &&
        Boolean(currentUser && currentUser.id === voucher.requester_id && ['SS', 'SAC', 'SM'].includes(currentUser.role));

    const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
    const [rejectionReason, setRejectionReason] = useState('');
    const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
    const [cancellationReason, setCancellationReason] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleAction = (endpoint: string, data?: Record<string, any>, onSuccess?: () => void) => {
        setIsSubmitting(true);
        router.post(
            `/vouchers/${voucher.id}/${endpoint}`,
            (data || {}) as any,
            {
                onSuccess: () => {
                    setIsSubmitting(false);
                    if (onSuccess) onSuccess();
                },
                onError: () => setIsSubmitting(false),
            }
        );
    };

    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [showRecallConfirm, setShowRecallConfirm] = useState(false);
    const [showReissueConfirm, setShowReissueConfirm] = useState(false);
    const [showApproveConfirm, setShowApproveConfirm] = useState(false);
    const [showDisburseConfirm, setShowDisburseConfirm] = useState(false);
    const [showRefundConfirm, setShowRefundConfirm] = useState(false);
    const [reclassifyDialogOpen, setReclassifyDialogOpen] = useState(false);

    const voucherSteps = [
        { key: 'SUBMITTED', label: 'Diajukan', shortLabel: 'Ajukan' },
        { key: 'APPROVED_SS', label: 'Disetujui', shortLabel: 'Setuju' },
        { key: 'DISBURSED', label: 'Dicairkan', shortLabel: 'Cair' },
        { key: 'SETTLED', label: 'Direkap Pusat', shortLabel: 'Rekap' },
    ];

    const stepIndexByStatus: Record<string, number> = {
        DRAFT: 0,
        SUBMITTED: 0,
        APPROVED_SS: 1,
        DISBURSED: 2,
        SETTLED: 3,
    };

    const stepperTerminal =
        voucher.status === 'REJECTED'
            ? {
                  tone: 'danger' as const,
                  label: 'Pengajuan Bon Ditolak',
                  description: voucher.rejection_reason || 'Bon ditolak oleh pemeriksa. Anda dapat membuat pengajuan baru dengan bukti lengkap.',
              }
            : voucher.status === 'REJECTED_REFUND_PENDING'
              ? {
                    tone: 'warning' as const,
                    label: 'Pencairan Dibatalkan — Menunggu Pengembalian Uang Fisik',
                    description: 'Pemohon wajib mengembalikan uang tunai ke Kasir Utama (SAC) agar bon dapat diselesaikan.',
                }
              : voucher.status === 'REFUNDED'
                ? {
                      tone: 'neutral' as const,
                      label: 'Dana Tunai Telah Dikembalikan ke Kasir',
                      description: 'Transaksi dibatalkan dan kas fisik telah dikembalikan. Gunakan Ajukan Ulang jika ingin membuat bon pengganti.',
                  }
                : null;

    const formatAuditLabel = (action: string): string => {
        const labels: Record<string, string> = {
            CREATE_VOUCHER: 'Bon dibuat',
            UPDATE_VOUCHER: 'Draft diperbarui',
            SUBMIT_VOUCHER: 'Bon diajukan',
            RECALL_VOUCHER: 'Ditarik kembali ke draft',
            RECLASSIFY_CATEGORY: 'Kategori diubah',
            APPROVE_VOUCHER: 'Bon disetujui',
            BULK_APPROVE_VOUCHER: 'Disetujui massal',
            REJECT_VOUCHER: 'Bon ditolak',
            DISBURSE_VOUCHER: 'Dana tunai dicairkan',
            CANCEL_VOUCHER: 'Pencairan dibatalkan',
            CONFIRM_REFUND: 'Pengembalian dana dikonfirmasi',
            SETTLE_VOUCHER: 'Selesai direkap & cair pusat',
            UNSETTLE_VOUCHER: 'Dilepas dari rekap',
            REISSUE_VOUCHER: 'Diterbitkan ulang',
            REISSUED_TO_NEW_VOUCHER: 'Digantikan bon baru',
        };
        return labels[action] ?? action.replaceAll('_', ' ').toLowerCase();
    };

    const isSacOrSm = Boolean(currentUser && ['SAC', 'SM'].includes(currentUser.role));
    const willSubmitOnReissue = isSacOrSm && Boolean(voucher.receipt_image_url);

    const handleDelete = () => {
        setShowDeleteConfirm(true);
    };

    const confirmDelete = () => {
        router.delete(`/vouchers/${voucher.id}`, {
            onSuccess: () => setShowDeleteConfirm(false),
        });
    };

    return (
        <AppLayout
            title={`Bon ${voucher.voucher_number}`}
            breadcrumbs={[
                { title: 'Dashboard', href: '/dashboard' },
                { title: 'Bon Kas Kecil', href: '/vouchers' },
                { title: voucher.voucher_number, href: `/vouchers/${voucher.id}` },
            ]}
        >
            <Head title={`Bon ${voucher.voucher_number}`} />

            <div className="max-w-5xl mx-auto flex flex-col gap-5">
                <PageHeader
                    title={voucher.voucher_number}
                    description={`Dibuat pada ${new Date(voucher.created_at).toLocaleDateString('id-ID', {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                    })} WIB`}
                    backHref="/vouchers"
                    backLabel="Kembali ke Daftar Bon"
                    badge={<StatusBadge status={voucher.status} />}
                >
                    <div className="flex flex-wrap items-center gap-2">
                        {can.update && (
                            <Button
                                asChild
                                variant="outline"
                                size="sm"
                                className="text-xs h-9 gap-1.5"
                            >
                                <Link href={`/vouchers/${voucher.id}/edit`}>
                                    <Pencil className="size-3.5" />
                                    Edit Draft
                                </Link>
                            </Button>
                        )}

                        {can.delete && (
                            <Button
                                variant="destructive"
                                size="sm"
                                onClick={handleDelete}
                                className="text-xs h-9 gap-1.5"
                            >
                                <Trash2 className="size-3.5" />
                                Hapus Draft
                            </Button>
                        )}

                        {can.submit && (
                            <Button
                                size="sm"
                                disabled={isSubmitting}
                                onClick={() => handleAction('submit')}
                                className="text-xs h-9 gap-1.5"
                            >
                                {isSubmitting ? <Loader2 className="size-3.5 animate-spin" /> : <Send className="size-3.5" />}
                                Ajukan Bon
                            </Button>
                        )}

                        {can.recall && (
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={isSubmitting}
                                onClick={() => setShowRecallConfirm(true)}
                                className="text-xs h-9 gap-1.5"
                            >
                                <Undo2 className="size-3.5" />
                                Tarik ke Draft
                            </Button>
                        )}

                        {can.reclassifyCategory && (
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={isSubmitting}
                                onClick={() => setReclassifyDialogOpen(true)}
                                className="text-xs h-9 gap-1.5"
                            >
                                <Tags className="size-3.5" />
                                Ubah Kategori
                            </Button>
                        )}

                        {can.approve && (
                            <Button
                                size="sm"
                                disabled={isSubmitting}
                                onClick={() => setShowApproveConfirm(true)}
                                className="text-xs h-9 gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
                            >
                                <CheckCircle className="size-3.5" />
                                Setujui Bon
                            </Button>
                        )}

                        {can.reject && (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setRejectDialogOpen(true)}
                                className="text-xs h-9 gap-1.5 text-destructive border-destructive/30 hover:bg-destructive/10"
                            >
                                <XCircle className="size-3.5" />
                                Tolak Bon
                            </Button>
                        )}

                        {can.disburse && (
                            <Button
                                size="sm"
                                disabled={isSubmitting}
                                onClick={() => setShowDisburseConfirm(true)}
                                className="text-xs h-9 gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground"
                            >
                                <Banknote className="size-3.5" />
                                Cairkan Tunai
                            </Button>
                        )}

                        {can.cancel && (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => setCancelDialogOpen(true)}
                                className="text-xs h-9 gap-1.5 text-orange-700 dark:text-orange-300 border-orange-300 dark:border-orange-800 hover:bg-orange-50 dark:hover:bg-orange-950/40"
                            >
                                <RotateCcw className="size-3.5" />
                                Batalkan Pencairan
                            </Button>
                        )}

                        {can.refund && (
                            <Button
                                size="sm"
                                disabled={isSubmitting}
                                onClick={() => setShowRefundConfirm(true)}
                                className="text-xs h-9 gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground"
                            >
                                <CheckCircle className="size-3.5" />
                                Konfirmasi Pengembalian Kas
                            </Button>
                        )}

                        {can.reissue && (
                            <Button
                                size="sm"
                                disabled={isSubmitting}
                                onClick={() => setShowReissueConfirm(true)}
                                className="text-xs h-9 gap-1.5"
                            >
                                <CopyPlus className="size-3.5" />
                                Ajukan Ulang
                            </Button>
                        )}
                    </div>
                </PageHeader>

                {/* Guided Workflow Visual Stepper */}
                <WorkflowStepper
                    steps={voucherSteps}
                    currentStepIndex={stepIndexByStatus[voucher.status] ?? 0}
                    title="Tahapan Proses Bon Kas Kecil"
                    statusNote={
                        voucher.status === 'DRAFT'
                            ? 'Belum diajukan (Draft)'
                            : voucher.status === 'DISBURSED' && voucher.settlement
                              ? 'Dalam Rekap · Menunggu Cair Pusat'
                              : undefined
                    }
                    terminalState={stepperTerminal}
                />

                {/* Lineage Banner: Bound to a pending KKCL Settlement Recap */}
                {voucher.status === 'DISBURSED' && voucher.settlement && (
                    <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-3.5 text-xs text-amber-900 dark:text-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                            <Clock className="size-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                            <div>
                                <span className="font-semibold">Dalam Rekap (Menunggu Cair Pusat): </span>
                                Bon ini sudah tergabung dalam dokumen rekap{' '}
                                <Link
                                    href={`/vouchers/settlements/${voucher.settlement.id}`}
                                    className="font-mono font-semibold underline"
                                >
                                    {voucher.settlement.settlement_number}
                                </Link>{' '}
                                dan menunggu konfirmasi pencairan dana dari pusat. Kategori dan pembatalan bon terkunci selama masih terikat rekap.
                            </div>
                        </div>
                        <Button asChild variant="outline" size="sm" className="h-9 sm:h-8 text-xs gap-1 shrink-0 self-start sm:self-center border-amber-300 dark:border-amber-700">
                            <Link href={`/vouchers/settlements/${voucher.settlement.id}`}>
                                Buka Rekap
                                <ArrowRight className="size-3" />
                            </Link>
                        </Button>
                    </div>
                )}

                {/* Lineage Banner: Already reissued to a new voucher */}
                {voucher.active_reissue && (
                    <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-xl p-3.5 text-xs text-blue-800 dark:text-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                            <CopyPlus className="size-4 shrink-0 mt-0.5 text-blue-600 dark:text-blue-400" />
                            <div>
                                <span className="font-semibold">Sudah Diajukan Ulang: </span>
                                Bon ini telah diterbitkan ulang dengan nomor baru{' '}
                                <Link
                                    href={`/vouchers/${voucher.active_reissue.id}`}
                                    className="font-mono font-semibold underline hover:text-blue-950 dark:hover:text-white"
                                >
                                    {voucher.active_reissue.voucher_number}
                                </Link>
                                .
                            </div>
                        </div>
                        <Button asChild variant="outline" size="sm" className="h-9 sm:h-8 text-xs gap-1 shrink-0 self-start sm:self-center border-blue-300 dark:border-blue-700">
                            <Link href={`/vouchers/${voucher.active_reissue.id}`}>
                                Lihat Bon Baru
                                <ArrowRight className="size-3" />
                            </Link>
                        </Button>
                    </div>
                )}

                {/* Lineage Banner: This voucher is a reissue of an earlier refunded voucher */}
                {voucher.reissued_from && (
                    <div className="bg-muted/60 border border-border rounded-lg p-3.5 text-xs text-muted-foreground flex items-center justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                            <RotateCcw className="w-4 h-4 shrink-0 mt-0.5 text-primary" />
                            <div>
                                <span className="font-semibold text-foreground">Pengajuan Ulang: </span>
                                Bon ini merupakan pengajuan ulang dari bon sebelumnya nomor{' '}
                                <Link
                                    href={`/vouchers/${voucher.reissued_from.id}`}
                                    className="font-mono font-semibold text-primary underline"
                                >
                                    {voucher.reissued_from.voucher_number}
                                </Link>
                                .
                            </div>
                        </div>
                    </div>
                )}

                {/* Anti Self-Approval notice when an approver views their own submitted voucher */}
                {isOwnSubmittedVoucher && (
                    <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-3.5 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2.5">
                        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                        <div>
                            <span className="font-semibold">Kebijakan Persetujuan: </span>
                            Anda tidak dapat menyetujui atau menolak pengajuan bon yang Anda buat sendiri. Bon ini harus diperiksa oleh pejabat lain ({currentUser?.role === 'SAC' ? 'SS atau SM' : 'SAC, SS lain, atau SM'}). Jika perlu merevisi data, klik <b>Tarik ke Draft</b>.
                        </div>
                    </div>
                )}

                {/* Rejection / Cancellation alerts if any */}
                {voucher.rejection_reason && (
                    <div className="bg-destructive/10 border border-destructive/30 rounded-lg p-3.5 text-xs text-destructive flex items-start gap-2.5">
                        <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                        <div>
                            <span className="font-semibold">Catatan / Alasan: </span>
                            {voucher.rejection_reason}
                        </div>
                    </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {/* Left Column: Details & Photos */}
                    <div className="md:col-span-2 space-y-6">
                        {/* Details */}
                        <Card className="border shadow-sm">
                            <CardHeader className="pb-3 border-b">
                                <CardTitle className="text-sm font-semibold flex items-center justify-between">
                                    <span>Informasi Pengeluaran</span>
                                    <span className="text-lg font-bold font-mono text-primary">
                                        {formatMoney(voucher.amount_cents)}
                                    </span>
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-4 space-y-3.5 text-xs">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                                    <div>
                                        <span className="text-muted-foreground">Tanggal Bon / Struk</span>
                                        <p className="font-medium mt-0.5 text-foreground">
                                            {voucher.receipt_date
                                                ? new Date(voucher.receipt_date).toLocaleDateString('id-ID', {
                                                      day: 'numeric',
                                                      month: 'long',
                                                      year: 'numeric',
                                                  })
                                                : new Date(voucher.created_at).toLocaleDateString('id-ID', {
                                                      day: 'numeric',
                                                      month: 'long',
                                                      year: 'numeric',
                                                  })}
                                        </p>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground">Kategori</span>
                                        <div className="flex items-center gap-1.5 mt-0.5">
                                            <p className="font-mono font-medium">{voucher.category}</p>
                                            {can.reclassifyCategory && (
                                                <button
                                                    type="button"
                                                    onClick={() => setReclassifyDialogOpen(true)}
                                                    className="inline-flex items-center gap-1 text-[10px] font-medium text-primary hover:underline cursor-pointer"
                                                    title="Ubah / reklasifikasi kategori biaya"
                                                >
                                                    <Pencil className="size-3" />
                                                    Ubah
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                    <div>
                                        <span className="text-muted-foreground">Pemohon</span>
                                        <p className="font-medium mt-0.5">
                                            {voucher.requester?.name} ({voucher.requester?.nik})
                                        </p>
                                    </div>
                                </div>

                                <div>
                                    <span className="text-muted-foreground">Keperluan / Keterangan</span>
                                    <p className="mt-1 p-2.5 rounded bg-muted/40 border text-foreground leading-relaxed">
                                        {voucher.purpose}
                                    </p>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Photos */}
                        <Card className="border shadow-sm">
                            <CardHeader className="pb-3 border-b">
                                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                                    <FileText className="w-4 h-4 text-primary" />
                                    Bukti & Dokumentasi Fisik
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-4">
                                {/* Receipt Photo / PDF */}
                                <div className="space-y-2">
                                    <span className="text-xs font-semibold text-foreground">
                                        Kuitansi / Struk Pembayaran
                                    </span>
                                    {voucher.receipt_image_url ? (
                                        voucher.receipt_image_url.toLowerCase().endsWith('.pdf') ? (
                                            <a
                                                href={voucher.receipt_image_url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="border rounded-lg p-6 bg-red-50/40 dark:bg-red-950/20 hover:bg-red-50/80 transition-colors aspect-video flex flex-col items-center justify-center gap-2 text-red-600 dark:text-red-400"
                                            >
                                                <FileText className="w-8 h-8" />
                                                <span className="text-xs font-semibold">Buka Dokumen Kuitansi (PDF)</span>
                                            </a>
                                        ) : (
                                            <Dialog>
                                                <DialogTrigger asChild>
                                                    <button
                                                        type="button"
                                                        className="relative group w-full cursor-pointer border rounded-lg overflow-hidden bg-muted/20 aspect-video flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                                        aria-label="Perbesar foto kuitansi"
                                                    >
                                                        <img
                                                            src={voucher.receipt_image_url}
                                                            alt="Foto kuitansi"
                                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                                        />
                                                        <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-white text-xs font-medium">
                                                            <ZoomIn className="size-4" />
                                                            Perbesar
                                                        </span>
                                                    </button>
                                                </DialogTrigger>
                                                <DialogContent className="max-w-3xl p-3 bg-background/95">
                                                    <DialogHeader>
                                                        <DialogTitle className="text-sm font-semibold">
                                                            Bukti Struk / Kuitansi — {voucher.voucher_number}
                                                        </DialogTitle>
                                                    </DialogHeader>
                                                    <img
                                                        src={voucher.receipt_image_url}
                                                        alt="Foto kuitansi diperbesar"
                                                        className="w-full max-h-[80vh] object-contain rounded-md"
                                                    />
                                                </DialogContent>
                                            </Dialog>
                                        )
                                    ) : (
                                        <div className="border border-dashed rounded-lg p-6 text-center text-xs text-muted-foreground aspect-video flex items-center justify-center">
                                            Tidak ada bukti struk
                                        </div>
                                    )}
                                </div>

                                {/* Item Photo / PDF */}
                                <div className="space-y-2">
                                    <span className="text-xs font-semibold text-foreground">
                                        Foto Barang / Pengiriman
                                    </span>
                                    {voucher.item_photo_url ? (
                                        voucher.item_photo_url.toLowerCase().endsWith('.pdf') ? (
                                            <a
                                                href={voucher.item_photo_url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="border rounded-lg p-6 bg-red-50/40 dark:bg-red-950/20 hover:bg-red-50/80 transition-colors aspect-video flex flex-col items-center justify-center gap-2 text-red-600 dark:text-red-400"
                                            >
                                                <FileText className="w-8 h-8" />
                                                <span className="text-xs font-semibold">Buka Dokumen Lampiran (PDF)</span>
                                            </a>
                                        ) : (
                                            <Dialog>
                                                <DialogTrigger asChild>
                                                    <button
                                                        type="button"
                                                        className="relative group w-full cursor-pointer border rounded-lg overflow-hidden bg-muted/20 aspect-video flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                                                        aria-label="Perbesar foto barang"
                                                    >
                                                        <img
                                                            src={voucher.item_photo_url}
                                                            alt="Foto barang"
                                                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                                        />
                                                        <span className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5 text-white text-xs font-medium">
                                                            <ZoomIn className="size-4" />
                                                            Perbesar
                                                        </span>
                                                    </button>
                                                </DialogTrigger>
                                                <DialogContent className="max-w-3xl p-3 bg-background/95">
                                                    <DialogHeader>
                                                        <DialogTitle className="text-sm font-semibold">
                                                            Foto Barang / Pengiriman — {voucher.voucher_number}
                                                        </DialogTitle>
                                                    </DialogHeader>
                                                    <img
                                                        src={voucher.item_photo_url}
                                                        alt="Foto barang diperbesar"
                                                        className="w-full max-h-[80vh] object-contain rounded-md"
                                                    />
                                                </DialogContent>
                                            </Dialog>
                                        )
                                    ) : (
                                        <div className="border border-dashed rounded-lg p-6 text-center text-xs text-muted-foreground aspect-video flex items-center justify-center">
                                            Tidak ada foto barang
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Right Column: Timeline & Audit Trail */}
                    <div className="space-y-6">
                        {/* Timeline */}
                        <Card className="border shadow-sm">
                            <CardHeader className="pb-3 border-b">
                                <CardTitle className="text-sm font-semibold flex items-center gap-2">
                                    <Clock className="w-4 h-4 text-primary" />
                                    Jejak Proses
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-4 space-y-4">
                                <div className="relative border-l border-border pl-4 space-y-4 text-xs">
                                    {/* Created */}
                                    <div className="relative">
                                        <div className="absolute -left-[21px] top-0.5 size-2.5 rounded-full bg-primary" />
                                        <p className="font-semibold text-foreground">Bon Dibuat</p>
                                        <p className="text-muted-foreground text-xs">
                                            Oleh {voucher.requester?.name} · {getRoleLabel(voucher.requester?.role)}
                                        </p>
                                        <p className="text-[11px] text-muted-foreground">
                                            {new Date(voucher.created_at).toLocaleString('id-ID')}
                                        </p>
                                    </div>

                                    {/* Approved */}
                                    {voucher.approved_at && (
                                        <div className="relative">
                                            <div className="absolute -left-[21px] top-0.5 size-2.5 rounded-full bg-amber-500" />
                                            <p className="font-semibold text-foreground">Disetujui</p>
                                            <p className="text-muted-foreground text-xs">
                                                Oleh {voucher.approved_by?.name} · {getRoleLabel(voucher.approved_by?.role)}
                                            </p>
                                            <p className="text-[11px] text-muted-foreground">
                                                {new Date(voucher.approved_at).toLocaleString('id-ID')}
                                            </p>
                                        </div>
                                    )}

                                    {/* Disbursed */}
                                    {voucher.disbursed_at && (
                                        <div className="relative">
                                            <div className="absolute -left-[21px] top-0.5 size-2.5 rounded-full bg-indigo-500" />
                                            <p className="font-semibold text-foreground">Dana Tunai Dicairkan</p>
                                            <p className="text-muted-foreground text-xs">
                                                Oleh {voucher.disbursed_by?.name} · Kasir Utama (SAC)
                                            </p>
                                            <p className="text-[11px] text-muted-foreground">
                                                {new Date(voucher.disbursed_at).toLocaleString('id-ID')}
                                            </p>
                                        </div>
                                    )}

                                    {/* Settled */}
                                    {voucher.settled_at && (
                                        <div className="relative">
                                            <div className="absolute -left-[21px] top-0.5 size-2.5 rounded-full bg-emerald-600" />
                                            <p className="font-semibold text-foreground">Selesai Direkap &amp; Cair Pusat</p>
                                            <p className="text-[11px] text-muted-foreground">
                                                {new Date(voucher.settled_at).toLocaleString('id-ID')}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Audit Logs list */}
                        {voucher.audit_logs && voucher.audit_logs.length > 0 && (
                            <Card>
                                <CardHeader className="pb-2 border-b border-border">
                                    <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
                                        Riwayat Aktivitas ({voucher.audit_logs.length})
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="p-3.5 divide-y divide-border text-xs">
                                    {voucher.audit_logs.map((log) => (
                                        <div key={log.id} className="py-2 first:pt-0 last:pb-0 flex flex-col gap-0.5">
                                            <div className="flex justify-between items-center gap-2 font-medium">
                                                <span className="text-foreground">{formatAuditLabel(log.action)}</span>
                                                <span className="text-[11px] text-muted-foreground shrink-0">
                                                    {log.performed_by?.name || 'Sistem'}
                                                </span>
                                            </div>
                                            {log.created_at && (
                                                <p className="text-[11px] text-muted-foreground">
                                                    {new Date(log.created_at).toLocaleString('id-ID')}
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </CardContent>
                            </Card>
                        )}
                    </div>
                </div>
            </div>

            {/* Reject Modal */}
            <Dialog open={rejectDialogOpen} onOpenChange={(open) => !isSubmitting && setRejectDialogOpen(open)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-base text-destructive">Tolak Pengajuan Bon</DialogTitle>
                        <DialogDescription className="text-xs">
                            Masukkan alasan penolakan secara jelas agar tercatat pada riwayat dan dapat diperbaiki oleh pemohon.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex flex-col gap-2 py-2">
                        <Label htmlFor="reason" className="text-xs font-semibold">
                            Alasan Penolakan <span className="text-destructive">*</span>
                        </Label>
                        <Textarea
                            id="reason"
                            rows={3}
                            placeholder="Contoh: Kuitansi tidak ada stempel toko atau nominal buram"
                            value={rejectionReason}
                            onChange={(e) => setRejectionReason(e.target.value)}
                            disabled={isSubmitting}
                            className="text-base sm:text-xs"
                        />
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={isSubmitting}
                            onClick={() => setRejectDialogOpen(false)}
                            className="h-10 sm:h-9 text-xs"
                        >
                            Batal
                        </Button>
                        <Button
                            variant="destructive"
                            size="sm"
                            disabled={!rejectionReason.trim() || isSubmitting}
                            onClick={() =>
                                handleAction('reject', { reason: rejectionReason }, () =>
                                    setRejectDialogOpen(false)
                                )
                            }
                            className="h-10 sm:h-9 text-xs gap-1.5"
                        >
                            {isSubmitting && <Loader2 className="size-3.5 animate-spin" />}
                            {isSubmitting ? 'Memproses...' : 'Konfirmasi Tolak'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Cancel Modal */}
            <Dialog open={cancelDialogOpen} onOpenChange={(open) => !isSubmitting && setCancelDialogOpen(open)}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-base text-orange-700 dark:text-orange-400">
                            Batalkan Bon Setelah Pencairan
                        </DialogTitle>
                        <DialogDescription className="text-xs">
                            Pembatalan ini menandai bahwa uang kas kecil telah dikeluarkan tetapi transaksi dibatalkan. Staf pemohon wajib mengembalikan uang fisik ke kasir.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex flex-col gap-2 py-2">
                        <Label htmlFor="cancelReason" className="text-xs font-semibold">
                            Alasan Pembatalan <span className="text-destructive">*</span>
                        </Label>
                        <Textarea
                            id="cancelReason"
                            rows={3}
                            placeholder="Contoh: Barang diretur ke toko atau pesanan dibatalkan"
                            value={cancellationReason}
                            onChange={(e) => setCancellationReason(e.target.value)}
                            disabled={isSubmitting}
                            className="text-base sm:text-xs"
                        />
                    </div>
                    <DialogFooter>
                        <Button
                            variant="outline"
                            size="sm"
                            disabled={isSubmitting}
                            onClick={() => setCancelDialogOpen(false)}
                            className="h-10 sm:h-9 text-xs"
                        >
                            Kembali
                        </Button>
                        <Button
                            size="sm"
                            disabled={!cancellationReason.trim() || isSubmitting}
                            onClick={() =>
                                handleAction('cancel', { reason: cancellationReason }, () =>
                                    setCancelDialogOpen(false)
                                )
                            }
                            className="h-10 sm:h-9 text-xs gap-1.5 bg-orange-600 hover:bg-orange-700 text-white"
                        >
                            {isSubmitting && <Loader2 className="size-3.5 animate-spin" />}
                            {isSubmitting ? 'Memproses...' : 'Batalkan & Tagih Pengembalian'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <ConfirmDialog
                open={showApproveConfirm}
                onOpenChange={setShowApproveConfirm}
                variant="positive"
                title="Setujui Pengajuan Bon?"
                description={`Setujui bon ${voucher.voucher_number} sebesar ${formatMoney(voucher.amount_cents)} agar siap dicairkan oleh Kasir Utama?`}
                confirmText="Ya, Setujui Bon"
                isLoading={isSubmitting}
                onConfirm={() => handleAction('approve', undefined, () => setShowApproveConfirm(false))}
            />

            <ConfirmDialog
                open={showDisburseConfirm}
                onOpenChange={setShowDisburseConfirm}
                variant="positive"
                title="Cairkan Dana Tunai?"
                description={`Konfirmasi bahwa dana tunai sebesar ${formatMoney(voucher.amount_cents)} untuk bon ${voucher.voucher_number} telah diserahkan kepada pemohon.`}
                confirmText="Ya, Cairkan Tunai"
                isLoading={isSubmitting}
                onConfirm={() => handleAction('disburse', undefined, () => setShowDisburseConfirm(false))}
            />

            <ConfirmDialog
                open={showRefundConfirm}
                onOpenChange={setShowRefundConfirm}
                variant="positive"
                title="Konfirmasi Pengembalian Kas?"
                description={`Konfirmasi bahwa uang tunai sebesar ${formatMoney(voucher.amount_cents)} dari pembatalan bon ${voucher.voucher_number} sudah diterima kembali di brankas kasir.`}
                confirmText="Ya, Dana Sudah Kembali"
                isLoading={isSubmitting}
                onConfirm={() => handleAction('refund', undefined, () => setShowRefundConfirm(false))}
            />

            <ConfirmDialog
                open={showDeleteConfirm}
                onOpenChange={setShowDeleteConfirm}
                title="Hapus Draft Bon?"
                description={`Apakah Anda yakin ingin menghapus pengajuan bon kas kecil nomor ${voucher.voucher_number}?`}
                riskNote="Draft bon yang dihapus tidak dapat dipulihkan kembali."
                confirmText="Hapus Draft"
                variant="destructive"
                onConfirm={confirmDelete}
            />

            <ConfirmDialog
                open={showRecallConfirm}
                onOpenChange={setShowRecallConfirm}
                title="Tarik Pengajuan Kembali ke Draft?"
                description={`Pengajuan bon ${voucher.voucher_number} akan dikembalikan ke status Draft agar Anda dapat merevisi kategori, nominal, maupun lampiran bukti, lalu mengajukannya kembali.`}
                confirmText="Ya, Tarik ke Draft"
                isLoading={isSubmitting}
                onConfirm={() =>
                    handleAction('recall', undefined, () => setShowRecallConfirm(false))
                }
            />

            <ConfirmDialog
                open={showReissueConfirm}
                onOpenChange={setShowReissueConfirm}
                title="Ajukan Ulang Bon Kas Kecil?"
                description={
                    willSubmitOnReissue
                        ? `Sistem akan membuat bon baru (nomor urut baru) berdasarkan data bon ${voucher.voucher_number} beserta lampiran kuitansinya dan langsung mengirimkannya ke antrean persetujuan. Bon lama tetap tersimpan sebagai arsip pengembalian.`
                        : `Sistem akan membuat draft bon baru (nomor urut baru) berdasarkan data bon ${voucher.voucher_number} beserta lampiran kuitansinya agar Anda dapat memeriksa atau melengkapi data sebelum diajukan. Bon lama tetap tersimpan sebagai arsip.`
                }
                confirmText={willSubmitOnReissue ? 'Ya, Ajukan Ulang' : 'Ya, Buat Draft Baru'}
                isLoading={isSubmitting}
                onConfirm={() =>
                    handleAction(
                        'reissue',
                        { submit_immediately: willSubmitOnReissue },
                        () => setShowReissueConfirm(false)
                    )
                }
            />

            <ReclassifyCategoryDialog
                open={reclassifyDialogOpen}
                onOpenChange={setReclassifyDialogOpen}
                voucher={voucher}
                categories={categories}
            />
        </AppLayout>
    );
}
