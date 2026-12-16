<?php

namespace App\Actions\Opname;

use App\Actions\Notification\SendNotificationAction;
use App\Models\AuditLog;
use App\Models\CashOpnameSession;
use App\Models\User;
use App\Services\Opname\OpnameReconcilerFactory;
use DomainException;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class SubmitSessionAction
{
    public function __construct(
        protected SendNotificationAction $notificationAction,
        protected OpnameReconcilerFactory $reconcilerFactory
    ) {}

    /**
     * Submit an opname session to the designated Cash Holder / PIC (SS) for Stage 2 confirmation.
     *
     * @throws DomainException
     * @throws AuthorizationException
     * @throws ValidationException
     */
    public function execute(
        CashOpnameSession $session,
        User $actor,
        ?string $ipAddress = null,
        ?string $cashHolderId = null
    ): CashOpnameSession {
        if (! Auth::check()) {
            Auth::setUser($actor);
        }

        // Rule 9: Valid state transition DRAFT -> SUBMITTED
        if ($session->status !== CashOpnameSession::STATUS_DRAFT) {
            throw new DomainException('Hanya sesi berstatus DRAFT yang dapat diajukan untuk verifikasi.');
        }

        // Role check: SAC only and same store
        if ($actor->role !== 'SAC' || $actor->store_id !== $session->store_id) {
            throw new AuthorizationException('Hanya petugas SAC yang dapat mengajukan sesi cash opname.');
        }

        $targetCashHolderId = $cashHolderId ?? $session->cash_holder_id;
        if (empty($targetCashHolderId)) {
            throw ValidationException::withMessages([
                'cash_holder_id' => 'Pemegang Kas (PIC — SS) wajib dipilih sebelum mengajukan sesi opname.',
            ]);
        }

        $cashHolder = User::where('id', $targetCashHolderId)
            ->where('store_id', $session->store_id)
            ->where('role', 'SS')
            ->where('is_active', true)
            ->first();

        if (! $cashHolder) {
            throw ValidationException::withMessages([
                'cash_holder_id' => 'Pemegang Kas (PIC) harus merupakan Supervisor (SS) aktif pada toko ini.',
            ]);
        }

        return DB::transaction(function () use ($session, $actor, $cashHolder, $ipAddress) {
            $reconciler = $this->reconcilerFactory->make($session->opname_type);
            $reconciler->assertReadyForSubmission($session);

            $oldValues = $session->toArray();

            $session->update([
                'status' => CashOpnameSession::STATUS_SUBMITTED,
                'cash_holder_id' => $cashHolder->id,
                'confirmed_pic_at' => null,
            ]);

            // Audit Log
            AuditLog::create([
                'store_id' => $session->store_id,
                'entity_name' => CashOpnameSession::class,
                'entity_id' => $session->id,
                'action' => 'SUBMIT_SESSION',
                'performed_by_id' => $actor->id,
                'old_values' => $oldValues,
                'new_values' => $session->fresh()->toArray(),
                'ip_address' => $ipAddress,
            ]);

            // Notify specifically the designated Cash Holder / PIC (SS)
            $this->notificationAction->toUser(
                $cashHolder,
                'OPNAME_SUBMITTED',
                'Konfirmasi Pemegang Kas (PIC) Cash Opname',
                "Sesi Cash Opname {$session->opname_number} telah diajukan oleh {$actor->name} dan menunggu konfirmasi Anda sebagai Pemegang Kas (PIC).",
                'CASH_OPNAME_SESSION',
                $session->id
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
