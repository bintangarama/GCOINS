import React from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { AlertTriangle, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';

export interface ConfirmDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    title: string;
    description: string;
    riskNote?: string;
    confirmText?: string;
    cancelText?: string;
    variant?: 'destructive' | 'default' | 'positive';
    isLoading?: boolean;
    onConfirm: () => void;
}

export function ConfirmDialog({
    open,
    onOpenChange,
    title,
    description,
    riskNote,
    confirmText = 'Konfirmasi',
    cancelText = 'Batal',
    variant = 'default',
    isLoading = false,
    onConfirm,
}: ConfirmDialogProps) {
    const isDestructive = variant === 'destructive';
    const isPositive = variant === 'positive';

    return (
        <Dialog open={open} onOpenChange={(nextOpen) => !isLoading && onOpenChange(nextOpen)}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-foreground">
                        {isDestructive ? (
                            <AlertCircle className="size-5 text-destructive shrink-0" />
                        ) : isPositive ? (
                            <CheckCircle2 className="size-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        ) : (
                            <AlertTriangle className="size-5 text-amber-500 shrink-0" />
                        )}
                        <span>{title}</span>
                    </DialogTitle>
                    <DialogDescription className="text-muted-foreground text-sm pt-1">
                        {description}
                    </DialogDescription>
                </DialogHeader>

                {riskNote && (
                    <div
                        className={
                            isDestructive
                                ? 'p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-xs leading-relaxed font-medium'
                                : 'p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 text-amber-900 dark:text-amber-200 text-xs leading-relaxed font-medium'
                        }
                    >
                        {riskNote}
                    </div>
                )}

                <DialogFooter className="pt-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={() => onOpenChange(false)}
                        disabled={isLoading}
                        className="h-10 sm:h-9 text-xs"
                    >
                        {cancelText}
                    </Button>
                    <Button
                        type="button"
                        variant={isDestructive ? 'destructive' : 'default'}
                        onClick={onConfirm}
                        disabled={isLoading}
                        className="h-10 sm:h-9 text-xs font-semibold gap-1.5"
                    >
                        {isLoading && <Loader2 className="size-3.5 animate-spin" />}
                        {isLoading ? 'Memproses...' : confirmText}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
