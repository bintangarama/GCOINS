import React, { useState } from 'react';
import { Search, SlidersHorizontal, X, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';

interface ResponsiveFilterBarProps {
    searchValue: string;
    onSearchChange: (value: string) => void;
    onSearchSubmit: () => void;
    searchPlaceholder?: string;
    activeFilterCount: number;
    hasAnyFilter?: boolean;
    onApply: () => void;
    onReset: () => void;
    totalLabel?: React.ReactNode;
    sheetTitle?: string;
    mobileFilters: React.ReactNode;
    desktopFilters: React.ReactNode;
}

export function ResponsiveFilterBar({
    searchValue,
    onSearchChange,
    onSearchSubmit,
    searchPlaceholder = 'Cari...',
    activeFilterCount,
    hasAnyFilter,
    onApply,
    onReset,
    totalLabel,
    sheetTitle = 'Filter',
    mobileFilters,
    desktopFilters,
}: ResponsiveFilterBarProps) {
    const [sheetOpen, setSheetOpen] = useState(false);

    const showReset = hasAnyFilter ?? (activeFilterCount > 0 || searchValue.trim().length > 0);

    const handleApplyFromSheet = () => {
        setSheetOpen(false);
        onApply();
    };

    const handleResetFromSheet = () => {
        setSheetOpen(false);
        onReset();
    };

    return (
        <>
            {/* Mobile Compact Bar (< md): 1-row Search + Filter Sheet trigger */}
            <div className="md:hidden flex flex-col gap-2">
                <div className="flex items-center gap-2">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            onSearchSubmit();
                        }}
                        className="relative flex-1 min-w-0"
                    >
                        <Search className="size-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
                        <Input
                            value={searchValue}
                            onChange={(e) => onSearchChange(e.target.value)}
                            placeholder={searchPlaceholder}
                            className="pl-9 pr-8 h-10 text-base rounded-xl bg-card"
                        />
                        {searchValue && (
                            <button
                                type="button"
                                onClick={() => onSearchChange('')}
                                aria-label="Hapus pencarian"
                                className="absolute right-2 top-1/2 -translate-y-1/2 size-6 inline-flex items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
                            >
                                <X className="size-3.5" />
                            </button>
                        )}
                    </form>

                    <Button
                        type="button"
                        variant={activeFilterCount > 0 ? 'default' : 'outline'}
                        onClick={() => setSheetOpen(true)}
                        className="h-10 px-3.5 rounded-xl gap-1.5 shrink-0 font-semibold"
                    >
                        <SlidersHorizontal className="size-4" />
                        <span className="text-xs">Filter</span>
                        {activeFilterCount > 0 && (
                            <span className="min-w-5 h-5 px-1 rounded-full bg-white/20 text-primary-foreground text-[11px] font-bold font-mono inline-flex items-center justify-center">
                                {activeFilterCount}
                            </span>
                        )}
                    </Button>
                </div>

                {(totalLabel || showReset) && (
                    <div className="flex items-center justify-between gap-2 px-0.5 text-xs text-muted-foreground">
                        <div>{totalLabel}</div>
                        {showReset && (
                            <button
                                type="button"
                                onClick={onReset}
                                className="inline-flex items-center gap-1 text-primary font-medium hover:underline cursor-pointer"
                            >
                                <RotateCcw className="size-3" />
                                Reset
                            </button>
                        )}
                    </div>
                )}

                <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
                    <SheetContent
                        side="bottom"
                        className="md:hidden rounded-t-2xl max-h-[85vh] p-0 gap-0 overflow-hidden bg-card text-foreground border-t border-border"
                    >
                        <div className="w-10 h-1 rounded-full bg-muted-foreground/30 mx-auto mt-2.5 shrink-0" />
                        <SheetHeader className="px-5 pt-3 pb-3 border-b border-border text-left">
                            <SheetTitle className="text-base font-bold">{sheetTitle}</SheetTitle>
                        </SheetHeader>
                        <div className="overflow-y-auto px-5 py-4 space-y-4">
                            {mobileFilters}
                        </div>
                        <div className="grid grid-cols-2 gap-2.5 px-5 py-3.5 border-t border-border bg-card safe-pb shrink-0">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={handleResetFromSheet}
                                className="h-10 font-semibold"
                            >
                                Reset
                            </Button>
                            <Button
                                type="button"
                                onClick={handleApplyFromSheet}
                                className="h-10 font-semibold"
                            >
                                Terapkan
                            </Button>
                        </div>
                    </SheetContent>
                </Sheet>
            </div>

            {/* Desktop Inline Filter Card (>= md) */}
            <Card className="hidden md:block">
                <CardContent className="p-4 flex flex-col gap-3">
                    {desktopFilters}
                </CardContent>
            </Card>
        </>
    );
}
