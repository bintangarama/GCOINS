import React, { useState, useEffect } from 'react';
import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    LayoutDashboard,
    Receipt,
    Coins,
    Building2,
    Users,
    Settings,
    FileText,
    LogOut,
    ChevronDown,
    Shield,
    Layers,
    History,
    ArrowUpDown,
    KeyRound,
    ShieldCheck,
    Sun,
    Moon,
    Monitor,
    Tags,
    PanelLeftClose,
    PanelLeftOpen,
} from 'lucide-react';
import { NotificationDropdown } from './NotificationDropdown';
import { MobileBottomNav } from './MobileBottomNav';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Breadcrumbs } from '@/components/breadcrumbs';
import AppLogoIcon from '@/components/app-logo-icon';
import { getRoleLabel } from '@/components/shared/StatusBadge';
import { resolveDefaultBreadcrumbs } from '@/lib/breadcrumbs';
import { rememberListUrl, resolveRememberedListUrl } from '@/lib/list-url-memory';
import { useAppearance } from '@/hooks/use-appearance';
import { useFlashToast } from '@/hooks/use-flash-toast';
import { cn } from '@/lib/utils';
import { isRequesterRole, PageProps, REQUESTER_ROLES, Role } from '@/types/auth';
import type { BreadcrumbItem } from '@/types/navigation';

import { dashboard, logout } from '@/routes';
import usersRoutes from '@/routes/admin/users';

interface AppLayoutProps {
    title?: string;
    breadcrumbs?: BreadcrumbItem[];
    children: React.ReactNode;
}

export function AppLayout({ title, breadcrumbs, children }: AppLayoutProps) {
    useFlashToast();
    const { appearance, updateAppearance } = useAppearance();
    const { props, url } = usePage<PageProps>();
    const { auth, navBadges } = props;
    const user = auth.user;
    const [mobileOpen, setMobileOpen] = useState(false);
    const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
        if (typeof window !== 'undefined') {
            return localStorage.getItem('gcoins_sidebar_collapsed') === 'true';
        }
        return false;
    });

    const toggleSidebar = () => {
        setSidebarCollapsed((prev) => {
            const next = !prev;
            localStorage.setItem('gcoins_sidebar_collapsed', String(next));
            return next;
        });
    };

    // Keyboard shortcut Ctrl+B / Cmd+B to toggle sidebar
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
                e.preventDefault();
                toggleSidebar();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, []);

    // Remember active list page URL (including filters, sort, per_page, and page) in sessionStorage
    useEffect(() => {
        rememberListUrl(url);
    }, [url]);

    // Resolve breadcrumbs: prioritizes explicit prop (even if []), otherwise auto-resolves from URL & title
    const rawBreadcrumbs = breadcrumbs !== undefined ? breadcrumbs : resolveDefaultBreadcrumbs(url, title);
    const resolvedBreadcrumbs = rawBreadcrumbs.map((item) => ({
        ...item,
        href: typeof item.href === 'string' ? resolveRememberedListUrl(item.href) : item.href,
    }));

    const handleLogout = () => {
        router.post(logout.url());
    };

    const hasRole = (...roles: Role[]) => {
        if (!user) return false;
        return roles.includes(user.role);
    };

    const storeBadgeText = user?.store
        ? `[${user.store.code}] ${user.store.name}`
        : null;

    const cleanUrl = url.split('?')[0];

    const navSections = [
        {
            title: 'Menu Utama',
            items: [
                {
                    label: 'Dashboard',
                    href: dashboard.url(),
                    icon: LayoutDashboard,
                    active: cleanUrl === dashboard.url(),
                    show: true,
                    badge: null as string | null,
                    badgeTone: 'primary' as 'primary' | 'amber' | 'danger',
                },
            ],
        },
        {
            title: 'Bon Kas Kecil',
            items: [
                {
                    label: isRequesterRole(user?.role) ? 'Bon Saya' : 'Daftar Bon',
                    href: '/vouchers',
                    icon: Receipt,
                    active:
                        cleanUrl.startsWith('/vouchers') &&
                        !cleanUrl.startsWith('/vouchers/pending') &&
                        !cleanUrl.startsWith('/vouchers/settlement') &&
                        !cleanUrl.startsWith('/vouchers/settlements'),
                    show: hasRole(...REQUESTER_ROLES, 'SS', 'SAC', 'SM', 'SYSTEM_ADMIN'),
                    badge:
                        navBadges && navBadges.ready_disburse_vouchers > 0
                            ? `${navBadges.ready_disburse_vouchers} cair`
                            : navBadges && navBadges.refund_pending_vouchers > 0
                              ? String(navBadges.refund_pending_vouchers)
                              : null,
                    badgeTone:
                        navBadges && navBadges.ready_disburse_vouchers > 0
                            ? ('amber' as const)
                            : navBadges && navBadges.refund_pending_vouchers > 0
                              ? ('danger' as const)
                              : ('amber' as const),
                },
                {
                    label: 'Antrean Persetujuan',
                    href: '/vouchers/pending',
                    icon: Shield,
                    active: cleanUrl.startsWith('/vouchers/pending'),
                    show: hasRole('SS', 'SAC', 'SM'),
                    badge:
                        navBadges && navBadges.pending_vouchers > 0
                            ? String(navBadges.pending_vouchers)
                            : null,
                    badgeTone: 'primary' as const,
                },
                {
                    label: 'Penyelesaian Bon',
                    href: '/vouchers/settlement',
                    icon: Layers,
                    active: cleanUrl === '/vouchers/settlement',
                    show: hasRole('SAC'),
                    badge:
                        navBadges && navBadges.unsettled_vouchers > 0
                            ? String(navBadges.unsettled_vouchers)
                            : null,
                    badgeTone: 'primary' as const,
                },
                {
                    label: 'Riwayat Rekap',
                    href: '/vouchers/settlements',
                    icon: FileText,
                    active: cleanUrl.startsWith('/vouchers/settlements'),
                    show: hasRole('SAC', 'SM', 'SS', 'SYSTEM_ADMIN'),
                    badge:
                        navBadges && navBadges.pending_reimbursement_settlements > 0
                            ? String(navBadges.pending_reimbursement_settlements)
                            : null,
                    badgeTone: 'amber' as const,
                },
            ],
        },
        {
            title: 'Cash Opname',
            items: [
                {
                    label: 'Sesi Aktif',
                    href: '/opname/active',
                    icon: Coins,
                    active: cleanUrl.startsWith('/opname/active'),
                    show: hasRole('SAC', 'SS', 'SM'),
                    badge:
                        navBadges && navBadges.actionable_opnames > 0
                            ? String(navBadges.actionable_opnames)
                            : null,
                    badgeTone: 'amber' as const,
                },
                {
                    label: 'Riwayat Opname',
                    href: '/opname',
                    icon: FileText,
                    active:
                        cleanUrl === '/opname' ||
                        (cleanUrl.startsWith('/opname/') && !cleanUrl.startsWith('/opname/active')),
                    show: hasRole('SS', 'SAC', 'SM', 'SYSTEM_ADMIN'),
                    badge: null,
                    badgeTone: 'primary' as const,
                },
            ],
        },
        {
            title: 'Mutasi BRI',
            items: [
                {
                    label: 'Ringkasan Saldo',
                    href: '/bri-funds',
                    icon: Building2,
                    active:
                        cleanUrl === '/bri-funds' ||
                        cleanUrl === '/bri-funds/create' ||
                        cleanUrl.startsWith('/bri-funds/entity/'),
                    show: hasRole('SS', 'SAC', 'SM', 'SYSTEM_ADMIN'),
                    badge: null,
                    badgeTone: 'primary' as const,
                },
                {
                    label: 'Riwayat Mutasi',
                    href: '/bri-funds/postings',
                    icon: History,
                    active: cleanUrl.startsWith('/bri-funds/postings'),
                    show: hasRole('SS', 'SAC', 'SM', 'SYSTEM_ADMIN'),
                    badge: null,
                    badgeTone: 'primary' as const,
                },
                {
                    label: 'Antrean Persetujuan',
                    href: '/bri-funds/pending',
                    icon: Shield,
                    active: cleanUrl.startsWith('/bri-funds/pending'),
                    show: hasRole('SS', 'SM'),
                    badge:
                        navBadges && navBadges.pending_bri_outflows > 0
                            ? String(navBadges.pending_bri_outflows)
                            : null,
                    badgeTone: 'primary' as const,
                },
            ],
        },
        {
            title: 'Administrasi',
            items: [
                {
                    label: 'Kelola Pengguna',
                    href: usersRoutes.index.url(),
                    icon: Users,
                    active: cleanUrl.startsWith('/admin/users'),
                    show: hasRole('SAC', 'SM', 'SYSTEM_ADMIN'),
                    badge: null,
                    badgeTone: 'primary' as const,
                },
                {
                    label: 'Pengaturan Toko',
                    href: '/admin/store-settings',
                    icon: Settings,
                    active: cleanUrl.startsWith('/admin/store-settings'),
                    show: hasRole('SM', 'SYSTEM_ADMIN'),
                    badge: null,
                    badgeTone: 'primary' as const,
                },
                {
                    label: 'Kategori Kas Kecil',
                    href: '/admin/categories',
                    icon: Tags,
                    active: cleanUrl.startsWith('/admin/categories'),
                    show: hasRole('SAC', 'SM', 'SYSTEM_ADMIN'),
                    badge: null,
                    badgeTone: 'primary' as const,
                },
                {
                    label: 'Log Aktivitas',
                    href: '/admin/audit-logs',
                    icon: ShieldCheck,
                    active: cleanUrl.startsWith('/admin/audit-logs'),
                    show: hasRole('SAC', 'SM', 'SYSTEM_ADMIN'),
                    badge: null,
                    badgeTone: 'primary' as const,
                },
                {
                    label: 'Ekspor & Impor',
                    href: '/admin/import-export',
                    icon: ArrowUpDown,
                    active: cleanUrl.startsWith('/admin/import-export'),
                    show: hasRole('SAC', 'SM', 'SYSTEM_ADMIN'),
                    badge: null,
                    badgeTone: 'primary' as const,
                },
            ],
        },
    ];

    const renderNavContent = (isCollapsed: boolean = false) => (
        <div className="flex flex-col h-full bg-sidebar text-sidebar-foreground">
            {/* Brand Logo */}
            <div
                className={cn(
                    'flex items-center border-b border-sidebar-border transition-all duration-300 h-14',
                    isCollapsed ? 'justify-center px-2' : 'gap-3 px-4'
                )}
            >
                <div className="flex items-center justify-center size-9 rounded-lg bg-primary text-primary-foreground shrink-0">
                    <AppLogoIcon className="size-7" />
                </div>
                {!isCollapsed && (
                    <span className="font-display font-bold text-base leading-none tracking-[-0.02em] text-foreground truncate">
                        G-COINS
                    </span>
                )}
            </div>

            {/* Navigation links */}
            <nav
                className={cn(
                    'flex-1 overflow-y-auto py-4 flex flex-col gap-5 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden',
                    isCollapsed ? 'px-2' : 'px-3'
                )}
            >
                {navSections.map((section, idx) => {
                    const visibleItems = section.items.filter((item) => item.show);
                    if (visibleItems.length === 0) return null;

                    return (
                        <div key={idx} className="flex flex-col gap-1">
                            {!isCollapsed ? (
                                <p className="px-2.5 text-[11px] font-semibold text-muted-foreground/80 uppercase tracking-wider mb-1 truncate">
                                    {section.title}
                                </p>
                            ) : (
                                idx > 0 && <div className="my-1.5 border-t border-sidebar-border/80 mx-2" />
                            )}
                            {visibleItems.map((item, itemIdx) => {
                                const Icon = item.icon;
                                const linkElement = (
                                    <Link
                                        key={itemIdx}
                                        href={item.href}
                                        onClick={() => setMobileOpen(false)}
                                        className={cn(
                                            'relative flex items-center rounded-lg text-sm font-medium transition-colors',
                                            isCollapsed
                                                ? 'justify-center size-10 mx-auto'
                                                : 'justify-between gap-2 px-3 py-2.5',
                                            item.active
                                                ? 'bg-sidebar-accent text-sidebar-accent-foreground font-semibold'
                                                : 'text-sidebar-foreground/80 hover:bg-muted/70 hover:text-foreground'
                                        )}
                                    >
                                        {item.active && !isCollapsed && (
                                            <span
                                                aria-hidden="true"
                                                className="absolute right-0 top-2 bottom-2 w-0.5 rounded-full bg-primary"
                                            />
                                        )}
                                        <span className="flex items-center gap-2.5 min-w-0">
                                            <Icon className={cn('shrink-0', isCollapsed ? 'size-5' : 'size-4')} />
                                            {!isCollapsed && <span className="truncate">{item.label}</span>}
                                        </span>
                                        {!isCollapsed && item.badge && (
                                            <span
                                                className={cn(
                                                    'px-1.5 py-0.5 rounded-full text-[11px] leading-none font-bold font-mono shrink-0',
                                                    item.active
                                                        ? 'bg-primary/15 text-primary dark:bg-primary/25 dark:text-indigo-200'
                                                        : item.badgeTone === 'danger'
                                                          ? 'bg-red-50 text-red-700 dark:bg-red-500/20 dark:text-red-300'
                                                          : item.badgeTone === 'amber'
                                                            ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300'
                                                            : 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-indigo-300'
                                                )}
                                            >
                                                {item.badge}
                                            </span>
                                        )}
                                        {isCollapsed && item.badge && (
                                            <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-amber-500 ring-2 ring-sidebar" />
                                        )}
                                    </Link>
                                );

                                if (isCollapsed) {
                                    return (
                                        <Tooltip key={itemIdx}>
                                            <TooltipTrigger asChild>{linkElement}</TooltipTrigger>
                                            <TooltipContent
                                                side="right"
                                                sideOffset={10}
                                                className="bg-popover text-popover-foreground border border-border shadow-lg font-medium text-xs py-1.5 px-2.5"
                                            >
                                                <span>{item.label}</span>
                                                {item.badge && (
                                                    <span className="ml-1.5 font-mono text-amber-600 dark:text-amber-300">({item.badge})</span>
                                                )}
                                            </TooltipContent>
                                        </Tooltip>
                                    );
                                }

                                return linkElement;
                            })}
                        </div>
                    );
                })}
            </nav>
        </div>
    );

    const isMobileMenuActive =
        mobileOpen ||
        cleanUrl.startsWith('/admin') ||
        cleanUrl.startsWith('/vouchers/pending') ||
        cleanUrl.startsWith('/vouchers/settlement') ||
        cleanUrl.startsWith('/bri-funds/pending');

    return (
        <TooltipProvider delayDuration={100}>
            <div className="min-h-screen bg-background flex flex-col lg:flex-row text-foreground overflow-x-clip">
                {title && <Head title={title} />}

                {/* Desktop Fixed Sidebar */}
                <aside
                    className={cn(
                        'hidden lg:block shrink-0 border-r border-sidebar-border bg-sidebar transition-all duration-300 ease-in-out',
                        sidebarCollapsed ? 'w-16' : 'w-64'
                    )}
                >
                    <div
                        className={cn(
                            'fixed inset-y-0 transition-all duration-300 ease-in-out z-20',
                            sidebarCollapsed ? 'w-16' : 'w-64'
                        )}
                    >
                        {renderNavContent(sidebarCollapsed)}
                    </div>
                </aside>

                {/* Main Content Area */}
                <div className="flex-1 flex flex-col min-w-0">
                    {/* Topbar */}
                    <header className="sticky top-0 z-30 bg-card/85 backdrop-blur-md border-b border-border h-14 flex items-center justify-between px-3 sm:px-6 lg:px-8 transition-colors">
                        {/* Left: Mobile Brand (when no breadcrumb), Desktop Toggle & Breadcrumbs */}
                        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1 mr-2 sm:mr-4">
                            {/* Desktop Sidebar Toggle Button (single clean control, Ctrl+B) */}
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={toggleSidebar}
                                aria-label={sidebarCollapsed ? 'Perluas sidebar (Ctrl+B)' : 'Ciutkan sidebar (Ctrl+B)'}
                                className="hidden lg:flex size-9 text-muted-foreground hover:text-foreground hover:bg-muted/60 shrink-0"
                                title={sidebarCollapsed ? 'Perluas sidebar (Ctrl+B)' : 'Ciutkan sidebar (Ctrl+B)'}
                            >
                                {sidebarCollapsed ? (
                                    <PanelLeftOpen className="size-4" />
                                ) : (
                                    <PanelLeftClose className="size-4" />
                                )}
                            </Button>

                            <div className="hidden lg:block h-4 w-px bg-border shrink-0" />

                            {/* Topbar Breadcrumbs (or compact brand mark on mobile home) */}
                            {resolvedBreadcrumbs && resolvedBreadcrumbs.length > 0 ? (
                                <div className="min-w-0 overflow-hidden flex-1">
                                    <Breadcrumbs breadcrumbs={resolvedBreadcrumbs} />
                                </div>
                            ) : (
                                <Link href={dashboard.url()} className="flex lg:hidden items-center gap-2 min-w-0">
                                    <span className="flex items-center justify-center size-7 rounded-lg bg-primary text-primary-foreground shrink-0">
                                        <AppLogoIcon className="size-5" />
                                    </span>
                                    <span className="font-bold text-sm tracking-tight text-foreground truncate">
                                        G-COINS
                                    </span>
                                </Link>
                            )}
                        </div>

                        {/* Right: Notifications & User Profile */}
                        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                            <NotificationDropdown />

                            <DropdownMenu modal={false}>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" className="flex items-center gap-2 px-1.5 sm:px-2 h-10 sm:h-9 hover:bg-muted/60">
                                        <div className="size-8 rounded-full bg-primary/12 text-primary font-bold flex items-center justify-center text-xs border border-primary/20">
                                            {user?.name?.substring(0, 2).toUpperCase() || 'U'}
                                        </div>
                                        <div className="hidden sm:block text-left text-xs">
                                            <p className="font-semibold text-foreground leading-tight max-w-[140px] truncate">
                                                {user?.name}
                                            </p>
                                            <p className="text-[11px] text-muted-foreground leading-tight">
                                                {getRoleLabel(user?.role)}
                                            </p>
                                        </div>
                                        <ChevronDown className="size-4 text-muted-foreground hidden sm:block" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-60">
                                    {user && (
                                        <>
                                            <div className="px-2.5 py-2 sm:hidden">
                                                <p className="text-xs font-semibold text-foreground truncate">{user.name}</p>
                                                <p className="text-[11px] text-muted-foreground truncate">
                                                    {getRoleLabel(user.role)}
                                                </p>
                                                {storeBadgeText && (
                                                    <p className="text-[11px] text-primary font-medium truncate mt-0.5">
                                                        {storeBadgeText}
                                                    </p>
                                                )}
                                            </div>
                                            <DropdownMenuSeparator className="sm:hidden" />
                                        </>
                                    )}
                                    <DropdownMenuItem asChild>
                                        <Link href="/profile" className="flex items-center cursor-pointer">
                                            <KeyRound className="size-4 mr-2 text-muted-foreground" />
                                            <span>Profil & Ubah PIN</span>
                                        </Link>
                                    </DropdownMenuItem>
                                    {hasRole('SM', 'SYSTEM_ADMIN') && (
                                        <DropdownMenuItem asChild>
                                            <Link href="/admin/store-settings" className="flex items-center cursor-pointer">
                                                <Settings className="size-4 mr-2 text-muted-foreground" />
                                                <span>Pengaturan Toko</span>
                                            </Link>
                                        </DropdownMenuItem>
                                    )}
                                    <DropdownMenuSeparator />

                                    {/* Theme Appearance Switcher */}
                                    <div className="px-2 py-1.5">
                                        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-1.5">
                                            Tema Tampilan
                                        </p>
                                        <div className="grid grid-cols-3 gap-1 bg-muted/60 p-1 rounded-lg border border-border">
                                            <button
                                                type="button"
                                                onClick={() => updateAppearance('light')}
                                                className={cn(
                                                    'flex items-center justify-center gap-1 py-1.5 rounded text-xs font-semibold transition-all cursor-pointer',
                                                    appearance === 'light'
                                                        ? 'bg-card text-foreground border border-border font-bold'
                                                        : 'text-muted-foreground hover:text-foreground border border-transparent'
                                                )}
                                                title="Tema Terang"
                                            >
                                                <Sun className="size-3.5" />
                                                <span>Terang</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => updateAppearance('dark')}
                                                className={cn(
                                                    'flex items-center justify-center gap-1 py-1.5 rounded text-xs font-semibold transition-all cursor-pointer',
                                                    appearance === 'dark'
                                                        ? 'bg-card text-foreground border border-border font-bold'
                                                        : 'text-muted-foreground hover:text-foreground border border-transparent'
                                                )}
                                                title="Tema Gelap"
                                            >
                                                <Moon className="size-3.5" />
                                                <span>Gelap</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => updateAppearance('system')}
                                                className={cn(
                                                    'flex items-center justify-center gap-1 py-1.5 rounded text-xs font-semibold transition-all cursor-pointer',
                                                    appearance === 'system'
                                                        ? 'bg-card text-foreground border border-border font-bold'
                                                        : 'text-muted-foreground hover:text-foreground border border-transparent'
                                                )}
                                                title="Ikuti Pengaturan Sistem"
                                            >
                                                <Monitor className="size-3.5" />
                                                <span>Auto</span>
                                            </button>
                                        </div>
                                    </div>

                                    <DropdownMenuSeparator />
                                    <DropdownMenuItem
                                        onClick={handleLogout}
                                        className="text-destructive cursor-pointer focus:bg-destructive/10 focus:text-destructive"
                                    >
                                        <LogOut className="size-4 mr-2" />
                                        <span>Keluar</span>
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>
                    </header>

                    {/* Page Content (extra bottom space on mobile for MobileBottomNav) */}
                    <main className="flex-1 p-4 sm:p-6 pb-24 lg:pb-6">{children}</main>
                </div>

                {/* Role-aware Mobile Bottom Navigation Bar */}
                <MobileBottomNav
                    onOpenMenu={() => setMobileOpen(true)}
                    isMenuActive={isMobileMenuActive}
                />

                {/* Mobile Full Menu Bottom Sheet (opened from MobileBottomNav "Menu" tab) */}
                <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
                    <SheetContent
                        side="bottom"
                        className="lg:hidden rounded-t-2xl max-h-[82vh] p-0 gap-0 overflow-hidden bg-card text-foreground border-t border-border"
                    >
                        <div className="w-10 h-1 rounded-full bg-muted-foreground/30 mx-auto mt-2.5 shrink-0" />
                        <SheetHeader className="px-5 pt-3 pb-3 border-b border-border text-left">
                            <SheetTitle className="text-base font-bold text-foreground">
                                Semua Menu
                            </SheetTitle>
                            {storeBadgeText && (
                                <p className="text-xs text-muted-foreground truncate">
                                    {storeBadgeText}
                                </p>
                            )}
                        </SheetHeader>
                        <nav className="overflow-y-auto px-4 py-4 space-y-5 safe-pb">
                            {navSections.map((section, idx) => {
                                const visibleItems = section.items.filter((item) => item.show);
                                if (visibleItems.length === 0) return null;

                                return (
                                    <div key={idx} className="space-y-1.5">
                                        <p className="px-2 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                                            {section.title}
                                        </p>
                                        <div className="grid grid-cols-1 gap-1">
                                            {visibleItems.map((item, itemIdx) => {
                                                const Icon = item.icon;
                                                return (
                                                    <Link
                                                        key={itemIdx}
                                                        href={item.href}
                                                        onClick={() => setMobileOpen(false)}
                                                        className={cn(
                                                            'flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors min-h-[44px]',
                                                            item.active
                                                                ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-indigo-300 font-semibold'
                                                                : 'text-foreground hover:bg-muted'
                                                        )}
                                                    >
                                                        <span className="flex items-center gap-3 min-w-0">
                                                            <Icon className="size-4 shrink-0" />
                                                            <span className="truncate">{item.label}</span>
                                                        </span>
                                                        {item.badge && (
                                                            <span
                                                                className={cn(
                                                                    'px-2 py-0.5 rounded-full text-[11px] leading-none font-bold font-mono shrink-0',
                                                                    item.active
                                                                        ? 'bg-primary/15 text-primary dark:bg-primary/30 dark:text-indigo-200'
                                                                        : item.badgeTone === 'danger'
                                                                          ? 'bg-red-500/15 text-red-700 dark:text-red-300'
                                                                          : item.badgeTone === 'amber'
                                                                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                                                            : 'bg-primary/15 text-primary'
                                                                )}
                                                            >
                                                                {item.badge}
                                                            </span>
                                                        )}
                                                    </Link>
                                                );
                                            })}
                                        </div>
                                    </div>
                                );
                            })}
                        </nav>
                    </SheetContent>
                </Sheet>
            </div>
        </TooltipProvider>
    );
}

export default AppLayout;
