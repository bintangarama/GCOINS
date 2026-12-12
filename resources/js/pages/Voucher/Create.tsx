import React from 'react';
import { Head, useForm } from '@inertiajs/react';
import { Receipt, FileText, Send, Save, AlertCircle, Loader2 } from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { PageHeader } from '@/components/shared/PageHeader';
import { MoneyInput } from '@/components/shared/MoneyInput';
import { ImageUploader } from '@/components/shared/ImageUploader';
import { formatMoney } from '@/lib/money';
import { PettyCashCategoryItem } from '@/types/voucher';

interface PendingBankFee {
    sub_ledger_id: string;
    opname_number?: string | null;
    amount_cents: number;
    notes?: string | null;
    auto_apply?: boolean;
}

interface CreateVoucherProps {
    categories: (string | PettyCashCategoryItem)[];
    imprestFundCents: number;
    pendingBankFee?: PendingBankFee | null;
}

export default function CreateVoucherPage({ categories, imprestFundCents, pendingBankFee }: CreateVoucherProps) {
    const normalizedCategories = categories.map((c) =>
        typeof c === 'string' ? { code: c, name: c } : c
    );
    const defaultBankCategory =
        normalizedCategories.find((c) => c.code === 'BIAYA_ADMIN_BANK')?.code ||
        normalizedCategories.find((c) => c.code === 'LAINNYA')?.code ||
        normalizedCategories[0]?.code ||
        'LAINNYA';
    const initialCategory = pendingBankFee?.auto_apply
        ? defaultBankCategory
        : normalizedCategories[0]?.code || 'BDL';

    const todayStr = new Date().toISOString().split('T')[0];

    const { data, setData, post, processing, errors, transform } = useForm({
        amount_cents: pendingBankFee?.auto_apply ? pendingBankFee.amount_cents : 0,
        receipt_date: todayStr,
        purpose: pendingBankFee?.auto_apply
            ? `Biaya Admin & Transfer Bank BRI${pendingBankFee.notes ? ` (${pendingBankFee.notes})` : ''}`
            : '',
        category: initialCategory,
        clears_sub_ledger_id: pendingBankFee?.auto_apply ? pendingBankFee.sub_ledger_id : '',
        receipt_image: null as File | null,
        item_photo: null as File | null,
        is_submit: false,
    });

    const applyPendingBankFee = () => {
        if (!pendingBankFee) return;
        setData((prev) => ({
            ...prev,
            amount_cents: pendingBankFee.amount_cents,
            purpose: `Biaya Admin & Transfer Bank BRI${pendingBankFee.notes ? ` (${pendingBankFee.notes})` : ''}`,
            category: defaultBankCategory,
            clears_sub_ledger_id: pendingBankFee.sub_ledger_id,
        }));
    };

    const handleSubmit = (isSubmit: boolean) => {
        transform((data) => ({
            ...data,
            is_submit: isSubmit,
        }));

        post('/vouchers', {
            forceFormData: true,
        });
    };

    return (
        <AppLayout title="Ajukan Bon Kas Kecil">
            <Head title="Ajukan Bon Kas Kecil" />

            <div className="max-w-5xl mx-auto flex flex-col gap-6">
                <PageHeader
                    title="Ajukan Bon Kas Kecil"
                    description="Isi rincian bon dan lampirkan nota belanja"
                    icon={Receipt}
                    backHref="/vouchers"
                    backLabel="Kembali ke Daftar Bon"
                />

                {pendingBankFee && (
                    <div className="p-3.5 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div className="space-y-0.5">
                            <p className="font-semibold text-amber-900 dark:text-amber-200">
                                Biaya Admin Bank Tertunda: {formatMoney(pendingBankFee.amount_cents)}
                                {pendingBankFee.opname_number ? ` (Opname ${pendingBankFee.opname_number})` : ''}
                            </p>
                            <p className="text-amber-800 dark:text-amber-300">
                                {pendingBankFee.notes || 'Potongan biaya admin/transfer bank menunggu dibuatkan Bon Kas Kecil.'}
                                {data.clears_sub_ledger_id === pendingBankFee.sub_ledger_id && (
                                    <span className="ml-1.5 font-bold text-emerald-700 dark:text-emerald-400">
                                        ✓ Tertaut Otomatis
                                    </span>
                                )}
                            </p>
                        </div>
                        {data.clears_sub_ledger_id !== pendingBankFee.sub_ledger_id && (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={applyPendingBankFee}
                                className="border-amber-400 dark:border-amber-700 text-amber-900 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-xs h-9 shrink-0"
                            >
                                Gunakan Data Biaya Bank
                            </Button>
                        )}
                    </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    {/* Main Form */}
                    <div className="lg:col-span-2 flex flex-col gap-6">
                        <Card className="border shadow-sm">
                            <CardHeader className="pb-4">
                                <CardTitle className="text-base flex items-center gap-2">
                                    <FileText className="w-4 h-4 text-primary" />
                                    Rincian Pengeluaran
                                </CardTitle>
                                <CardDescription className="text-xs">
                                    Lengkapi data transaksi kas kecil secara akurat
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-5">
                                {/* Amount */}
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <Label htmlFor="amount" className="text-xs font-semibold">
                                            Nominal Pengeluaran <span className="text-destructive">*</span>
                                        </Label>
                                        <span className="text-[11px] text-muted-foreground">
                                            Maks: {formatMoney(imprestFundCents)}
                                        </span>
                                    </div>
                                    <MoneyInput
                                        id="amount"
                                        value={data.amount_cents}
                                        maxCents={imprestFundCents}
                                        onChange={(cents) => setData('amount_cents', cents)}
                                        error={errors.amount_cents}
                                        autoFocus
                                    />
                                    {errors.amount_cents && (
                                        <p className="text-xs text-destructive">{errors.amount_cents}</p>
                                    )}
                                </div>

                                {/* Receipt Date */}
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between">
                                        <Label htmlFor="receipt_date" className="text-xs font-semibold">
                                            Tanggal Bon / Struk <span className="text-destructive">*</span>
                                        </Label>
                                        <span className="text-[11px] text-muted-foreground">
                                            Tanggal nota belanja fisik
                                        </span>
                                    </div>
                                    <Input
                                        id="receipt_date"
                                        type="date"
                                        value={data.receipt_date}
                                        onChange={(e) => setData('receipt_date', e.target.value)}
                                        className="h-10 sm:h-9 text-base sm:text-xs"
                                    />
                                    {errors.receipt_date && (
                                        <p className="text-xs text-destructive">{errors.receipt_date}</p>
                                    )}
                                </div>

                                {/* Category */}
                                <div className="space-y-1.5">
                                    <Label htmlFor="category" className="text-xs font-semibold">
                                        Kategori Pengeluaran <span className="text-destructive">*</span>
                                    </Label>
                                    <Select
                                        value={data.category}
                                        onValueChange={(val) => setData('category', val)}
                                    >
                                        <SelectTrigger id="category" className="w-full h-10 sm:h-9 text-base sm:text-xs">
                                            <SelectValue placeholder="Pilih Kategori" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {normalizedCategories.map((cat) => (
                                                <SelectItem key={cat.code} value={cat.code} className="text-xs">
                                                    <span className="font-medium">{cat.name}</span>
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    {errors.category && (
                                        <p className="text-xs text-destructive">{errors.category}</p>
                                    )}
                                </div>

                                {/* Purpose */}
                                <div className="space-y-1.5">
                                    <Label htmlFor="purpose" className="text-xs font-semibold">
                                        Keperluan / Deskripsi <span className="text-destructive">*</span>
                                    </Label>
                                    <Textarea
                                        id="purpose"
                                        rows={3}
                                        placeholder="Contoh: Pembelian tinta printer & kertas struk kasir"
                                        value={data.purpose}
                                        onChange={(e) => setData('purpose', e.target.value)}
                                        className="text-base sm:text-xs"
                                    />
                                    {errors.purpose && (
                                        <p className="text-xs text-destructive">{errors.purpose}</p>
                                    )}
                                </div>
                            </CardContent>
                        </Card>

                        {/* Attachments Section */}
                        <Card>
                            <CardHeader className="pb-4">
                                <CardTitle className="text-base flex items-center gap-2">
                                    <FileText className="size-4 text-primary" />
                                    Lampiran Foto & Bukti
                                </CardTitle>
                                <CardDescription className="text-xs">
                                    Foto nota atau dokumen PDF, maks. 5 MB
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-6">
                                <ImageUploader
                                    label="Foto / Dokumen Kuitansi"
                                    description="Wajib untuk pengajuan langsung (foto atau PDF)"
                                    required={true}
                                    allowPdf={true}
                                    error={errors.receipt_image}
                                    onChange={(file) => setData('receipt_image', file)}
                                />

                                <div className="border-t pt-4">
                                    <ImageUploader
                                        label="Foto Barang / Lampiran Tambahan"
                                        description="Opsional — bukti barang atau dokumen pendukung"
                                        allowPdf={true}
                                        error={errors.item_photo}
                                        onChange={(file) => setData('item_photo', file)}
                                    />
                                </div>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Summary & Action Sidebar */}
                    <div className="flex flex-col gap-6">
                        <Card className="sticky top-20 bg-card">
                            <CardHeader className="pb-3">
                                <CardTitle className="text-sm font-semibold">Ringkasan Pengajuan</CardTitle>
                            </CardHeader>
                            <CardContent className="space-y-4">
                                <div className="space-y-2 border-b border-border pb-3">
                                    <div className="flex justify-between text-xs">
                                        <span className="text-muted-foreground">Kategori</span>
                                        <span className="font-medium text-right max-w-[160px] truncate" title={data.category}>
                                            {normalizedCategories.find((c) => c.code === data.category)?.name || data.category}
                                        </span>
                                    </div>
                                    <div className="flex justify-between text-xs">
                                        <span className="text-muted-foreground">Bukti Struk</span>
                                        <span className={data.receipt_image ? 'text-emerald-600 dark:text-emerald-400 font-medium' : 'text-amber-600 dark:text-amber-400'}>
                                            {data.receipt_image
                                                ? data.receipt_image.type === 'application/pdf' || data.receipt_image.name.toLowerCase().endsWith('.pdf')
                                                    ? 'Terlampir (PDF)'
                                                    : 'Terlampir (Foto)'
                                                : 'Belum ada'}
                                        </span>
                                    </div>
                                </div>

                                <div className="space-y-1">
                                    <span className="text-[11px] text-muted-foreground uppercase tracking-wider font-semibold">
                                        Total Pengeluaran
                                    </span>
                                    <div className="text-2xl font-bold num text-primary">
                                        {formatMoney(data.amount_cents)}
                                    </div>
                                </div>

                                <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-lg p-3 text-xs text-amber-800 dark:text-amber-300 flex items-start gap-2">
                                    <AlertCircle className="size-4 shrink-0 mt-0.5" />
                                    <span>
                                        {!data.receipt_image
                                            ? 'Lampirkan foto atau PDF kuitansi terlebih dahulu untuk langsung mengajukan bon. Anda tetap bisa menyimpannya sebagai draft.'
                                            : 'Bon yang diajukan akan diperiksa oleh Supervisor (SS) atau Kasir Utama (SAC) sebelum dapat dicairkan.'}
                                    </span>
                                </div>

                                <div className="pt-1 flex flex-col gap-2.5">
                                    <Button
                                        type="button"
                                        disabled={processing || data.amount_cents <= 0 || !data.receipt_image}
                                        onClick={() => handleSubmit(true)}
                                        className="w-full gap-2 text-xs font-semibold h-10"
                                    >
                                        {processing ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
                                        {processing ? 'Menyimpan...' : 'Ajukan Sekarang'}
                                    </Button>

                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={processing || data.amount_cents <= 0}
                                        onClick={() => handleSubmit(false)}
                                        className="w-full gap-2 text-xs h-10 sm:h-9"
                                    >
                                        <Save className="size-3.5" />
                                        Simpan Sebagai Draft
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
