<?php

namespace App\Actions\Store;

use App\Models\AuditLog;
use App\Models\Store;
use App\Models\User;
use App\Services\StoreOpnameProvisioner;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class CreateStoreAction
{
    public function __construct(
        protected StoreOpnameProvisioner $provisioner
    ) {}

    /**
     * Create a new store, provision its 5 standard opname configs + item definitions,
     * and optionally create its initial Store Manager (SM) account.
     *
     * @param  array{
     *     code: string,
     *     name: string,
     *     city?: string|null,
     *     address?: string|null,
     *     imprest_fund_cents: int,
     *     create_initial_sm?: bool,
     *     sm_nik?: string|null,
     *     sm_name?: string|null,
     *     sm_phone_number?: string|null,
     *     sm_pin?: string|null
     * }  $data
     *
     * @throws AuthorizationException
     */
    public function execute(User $actor, array $data, ?string $ipAddress = null): Store
    {
        if ($actor->role !== 'SYSTEM_ADMIN') {
            throw new AuthorizationException(__('Hanya SYSTEM_ADMIN yang dapat menambahkan toko baru.'));
        }

        return DB::transaction(function () use ($actor, $data, $ipAddress): Store {
            $normalizedCode = Str::upper(trim($data['code']));
            $imprestFundCents = (int) ($data['imprest_fund_cents'] ?? 500000000);
            $city = isset($data['city']) && trim((string) $data['city']) !== ''
                ? trim((string) $data['city'])
                : null;
            $address = isset($data['address']) && trim((string) $data['address']) !== ''
                ? trim((string) $data['address'])
                : null;

            $store = Store::create([
                'code' => $normalizedCode,
                'name' => trim($data['name']),
                'city' => $city,
                'address' => $address,
                'is_active' => true,
            ]);

            $this->provisioner->provision($store, $imprestFundCents);

            AuditLog::create([
                'store_id' => $store->id,
                'entity_name' => 'Store',
                'entity_id' => $store->id,
                'action' => 'CREATE_STORE',
                'performed_by_id' => $actor->id,
                'old_values' => null,
                'new_values' => [
                    'code' => $store->code,
                    'name' => $store->name,
                    'city' => $store->city,
                    'address' => $store->address,
                    'imprest_fund_cents' => $imprestFundCents,
                    'is_active' => true,
                ],
                'ip_address' => $ipAddress,
            ]);

            if (! empty($data['create_initial_sm'])) {
                $smNik = Str::upper(trim((string) ($data['sm_nik'] ?? '')));
                $smPin = (string) ($data['sm_pin'] ?: '123456');

                $smUser = User::create([
                    'store_id' => $store->id,
                    'nik' => $smNik,
                    'name' => trim((string) ($data['sm_name'] ?? '')),
                    'role' => 'SM',
                    'pin_hash' => Hash::make($smPin),
                    'phone_number' => isset($data['sm_phone_number']) && trim((string) $data['sm_phone_number']) !== ''
                        ? trim((string) $data['sm_phone_number'])
                        : null,
                    'is_active' => true,
                    'must_change_pin' => true,
                ]);

                $smUser->syncRoles(['SM']);

                AuditLog::create([
                    'store_id' => $store->id,
                    'entity_name' => 'User',
                    'entity_id' => $smUser->id,
                    'action' => 'CREATE_USER',
                    'performed_by_id' => $actor->id,
                    'old_values' => null,
                    'new_values' => [
                        'nik' => $smUser->nik,
                        'name' => $smUser->name,
                        'role' => $smUser->role,
                        'store_id' => $store->id,
                    ],
                    'ip_address' => $ipAddress,
                ]);
            }

            return $store;
        });
    }
}
