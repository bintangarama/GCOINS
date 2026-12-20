import React, { useState, useEffect } from 'react';
import { Link, usePage } from '@inertiajs/react';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
    DataTable,
    DataTableHead,
    DataTableHeaderCell,
    DataTableBody,
    DataTableRow,
    DataTableCell,
    DataTableEmpty,
} from '@/components/shared/DataTable';
import { BriCategoryBalances, BriEntityBalance } from '@/types/bri';
import { PageProps } from '@/types/auth';
import { formatMoney } from '@/lib/money';
import { cn } from '@/lib/utils';
import {
    Building2,
    Layers,
    Search,
    ArrowUpRight,
    ArrowDownLeft,
    ChevronRight,
    X,
} from 'lucide-react';

interface BreakdownModalProps {
    categoryBalances: BriCategoryBalances;
    entities: BriEntityBalance[];
    trigger?: React.ReactNode;
    initialCategory?: string | null;
    storeId?: string | null;
}

export function BreakdownModal({
    categoryBalances,
    entities,
    trigger,
    initialCategory = null,
    storeId = null,
}: BreakdownModalProps) {
    const { auth } = usePage<PageProps>().props;
    const canCreatePosting = Boolean(auth.user && ['SAC', 'SS'].includes(auth.user.role));
    const storeParam = storeId ? `&store_id=${encodeURIComponent(storeId)}` : '';
    const [selectedCategory, setSelectedCategory] = useState<string>(initialCategory || 'ALL');
    const [searchQuery, setSearchQuery] = useState<string>('');

    useEffect(() => {
        if (initialCategory) {
            setSelectedCategory(initialCategory);
        }
    }, [initialCategory]);

    const categories = ['ALL', 'B2B', 'EVENT', 'AKSEL', 'ANONYMOUS', 'CUSTOM'];

    const filteredEntities = entities.filter((item) => {
        const matchesCategory = selectedCategory === 'ALL' || item.category === selectedCategory;
        const matchesSearch =
            item.entity_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (item.custom_category_name && item.custom_category_name.toLowerCase().includes(searchQuery.toLowerCase()));
        return matchesCategory && matchesSearch;
    });

    const categoryTotal = selectedCategory === 'ALL'
        ? categoryBalances.TOTAL
        : (categoryBalances as any)[selectedCategory] || 0;

    return (
        <Dialog>
            <DialogTrigger asChild>
                {trigger || (
                    <Button variant="outline" size="sm" className="h-9 gap-2">
                        <Layers className="size-4" />
                        Rincian Alokasi
                    </Button>
                )}
            </DialogTrigger>
            <DialogContent className="sm:max-w-4xl lg:max-w-5xl w-[calc(100%-1.5rem)] max-h-[90vh] flex flex-col p-4 sm:p-6 gap-0 overflow-hidden">
                <DialogHeader className="pb-4 border-b shrink-0 pr-8">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <div className="size-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                                <Building2 className="size-5" />
                            </div>
                            <div>
                                <DialogTitle className="text-base sm:text-lg font-bold text-foreground">
                                    Rincian Alokasi Dana BRI
                                </DialogTitle>
                                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                                    Saldo berjalan per kategori dan rekanan / mitra kerja
                                </DialogDescription>
                            </div>
                        </div>
                        <div className="flex flex-col items-start sm:items-end justify-center px-3.5 py-2 rounded-lg bg-muted/60 border border-border/80 shrink-0">
                            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                {selectedCategory === 'ALL' ? 'Total Seluruh Alokasi' : `Total ${selectedCategory}`}
                            </span>
                            <span className="text-lg font-bold font-mono num text-foreground leading-tight">
                                {formatMoney(categoryTotal)}
                            </span>
                        </div>
                    </div>
                </DialogHeader>

                {/* Category tabs & Search filter */}
                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between py-4 shrink-0">
                    <div className="flex items-center gap-1 p-1 bg-muted/60 rounded-lg border border-border/60 overflow-x-auto">
                        {categories.map((cat) => {
                            const count = cat === 'ALL' ? entities.length : entities.filter((e) => e.category === cat).length;
                            const isSelected = selectedCategory === cat;
                            return (
                                <button
                                    key={cat}
                                    type="button"
                                    onClick={() => setSelectedCategory(cat)}
                                    className={cn(
                                        'px-3 py-1.5 rounded-md text-xs font-medium transition-all inline-flex items-center gap-1.5 whitespace-nowrap',
                                        isSelected
                                            ? 'bg-background text-foreground shadow-xs font-semibold'
                                            : 'text-muted-foreground hover:text-foreground hover:bg-background/40'
                                    )}
                                >
                                    <span>{cat}</span>
                                    <span
                                        className={cn(
                                            'text-[10px] font-mono px-1.5 py-0.2 rounded-full',
                                            isSelected
                                                ? 'bg-primary/10 text-primary font-bold'
                                                : 'bg-muted-foreground/15 text-muted-foreground'
                                        )}
                                    >
                                        {count}
                                    </span>
                                </button>
                            );
                        })}
                    </div>

                    <div className="relative w-full sm:w-64 shrink-0">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" />
                        <Input
                            placeholder="Cari entitas..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="pl-8 pr-7 h-8 text-xs"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5"
                                title="Hapus pencarian"
                            >
                                <X className="size-3" />
                            </button>
                        )}
                    </div>
                </div>

                {/* Entities Desktop Table (>= md) & Mobile Card List (< md) */}
                <div className="flex-1 overflow-y-auto min-h-0">
                    <div className="hidden md:block">
                        <DataTable>
                            <DataTableHead className="sticky top-0 z-10 bg-muted/95 backdrop-blur-xs border-b border-border">
                                <tr>
                                    <DataTableHeaderCell className="w-[26%]">Nama Entitas / Mitra</DataTableHeaderCell>
                                    <DataTableHeaderCell align="center" className="w-[10%]">Kategori</DataTableHeaderCell>
                                    <DataTableHeaderCell align="right" className="w-[14%]">Total Masuk</DataTableHeaderCell>
                                    <DataTableHeaderCell align="right" className="w-[14%]">Total Keluar</DataTableHeaderCell>
                                    <DataTableHeaderCell align="right" className="w-[14%]">Saldo Berjalan</DataTableHeaderCell>
                                    <DataTableHeaderCell align="center" className="w-[22%]">Aksi</DataTableHeaderCell>
                                </tr>
                            </DataTableHead>
                            <DataTableBody>
                                {filteredEntities.length === 0 ? (
                                    <DataTableEmpty
                                        colSpan={6}
                                        message="Tidak ada entitas yang ditemukan"
                                        description={
                                            searchQuery
                                                ? `Tidak ada hasil pencarian untuk "${searchQuery}" pada kategori ${selectedCategory}.`
                                                : `Belum ada data entitas untuk kategori ${selectedCategory}.`
                                        }
                                    />
                                ) : (
                                    filteredEntities.map((item) => (
                                        <DataTableRow key={`${item.entity_name}-${item.category}`}>
                                            <DataTableCell>
                                                <div>
                                                    <span className="font-semibold text-foreground text-xs block">
                                                        {item.entity_name}
                                                    </span>
                                                    {item.custom_category_name && (
                                                        <span className="text-xs text-muted-foreground block">
                                                            {item.custom_category_name}
                                                        </span>
                                                    )}
                                                    <span className="text-[11px] text-muted-foreground font-mono block">
                                                        {item.postings_count} mutasi tercatat
                                                    </span>
                                                </div>
                                            </DataTableCell>
                                            <DataTableCell align="center">
                                                <Badge variant="outline" className="text-xs">
                                                    {item.category}
                                                </Badge>
                                            </DataTableCell>
                                            <DataTableCell align="right" mono className="text-emerald-600 dark:text-emerald-400">
                                                <span className="inline-flex items-center gap-1 font-medium">
                                                    <ArrowDownLeft className="size-3" />
                                                    {formatMoney(item.inflow_total_cents)}
                                                </span>
                                            </DataTableCell>
                                            <DataTableCell align="right" mono className="text-amber-600 dark:text-amber-400">
                                                <span className="inline-flex items-center gap-1 font-medium">
                                                    <ArrowUpRight className="size-3" />
                                                    {formatMoney(item.outflow_total_cents)}
                                                </span>
                                            </DataTableCell>
                                            <DataTableCell align="right" mono>
                                                <div className="font-bold text-foreground">
                                                    {formatMoney(item.running_balance_cents)}
                                                </div>
                                                {item.pending_outflow_cents > 0 && (
                                                    <span className="text-[11px] text-amber-600 dark:text-amber-400 font-mono block">
                                                        Menunggu: {formatMoney(item.pending_outflow_cents)}
                                                    </span>
                                                )}
                                            </DataTableCell>
                                            <DataTableCell align="center">
                                                <div className="inline-flex items-center justify-center gap-1">
                                                    {canCreatePosting && (
                                                        <Button
                                                            asChild
                                                            variant="outline"
                                                            size="sm"
                                                            className="h-8 px-2 text-xs gap-1 border-emerald-500/30 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-500/10"
                                                        >
                                                            <Link href={`/bri-funds/create?type=INFLOW&entity=${encodeURIComponent(item.entity_name)}&category=${encodeURIComponent(item.category)}`}>
                                                                <ArrowDownLeft className="size-3" />
                                                                Masuk
                                                            </Link>
                                                        </Button>
                                                    )}
                                                    {canCreatePosting && item.running_balance_cents > 0 && (
                                                        <Button
                                                            asChild
                                                            variant="outline"
                                                            size="sm"
                                                            className="h-8 px-2 text-xs gap-1 border-amber-500/30 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10"
                                                        >
                                                            <Link href={`/bri-funds/create?type=OUTFLOW&entity=${encodeURIComponent(item.entity_name)}&category=${encodeURIComponent(item.category)}`}>
                                                                <ArrowUpRight className="size-3" />
                                                                Tarik
                                                            </Link>
                                                        </Button>
                                                    )}
                                                    <Button asChild variant="ghost" size="sm" className="h-8 px-2 text-xs gap-1 text-primary">
                                                        <Link href={`/bri-funds/entity/${encodeURIComponent(item.entity_name)}?category=${encodeURIComponent(item.category)}${storeParam}`}>
                                                            Rincian
                                                            <ChevronRight className="size-3" />
                                                        </Link>
                                                    </Button>
                                                </div>
                                            </DataTableCell>
                                        </DataTableRow>
                                    ))
                                )}
                            </DataTableBody>
                        </DataTable>
                    </div>

                    {/* Mobile Cards (< md) */}
                    <div className="md:hidden flex flex-col gap-2.5">
                        {filteredEntities.length === 0 ? (
                            <div className="rounded-xl border border-border bg-card p-6 text-center text-xs text-muted-foreground">
                                Tidak ada entitas yang ditemukan.
                            </div>
                        ) : (
                            filteredEntities.map((item) => (
                                <div key={`${item.entity_name}-${item.category}`} className="rounded-xl border border-border bg-card p-3.5 flex flex-col gap-2">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="min-w-0">
                                            <p className="text-xs font-bold text-foreground truncate">{item.entity_name}</p>
                                            <p className="text-[11px] text-muted-foreground">{item.postings_count} mutasi tercatat</p>
                                        </div>
                                        <Badge variant="outline" className="text-xs shrink-0">{item.category}</Badge>
                                    </div>
                                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60">
                                        <div>
                                            <span className="text-[11px] text-muted-foreground block">Saldo Berjalan</span>
                                            <span className="num font-bold text-sm text-foreground">{formatMoney(item.running_balance_cents)}</span>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            {canCreatePosting && (
                                                <Button asChild variant="outline" size="sm" className="h-9 px-2.5 text-xs gap-1 border-emerald-500/30 text-emerald-700 dark:text-emerald-400">
                                                    <Link href={`/bri-funds/create?type=INFLOW&entity=${encodeURIComponent(item.entity_name)}&category=${encodeURIComponent(item.category)}`}>
                                                        <ArrowDownLeft className="size-3.5" />
                                                        Masuk
                                                    </Link>
                                                </Button>
                                            )}
                                            {canCreatePosting && item.running_balance_cents > 0 && (
                                                <Button asChild variant="outline" size="sm" className="h-9 px-2.5 text-xs gap-1 border-amber-500/30 text-amber-700 dark:text-amber-400">
                                                    <Link href={`/bri-funds/create?type=OUTFLOW&entity=${encodeURIComponent(item.entity_name)}&category=${encodeURIComponent(item.category)}`}>
                                                        <ArrowUpRight className="size-3.5" />
                                                        Tarik
                                                    </Link>
                                                </Button>
                                            )}
                                            <Button asChild variant="outline" size="sm" className="h-9 px-2.5 text-xs gap-1">
                                                <Link href={`/bri-funds/entity/${encodeURIComponent(item.entity_name)}?category=${encodeURIComponent(item.category)}${storeParam}`}>
                                                    Rincian
                                                    <ChevronRight className="size-3.5" />
                                                </Link>
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Footer summary */}
                <div className="pt-4 border-t mt-4 flex items-center justify-between shrink-0">
                    <div className="text-xs text-muted-foreground">
                        Menampilkan <span className="font-semibold text-foreground">{filteredEntities.length}</span> dari{' '}
                        <span className="font-semibold text-foreground">{entities.length}</span> entitas
                    </div>
                    <DialogClose asChild>
                        <Button variant="outline" size="sm" className="text-xs">
                            Tutup
                        </Button>
                    </DialogClose>
                </div>
            </DialogContent>
        </Dialog>
    );
}
