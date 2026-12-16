<?php

namespace App\Actions\Auth;

use App\Models\AuditLog;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class ChangePinAction
{
    /**
     * Change a user's PIN, clear any forced PIN change flag, and revoke other active sessions.
     *
     * @throws ValidationException
     */
    public function execute(
        User $user,
        string $currentPin,
        string $newPin,
        ?string $ipAddress = null,
        ?string $currentSessionId = null,
    ): void {
        if (! Hash::check($currentPin, $user->pin_hash)) {
            throw ValidationException::withMessages([
                'current_pin' => __('PIN lama tidak sesuai.'),
            ]);
        }

        if (! preg_match('/^\d{6,14}$/', $newPin)) {
            throw ValidationException::withMessages([
                'new_pin' => __('PIN baru harus terdiri dari 6 hingga 14 digit angka.'),
            ]);
        }

        if (Hash::check($newPin, $user->pin_hash)) {
            throw ValidationException::withMessages([
                'new_pin' => __('PIN baru tidak boleh sama dengan PIN saat ini.'),
            ]);
        }

        $updateData = [
            'pin_hash' => Hash::make($newPin),
            'remember_token' => Str::random(60),
        ];

        if (Schema::hasColumn('users', 'must_change_pin')) {
            $updateData['must_change_pin'] = false;
        }

        $user->forceFill($updateData)->save();

        if (Schema::hasTable('sessions')) {
            $query = DB::table('sessions')->where('user_id', $user->id);

            if ($currentSessionId !== null && $currentSessionId !== '') {
                $query->where('id', '!=', $currentSessionId);
            }

            $query->delete();
        }

        AuditLog::create([
            'store_id' => $user->store_id,
            'entity_name' => 'User',
            'entity_id' => $user->id,
            'action' => 'CHANGE_PIN',
            'performed_by_id' => $user->id,
            'old_values' => null,
            'new_values' => ['nik' => $user->nik],
            'ip_address' => $ipAddress,
        ]);
    }
}
