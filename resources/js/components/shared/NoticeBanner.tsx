import React from 'react';
import { cn } from '@/lib/utils';

export type NoticeTone = 'neutral' | 'info' | 'warning' | 'success' | 'danger';

interface NoticeBannerProps {
    tone?: NoticeTone;
    icon?: React.ComponentType<{ className?: string }>;
    title?: React.ReactNode;
    children?: React.ReactNode;
    action?: React.ReactNode;
    className?: string;
}

const ACCENT_STYLES: Record<NoticeTone, { bar: string; icon: string }> = {
    neutral: {
        bar: 'bg-muted-foreground/35',
        icon: 'text-muted-foreground',
    },
    info: {
        bar: 'bg-primary',
        icon: 'text-primary',
    },
    warning: {
        bar: 'bg-amber-500',
        icon: 'text-amber-600 dark:text-amber-400',
    },
    success: {
        bar: 'bg-emerald-500',
        icon: 'text-emerald-600 dark:text-emerald-400',
    },
    danger: {
        bar: 'bg-destructive',
        icon: 'text-destructive',
    },
};

export function NoticeBanner({
    tone = 'neutral',
    icon: Icon,
    title,
    children,
    action,
    className,
}: NoticeBannerProps) {
    const styles = ACCENT_STYLES[tone];

    return (
        <div
            className={cn(
                'relative overflow-hidden rounded-xl border border-border bg-card pl-5 pr-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3',
                className
            )}
        >
            <span
                aria-hidden="true"
                className={cn('absolute inset-y-0 left-0 w-[3px]', styles.bar)}
            />
            <div className="flex items-start gap-3 min-w-0">
                {Icon && (
                    <Icon
                        className={cn('size-4 shrink-0 mt-0.5', styles.icon)}
                        aria-hidden="true"
                    />
                )}
                <div className="min-w-0 text-xs leading-relaxed">
                    {title && (
                        <div className="text-sm font-bold text-foreground leading-snug">
                            {title}
                        </div>
                    )}
                    {children && (
                        <div className={cn('text-muted-foreground', title && 'mt-0.5')}>
                            {children}
                        </div>
                    )}
                </div>
            </div>
            {action && (
                <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
                    {action}
                </div>
            )}
        </div>
    );
}
