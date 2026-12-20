<?php

namespace App\Actions\Store;

use App\Models\AuditLog;
use App\Models\CashOpnameSession;
use App\Models\StoreOpnameConfig;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class ToggleOpnameConfigAction
{
    /**
     * Toggle an opname type configuration's active status for a store.
     *
     * @throws AuthorizationException
     * @throws ValidationException
     */
    public function execute(
        StoreOpnameConfig $config,
        User $actor,
        ?string $ipAddress = null
    ): StoreOpnameConfig {
        if (! in_array($actor->role, ['SM', 'SYSTEM_ADMIN'], true)) {
            throw new AuthorizationException(__('Hanya SM atau SYSTEM_ADMIN yang dapat mengubah status tipe opname.'));
        }

        if ($actor->role === 'SM' && $actor->store_id !== $config->store_id) {
            throw new AuthorizationException(__('Anda hanya dapat mengubah pengaturan untuk toko tempat Anda bertugas.'));
        }

        $targetStatus = ! $config->is_active;

        if (! $targetStatus && $config->opname_type === CashOpnameSession::TYPE_KAS_KECIL) {
            throw ValidationException::withMessages([
                'opname_config' => 'Tipe opname Kas Kecil bersifat wajib aktif dan tidak dapat dinonaktifkan.',
            ]);
        }

        if (! $targetStatus) {
            $openSession = CashOpnameSession::withoutGlobalScopes()
                ->where('store_id', $config->store_id)
                ->where('opname_type', $config->opname_type)
                ->whereIn('status', [
                    CashOpnameSession::STATUS_DRAFT,
                    CashOpnameSession::STATUS_SUBMITTED,
                    CashOpnameSession::STATUS_CONFIRMED_PIC,
                    CashOpnameSession::STATUS_VERIFIED_SS,
                ])
                ->first();

            if ($openSession) {
                throw ValidationException::withMessages([
                    'opname_config' => "Tipe opname tidak dapat dinonaktifkan karena sesi {$openSession->opname_number} masih terbuka. Selesaikan atau tutup sesi tersebut terlebih dahulu.",
                ]);
            }
        }

        return DB::transaction(function () use ($config, $actor, $targetStatus, $ipAddress) {
            $oldStatus = (bool) $config->is_active;

            $config->update([
                'is_active' => $targetStatus,
            ]);

            AuditLog::create([
                'store_id' => $config->store_id,
                'entity_name' => 'StoreOpnameConfig',
                'entity_id' => $config->id,
                'action' => 'TOGGLE_OPNAME_CONFIG',
                'performed_by_id' => $actor->id,
                'old_values' => [
                    'opname_type' => $config->opname_type,
                    'is_active' => $oldStatus,
                ],
                'new_values' => [
                    'opname_type' => $config->opname_type,
                    'is_active' => $targetStatus,
                ],
                'ip_address' => $ipAddress,
            ]);

            return $config->fresh();
        });
    }
}
