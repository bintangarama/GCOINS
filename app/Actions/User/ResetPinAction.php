<?php

namespace App\Actions\User;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;

class ResetPinAction
{
    /**
     * Reset a user's PIN.
     */
    public function execute(User $targetUser, string $newPin = '123456', ?string $ipAddress = null): void
    {
        if (! preg_match('/^\d{6}$/', $newPin)) {
            throw new \InvalidArgumentException('PIN harus terdiri dari 6 digit angka.');
        }

        $actor = Auth::user();

        $updateData = [
            'pin_hash' => Hash::make($newPin),
            'remember_token' => null,
        ];

        if (Schema::hasColumn('users', 'must_change_pin')) {
            $updateData['must_change_pin'] = true;
        }

        $targetUser->forceFill($updateData)->save();

        if (Schema::hasTable('sessions')) {
            DB::table('sessions')->where('user_id', $targetUser->id)->delete();
        }

        if ($actor) {
            AuditLog::create([
                'store_id' => $targetUser->store_id,
                'entity_name' => 'User',
                'entity_id' => $targetUser->id,
                'action' => 'RESET_PIN',
                'performed_by_id' => $actor->id,
                'old_values' => null,
                'new_values' => ['nik' => $targetUser->nik, 'reset_by' => $actor->nik],
                'ip_address' => $ipAddress,
            ]);
        }
    }
}
