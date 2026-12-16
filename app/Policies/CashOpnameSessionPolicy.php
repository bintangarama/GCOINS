<?php

namespace App\Policies;

use App\Models\CashOpnameSession;
use App\Models\User;

class CashOpnameSessionPolicy
{
    /**
     * Determine whether the user can view any opname sessions.
     * Roles: SAC, SS, SM, SYSTEM_ADMIN (docs/04-users-and-roles.md).
     */
    public function viewAny(User $user): bool
    {
        return in_array($user->role, ['SAC', 'SS', 'SM', 'SYSTEM_ADMIN'], true);
    }

    /**
     * Determine whether the user can view the specific session.
     * Roles: SAC, SS, SM (same store), SYSTEM_ADMIN (cross-store).
     */
    public function view(User $user, CashOpnameSession $session): bool
    {
        if ($user->role === 'SYSTEM_ADMIN') {
            return true;
        }

        return in_array($user->role, ['SAC', 'SS', 'SM'], true)
            && $user->store_id === $session->store_id;
    }

    /**
     * Determine whether the user can open/create an opname session.
     * Role: SAC only (FR-OPN-01, T-RBAC-01).
     */
    public function create(User $user): bool
    {
        return $user->role === 'SAC';
    }

    /**
     * Determine whether the user can update denomination counts.
     * Role: SAC only, during DRAFT (FR-OPN-02).
     */
    public function updateDenominations(User $user, CashOpnameSession $session): bool
    {
        if ($session->status !== CashOpnameSession::STATUS_DRAFT) {
            return false;
        }

        return $user->role === 'SAC' && $user->store_id === $session->store_id;
    }

    /**
     * Determine whether the user can update BRI sub-ledger.
     * Role: SAC only, during DRAFT (FR-OPN-03).
     */
    public function updateBriSubledger(User $user, CashOpnameSession $session): bool
    {
        if ($session->status !== CashOpnameSession::STATUS_DRAFT) {
            return false;
        }

        return $user->role === 'SAC' && $user->store_id === $session->store_id;
    }

    /**
     * Determine whether the user can assign/update the Cash Holder (PIC - SS).
     * Role: SAC only, during DRAFT.
     */
    public function updateCashHolder(User $user, CashOpnameSession $session): bool
    {
        if ($session->status !== CashOpnameSession::STATUS_DRAFT) {
            return false;
        }

        return $user->role === 'SAC' && $user->store_id === $session->store_id;
    }

    /**
     * Determine whether the user can submit the session to the designated PIC (SS).
     * Role: SAC only, during DRAFT (FR-OPN-05).
     */
    public function submit(User $user, CashOpnameSession $session): bool
    {
        if ($session->status !== CashOpnameSession::STATUS_DRAFT) {
            return false;
        }

        return $user->role === 'SAC' && $user->store_id === $session->store_id;
    }

    /**
     * Determine whether the designated Cash Holder / PIC (SS) can confirm the session (Stage 2).
     * Role: SS only, must be the designated cash_holder_id, when SUBMITTED.
     */
    public function confirmPic(User $user, CashOpnameSession $session): bool
    {
        if ($session->status !== CashOpnameSession::STATUS_SUBMITTED) {
            return false;
        }

        return $user->role === 'SS'
            && $user->store_id === $session->store_id
            && $session->cash_holder_id !== null
            && $user->id === $session->cash_holder_id;
    }

    /**
     * Determine whether the designated Cash Holder / PIC (SS) can reject the session back to DRAFT.
     * Legacy fallback: if cash_holder_id is null on an in-flight SUBMITTED session, any store SS may reject to DRAFT.
     */
    public function rejectPic(User $user, CashOpnameSession $session): bool
    {
        if ($session->status !== CashOpnameSession::STATUS_SUBMITTED) {
            return false;
        }

        return $user->role === 'SS'
            && $user->store_id === $session->store_id
            && ($session->cash_holder_id === null || $user->id === $session->cash_holder_id);
    }

    /**
     * Determine whether another SS (not the PIC) can approve the session (Stage 3).
     * Role: SS only, must differ from cash_holder_id, when CONFIRMED_PIC.
     */
    public function verify(User $user, CashOpnameSession $session): bool
    {
        if ($session->status !== CashOpnameSession::STATUS_CONFIRMED_PIC) {
            return false;
        }

        return $user->role === 'SS'
            && $user->store_id === $session->store_id
            && ($session->cash_holder_id === null || $user->id !== $session->cash_holder_id);
    }

    /**
     * Determine whether the user can sign-off (approve) the session.
     * Role: SM only, when VERIFIED_SS (FR-OPN-07, T-RBAC-03).
     */
    public function signOff(User $user, CashOpnameSession $session): bool
    {
        if ($session->status !== CashOpnameSession::STATUS_VERIFIED_SS) {
            return false;
        }

        return $user->role === 'SM' && $user->store_id === $session->store_id;
    }

    /**
     * Determine whether another SS (not the PIC) can reject the session back to DRAFT at Stage 3.
     */
    public function rejectSs(User $user, CashOpnameSession $session): bool
    {
        if ($session->status !== CashOpnameSession::STATUS_CONFIRMED_PIC) {
            return false;
        }

        return $user->role === 'SS'
            && $user->store_id === $session->store_id
            && ($session->cash_holder_id === null || $user->id !== $session->cash_holder_id);
    }

    /**
     * Determine whether SM can reject the session back to DRAFT.
     * Allowed on VERIFIED_SS (normal review) as well as SUBMITTED / CONFIRMED_PIC
     * (emergency escape hatch if designated PIC or SS is unavailable/deactivated).
     */
    public function rejectSm(User $user, CashOpnameSession $session): bool
    {
        if (! in_array($session->status, [
            CashOpnameSession::STATUS_SUBMITTED,
            CashOpnameSession::STATUS_CONFIRMED_PIC,
            CashOpnameSession::STATUS_VERIFIED_SS,
        ], true)) {
            return false;
        }

        return $user->role === 'SM' && $user->store_id === $session->store_id;
    }

    /**
     * Determine whether the user can download BACO Excel export (.xlsx).
     * Roles: SAC, SS, SM, SYSTEM_ADMIN (FR-RPT-01, docs/04-users-and-roles.md).
     */
    public function exportExcel(User $user, CashOpnameSession $session): bool
    {
        if ($user->role === 'SYSTEM_ADMIN') {
            return true;
        }

        return in_array($user->role, ['SAC', 'SS', 'SM'], true) && $user->store_id === $session->store_id;
    }

    /**
     * Determine whether the user can view print-friendly report (HTML).
     * Roles: SAC, SS, SM, SYSTEM_ADMIN (FR-RPT-02, docs/04-users-and-roles.md).
     */
    public function viewReport(User $user, CashOpnameSession $session): bool
    {
        if ($user->role === 'SYSTEM_ADMIN') {
            return true;
        }

        return in_array($user->role, ['SAC', 'SS', 'SM'], true) && $user->store_id === $session->store_id;
    }

    /**
     * Determine whether the user can upload signed BA scan.
     * Roles: SAC, SM, SYSTEM_ADMIN (FR-RPT-05).
     */
    public function uploadSignedBa(User $user, CashOpnameSession $session): bool
    {
        if ($user->role === 'SYSTEM_ADMIN') {
            return true;
        }

        return in_array($user->role, ['SAC', 'SM'], true) && $user->store_id === $session->store_id;
    }
}
