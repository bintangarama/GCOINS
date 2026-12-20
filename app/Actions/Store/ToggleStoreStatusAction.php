<?php

namespace App\Actions\Store;

use App\Models\AuditLog;
use App\Models\Store;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

class ToggleStoreStatusAction
{
    /**
     * Toggle a store's active status. Deactivating immediately revokes active sessions
     * of all staff assigned to that store.
     *
     * @throws AuthorizationException
     * @throws ValidationException
     */
    public function execute(Store $store, User $actor, ?string $ipAddress = null): Store
    {
        if ($actor->role !== 'SYSTEM_ADMIN') {
            throw new AuthorizationException(__('Hanya SYSTEM_ADMIN yang dapat mengubah status keaktifan toko.'));
        }

        $oldStatus = (bool) $store->is_active;
        $newStatus = ! $oldStatus;

        if (! $newStatus) {
            $otherActiveStoresCount = Store::where('is_active', true)
                ->where('id', '!=', $store->id)
                ->count();

            if ($otherActiveStoresCount === 0) {
                throw ValidationException::withMessages([
                    'store' => __('Tidak dapat menonaktifkan satu-satunya toko yang masih aktif.'),
                ]);
            }
        }

        return DB::transaction(function () use ($store, $actor, $oldStatus, $newStatus, $ipAddress): Store {
            $store->forceFill([
                'is_active' => $newStatus,
            ])->save();

            if (! $newStatus) {
                $storeUserIds = User::where('store_id', $store->id)->pluck('id');

                if ($storeUserIds->isNotEmpty()) {
                    User::whereIn('id', $storeUserIds)->update(['remember_token' => null]);

                    if (Schema::hasTable('sessions')) {
                        DB::table('sessions')->whereIn('user_id', $storeUserIds)->delete();
                    }
                }
            }

            AuditLog::create([
                'store_id' => $store->id,
                'entity_name' => 'Store',
                'entity_id' => $store->id,
                'action' => $newStatus ? 'ACTIVATE_STORE' : 'DEACTIVATE_STORE',
                'performed_by_id' => $actor->id,
                'old_values' => ['is_active' => $oldStatus],
                'new_values' => ['is_active' => $newStatus],
                'ip_address' => $ipAddress,
            ]);

            return $store;
        });
    }
}
