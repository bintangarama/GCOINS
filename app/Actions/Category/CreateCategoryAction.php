<?php

namespace App\Actions\Category;

use App\Models\AuditLog;
use App\Models\PettyCashCategory;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class CreateCategoryAction
{
    /**
     * @param  array{code: string, name: string, description?: ?string, sort_order?: int, is_active?: bool, store_id?: ?string}  $data
     */
    public function execute(array $data, User $actor, ?string $ipAddress = null): PettyCashCategory
    {
        $storeId = $data['store_id'] ?? null;

        if ($storeId === null) {
            if ($actor->role !== 'SYSTEM_ADMIN') {
                throw new AuthorizationException(__('Hanya SYSTEM_ADMIN yang dapat membuat kategori pengeluaran global.'));
            }
        } else {
            if (! in_array($actor->role, ['SYSTEM_ADMIN', 'SM', 'SAC'])) {
                throw new AuthorizationException(__('Anda tidak berwenang menambahkan kategori toko.'));
            }

            if ($actor->role !== 'SYSTEM_ADMIN' && $actor->store_id !== $storeId) {
                throw new AuthorizationException(__('Anda hanya dapat menambahkan kategori untuk toko tempat Anda bertugas.'));
            }
        }

        $code = strtoupper(trim(Str::slug($data['code'], '_')));

        // Prevent bidirectional code collisions between Global and Store-specific categories
        $existingGlobal = PettyCashCategory::whereNull('store_id')
            ->where('code', $code)
            ->exists();

        if ($existingGlobal) {
            throw ValidationException::withMessages([
                'code' => ["Kode kategori '{$code}' sudah digunakan pada kategori Global."],
            ]);
        }

        if ($storeId === null) {
            $existingStoreCategory = PettyCashCategory::with('store:id,code,name')
                ->whereNotNull('store_id')
                ->where('code', $code)
                ->first();

            if ($existingStoreCategory) {
                $storeLabel = $existingStoreCategory->store
                    ? "{$existingStoreCategory->store->name} ({$existingStoreCategory->store->code})"
                    : 'salah satu toko';

                throw ValidationException::withMessages([
                    'code' => ["Kode kategori '{$code}' sudah digunakan oleh toko {$storeLabel}. Gunakan kode lain agar tidak bentrok."],
                ]);
            }
        } else {
            $existingInStore = PettyCashCategory::where('store_id', $storeId)
                ->where('code', $code)
                ->exists();

            if ($existingInStore) {
                throw ValidationException::withMessages([
                    'code' => ["Kode kategori '{$code}' sudah digunakan pada toko ini."],
                ]);
            }
        }

        $category = PettyCashCategory::create([
            'store_id' => $storeId,
            'code' => $code,
            'name' => trim($data['name']),
            'description' => $data['description'] ?? null,
            'sort_order' => (int) ($data['sort_order'] ?? 0),
            'is_active' => (bool) ($data['is_active'] ?? true),
        ]);

        AuditLog::create([
            'store_id' => $storeId,
            'entity_name' => 'PettyCashCategory',
            'entity_id' => $category->id,
            'action' => 'CREATE_CATEGORY',
            'performed_by_id' => $actor->id,
            'old_values' => null,
            'new_values' => $category->toArray(),
            'ip_address' => $ipAddress,
        ]);

        return $category;
    }
}
