export type Role = 'SYSTEM_ADMIN' | 'SM' | 'SAC' | 'SS' | 'SOA' | 'ME' | 'CS' | 'BM';

export const REQUESTER_ROLES: Role[] = ['SOA', 'ME', 'CS', 'BM'];

export function isRequesterRole(role?: string | null): boolean {
    return Boolean(role && REQUESTER_ROLES.includes(role as Role));
}

export type Store = {
    id: string;
    code: string;
    name: string;
    city?: string | null;
    address?: string | null;
    is_active: boolean;
    users_count?: number;
    created_at?: string;
    updated_at?: string;
};

export type User = {
    id: string;
    store_id: string | null;
    nik: string;
    name: string;
    role: Role;
    phone_number: string | null;
    is_active: boolean;
    must_change_pin?: boolean;
    store?: Store | null;
    created_at?: string;
    updated_at?: string;
    [key: string]: unknown;
};

export type Auth = {
    user: User | null;
};

export type Flash = {
    success?: string | null;
    error?: string | null;
};

import { NotificationState } from './notification';

export type NavBadges = {
    pending_vouchers: number;
    ready_disburse_vouchers: number;
    refund_pending_vouchers: number;
    unsettled_vouchers: number;
    pending_reimbursement_settlements: number;
    actionable_opnames: number;
    pending_bri_outflows: number;
};

export type PageProps<T extends Record<string, unknown> = Record<string, unknown>> = T & {
    auth: Auth;
    flash: Flash;
    name: string;
    notifications?: NotificationState | null;
    navBadges?: NavBadges | null;
    sidebarOpen: boolean;
};
