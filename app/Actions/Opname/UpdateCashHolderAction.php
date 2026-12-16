<?php

namespace App\Actions\Opname;

use App\Models\AuditLog;
use App\Models\CashOpnameSession;
use App\Models\User;
use DomainException;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class UpdateCashHolderAction
{
    /**
     * Assign or update the designated Cash Holder / PIC (SS) for a DRAFT opname session.
     *
     * @throws DomainException
     * @throws AuthorizationException
     * @throws ValidationException
     */
    public function execute(
        CashOpnameSession $session,
        string $cashHolderId,
        User $actor,
        ?string $ipAddress = null
    ): CashOpnameSession {
        if (! Auth::check()) {
            Auth::setUser($actor);
        }

        if ($session->status !== CashOpnameSession::STATUS_DRAFT) {
            throw new DomainException('Pemegang Kas (PIC) hanya dapat diubah saat sesi berstatus DRAFT.');
        }

        if ($actor->role !== 'SAC' || $actor->store_id !== $session->store_id) {
            throw new AuthorizationException('Hanya petugas SAC pada toko ini yang dapat menentukan Pemegang Kas (PIC).');
        }

        $cashHolder = User::where('id', $cashHolderId)
            ->where('store_id', $session->store_id)
            ->where('role', 'SS')
            ->where('is_active', true)
            ->first();

        if (! $cashHolder) {
            throw ValidationException::withMessages([
                'cash_holder_id' => 'Pemegang Kas (PIC) harus merupakan Supervisor (SS) aktif pada toko ini.',
            ]);
        }

        return DB::transaction(function () use ($session, $cashHolder, $actor, $ipAddress) {
            $oldValues = [
                'cash_holder_id' => $session->cash_holder_id,
            ];

            $session->update([
                'cash_holder_id' => $cashHolder->id,
                'confirmed_pic_at' => null,
            ]);

            AuditLog::create([
                'store_id' => $session->store_id,
                'entity_name' => CashOpnameSession::class,
                'entity_id' => $session->id,
                'action' => 'UPDATE_CASH_HOLDER',
                'performed_by_id' => $actor->id,
                'old_values' => $oldValues,
                'new_values' => [
                    'cash_holder_id' => $cashHolder->id,
                    'cash_holder_name' => $cashHolder->name,
                    'cash_holder_nik' => $cashHolder->nik,
                ],
                'ip_address' => $ipAddress,
            ]);

            return $session->fresh(['cashHolder']);
        });
    }
}
