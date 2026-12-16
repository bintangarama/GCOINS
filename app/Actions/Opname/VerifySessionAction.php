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

class VerifySessionAction
{
    public function __construct(
        protected SendNotificationAction $notificationAction
    ) {}

    /**
     * SS witnesses physical cash count and verifies the session.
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

        // Rule 9: Valid state transition CONFIRMED_PIC -> VERIFIED_SS
        if ($session->status !== CashOpnameSession::STATUS_CONFIRMED_PIC) {
            throw new DomainException('Hanya sesi yang sudah dikonfirmasi Pemegang Kas (PIC) yang dapat disetujui oleh Supervisor (SS).');
        }

        // Role check: SS only and same store
        if ($actor->role !== 'SS' || $actor->store_id !== $session->store_id) {
            throw new AuthorizationException('Hanya Sales Superintendent (SS) yang dapat menyetujui sesi cash opname.');
        }

        // Strict Segregation of Duties: Approver SS must be a different person than Cash Holder / PIC (SS)
        if ($session->cash_holder_id !== null && $actor->id === $session->cash_holder_id) {
            throw new AuthorizationException('Pemegang Kas (PIC) tidak dapat menyetujui sesi opname miliknya sendiri. Persetujuan harus dilakukan oleh Supervisor (SS) lain.');
        }

        return DB::transaction(function () use ($session, $actor, $ipAddress) {
            $oldValues = $session->toArray();

            $session->update([
                'status' => CashOpnameSession::STATUS_VERIFIED_SS,
                'verified_by_ss_id' => $actor->id,
                'verified_ss_at' => now(),
            ]);

            // Audit Log
            AuditLog::create([
                'store_id' => $session->store_id,
                'entity_name' => CashOpnameSession::class,
                'entity_id' => $session->id,
                'action' => 'VERIFY_SESSION_SS',
                'performed_by_id' => $actor->id,
                'old_values' => $oldValues,
                'new_values' => $session->fresh()->toArray(),
                'ip_address' => $ipAddress,
            ]);

            // In-app notification to SM
            $this->notificationAction->toStoreRoles(
                $session->store_id,
                ['SM'],
                'OPNAME_VERIFIED_SS',
                'Persetujuan Supervisor (SS) Selesai',
                "Sesi Cash Opname {$session->opname_number} telah disetujui oleh {$actor->name} (SS) dan menunggu pengesahan akhir (Mengetahui) Store Manager.",
                'CASH_OPNAME_SESSION',
                $session->id
            );

            return $session->fresh([
                'itemCounts.itemDefinition',
                'subLedger.customAllocations',
                'createdBy',
                'cashHolder',
                'verifiedBySs',
            ]);
        });
    }
}
