import React, { useState } from 'react';
import { router } from '@inertiajs/react';
import { AlertCircle, CheckCircle2, Loader2, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatMoney } from '@/lib/money';

export interface ConfirmReimbursementTarget {
    id: string;
    settlement_number: string;
    total_amount_cents: number;
    voucher_count?: number;
}

interface ConfirmReimbursementDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    settlement: ConfirmReimbursementTarget | null;
}

export function ConfirmReimbursementDialog({
    open,
    onOpenChange,
    settlement,
}: ConfirmReimbursementDialogProps) {
    const todayIso = new Date().toISOString().slice(0, 10);
    const [reimbursedDate, setReimbursedDate] = useState(todayIso);
    const [notes, setNotes] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    if (!settlement) return null;

    const handleConfirm = () => {
        setErrorMsg('');
        setIsSubmitting(true);

        router.post(
            `/vouchers/settlements/${settlement.id}/confirm-reimbursement`,
            {
                reimbursed_date: reimbursedDate || todayIso,
                reimbursement_notes: notes.trim() || null,
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    onOpenChange(false);
                    setNotes('');
                    setReimbursedDate(todayIso);
                },
                onError: (errors) => {
                    setErrorMsg(
                        errors.reimbursed_date ||
                            errors.reimbursement_notes ||
                            'Gagal mengonfirmasi pencairan dana. Pastikan Anda login sebagai SAC.'
                    );
                },
                onFinish: () => setIsSubmitting(false),
            }
        );
    };

    return (
        <Dialog open={open} onOpenChange={(val) => !isSubmitting && onOpenChange(val)}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="size-5 shrink-0" />
                        <span>Konfirmasi Dana Cair dari Pusat</span>
                    </DialogTitle>
                    <DialogDescription className="text-muted-foreground text-xs pt-1">
                        Pastikan dana penggantian kas kecil dari kantor pusat sudah benar-benar masuk ke rekening BRI toko sebelum mengonfirmasi.
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-4 py-2">
                    {/* Summary Box */}
                    <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 space-y-2 text-xs">
                        <div className="flex justify-between items-center font-medium">
                            <span className="text-muted-foreground">No. Rekap:</span>
                            <span className="font-mono font-semibold text-foreground">
                                {settlement.settlement_number}
                            </span>
                        </div>
                        <div className="flex justify-between items-center font-medium">
                            <span className="text-muted-foreground">Nominal Penggantian:</span>
                            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                                {formatMoney(settlement.total_amount_cents)}
                            </span>
                        </div>
                        {typeof settlement.voucher_count === 'number' && (
                            <div className="flex justify-between items-center font-medium">
                                <span className="text-muted-foreground">Jumlah Bon:</span>
                                <span className="font-semibold text-foreground">
                                    {settlement.voucher_count} Transaksi
                                </span>
                            </div>
                        )}
                        <p className="text-[11px] text-muted-foreground leading-relaxed pt-1 border-t border-emerald-200/70 dark:border-emerald-800/50">
                            Setelah dikonfirmasi, seluruh bon dalam rekap ini akan berstatus <strong>Selesai Direkap</strong> dan otomatis keluar dari perhitungan bon gantung pada Cash Opname.
                        </p>
                    </div>

                    {/* Reimbursement Date */}
                    <div className="space-y-1.5">
                        <Label htmlFor="reimbursed-date" className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                            <Calendar className="size-3.5 text-muted-foreground" />
                            Tanggal Dana Masuk Rekening
                        </Label>
                        <Input
                            id="reimbursed-date"
                            type="date"
                            max={todayIso}
                            value={reimbursedDate}
                            onChange={(e) => {
                                setReimbursedDate(e.target.value);
                                if (errorMsg) setErrorMsg('');
                            }}
                            className="text-xs h-9"
                            disabled={isSubmitting}
                        />
                    </div>

                    {/* Optional Notes */}
                    <div className="space-y-1.5">
                        <Label htmlFor="reimbursement-notes" className="text-xs font-semibold text-foreground">
                            Catatan / Referensi Mutasi <span className="text-muted-foreground font-normal">(Opsional)</span>
                        </Label>
                        <Textarea
                            id="reimbursement-notes"
                            value={notes}
                            onChange={(e) => {
                                setNotes(e.target.value);
                                if (errorMsg) setErrorMsg('');
                            }}
                            placeholder="Contoh: Dana masuk BRI dari Finance Pusat sesuai mutasi koran..."
                            className="text-xs min-h-[70px]"
                            disabled={isSubmitting}
                        />
                        {errorMsg && (
                            <p className="text-[11px] text-destructive flex items-center gap-1 font-medium">
                                <AlertCircle className="size-3.5 shrink-0" />
                                {errorMsg}
                            </p>
                        )}
                    </div>
                </div>

                <DialogFooter className="gap-2 sm:gap-0">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={isSubmitting}
                        onClick={() => {
                            onOpenChange(false);
                            setErrorMsg('');
                        }}
                        className="text-xs"
                    >
                        Batal
                    </Button>
                    <Button
                        type="button"
                        size="sm"
                        disabled={isSubmitting}
                        onClick={handleConfirm}
                        className="text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                    >
                        {isSubmitting ? (
                            <>
                                <Loader2 className="size-3.5 animate-spin" />
                                Menyimpan...
                            </>
                        ) : (
                            <>
                                <CheckCircle2 className="size-3.5" />
                                Ya, Konfirmasi Dana Cair
                            </>
                        )}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
