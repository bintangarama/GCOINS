import React from 'react';
import {
    CheckCircle2,
    Clock,
    FileEdit,
    Scale,
    TrendingDown,
    TrendingUp,
    XCircle,
    Shield,
    UserCheck,
    Coins,
    type LucideIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export type StatusTone = 'neutral' | 'info' | 'warning' | 'orange' | 'progress' | 'success' | 'danger' | 'surplus';

export interface StatusMeta {
    label: string;
    tone: StatusTone;
    icon?: LucideIcon;
}

export const TONE_STYLES: Record<StatusTone, string> = {
    neutral: 'bg-muted text-muted-foreground border-transparent',
    info: 'bg-blue-500/10 text-blue-700 border-transparent dark:bg-blue-500/15 dark:text-blue-300',
    warning: 'bg-amber-500/12 text-amber-800 border-transparent dark:bg-amber-500/15 dark:text-amber-300',
    orange: 'bg-orange-500/12 text-orange-800 border-transparent dark:bg-orange-500/15 dark:text-orange-300',
    progress: 'bg-primary/10 text-primary border-transparent dark:bg-primary/15 dark:text-indigo-300',
    success: 'bg-emerald-500/12 text-emerald-700 border-transparent dark:bg-emerald-500/15 dark:text-emerald-300',
    danger: 'bg-red-500/10 text-red-700 border-transparent dark:bg-red-500/15 dark:text-red-300',
    surplus: 'bg-sky-500/12 text-sky-700 border-transparent dark:bg-sky-500/15 dark:text-sky-300',
};

const DOT_STYLES: Record<StatusTone, string> = {
    neutral: 'bg-muted-foreground/60',
    info: 'bg-blue-500',
    warning: 'bg-amber-500',
    orange: 'bg-orange-500',
    progress: 'bg-primary',
    success: 'bg-emerald-500',
    danger: 'bg-red-500',
    surplus: 'bg-sky-500',
};

export const STATUS_META: Record<string, StatusMeta> = {
    NOT_STARTED: { label: 'Belum Dibuka', tone: 'neutral' },
    DRAFT: { label: 'Draft', tone: 'neutral', icon: FileEdit },
    SUBMITTED: { label: 'Menunggu Persetujuan', tone: 'info', icon: Clock },
    OPNAME_SUBMITTED: { label: 'Menunggu Konfirmasi PIC', tone: 'info', icon: Clock },
    CONFIRMED_PIC: { label: 'Menunggu Persetujuan SS', tone: 'warning', icon: UserCheck },
    PENDING_SS: { label: 'Menunggu Persetujuan', tone: 'warning', icon: Clock },
    VERIFIED_SS: { label: 'Menunggu Mengetahui SM', tone: 'progress', icon: UserCheck },
    APPROVED: { label: 'Disetujui Final', tone: 'success', icon: CheckCircle2 },
    APPROVED_SS: { label: 'Siap Dicairkan', tone: 'warning', icon: CheckCircle2 },
    DISBURSED: { label: 'Sudah Dicairkan', tone: 'progress', icon: Coins },
    SETTLED: { label: 'Selesai Direkap', tone: 'success', icon: CheckCircle2 },
    SETTLEMENT_SUBMITTED: { label: 'Menunggu Cair Pusat', tone: 'warning', icon: Clock },
    SETTLEMENT_SETTLED: { label: 'Dana Cair & Selesai', tone: 'success', icon: CheckCircle2 },
    REJECTED: { label: 'Ditolak', tone: 'danger', icon: XCircle },
    REJECTED_REFUND_PENDING: { label: 'Batal · Wajib Pengembalian', tone: 'orange', icon: XCircle },
    REFUNDED: { label: 'Dana Dikembalikan', tone: 'neutral', icon: CheckCircle2 },
    BALANCED: { label: 'Sesuai', tone: 'success', icon: Scale },
    SURPLUS: { label: 'Selisih Lebih', tone: 'surplus', icon: TrendingUp },
    SHORTAGE: { label: 'Selisih Kurang', tone: 'danger', icon: TrendingDown },
    ACTIVE: { label: 'Aktif', tone: 'success' },
    INACTIVE: { label: 'Nonaktif', tone: 'neutral' },

    // Role tags
    SYSTEM_ADMIN: { label: 'Admin Sistem', tone: 'danger', icon: Shield },
    SM: { label: 'Store Manager (SM)', tone: 'warning', icon: Shield },
    SAC: { label: 'Kasir Utama (SAC)', tone: 'info', icon: UserCheck },
    SS: { label: 'Supervisor (SS)', tone: 'progress', icon: UserCheck },
    SOA: { label: 'Staf Operasional (SOA)', tone: 'neutral', icon: UserCheck },
    ME: { label: 'Teknisi (ME)', tone: 'neutral', icon: UserCheck },
    CS: { label: 'Cleaning Service (CS)', tone: 'neutral', icon: UserCheck },
    BM: { label: 'Building Maint. (BM)', tone: 'neutral', icon: UserCheck },
};

export const OPNAME_TYPE_LABELS: Record<string, string> = {
    KAS_KECIL: 'Kas Kecil',
    KAS_BESAR: 'Kas Besar',
    ACTIVE_SELLING: 'Active Selling',
    MATERAI: 'Stok Materai',
    GIFT_VOUCHER: 'Gift Voucher',
};

export const BRI_CATEGORY_LABELS: Record<string, string> = {
    B2B: 'B2B / Instansi',
    EVENT: 'Event & Pameran',
    AKSEL: 'Aksel',
    ANONYMOUS: 'Dana Tanpa Identitas',
    CUSTOM: 'Kategori Khusus',
};

export function getRoleLabel(role?: string | null): string {
    if (!role) return '-';
    return STATUS_META[role]?.label ?? role;
}

export function getOpnameTypeLabel(type?: string | null): string {
    if (!type) return '-';
    return OPNAME_TYPE_LABELS[type] ?? type.replaceAll('_', ' ');
}

export function getBriCategoryLabel(category?: string | null, customName?: string | null): string {
    if (!category) return '-';
    if (category === 'CUSTOM' && customName) {
        return `Khusus · ${customName}`;
    }
    return BRI_CATEGORY_LABELS[category] ?? category;
}

export function getSettlementStatusKey(status?: string | null): StatusType {
    return status === 'SUBMITTED' ? 'SETTLEMENT_SUBMITTED' : 'SETTLEMENT_SETTLED';
}

export function getOpnameStatusKey(status?: string | null): StatusType {
    if (status === 'SUBMITTED') return 'OPNAME_SUBMITTED';
    return status ?? 'NOT_STARTED';
}

export function getCategoryLabel(
    code?: string | null,
    categories?: Array<string | { code: string; name: string }>
): string {
    if (!code) return '-';
    if (categories) {
        const match = categories.find((c) => typeof c !== 'string' && c.code === code);
        if (match && typeof match !== 'string') {
            return match.name;
        }
    }
    return code.replaceAll('_', ' ');
}

export function getVarianceMeta(cents: number): StatusMeta {
    if (cents === 0) return STATUS_META.BALANCED;
    if (cents > 0) return STATUS_META.SURPLUS;
    return STATUS_META.SHORTAGE;
}

export type StatusType = keyof typeof STATUS_META | string;

export interface StatusBadgeProps {
    status: StatusType;
    className?: string;
    showIcon?: boolean;
}

export function StatusBadge({ status, className = '', showIcon = true }: StatusBadgeProps) {
    const meta = STATUS_META[status] ?? {
        label: String(status).replaceAll('_', ' '),
        tone: 'neutral' as StatusTone,
    };

    return (
        <Badge
            variant="outline"
            className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[11px] font-medium rounded-full border transition-colors',
                TONE_STYLES[meta.tone],
                className
            )}
        >
            {showIcon && (
                <span
                    className={cn('size-1.5 rounded-full shrink-0', DOT_STYLES[meta.tone])}
                    aria-hidden="true"
                />
            )}
            <span>{meta.label}</span>
        </Badge>
    );
}
