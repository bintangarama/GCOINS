import React, { useState } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Coins,
    Banknote,
    Receipt,
    Building2,
    Calendar,
    User as UserIcon,
    ArrowLeft,
    CheckCircle2,
    ShieldCheck,
    Lock,
    Scale,
    TrendingUp,
    TrendingDown,
    FileText,
    ExternalLink,
    AlertCircle,
    Check,
    Printer,
    FileSpreadsheet,
    UploadCloud,
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/shared/PageHeader';
import { NoticeBanner } from '@/components/shared/NoticeBanner';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { StatusBadge, getOpnameStatusKey } from '@/components/shared/StatusBadge';
import { formatMoney } from '@/lib/money';
import { CashOpnameSession, DisbursedVoucher } from '@/types/opname';
import { BriCategoryBalances, BriEntityBalance } from '@/types/bri';
import { PageProps } from '@/types/auth';

interface OpnameShowProps {
    session: CashOpnameSession;
    disbursedVouchers: DisbursedVoucher[];
    briCategoryBalances?: BriCategoryBalances;
    briEntities?: BriEntityBalance[];
    permissions?: {
        canSubmit?: boolean;
        canConfirmPic?: boolean;
        canRejectPic?: boolean;
        canVerify?: boolean;
        canRejectSs?: boolean;
        canSignOff?: boolean;
        canRejectSm?: boolean;
        canExportExcel?: boolean;
        canViewReport?: boolean;
        canUploadSignedBa?: boolean;
    };
}

export default function OpnameShowPage({
    session,
    disbursedVouchers = [],
    briCategoryBalances,
    briEntities = [],
    permissions = {},
}: OpnameShowProps) {
    const { auth } = usePage<PageProps>().props;
    const isSystemAdmin = auth.user?.role === 'SYSTEM_ADMIN';
    const [uploadOpen, setUploadOpen] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [uploadError, setUploadError] = useState<string | null>(null);

    const handleUploadSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedFile) {
            setUploadError('Silakan pilih berkas scan Berita Acara.');
            return;
        }

        const formData = new FormData();
        formData.append('signed_ba', selectedFile);

        setUploading(true);
        setUploadError(null);

        router.post(`/opname/${session.id}/signed-ba`, formData, {
            forceFormData: true,
            onSuccess: () => {
                setUploadOpen(false);
                setSelectedFile(null);
                setUploading(false);
            },
            onError: (errs) => {
                setUploading(false);
                setUploadError(errs.signed_ba || 'Gagal mengunggah berkas.');
            },
        });
    };

    const formatDate = (isoString?: string | null) => {
        if (!isoString) return '-';
        try {
            const d = new Date(isoString);
            return d.toLocaleDateString('id-ID', {
                day: 'numeric',
                month: 'short',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
            });
        } catch {
            return isoString;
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

    const isLocked = session.status === 'APPROVED';
    const isKasKecil = (session.opname_type || 'KAS_KECIL') === 'KAS_KECIL';
    const isKasBesar = session.opname_type === 'KAS_BESAR';

    const itemCounts = session.item_counts || [];
    const groupedItems = React.useMemo(() => {
        const groups: Record<string, typeof itemCounts> = {};
        const sorted = [...itemCounts].sort((a, b) => {
            const orderA = a.item_definition?.sort_order ?? 999;
            const orderB = b.item_definition?.sort_order ?? 999;
            return orderA - orderB;
        });

        for (const item of sorted) {
            const group = item.item_definition?.group_label || 'Pecahan / Barang';
            if (!groups[group]) {
                groups[group] = [];
            }
            groups[group].push(item);
        }
        return groups;
    }, [itemCounts]);

    return (
        <AppLayout
            title={`Detail Cash Opname — ${session.opname_number}`}
            breadcrumbs={[
                { title: 'Dashboard', href: '/dashboard' },
                { title: 'Cash Opname', href: '/opname' },
                { title: session.opname_number, href: `/opname/${session.id}` },
            ]}
        >
            <Head title={`Detail Cash Opname — ${session.opname_number}`} />

            <div className="space-y-6 pb-20">
                {/* Top Navigation & Header */}
                <PageHeader
                    title={session.opname_number}
                    description={`${
                        isSystemAdmin && session.store
                            ? `${session.store.code} ${session.store.name} • `
                            : ''
                    }Tanggal: ${formatDateOnly(session.date)} • Kasir: ${session.created_by?.name || 'Kasir'}`}
                    backHref="/opname"
                    backLabel="Riwayat Opname"
                    badge={
                        <div className="flex items-center gap-1.5 flex-wrap">
                            <StatusBadge status={getOpnameStatusKey(session.status)} />
                            {isLocked && (
                                <Badge variant="outline" className="border-emerald-500 bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 gap-1 text-xs">
                                    <Lock className="size-3" />
                                    Terkunci Permanen
                                </Badge>
                            )}
                        </div>
                    }
                >
                    {permissions?.canViewReport !== false && (
                        <Button asChild variant="outline" size="sm" className="gap-1.5">
                            <Link href={`/opname/${session.id}/report`}>
                                <Printer className="size-4 text-slate-700 dark:text-slate-300" />
                                Cetak Lembar BACO
                            </Link>
                        </Button>
                    )}
                    {permissions?.canExportExcel !== false && (
                        <Button asChild variant="outline" size="sm" className="gap-1.5 text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950">
                            <a href={`/opname/${session.id}/export-excel`} download>
                                <FileSpreadsheet className="size-4" />
                                Ekspor Excel
                            </a>
                        </Button>
                    )}
                    {!isSystemAdmin && session.status !== 'APPROVED' && (
                        <Button asChild size="sm">
                            <Link href={`/opname/active?type=${encodeURIComponent(session.opname_type || 'KAS_KECIL')}`}>
                                <Coins className="size-4 mr-1.5" />
                                Buka Sesi Aktif
                            </Link>
                        </Button>
                    )}
                </PageHeader>

                {/* Locked Banner if Approved */}
                {isLocked && (
                    <NoticeBanner
                        tone="success"
                        icon={ShieldCheck}
                        title="Sesi Telah Disetujui & Dikunci Permanen"
                    >
                        Seluruh perhitungan fisik kas, bon gantung, dan saldo BRI telah disahkan oleh Store Manager dan tidak dapat diubah lagi. Selisih akhir sebesar{' '}
                        <strong className="font-mono text-foreground">
                            {(session.outstanding_variance_cents ?? session.current_variance_cents) > 0 ? '+' : ''}
                            {formatMoney(session.outstanding_variance_cents ?? session.current_variance_cents)}
                        </strong>{' '}
                        telah tercatat dalam buku rekonsiliasi kas.
                        {session.notes && (
                            <span className="block mt-1 italic text-foreground">
                                Catatan SM: &ldquo;{session.notes}&rdquo;
                            </span>
                        )}
                    </NoticeBanner>
                )}

                {/* Physical Signed BA Scan Card */}
                {isLocked && (
                    <div className="p-4 rounded-xl border border-border bg-card flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                        <div className="flex items-start gap-3">
                            <div className={`p-2.5 rounded-lg shrink-0 ${
                                session.signed_ba_scan_url
                                    ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400'
                                    : 'bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-400'
                            }`}>
                                {session.signed_ba_scan_url ? <CheckCircle2 className="w-5 h-5" /> : <UploadCloud className="w-5 h-5" />}
                            </div>
                            <div>
                                <div className="flex items-center gap-2">
                                    <span className="font-bold text-sm text-foreground">
                                        Dokumen Fisik Berita Acara Bertanda Tangan Basah
                                    </span>
                                    {session.signed_ba_scan_url ? (
                                        <Badge variant="outline" className="border-emerald-500 bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-[10px]">
                                            Terarsip
                                        </Badge>
                                    ) : (
                                        <Badge variant="outline" className="border-amber-500 bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300 text-[10px]">
                                            Belum Diunggah
                                        </Badge>
                                    )}
                                </div>
                                <p className="text-xs text-muted-foreground mt-0.5">
                                    {session.signed_ba_scan_url
                                        ? 'Hasil scan fisik dokumen Berita Acara (BACO) dengan tanda tangan basah telah terlampir dan tersimpan aman.'
                                        : 'Setelah sesi disetujui (APPROVED), cetak lembar BACO, lengkapi tanda tangan basah seluruh pihak, lalu unggah berkas scan untuk kelengkapan audit.'}
                                </p>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto justify-end">
                            {session.signed_ba_scan_url && (
                                <a
                                    href={session.signed_ba_scan_url}
                                    target="_blank"
                                    rel="noreferrer"
                                >
                                    <Button variant="outline" size="sm" className="h-8 gap-1.5 text-xs text-blue-600 dark:text-blue-400 border-blue-200">
                                        <ExternalLink className="w-3.5 h-3.5" />
                                        Lihat Berkas
                                    </Button>
                                </a>
                            )}
                            {permissions?.canUploadSignedBa && (
                                <Button
                                    onClick={() => setUploadOpen(true)}
                                    size="sm"
                                    variant={session.signed_ba_scan_url ? 'outline' : 'default'}
                                    className={`h-8 gap-1.5 text-xs font-semibold ${
                                        session.signed_ba_scan_url ? '' : 'bg-blue-600 hover:bg-blue-700 text-white'
                                    }`}
                                >
                                    <UploadCloud className="w-3.5 h-3.5" />
                                    {session.signed_ba_scan_url ? 'Ganti Berkas' : 'Unggah Scan BA'}
                                </Button>
                            )}
                        </div>
                    </div>
                )}

                {/* Workflow Stepper & Signatures Timeline (4-Stage BACO) */}
                <div className="bg-card p-5 rounded-xl border border-border space-y-4">
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        <div className="p-3 rounded-lg border border-border bg-muted/30 flex items-center gap-3">
                            <div className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center text-xs font-bold shrink-0">
                                <Check className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                                <div className="text-xs font-bold truncate text-foreground">1. Dibuat (SAC)</div>
                                <div className="text-[11px] text-muted-foreground truncate">{session.created_by?.name || 'SAC'}</div>
                            </div>
                        </div>

                        <div className={`p-3 rounded-lg border flex items-center gap-3 ${
                            session.status === 'SUBMITTED'
                                ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-950/30 ring-1 ring-amber-400'
                                : ['CONFIRMED_PIC', 'VERIFIED_SS', 'APPROVED'].includes(session.status)
                                ? 'border-border bg-muted/30'
                                : 'border-border opacity-60'
                        }`}>
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                                ['CONFIRMED_PIC', 'VERIFIED_SS', 'APPROVED'].includes(session.status)
                                    ? 'bg-emerald-600 text-white'
                                    : session.status === 'SUBMITTED'
                                    ? 'bg-amber-500 text-white'
                                    : 'bg-muted text-muted-foreground'
                            }`}>
                                {['CONFIRMED_PIC', 'VERIFIED_SS', 'APPROVED'].includes(session.status) ? <Check className="w-4 h-4" /> : '2'}
                            </div>
                            <div className="min-w-0">
                                <div className="text-xs font-bold truncate text-foreground">2. Pemegang Kas (PIC)</div>
                                <div className="text-[11px] text-muted-foreground truncate">{session.cash_holder?.name || 'PIC (SS)'}</div>
                            </div>
                        </div>

                        <div className={`p-3 rounded-lg border flex items-center gap-3 ${
                            session.status === 'CONFIRMED_PIC'
                                ? 'border-amber-500 bg-amber-50/50 dark:bg-amber-950/30 ring-1 ring-amber-400'
                                : ['VERIFIED_SS', 'APPROVED'].includes(session.status)
                                ? 'border-border bg-muted/30'
                                : 'border-border opacity-60'
                        }`}>
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                                ['VERIFIED_SS', 'APPROVED'].includes(session.status)
                                    ? 'bg-emerald-600 text-white'
                                    : session.status === 'CONFIRMED_PIC'
                                    ? 'bg-amber-500 text-white'
                                    : 'bg-muted text-muted-foreground'
                            }`}>
                                {['VERIFIED_SS', 'APPROVED'].includes(session.status) ? <Check className="w-4 h-4" /> : '3'}
                            </div>
                            <div className="min-w-0">
                                <div className="text-xs font-bold truncate text-foreground">3. Disetujui (SS)</div>
                                <div className="text-[11px] text-muted-foreground truncate">{session.verified_by_ss?.name || 'Supervisor (SS)'}</div>
                            </div>
                        </div>

                        <div className={`p-3 rounded-lg border flex items-center gap-3 ${
                            session.status === 'APPROVED'
                                ? 'border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30'
                                : session.status === 'VERIFIED_SS'
                                ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-950/30 ring-1 ring-indigo-400'
                                : 'border-border opacity-60'
                        }`}>
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                                session.status === 'APPROVED'
                                    ? 'bg-emerald-600 text-white'
                                    : session.status === 'VERIFIED_SS'
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-muted text-muted-foreground'
                            }`}>
                                {session.status === 'APPROVED' ? <Lock className="w-4 h-4" /> : '4'}
                            </div>
                            <div className="min-w-0">
                                <div className="text-xs font-bold truncate text-foreground">4. Mengetahui (SM)</div>
                                <div className="text-[11px] text-muted-foreground truncate">{session.approved_by_sm?.name || 'Store Manager'}</div>
                            </div>
                        </div>
                    </div>

                    {/* Stakeholders Signatures Detail (4-Column BACO) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-border text-xs">
                        <div className="flex items-start gap-2.5">
                            <div className="p-1.5 rounded-md bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-400 shrink-0">
                                <UserIcon className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="text-muted-foreground text-[11px]">Dibuat Oleh (SAC):</div>
                                <div className="font-semibold text-foreground">
                                    {session.created_by?.name || 'SAC Kasir'} {session.created_by?.nik ? `(${session.created_by.nik})` : ''}
                                </div>
                                <div className="text-[11px] text-muted-foreground">
                                    Dibuka: {formatDate(session.created_at)}
                                </div>
                            </div>
                        </div>

                        <div className="flex items-start gap-2.5">
                            <div className={`p-1.5 rounded-md shrink-0 ${
                                session.confirmed_pic_at
                                    ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400'
                                    : 'bg-muted text-muted-foreground'
                            }`}>
                                <CheckCircle2 className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="text-muted-foreground text-[11px]">Pemegang Kas (PIC · SS):</div>
                                <div className="font-semibold text-foreground">
                                    {session.cash_holder?.name ? `${session.cash_holder.name} (${session.cash_holder.nik})` : 'Belum Ditentukan'}
                                </div>
                                <div className="text-[11px] text-muted-foreground">
                                    {session.confirmed_pic_at ? `Dikonfirmasi: ${formatDate(session.confirmed_pic_at)}` : session.status === 'SUBMITTED' ? 'Menunggu Konfirmasi PIC' : '-'}
                                </div>
                            </div>
                        </div>

                        <div className="flex items-start gap-2.5">
                            <div className={`p-1.5 rounded-md shrink-0 ${
                                session.verified_by_ss_id
                                    ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400'
                                    : 'bg-muted text-muted-foreground'
                            }`}>
                                <CheckCircle2 className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="text-muted-foreground text-[11px]">Disetujui (SS):</div>
                                <div className="font-semibold text-foreground">
                                    {session.verified_by_ss?.name ? `${session.verified_by_ss.name} (${session.verified_by_ss.nik})` : 'Belum Disetujui'}
                                </div>
                                <div className="text-[11px] text-muted-foreground">
                                    {session.verified_ss_at ? `Disetujui: ${formatDate(session.verified_ss_at)}` : session.status === 'CONFIRMED_PIC' ? 'Menunggu Persetujuan SS' : '-'}
                                </div>
                            </div>
                        </div>

                        <div className="flex items-start gap-2.5">
                            <div className={`p-1.5 rounded-md shrink-0 ${
                                session.approved_by_sm_id
                                    ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400'
                                    : 'bg-muted text-muted-foreground'
                            }`}>
                                <ShieldCheck className="w-4 h-4" />
                            </div>
                            <div>
                                <div className="text-muted-foreground text-[11px]">Mengetahui (SM):</div>
                                <div className="font-semibold text-foreground">
                                    {session.approved_by_sm?.name ? `${session.approved_by_sm.name} (${session.approved_by_sm.nik})` : 'Belum Disetujui'}
                                </div>
                                <div className="text-[11px] text-muted-foreground">
                                    {session.approved_sm_at ? `Disetujui: ${formatDate(session.approved_sm_at)}` : session.status === 'VERIFIED_SS' ? 'Menunggu Mengetahui SM' : '-'}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Three Pockets Breakdown Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Pocket 1: Denominations Table (7 cols on lg) */}
                    {/* Mobile Approval / Summary Compact 1-Column Card (< lg) */}
                    <div className="block lg:hidden col-span-12">
                        <Card className="border-border shadow-xs bg-card">
                            <CardHeader className="bg-muted/40 pb-3 border-b border-border">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <div className="p-1.5 rounded-lg bg-primary/10 text-primary">
                                            <ShieldCheck className="w-4 h-4" />
                                        </div>
                                        <div>
                                            <CardTitle className="text-sm font-bold text-foreground">
                                                Ringkasan Mobile Opname
                                            </CardTitle>
                                            <CardDescription className="text-xs">
                                                {session.opname_type.replace('_', ' ')} • {session.opname_number}
                                            </CardDescription>
                                        </div>
                                    </div>
                                    <StatusBadge status={getOpnameStatusKey(session.status)} />
                                </div>
                            </CardHeader>
                            <CardContent className="p-4 space-y-3 text-xs">
                                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                                    <div className="p-2.5 rounded-lg bg-muted/40 border border-border">
                                        <span className="text-[10px] text-muted-foreground block font-sans">Total Fisik</span>
                                        <span className="font-bold text-emerald-600 dark:text-emerald-400 text-sm">
                                            {formatMoney(session.physical_total_cents)}
                                        </span>
                                    </div>
                                    <div className="p-2.5 rounded-lg bg-muted/40 border border-border">
                                        <span className="text-[10px] text-muted-foreground block font-sans">Target Plafon</span>
                                        <span className="font-bold text-foreground text-sm">
                                            {formatMoney(session.imprest_fund_cents)}
                                        </span>
                                    </div>
                                </div>

                                <div className="p-3 rounded-lg border border-border bg-muted/30 flex items-center justify-between font-mono">
                                    <div>
                                        <span className="text-[10px] text-muted-foreground block font-sans font-semibold uppercase">
                                            Outstanding Variance
                                        </span>
                                        <StatusBadge status={session.variance_status} />
                                    </div>
                                    <span className={`text-base font-extrabold ${
                                        session.variance_status === 'BALANCED'
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : session.variance_status === 'SURPLUS'
                                            ? 'text-indigo-600 dark:text-indigo-400'
                                            : 'text-red-600 dark:text-red-400'
                                    }`}>
                                        {(session.outstanding_variance_cents ?? session.current_variance_cents) > 0 ? '+' : ''}
                                        {formatMoney(session.outstanding_variance_cents ?? session.current_variance_cents)}
                                    </span>
                                </div>

                                {session.status !== 'APPROVED' && (
                                    <Button asChild className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs h-10">
                                        <Link href="/opname/active">
                                            <Coins className="w-4 h-4 mr-1.5" />
                                            Buka di Workspace Aktif
                                        </Link>
                                    </Button>
                                )}
                            </CardContent>
                        </Card>
                    </div>

                    {/* Table of Physical Items (Dynamic Grouping) */}
                    <div className={isKasKecil ? 'lg:col-span-7 space-y-6' : 'lg:col-span-12 space-y-6'}>
                        <Card className="border-border shadow-xs">
                            <CardHeader className="bg-muted/40 border-b border-border pb-4">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2.5">
                                        <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-400">
                                            <Banknote className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <CardTitle className="text-base font-bold text-foreground">
                                                Penghitungan Fisik ({session.opname_type.replace('_', ' ')})
                                            </CardTitle>
                                            <CardDescription className="text-xs">
                                                Hasil opname fisik per pecahan / unit
                                            </CardDescription>
                                        </div>
                                    </div>
                                    <div className="text-right">
                                        <span className="text-[11px] text-muted-foreground block">Total Fisik</span>
                                        <span className="font-mono text-lg font-bold text-emerald-600 dark:text-emerald-400">
                                            {formatMoney(session.physical_total_cents)}
                                        </span>
                                    </div>
                                </div>
                            </CardHeader>
                            <CardContent className="p-0 overflow-x-auto">
                                <table className="w-full min-w-[460px] text-xs text-left">
                                    <thead className="bg-muted/40 text-muted-foreground uppercase font-semibold text-[11px] border-b border-border">
                                        <tr>
                                            <th className="py-2.5 px-4 w-12 text-center">No</th>
                                            <th className="py-2.5 px-4">Pecahan / Barang</th>
                                            <th className="py-2.5 px-4 text-center">Satuan</th>
                                            <th className="py-2.5 px-4 text-right">Jumlah Fisik</th>
                                            <th className="py-2.5 px-4 text-right">Subtotal</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {Object.entries(groupedItems).map(([groupName, items]) => (
                                            <React.Fragment key={groupName}>
                                                <tr className="bg-muted/60 font-bold text-muted-foreground">
                                                    <td colSpan={5} className="py-1 px-4 text-[11px] uppercase tracking-wider">
                                                        {groupName} ({items.length} Item)
                                                    </td>
                                                </tr>
                                                {items.map((item, idx) => (
                                                    <tr key={item.id} className="hover:bg-muted/30">
                                                        <td className="py-2 px-4 text-center text-muted-foreground">{idx + 1}</td>
                                                        <td className="py-2 px-4 font-semibold text-foreground">
                                                            {item.item_definition?.label}
                                                            {item.condition && item.condition !== 'GOOD' && (
                                                                <Badge variant="outline" className="ml-2 text-[10px] border-amber-400 text-amber-700 dark:text-amber-300">
                                                                    {item.condition === 'DAMAGED' ? 'Rusak' : item.condition === 'EXPIRED' ? 'Kedaluwarsa' : item.condition}
                                                                </Badge>
                                                            )}
                                                        </td>
                                                        <td className="py-2 px-4 text-center text-muted-foreground">{item.item_definition?.unit || 'lembar'}</td>
                                                        <td className="py-2 px-4 text-right font-mono font-bold">{item.count}</td>
                                                        <td className="py-2 px-4 text-right font-mono font-semibold text-foreground">
                                                            {formatMoney(item.subtotal_cents)}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </React.Fragment>
                                        ))}
                                    </tbody>
                                    <tfoot className="bg-emerald-50/40 dark:bg-emerald-950/30 border-t border-emerald-200 dark:border-emerald-800 font-bold text-xs">
                                        <tr>
                                            <td colSpan={4} className="py-3 px-4 text-right uppercase">
                                                Total Kas Fisik:
                                            </td>
                                            <td className="py-3 px-4 text-right font-mono text-emerald-600 dark:text-emerald-400 text-sm">
                                                {formatMoney(session.physical_total_cents)}
                                            </td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </CardContent>
                        </Card>

                        {/* Reference Lines for KAS_BESAR */}
                        {isKasBesar && session.reference_lines && session.reference_lines.length > 0 && (
                            <Card className="border-border shadow-xs">
                                <CardHeader className="bg-muted/40 border-b border-border pb-3">
                                    <div className="flex items-center justify-between">
                                        <CardTitle className="text-sm font-bold text-foreground">
                                            Rincian Dokumen Pendukung (Z-Report & Setoran Bank)
                                        </CardTitle>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-0 overflow-x-auto">
                                    <table className="w-full min-w-[480px] text-xs text-left">
                                        <thead className="bg-muted/40 text-muted-foreground uppercase font-semibold text-[11px] border-b border-border">
                                            <tr>
                                                <th className="py-2 px-4">Tipe</th>
                                                <th className="py-2 px-4">No. Referensi / Register</th>
                                                <th className="py-2 px-4 text-right">Nominal</th>
                                                <th className="py-2 px-4 text-center">Bukti Struk</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-border">
                                            {session.reference_lines.map((ref) => (
                                                <tr key={ref.id} className="hover:bg-muted/30">
                                                    <td className="py-2 px-4 font-semibold">
                                                        <Badge variant="outline" className={ref.line_type === 'Z_REPORT' ? 'border-blue-400 text-blue-600' : 'border-amber-400 text-amber-600'}>
                                                            {ref.line_type === 'Z_REPORT' ? 'Z-Report POS' : 'Setoran Bank'}
                                                        </Badge>
                                                    </td>
                                                    <td className="py-2 px-4 font-mono font-medium">{ref.reference_number}</td>
                                                    <td className="py-2 px-4 text-right font-mono font-bold">
                                                        {ref.line_type === 'BANK_DEPOSIT' ? '-' : '+'}{formatMoney(ref.amount_cents)}
                                                    </td>
                                                    <td className="py-2 px-4 text-center">
                                                        {ref.proof_attachment_url ? (
                                                            <a href={ref.proof_attachment_url} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline flex items-center justify-center gap-1">
                                                                <ExternalLink className="w-3.5 h-3.5" /> Lihat
                                                            </a>
                                                        ) : (
                                                            <span className="text-muted-foreground italic">-</span>
                                                        )}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </CardContent>
                            </Card>
                        )}
                    </div>

                    {/* Pocket 2 & Pocket 3 (Hanya ditampilkan untuk KAS_KECIL) */}
                    {isKasKecil && (
                        <div className="lg:col-span-5 space-y-6">
                            {/* Pocket 2: Bon Gantung (K_bon) */}
                            <Card className="border-border shadow-xs">
                                <CardHeader className="bg-muted/40 border-b border-border pb-3">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <div className="p-1.5 rounded-md bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-400">
                                                <Receipt className="w-4 h-4" />
                                            </div>
                                            <div>
                                                <CardTitle className="text-sm font-bold text-foreground">
                                                    Kantong 2 — Bon Gantung (K_bon)
                                                </CardTitle>
                                                <CardDescription className="text-xs">
                                                    {isLocked ? 'Snapshot voucher DISBURSED saat approval' : 'Daftar voucher DISBURSED aktif'}
                                                </CardDescription>
                                            </div>
                                        </div>
                                        <span className="font-mono text-sm font-bold text-purple-600 dark:text-purple-400">
                                            {formatMoney(session.vouchers_total_cents)}
                                        </span>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-3">
                                    {disbursedVouchers.length === 0 ? (
                                        <div className="text-center py-6 text-muted-foreground text-xs">
                                            Tidak ada bon gantung pada sesi ini.
                                        </div>
                                    ) : (
                                        <div className="divide-y divide-border max-h-64 overflow-y-auto pr-1">
                                            {disbursedVouchers.map((v) => (
                                                <div key={v.id} className="py-2 flex items-center justify-between text-xs">
                                                    <div className="truncate mr-2">
                                                        <p className="font-mono font-medium text-foreground truncate">
                                                            {v.voucher_number}
                                                        </p>
                                                        <p className="text-muted-foreground truncate text-[11px]">
                                                            {v.requester?.name || 'Pemohon'} • {v.purpose}
                                                        </p>
                                                    </div>
                                                    <span className="font-mono font-semibold text-foreground shrink-0">
                                                        {formatMoney(v.amount_cents)}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Pocket 3: BRI Sub-Ledger (K_bri) */}
                            <Card className="border-border shadow-xs">
                                <CardHeader className="bg-muted/40 border-b border-border pb-3">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <div className="p-1.5 rounded-md bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-400">
                                                <Building2 className="w-4 h-4" />
                                            </div>
                                            <div>
                                                <CardTitle className="text-sm font-bold text-foreground">
                                                    Kantong 3 — Mutasi BRI (K_bri)
                                                </CardTitle>
                                                <CardDescription className="text-xs">
                                                    Rekonsiliasi mutasi bank dan alokasi dana
                                                </CardDescription>
                                            </div>
                                        </div>
                                        <span className="font-mono text-sm font-bold text-blue-600 dark:text-blue-400">
                                            {formatMoney(session.bri_clean_balance_cents)}
                                        </span>
                                    </div>
                                </CardHeader>
                                <CardContent className="p-4 space-y-3 text-xs">
                                    <div className="flex justify-between items-center py-1 font-mono">
                                        <span className="text-muted-foreground font-sans">Saldo Mutasi Bank:</span>
                                        <span className="font-bold text-foreground">
                                            {formatMoney(session.sub_ledger?.bri_mutation_total_cents || 0)}
                                        </span>
                                    </div>

                                    {(session.sub_ledger?.bank_admin_fee_cents ?? 0) > 0 && (
                                        <div className="py-1.5 px-2 rounded font-mono text-amber-700 dark:text-amber-400 bg-amber-50/50 dark:bg-amber-950/20 space-y-0.5">
                                            <div className="flex justify-between items-center">
                                                <span className="font-sans">Biaya Admin Bank (Pending Bon):</span>
                                                <span className="font-bold">
                                                    + {formatMoney(session.sub_ledger?.bank_admin_fee_cents || 0)}
                                                </span>
                                            </div>
                                            {session.sub_ledger?.bank_admin_fee_notes && (
                                                <p className="font-sans text-[10px] text-amber-800 dark:text-amber-300">
                                                    Ket: {session.sub_ledger.bank_admin_fee_notes}
                                                </p>
                                            )}
                                            {session.sub_ledger?.cleared_by_voucher && (
                                                <p className="font-sans text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">
                                                    Dilunasi Bon #{session.sub_ledger.cleared_by_voucher.voucher_number}
                                                </p>
                                            )}
                                        </div>
                                    )}

                                    <div className="border-t border-border pt-2 space-y-1.5 text-muted-foreground font-mono">
                                        <div className="flex justify-between">
                                            <span className="font-sans">Alokasi B2B:</span>
                                            <span>- {formatMoney(session.sub_ledger?.b2b_allocation_cents || 0)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="font-sans">Alokasi Event:</span>
                                            <span>- {formatMoney(session.sub_ledger?.event_allocation_cents || 0)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="font-sans">Alokasi Akselerasi:</span>
                                            <span>- {formatMoney(session.sub_ledger?.aksel_allocation_cents || 0)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="font-sans">Alokasi Anonymous:</span>
                                            <span>- {formatMoney(session.sub_ledger?.anonymous_allocation_cents || 0)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="font-sans">Alokasi Custom Lainnya:</span>
                                            <span>- {formatMoney(session.sub_ledger?.custom_allocations_total_cents || 0)}</span>
                                        </div>
                                    </div>

                                    <div className="border-t border-border pt-2 flex justify-between items-center bg-blue-50/50 dark:bg-blue-950/30 p-2.5 rounded-lg">
                                        <div>
                                            <span className="font-bold text-blue-900 dark:text-blue-100 block">
                                                Net Kas Kecil di BRI (K_bri)
                                            </span>
                                            <span className="text-[10px] text-muted-foreground font-sans">
                                                (Mutasi + Biaya Bank) - Total Alokasi
                                            </span>
                                        </div>
                                        <span className="font-mono text-base font-extrabold text-blue-600 dark:text-blue-400">
                                            {formatMoney(session.bri_clean_balance_cents)}
                                        </span>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    )}
                </div>

                {/* Section: Variance Resolution Ledger (if resolutions exist) */}
                {session.variance_resolutions && session.variance_resolutions.length > 0 && (
                    <Card>
                        <CardHeader className="bg-muted/40 border-b border-border pb-3">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <CardTitle className="text-sm font-bold text-foreground">
                                    Catatan Penyelesaian Selisih
                                </CardTitle>
                                <span className="font-mono num text-xs font-bold text-emerald-600 dark:text-emerald-400">
                                    +{formatMoney(session.cumulative_resolved_cents ?? 0)} Disahkan
                                </span>
                            </div>
                        </CardHeader>
                        <CardContent className="p-0 overflow-x-auto">
                            <table className="w-full min-w-[600px] text-xs text-left">
                                <thead className="bg-muted/40 text-muted-foreground uppercase font-semibold text-[11px] border-b border-border">
                                    <tr>
                                        <th className="py-2.5 px-4">Jenis</th>
                                        <th className="py-2.5 px-4 text-right">Nominal</th>
                                        <th className="py-2.5 px-4">Alasan</th>
                                        <th className="py-2.5 px-4 text-center">Status</th>
                                        <th className="py-2.5 px-4">Diajukan Oleh</th>
                                        <th className="py-2.5 px-4">Disetujui Oleh</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {session.variance_resolutions.map((res) => (
                                        <tr key={res.id} className="hover:bg-muted/30">
                                            <td className="py-2.5 px-4 font-semibold text-foreground">{res.kind.replaceAll('_', ' ')}</td>
                                            <td className="py-2.5 px-4 text-right font-mono num font-bold text-foreground">
                                                {formatMoney(res.amount_cents)}
                                            </td>
                                            <td className="py-2.5 px-4 text-muted-foreground">{res.reason}</td>
                                            <td className="py-2.5 px-4 text-center">
                                                <StatusBadge status={res.status} />
                                            </td>
                                            <td className="py-2.5 px-4 text-muted-foreground">
                                                {res.created_by?.name || '-'}
                                            </td>
                                            <td className="py-2.5 px-4 text-muted-foreground">
                                                {res.approved_by?.name || '-'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </CardContent>
                    </Card>
                )}

                {/* Final Variance Summary Banner */}
                <div className="bg-card p-5 sm:p-6 rounded-xl border border-border shadow-xs">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-5">
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs w-full md:w-auto font-mono">
                            <div className="bg-muted/40 p-2.5 rounded-lg border border-border">
                                <span className="text-muted-foreground block text-[11px] font-sans">Kas Fisik</span>
                                <span className="font-bold num text-emerald-600 dark:text-emerald-400 text-xs sm:text-sm">
                                    {formatMoney(session.physical_total_cents)}
                                </span>
                            </div>

                            {session.opname_type === 'KAS_KECIL' && (
                                <>
                                    <div className="bg-muted/40 p-2.5 rounded-lg border border-border">
                                        <span className="text-muted-foreground block text-[11px] font-sans">Bon Gantung</span>
                                        <span className="font-bold num text-indigo-600 dark:text-indigo-400 text-xs sm:text-sm">
                                            {formatMoney(session.vouchers_total_cents)}
                                        </span>
                                    </div>

                                    <div className="bg-muted/40 p-2.5 rounded-lg border border-border">
                                        <span className="text-muted-foreground block text-[11px] font-sans">Saldo Bersih BRI</span>
                                        <span className="font-bold num text-blue-600 dark:text-blue-400 text-xs sm:text-sm">
                                            {formatMoney(session.bri_clean_balance_cents)}
                                        </span>
                                    </div>
                                </>
                            )}

                            <div className="bg-muted/40 p-2.5 rounded-lg border border-border">
                                <span className="text-muted-foreground block text-[11px] font-sans">Target / Plafon</span>
                                <span className="font-bold num text-foreground text-xs sm:text-sm">
                                    {formatMoney(session.target_reconciled_cents || session.imprest_fund_cents)}
                                </span>
                            </div>

                            <div className="bg-muted/40 p-2.5 rounded-lg border border-border">
                                <span className="text-muted-foreground block text-[11px] font-sans">Selisih Awal</span>
                                <span className="font-bold num text-foreground text-xs sm:text-sm">
                                    {(session.raw_discrepancy_cents ?? (session.total_actual_cents - session.imprest_fund_cents)) > 0 ? '+' : ''}
                                    {formatMoney(session.raw_discrepancy_cents ?? (session.total_actual_cents - session.imprest_fund_cents))}
                                </span>
                            </div>

                            <div className="bg-muted/40 p-2.5 rounded-lg border border-border">
                                <span className="text-muted-foreground block text-[11px] font-sans">Resolusi Sah</span>
                                <span className="font-bold num text-emerald-600 dark:text-emerald-400 text-xs sm:text-sm">
                                    + {formatMoney(session.cumulative_resolved_cents ?? 0)}
                                </span>
                            </div>
                        </div>

                        <div className="text-right w-full md:w-auto flex md:flex-col items-center md:items-end justify-between md:justify-center">
                            <div className="flex items-center gap-2">
                                <span className="text-xs text-muted-foreground font-semibold uppercase">
                                    Selisih Akhir
                                </span>
                                <StatusBadge status={session.variance_status} />
                            </div>
                            <div className="flex items-center gap-1.5 mt-1">
                                {session.variance_status === 'BALANCED' && (
                                    <Scale className="w-6 h-6 text-emerald-500" />
                                )}
                                {session.variance_status === 'SURPLUS' && (
                                    <TrendingUp className="w-6 h-6 text-indigo-500" />
                                )}
                                {session.variance_status === 'SHORTAGE' && (
                                    <TrendingDown className="w-6 h-6 text-red-500" />
                                )}
                                <span
                                    className={`font-mono font-extrabold text-2xl ${
                                        session.variance_status === 'BALANCED'
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : session.variance_status === 'SURPLUS'
                                            ? 'text-indigo-600 dark:text-indigo-400'
                                            : 'text-red-600 dark:text-red-400'
                                    }`}
                                >
                                    {(session.outstanding_variance_cents ?? session.current_variance_cents) > 0 ? '+' : ''}
                                    {formatMoney(session.outstanding_variance_cents ?? session.current_variance_cents)}
                                </span>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Upload Signed BA Dialog */}
            <Dialog open={uploadOpen} onOpenChange={setUploadOpen}>
                <DialogContent className="sm:max-w-md">
                    <form onSubmit={handleUploadSubmit}>
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2">
                                <UploadCloud className="w-5 h-5 text-blue-600" />
                                Unggah Scan Berita Acara Basah
                            </DialogTitle>
                            <DialogDescription className="text-xs">
                                Unggah berkas dokumen Berita Acara fisik yang telah dibubuhi tanda tangan basah oleh Kasir (SAC), Pemegang Kas (PIC), Supervisor (SS), dan Store Manager (SM).
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-4 py-4">
                            {uploadError && (
                                <div className="p-3 bg-destructive/10 border border-destructive/20 text-destructive rounded-md text-xs flex items-center gap-2">
                                    <AlertCircle className="w-4 h-4 shrink-0" />
                                    <span>{uploadError}</span>
                                </div>
                            )}

                            <div className="space-y-2">
                                <Label htmlFor="signed_ba_show" className="text-xs font-semibold">
                                    Berkas Scan BA
                                </Label>
                                <p className="text-[11px] text-muted-foreground">
                                    PDF atau gambar, maks. 10 MB
                                </p>
                                <Input
                                    id="signed_ba_show"
                                    type="file"
                                    accept=".pdf,.jpg,.jpeg,.png,.webp"
                                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                                    className="cursor-pointer text-xs"
                                    required
                                />
                                {selectedFile && (
                                    <p className="text-[11px] text-muted-foreground mt-1">
                                        Berkas dipilih: <strong>{selectedFile.name}</strong> ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
                                    </p>
                                )}
                            </div>

                            {session.signed_ba_scan_url && (
                                <div className="p-2.5 bg-slate-50 dark:bg-slate-900 border rounded text-xs flex items-center justify-between">
                                    <span className="text-muted-foreground">Berkas sebelumnya:</span>
                                    <a
                                        href={session.signed_ba_scan_url}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="text-blue-600 font-semibold underline flex items-center gap-1"
                                    >
                                        <ExternalLink className="w-3 h-3" />
                                        Lihat Berkas
                                    </a>
                                </div>
                            )}
                        </div>

                        <DialogFooter className="gap-2 sm:gap-0">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setUploadOpen(false)}
                                disabled={uploading}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                size="sm"
                                disabled={uploading || !selectedFile}
                                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                            >
                                {uploading ? 'Mengunggah...' : 'Simpan & Lampirkan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
