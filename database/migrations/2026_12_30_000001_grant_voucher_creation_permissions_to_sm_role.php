<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (! Schema::hasTable('roles') || ! Schema::hasTable('permissions')) {
            return;
        }

        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        $voucherPermissions = [
            'vouchers.create',
            'vouchers.delete_draft',
            'vouchers.submit',
        ];

        foreach ($voucherPermissions as $permissionName) {
            Permission::findOrCreate($permissionName, 'web');
        }

        $smRole = Role::where('name', 'SM')->where('guard_name', 'web')->first();
        if ($smRole) {
            $smRole->givePermissionTo($voucherPermissions);
        }

        app()[PermissionRegistrar::class]->forgetCachedPermissions();
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (! Schema::hasTable('roles') || ! Schema::hasTable('permissions')) {
            return;
        }

        app()[PermissionRegistrar::class]->forgetCachedPermissions();

        $smRole = Role::where('name', 'SM')->where('guard_name', 'web')->first();
        if ($smRole) {
            foreach (['vouchers.create', 'vouchers.delete_draft', 'vouchers.submit'] as $permissionName) {
                if (Permission::where('name', $permissionName)->where('guard_name', 'web')->exists()) {
                    $smRole->revokePermissionTo($permissionName);
                }
            }
        }

        app()[PermissionRegistrar::class]->forgetCachedPermissions();
    }
};
