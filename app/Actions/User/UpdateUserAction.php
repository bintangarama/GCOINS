<?php

namespace App\Actions\User;

use App\Models\AuditLog;
use App\Models\CashOpnameSession;
use App\Models\Notification;
use App\Models\PettyCashVoucher;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

class UpdateUserAction
{
    /**
     * Update an existing user with multi-store transfer safeguards.
     *
     * @param  array{
     *     name: string,
     *     role: string,
     *     phone_number?: ?string,
     *     store_id?: ?string
     * }  $validated
     * @return array{user: User, pending_old_store_vouchers_count: int}
     *
     * @throws ValidationException
     */
    public function execute(
        User $user,
        array $validated,
        User $actor,
        ?string $ipAddress = null
    ): array {
        if ($actor->role === 'SYSTEM_ADMIN' && $validated['role'] === 'SYSTEM_ADMIN') {
            $validated['store_id'] = null;
        }

        $oldStoreId = $user->store_id;
        $newStoreId = array_key_exists('store_id', $validated) ? $validated['store_id'] : $oldStoreId;
        $storeChanged = $newStoreId !== $oldStoreId;
        $leavingSsRole = $user->role === 'SS' && $validated['role'] !== 'SS';

        // Anti-Deadlock Guard: Prevent transferring or demoting an SS who is active PIC on a SUBMITTED opname
        if (($storeChanged || $leavingSsRole) && $oldStoreId !== null) {
            $blockingSession = CashOpnameSession::withoutGlobalScopes()
                ->where('store_id', $oldStoreId)
                ->where('cash_holder_id', $user->id)
                ->where('status', CashOpnameSession::STATUS_SUBMITTED)
                ->first();

            if ($blockingSession) {
                $errorField = $storeChanged ? 'store_id' : 'role';

                throw ValidationException::withMessages([
                    $errorField => "Pengguna masih ditetapkan sebagai Pemegang Kas (PIC) pada sesi opname {$blockingSession->opname_number} yang menunggu konfirmasi. Selesaikan konfirmasi atau minta SM menolak sesi tersebut terlebih dahulu.",
                ]);
            }
        }

        return DB::transaction(function () use ($user, $validated, $actor, $oldStoreId, $storeChanged, $leavingSsRole, $ipAddress) {
            $oldValues = $user->only(['name', 'role', 'phone_number', 'store_id']);

            $user->update($validated);
            $user->syncRoles([$validated['role']]);

            // Clear stale cash_holder_id on DRAFT opname sessions in the old store
            if (($storeChanged || $leavingSsRole) && $oldStoreId !== null) {
                CashOpnameSession::withoutGlobalScopes()
                    ->where('store_id', $oldStoreId)
                    ->where('cash_holder_id', $user->id)
                    ->where('status', CashOpnameSession::STATUS_DRAFT)
                    ->update(['cash_holder_id' => null]);
            }

            $pendingOldStoreVouchersCount = 0;

            if ($storeChanged) {
                // Force re-login on store transfer
                $user->forceFill(['remember_token' => null])->save();
                if (Schema::hasTable('sessions')) {
                    DB::table('sessions')->where('user_id', $user->id)->delete();
                }

                // Mark old-store unread notifications as read so stale store links never linger
                if ($oldStoreId !== null) {
                    Notification::withoutGlobalScopes()
                        ->where('user_id', $user->id)
                        ->where('store_id', $oldStoreId)
                        ->whereNull('read_at')
                        ->update(['read_at' => now()]);

                    $pendingOldStoreVouchersCount = PettyCashVoucher::withoutGlobalScopes()
                        ->where('store_id', $oldStoreId)
                        ->where('requester_id', $user->id)
                        ->whereIn('status', [
                            PettyCashVoucher::STATUS_DRAFT,
                            PettyCashVoucher::STATUS_SUBMITTED,
                            PettyCashVoucher::STATUS_APPROVED_SS,
                            PettyCashVoucher::STATUS_REJECTED_REFUND_PENDING,
                        ])
                        ->count();
                }
            }

            AuditLog::create([
                'store_id' => $user->store_id,
                'entity_name' => 'User',
                'entity_id' => $user->id,
                'action' => 'UPDATE_USER',
                'performed_by_id' => $actor->id,
                'old_values' => $oldValues,
                'new_values' => $user->only(['name', 'role', 'phone_number', 'store_id']),
                'ip_address' => $ipAddress,
            ]);

            return [
                'user' => $user->fresh(),
                'pending_old_store_vouchers_count' => $pendingOldStoreVouchersCount,
            ];
        });
    }
}
