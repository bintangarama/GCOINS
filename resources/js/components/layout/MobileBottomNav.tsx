import React from 'react';
import { Link, usePage } from '@inertiajs/react';
import {
    LayoutDashboard,
    Receipt,
    Coins,
    Building2,
    PlusCircle,
    KeyRound,
    FileText,
    LayoutGrid,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { isRequesterRole, PageProps, Role } from '@/types/auth';
import { dashboard } from '@/routes';

interface BottomNavItem {
    key: string;
    label: string;
    href?: string;
    onClick?: () => void;
    icon: React.ComponentType<{ className?: string }>;
    active: boolean;
    badge?: number;
}

interface MobileBottomNavProps {
    onOpenMenu: () => void;
    isMenuActive?: boolean;
}

export function MobileBottomNav({ onOpenMenu, isMenuActive = false }: MobileBottomNavProps) {
    const { props, url } = usePage<PageProps>();
    const user = props.auth.user;
    const navBadges = props.navBadges;

    if (!user) {
        return null;
    }

    const cleanUrl = url.split('?')[0];
    const role: Role = user.role;
    const refundPendingTotal = navBadges?.refund_pending_vouchers ?? 0;
    const pendingVoucherTotal =
        (navBadges?.pending_vouchers ?? 0) +
        (navBadges?.ready_disburse_vouchers ?? 0) +
        refundPendingTotal;
    const actionableOpnameTotal = navBadges?.actionable_opnames ?? 0;
    const pendingBriTotal = navBadges?.pending_bri_outflows ?? 0;
    const secondaryMenuBadgeTotal =
        (navBadges?.unsettled_vouchers ?? 0) + (navBadges?.pending_reimbursement_settlements ?? 0);

    let items: BottomNavItem[];

    if (isRequesterRole(role)) {
        items = [
            {
                key: 'home',
                label: 'Beranda',
                href: dashboard.url(),
                icon: LayoutDashboard,
                active: cleanUrl === dashboard.url(),
            },
            {
                key: 'vouchers',
                label: 'Bon Saya',
                href: '/vouchers',
                icon: Receipt,
                active: cleanUrl.startsWith('/vouchers') && !cleanUrl.startsWith('/vouchers/create'),
                badge: refundPendingTotal,
            },
            {
                key: 'create',
                label: 'Ajukan',
                href: '/vouchers/create',
                icon: PlusCircle,
                active: cleanUrl.startsWith('/vouchers/create'),
            },
            {
                key: 'profile',
                label: 'Profil',
                href: '/profile',
                icon: KeyRound,
                active: cleanUrl.startsWith('/profile'),
            },
        ];
    } else if (role === 'SYSTEM_ADMIN') {
        items = [
            {
                key: 'home',
                label: 'Beranda',
                href: dashboard.url(),
                icon: LayoutDashboard,
                active: !isMenuActive && cleanUrl === dashboard.url(),
            },
            {
                key: 'vouchers',
                label: 'Bon Kas',
                href: '/vouchers',
                icon: Receipt,
                active:
                    !isMenuActive &&
                    cleanUrl.startsWith('/vouchers') &&
                    !cleanUrl.startsWith('/vouchers/settlements'),
            },
            {
                key: 'opname',
                label: 'Opname',
                href: '/opname',
                icon: Coins,
                active: !isMenuActive && cleanUrl.startsWith('/opname'),
            },
            {
                key: 'bri',
                label: 'BRI',
                href: '/bri-funds',
                icon: Building2,
                active: !isMenuActive && cleanUrl.startsWith('/bri-funds'),
            },
            {
                key: 'menu',
                label: 'Menu',
                onClick: onOpenMenu,
                icon: LayoutGrid,
                active: isMenuActive,
            },
        ];
    } else {
        items = [
            {
                key: 'home',
                label: 'Beranda',
                href: dashboard.url(),
                icon: LayoutDashboard,
                active: !isMenuActive && cleanUrl === dashboard.url(),
            },
            {
                key: 'vouchers',
                label: 'Bon Kas',
                href: '/vouchers',
                icon: Receipt,
                active:
                    !isMenuActive &&
                    cleanUrl.startsWith('/vouchers') &&
                    !cleanUrl.startsWith('/vouchers/pending') &&
                    !cleanUrl.startsWith('/vouchers/settlement'),
                badge: pendingVoucherTotal,
            },
            {
                key: 'opname',
                label: 'Opname',
                href: '/opname/active',
                icon: Coins,
                active: !isMenuActive && cleanUrl.startsWith('/opname'),
                badge: actionableOpnameTotal,
            },
            {
                key: 'bri',
                label: 'BRI',
                href: '/bri-funds',
                icon: Building2,
                active:
                    !isMenuActive &&
                    cleanUrl.startsWith('/bri-funds') &&
                    !cleanUrl.startsWith('/bri-funds/pending'),
                badge: pendingBriTotal,
            },
            {
                key: 'menu',
                label: 'Menu',
                onClick: onOpenMenu,
                icon: LayoutGrid,
                active: isMenuActive,
                badge: secondaryMenuBadgeTotal,
            },
        ];
    }

    const gridColsClass = items.length === 5 ? 'grid-cols-5' : 'grid-cols-4';

    return (
        <nav
            aria-label="Navigasi cepat mobile"
            className="lg:hidden no-print fixed bottom-0 inset-x-0 z-30 w-full max-w-full overflow-hidden border-t border-border bg-card/90 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
        >
            <div className={cn('grid gap-0.5 max-w-lg mx-auto h-16 items-center px-1.5', gridColsClass)}>
                {items.map((item) => {
                    const Icon = item.icon;
                    const sharedClassName = cn(
                        'relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl text-[11px] font-semibold transition-colors min-h-[48px] min-w-0 cursor-pointer',
                        item.active
                            ? 'bg-primary/10 text-primary dark:bg-primary/20 dark:text-indigo-300'
                            : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
                    );

                    const content = (
                        <>
                            <div className="relative">
                                <Icon className="size-5 shrink-0" />
                                {item.badge !== undefined && item.badge > 0 && (
                                    <span className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 rounded-full bg-destructive text-destructive-foreground text-[10px] font-bold flex items-center justify-center ring-2 ring-card">
                                        {item.badge > 9 ? '9+' : item.badge}
                                    </span>
                                )}
                            </div>
                            <span className="truncate max-w-full leading-tight">{item.label}</span>
                        </>
                    );

                    if (item.onClick) {
                        return (
                            <button
                                key={item.key}
                                type="button"
                                onClick={item.onClick}
                                className={sharedClassName}
                                aria-label="Buka semua menu"
                            >
                                {content}
                            </button>
                        );
                    }

                    return (
                        <Link key={item.key} href={item.href || '/'} className={sharedClassName}>
                            {content}
                        </Link>
                    );
                })}
            </div>
        </nav>
    );
}
