<?php

namespace App\Actions\Opname;

use App\Actions\Notification\SendNotificationAction;
use App\Models\AuditLog;
use App\Models\CashOpnameSession;
use App\Models\User;
use DomainException;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class ConfirmPicSessionAction
{
    public function __construct(
        protected SendNotificationAction $notificationAction
    ) {}

    /**
     * Designated Cash Holder / PIC (SS) confirms the submitted opname session (Stage 2).
     *
     * @throws DomainException
     * @throws AuthorizationException
     */
    public function execute(
        CashOpnameSession $session,
        User $actor,
        ?string $ipAddress = null
    ): CashOpnameSession {
        if (! Auth::check()) {
            Auth::setUser($actor);
        }

        // Rule 9: Valid state transition SUBMITTED -> CONFIRMED_PIC
        if ($session->status !== CashOpnameSession::STATUS_SUBMITTED) {
            throw new DomainException('Hanya sesi berstatus Menunggu Konfirmasi PIC yang dapat dikonfirmasi.');
        }

        // Role & Identity check: must be the designated active SS Cash Holder in the same store
        if (
            $actor->role !== 'SS'
            || $actor->store_id !== $session->store_id
            || ! $session->cash_holder_id
            || $actor->id !== $session->cash_holder_id
        ) {
            throw new AuthorizationException('Hanya Pemegang Kas (PIC — SS) yang ditunjuk pada sesi ini yang berwenang melakukan konfirmasi.');
        }

        return DB::transaction(function () use ($session, $actor, $ipAddress) {
            $oldValues = $session->toArray();

            $session->update([
                'status' => CashOpnameSession::STATUS_CONFIRMED_PIC,
                'confirmed_pic_at' => now(),
            ]);

            AuditLog::create([
                'store_id' => $session->store_id,
                'entity_name' => CashOpnameSession::class,
                'entity_id' => $session->id,
                'action' => 'CONFIRM_PIC_SESSION',
                'performed_by_id' => $actor->id,
                'old_values' => $oldValues,
                'new_values' => $session->fresh()->toArray(),
                'ip_address' => $ipAddress,
            ]);

            // Notify all OTHER active SS users in the store (excluding the PIC) for Stage 3 approval
            $this->notificationAction->toStoreRoles(
                $session->store_id,
                ['SS'],
                'OPNAME_CONFIRMED_PIC',
                'Menunggu Persetujuan Supervisor (SS)',
                "Sesi Cash Opname {$session->opname_number} telah dikonfirmasi oleh Pemegang Kas ({$actor->name}) dan menunggu persetujuan Supervisor (SS) lain.",
                'CASH_OPNAME_SESSION',
                $session->id,
                $actor->id
            );

            return $session->fresh([
                'itemCounts.itemDefinition',
                'subLedger.customAllocations',
                'createdBy',
                'cashHolder',
            ]);
        });
    }
}
