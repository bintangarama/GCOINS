import React from 'react';
import { cn } from '@/lib/utils';

export interface QuickFilterOption {
    value: string;
    label: string;
    count?: number;
}

interface QuickFilterTabsProps {
    options: QuickFilterOption[];
    value: string;
    onChange: (value: string) => void;
    className?: string;
}

export function QuickFilterTabs({ options, value, onChange, className }: QuickFilterTabsProps) {
    return (
        <div
            role="tablist"
            className={cn(
                'flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden',
                className
            )}
        >
            {options.map((opt) => {
                const isActive = opt.value === value;
                return (
                    <button
                        key={opt.value}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => onChange(opt.value)}
                        className={cn(
                            'inline-flex items-center gap-1.5 h-9 sm:h-8 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap border transition-colors cursor-pointer shrink-0',
                            isActive
                                ? 'bg-primary text-primary-foreground border-primary'
                                : 'bg-muted/70 text-muted-foreground border-transparent hover:bg-muted hover:text-foreground'
                        )}
                    >
                        <span>{opt.label}</span>
                        {typeof opt.count === 'number' && (
                            <span
                                className={cn(
                                    'px-1.5 py-0.5 rounded-full text-[11px] leading-none font-mono',
                                    isActive
                                        ? 'bg-primary-foreground/20 text-primary-foreground'
                                        : 'bg-background/80 text-muted-foreground'
                                )}
                            >
                                {opt.count}
                            </span>
                        )}
                    </button>
                );
            })}
        </div>
    );
}
