import React from 'react';
import { Link } from '@inertiajs/react';
import { ArrowLeft, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { resolveRememberedListUrl } from '@/lib/list-url-memory';

export interface PageHeaderProps {
    title: string;
    description?: string;
    eyebrow?: {
        icon?: LucideIcon;
        label: string;
    };
    icon?: LucideIcon;
    badge?: React.ReactNode;
    backHref?: string;
    backLabel?: string;
    children?: React.ReactNode;
    className?: string;
}

export function PageHeader({
    title,
    description,
    eyebrow,
    badge,
    backHref,
    backLabel,
    children,
    className,
}: PageHeaderProps) {
    const resolvedBackHref = backHref ? resolveRememberedListUrl(backHref) : undefined;

    return (
        <div
            className={cn(
                'flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-1 mb-5',
                className
            )}
        >
            <div className="min-w-0">
                {resolvedBackHref && (
                    <Link
                        href={resolvedBackHref}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors mb-2"
                    >
                        <ArrowLeft className="size-3.5 shrink-0" />
                        <span>{backLabel || 'Kembali'}</span>
                    </Link>
                )}
                {!resolvedBackHref && eyebrow && (
                    <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground mb-1">
                        {eyebrow.label}
                    </div>
                )}
                <div className="flex items-center gap-2.5 flex-wrap">
                    <h1 className="font-display text-xl sm:text-2xl font-bold tracking-[-0.02em] text-foreground leading-tight">
                        {title}
                    </h1>
                    {badge}
                </div>
                {description && (
                    <p className="text-sm text-muted-foreground mt-1">
                        {description}
                    </p>
                )}
            </div>

            {children && (
                <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
                    {children}
                </div>
            )}
        </div>
    );
}

export default PageHeader;
