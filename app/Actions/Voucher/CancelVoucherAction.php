<?php

namespace App\Actions\Voucher;

use App\Actions\Concerns\SyncsActiveDraftOpname;
use App\Exceptions\InvalidVoucherStateException;
use App\Models\AuditLog;
use App\Models\BriSubLedger;
use App\Models\PettyCashVoucher;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\DB;

class CancelVoucherAction
{
    use SyncsActiveDraftOpname;

    /**
     * Cancel voucher post-disbursement, requiring cash to be refunded.
     * Roles: SAC, SM.
     */
    public function execute(
        PettyCashVoucher $voucher,
        string $reason,
        User $actor,
        ?string $ipAddress = null
    ): PettyCashVoucher {
        if (! in_array($actor->role, ['SAC', 'SM'], true)) {
            throw new AuthorizationException('FORBIDDEN_ROLE: Hanya SAC dan SM yang dapat membatalkan voucher tercairkan.');
        }

        if ($voucher->status !== PettyCashVoucher::STATUS_DISBURSED) {
            throw new InvalidVoucherStateException("Voucher dengan status {$voucher->status} tidak dapat dibatalkan.");
        }

        if ($voucher->settlement_id !== null) {
            throw new InvalidVoucherStateException(
                'Bon ini sudah masuk dalam dokumen Rekap Kas Kecil. Batalkan rekap terlebih dahulu jika ingin membatalkan pencairan bon ini.'
            );
        }

        return DB::transaction(function () use ($voucher, $reason, $actor, $ipAddress) {
            $oldValues = [
                'status' => $voucher->status,
                'rejection_reason' => $voucher->rejection_reason,
            ];

            $voucher->update([
                'status' => PettyCashVoucher::STATUS_REJECTED_REFUND_PENDING,
                'rejection_reason' => $reason,
            ]);

            BriSubLedger::where('cleared_by_voucher_id', $voucher->id)->update([
                'cleared_by_voucher_id' => null,
                'cleared_at' => null,
            ]);

            AuditLog::create([
                'store_id' => $voucher->store_id,
                'entity_name' => 'PettyCashVoucher',
                'entity_id' => $voucher->id,
                'action' => 'CANCEL_VOUCHER',
                'performed_by_id' => $actor->id,
                'old_values' => $oldValues,
                'new_values' => [
                    'status' => $voucher->status,
                    'rejection_reason' => $reason,
                ],
                'ip_address' => $ipAddress,
            ]);

            $this->syncActiveDraftOpnameSession($voucher->store_id);

            return $voucher;
        });
    }
}
