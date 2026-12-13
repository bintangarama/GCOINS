import React, { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
    Receipt,
    Landmark,
    Plus,
    Trash2,
    CheckCircle2,
    Eye,
} from 'lucide-react';
import { ImageUploader } from '@/components/shared/ImageUploader';
import { MoneyInput } from '@/components/shared/MoneyInput';
import { OpnameReferenceLine } from '@/types/opname';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';

interface KasBesarFormProps {
    referenceLines: OpnameReferenceLine[];
    onAddReferenceLine: (line: {
        line_type: string;
        reference_number: string;
        amount_cents: number;
        proof_attachment_url?: string | null;
        notes?: string | null;
    }) => void;
    onRemoveReferenceLine: (id: string) => void;
    openingBalanceCents: number;
    disabled?: boolean;
}

export function KasBesarForm({
    referenceLines,
    onAddReferenceLine,
    onRemoveReferenceLine,
    openingBalanceCents = 0,
    disabled = false,
}: KasBesarFormProps) {
    const [activeSection, setActiveSection] = useState<'Z_REPORT' | 'BANK_DEPOSIT'>('Z_REPORT');

    // Z-Report Form state (values stored strictly as integer cents via MoneyInput)
    const [posRegister, setPosRegister] = useState('');
    const [zReportNumber, setZReportNumber] = useState('');
    const [zReportAmountCents, setZReportAmountCents] = useState<number>(0);
    const [zReportProofUrl, setZReportProofUrl] = useState<string | null>(null);

    // Bank Deposit Form state (values stored strictly as integer cents via MoneyInput)
    const [depositNumber, setDepositNumber] = useState('');
    const [depositAmountCents, setDepositAmountCents] = useState<number>(0);
    const [depositProofUrl, setDepositProofUrl] = useState<string | null>(null);

    const zReportLines = referenceLines.filter((l) => l.line_type === 'Z_REPORT');
    const depositLines = referenceLines.filter((l) => l.line_type === 'BANK_DEPOSIT');

    const totalZReportCents = zReportLines.reduce((sum, l) => sum + (l.amount_cents || 0), 0);
    const totalDepositCents = depositLines.reduce((sum, l) => sum + (l.amount_cents || 0), 0);
    const expectedCashCents = openingBalanceCents + totalZReportCents - totalDepositCents;

    const handleAddZReport = (e: React.FormEvent) => {
        e.preventDefault();
        if (!zReportNumber.trim() || zReportAmountCents <= 0) {
            return;
        }

        onAddReferenceLine({
            line_type: 'Z_REPORT',
            reference_number: `${posRegister ? `[${posRegister.trim()}] ` : ''}${zReportNumber.trim()}`,
            amount_cents: zReportAmountCents,
            proof_attachment_url: zReportProofUrl,
            notes: posRegister ? `Register POS: ${posRegister.trim()}` : null,
        });

        setPosRegister('');
        setZReportNumber('');
        setZReportAmountCents(0);
        setZReportProofUrl(null);
    };

    const handleAddDeposit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!depositNumber.trim() || depositAmountCents <= 0) {
            return;
        }

        onAddReferenceLine({
            line_type: 'BANK_DEPOSIT',
            reference_number: depositNumber.trim(),
            amount_cents: depositAmountCents,
            proof_attachment_url: depositProofUrl,
            notes: 'Setoran Tunai ke Bank',
        });

        setDepositNumber('');
        setDepositAmountCents(0);
        setDepositProofUrl(null);
    };

    return (
        <div className="flex flex-col gap-5">
            {/* Summary Bar */}
            <Card className="bg-muted/30">
                <CardContent className="p-4 sm:p-5">
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center sm:text-left">
                        <div className="p-2 sm:p-0">
                            <span className="text-xs text-muted-foreground font-medium">
                                Saldo Awal Brankas
                            </span>
                            <p className="text-base sm:text-lg font-bold num text-foreground mt-0.5">
                                {formatMoney(openingBalanceCents)}
                            </p>
                        </div>
                        <div className="p-2 sm:p-0">
                            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                                (+) Total Z-Report POS
                            </span>
                            <p className="text-base sm:text-lg font-bold num text-emerald-700 dark:text-emerald-300 mt-0.5">
                                {formatMoney(totalZReportCents)}
                            </p>
                        </div>
                        <div className="p-2 sm:p-0">
                            <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                                (-) Setoran Bank
                            </span>
                            <p className="text-base sm:text-lg font-bold num text-amber-700 dark:text-amber-300 mt-0.5">
                                {formatMoney(totalDepositCents)}
                            </p>
                        </div>
                        <div className="p-2 sm:p-0 border-t sm:border-t-0 sm:border-l border-border sm:pl-4 col-span-2 sm:col-span-1">
                            <span className="text-xs text-primary font-bold">
                                (=) Target Uang Brankas
                            </span>
                            <p className="text-base sm:text-lg font-bold num text-foreground mt-0.5">
                                {formatMoney(expectedCashCents)}
                            </p>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Mobile Section Switcher (< lg) */}
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-muted/40 p-1 lg:hidden">
                <button
                    type="button"
                    onClick={() => setActiveSection('Z_REPORT')}
                    className={cn(
                        'flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition-colors cursor-pointer',
                        activeSection === 'Z_REPORT'
                            ? 'bg-card text-foreground shadow-xs'
                            : 'text-muted-foreground hover:text-foreground'
                    )}
                >
                    <Receipt className="size-3.5" />
                    <span>Z-Report ({zReportLines.length})</span>
                </button>
                <button
                    type="button"
                    onClick={() => setActiveSection('BANK_DEPOSIT')}
                    className={cn(
                        'flex items-center justify-center gap-1.5 rounded-lg py-2.5 text-xs font-semibold transition-colors cursor-pointer',
                        activeSection === 'BANK_DEPOSIT'
                            ? 'bg-card text-foreground shadow-xs'
                            : 'text-muted-foreground hover:text-foreground'
                    )}
                >
                    <Landmark className="size-3.5" />
                    <span>Setoran Bank ({depositLines.length})</span>
                </button>
            </div>

            {/* Sub-Panel Register POS & Z-Report */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* 1. Z-Report Section */}
                <Card className={cn('flex flex-col', activeSection !== 'Z_REPORT' && 'hidden lg:flex')}>
                    <CardHeader className="bg-muted/40 px-4 py-3.5 sm:px-5 border-b border-border">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 shrink-0">
                                    <Receipt className="size-4" />
                                </div>
                                <div className="min-w-0">
                                    <CardTitle className="text-sm font-semibold">
                                        Data Z-Report Register Kasir
                                    </CardTitle>
                                    <CardDescription className="text-xs">
                                        Omzet penjualan tunai per mesin POS
                                    </CardDescription>
                                </div>
                            </div>
                            <Badge variant="outline" className="num text-xs shrink-0">
                                {zReportLines.length} Register
                            </Badge>
                        </div>
                    </CardHeader>
                    <CardContent className="p-4 sm:p-5 flex flex-col gap-4 flex-1">
                        {!disabled && (
                            <form
                                onSubmit={handleAddZReport}
                                className="p-3.5 bg-muted/30 rounded-xl border border-border flex flex-col gap-3"
                            >
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div className="flex flex-col gap-1">
                                        <Label className="text-xs font-medium text-foreground">
                                            No. Mesin Kasir / POS
                                        </Label>
                                        <Input
                                            placeholder="Contoh: POS-01"
                                            value={posRegister}
                                            onChange={(e) => setPosRegister(e.target.value)}
                                            className="h-10 sm:h-9 text-base sm:text-xs"
                                        />
                                    </div>
                                    <div className="flex flex-col gap-1">
                                        <Label className="text-xs font-medium text-foreground">
                                            No. Z-Report <span className="text-destructive">*</span>
                                        </Label>
                                        <Input
                                            required
                                            placeholder="Contoh: ZR-20261012-001"
                                            value={zReportNumber}
                                            onChange={(e) => setZReportNumber(e.target.value)}
                                            className="h-10 sm:h-9 text-base sm:text-xs"
                                        />
                                    </div>
                                </div>

                                <div className="flex flex-col gap-1">
                                    <Label className="text-xs font-medium text-foreground">
                                        Total Tunai Sistem (Rp) <span className="text-destructive">*</span>
                                    </Label>
                                    <MoneyInput
                                        value={zReportAmountCents}
                                        onChange={setZReportAmountCents}
                                        placeholder="0"
                                        className="h-10 sm:h-9"
                                    />
                                </div>

                                <div className="flex flex-col gap-1">
                                    <Label className="text-xs font-medium text-foreground flex items-center justify-between">
                                        <span>Foto Fisik Struk Z-Report <span className="text-destructive">*</span></span>
                                        {zReportProofUrl && (
                                            <span className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-semibold">
                                                <CheckCircle2 className="size-3.5" /> Terlampir
                                            </span>
                                        )}
                                    </Label>
                                    <ImageUploader
                                        initialUrl={zReportProofUrl}
                                        onChange={(file) => {
                                            if (!file) {
                                                setZReportProofUrl(null);
                                                return;
                                            }
                                            const reader = new FileReader();
                                            reader.onloadend = () => setZReportProofUrl(reader.result as string);
                                            reader.readAsDataURL(file);
                                        }}
                                        label="Unggah Foto Struk Z-Report"
                                    />
                                </div>

                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={!zReportNumber.trim() || zReportAmountCents <= 0}
                                    className="w-full h-10 sm:h-9 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
                                >
                                    <Plus className="size-3.5" /> Tambahkan Z-Report
                                </Button>
                            </form>
                        )}

                        {/* List Z-Reports */}
                        <div className="flex flex-col gap-2 flex-1 overflow-y-auto max-h-80">
                            {zReportLines.length === 0 ? (
                                <div className="text-center py-6 border border-dashed rounded-lg border-border text-muted-foreground text-xs">
                                    Belum ada data Z-Report yang dicatat.
                                </div>
                            ) : (
                                zReportLines.map((line) => (
                                    <div
                                        key={line.id}
                                        className="flex items-center justify-between gap-2 p-3 rounded-lg border border-border bg-card text-xs"
                                    >
                                        <div className="flex flex-col gap-1 min-w-0">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span className="font-semibold text-foreground truncate">
                                                    {line.reference_number}
                                                </span>
                                                {line.proof_attachment_url ? (
                                                    <Badge variant="secondary" className="text-xs border-transparent bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                                                        Foto Ada
                                                    </Badge>
                                                ) : (
                                                    <Badge variant="destructive" className="text-xs">
                                                        Tanpa Foto
                                                    </Badge>
                                                )}
                                            </div>
                                            <p className="num font-bold text-foreground">
                                                {formatMoney(line.amount_cents)}
                                            </p>
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                            {line.proof_attachment_url && (
                                                <Button asChild variant="ghost" size="icon" className="size-9 sm:size-8 text-muted-foreground hover:text-primary">
                                                    <a
                                                        href={line.proof_attachment_url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        title="Lihat Foto Struk"
                                                        aria-label="Lihat Foto Struk"
                                                    >
                                                        <Eye className="size-4" />
                                                    </a>
                                                </Button>
                                            )}
                                            {!disabled && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => onRemoveReferenceLine(line.id)}
                                                    aria-label="Hapus Z-Report"
                                                    className="size-9 sm:size-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                                                >
                                                    <Trash2 className="size-4" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </CardContent>
                </Card>

                {/* 2. Bank Deposit Section */}
                <Card className={cn('flex flex-col', activeSection !== 'BANK_DEPOSIT' && 'hidden lg:flex')}>
                    <CardHeader className="bg-muted/40 px-4 py-3.5 sm:px-5 border-b border-border">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="p-1.5 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 shrink-0">
                                    <Landmark className="size-4" />
                                </div>
                                <div className="min-w-0">
                                    <CardTitle className="text-sm font-semibold">
                                        Data Setoran Kas ke Bank
                                    </CardTitle>
                                    <CardDescription className="text-xs">
                                        Bukti setor tunai / cash pickup
                                    </CardDescription>
                                </div>
                            </div>
                            <Badge variant="outline" className="num text-xs shrink-0">
                                {depositLines.length} Setoran
                            </Badge>
                        </div>
                    </CardHeader>
                    <CardContent className="p-4 sm:p-5 flex flex-col gap-4 flex-1">
                        {!disabled && (
                            <form
                                onSubmit={handleAddDeposit}
                                className="p-3.5 bg-muted/30 rounded-xl border border-border flex flex-col gap-3"
                            >
                                <div className="flex flex-col gap-1">
                                    <Label className="text-xs font-medium text-foreground">
                                        No. Slip Setor / Referensi Bank <span className="text-destructive">*</span>
                                    </Label>
                                    <Input
                                        required
                                        placeholder="Contoh: DEP-BRI-8812"
                                        value={depositNumber}
                                        onChange={(e) => setDepositNumber(e.target.value)}
                                        className="h-10 sm:h-9 text-base sm:text-xs"
                                    />
                                </div>

                                <div className="flex flex-col gap-1">
                                    <Label className="text-xs font-medium text-foreground">
                                        Nominal Setor (Rp) <span className="text-destructive">*</span>
                                    </Label>
                                    <MoneyInput
                                        value={depositAmountCents}
                                        onChange={setDepositAmountCents}
                                        placeholder="0"
                                        className="h-10 sm:h-9"
                                    />
                                </div>

                                <div className="flex flex-col gap-1">
                                    <Label className="text-xs font-medium text-foreground flex items-center justify-between">
                                        <span>Foto Bukti Slip Setor Bank <span className="text-destructive">*</span></span>
                                        {depositProofUrl && (
                                            <span className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-semibold">
                                                <CheckCircle2 className="size-3.5" /> Terlampir
                                            </span>
                                        )}
                                    </Label>
                                    <ImageUploader
                                        initialUrl={depositProofUrl}
                                        onChange={(file) => {
                                            if (!file) {
                                                setDepositProofUrl(null);
                                                return;
                                            }
                                            const reader = new FileReader();
                                            reader.onloadend = () => setDepositProofUrl(reader.result as string);
                                            reader.readAsDataURL(file);
                                        }}
                                        label="Unggah Slip Setor Bank"
                                    />
                                </div>

                                <Button
                                    type="submit"
                                    size="sm"
                                    disabled={!depositNumber.trim() || depositAmountCents <= 0}
                                    className="w-full h-10 sm:h-9 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white"
                                >
                                    <Plus className="size-3.5" /> Tambahkan Slip Setor
                                </Button>
                            </form>
                        )}

                        {/* List Deposits */}
                        <div className="flex flex-col gap-2 flex-1 overflow-y-auto max-h-80">
                            {depositLines.length === 0 ? (
                                <div className="text-center py-6 border border-dashed rounded-lg border-border text-muted-foreground text-xs">
                                    Belum ada data setoran bank yang dicatat.
                                </div>
                            ) : (
                                depositLines.map((line) => (
                                    <div
                                        key={line.id}
                                        className="flex items-center justify-between gap-2 p-3 rounded-lg border border-border bg-card text-xs"
                                    >
                                        <div className="flex flex-col gap-1 min-w-0">
                                            <div className="flex items-center gap-2 flex-wrap">
                                                <span className="font-semibold text-foreground truncate">
                                                    {line.reference_number}
                                                </span>
                                                {line.proof_attachment_url ? (
                                                    <Badge variant="secondary" className="text-xs border-transparent bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                                                        Foto Ada
                                                    </Badge>
                                                ) : (
                                                    <Badge variant="destructive" className="text-xs">
                                                        Tanpa Foto
                                                    </Badge>
                                                )}
                                            </div>
                                            <p className="num font-bold text-foreground">
                                                {formatMoney(line.amount_cents)}
                                            </p>
                                        </div>

                                        <div className="flex items-center gap-1 shrink-0">
                                            {line.proof_attachment_url && (
                                                <Button asChild variant="ghost" size="icon" className="size-9 sm:size-8 text-muted-foreground hover:text-primary">
                                                    <a
                                                        href={line.proof_attachment_url}
                                                        target="_blank"
                                                        rel="noreferrer"
                                                        title="Lihat Foto Slip"
                                                        aria-label="Lihat Foto Slip"
                                                    >
                                                        <Eye className="size-4" />
                                                    </a>
                                                </Button>
                                            )}
                                            {!disabled && (
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon"
                                                    onClick={() => onRemoveReferenceLine(line.id)}
                                                    aria-label="Hapus Setoran Bank"
                                                    className="size-9 sm:size-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                                                >
                                                    <Trash2 className="size-4" />
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
