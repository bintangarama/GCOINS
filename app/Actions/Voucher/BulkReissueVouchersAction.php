<?php

namespace App\Actions\Voucher;

use App\Models\PettyCashVoucher;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class BulkReissueVouchersAction
{
    public function __construct(
        protected ReissueVoucherAction $reissueAction
    ) {}

    /**
     * Bulk reissue multiple REFUNDED vouchers directly to SUBMITTED status (SAC / SM only).
     * Automatically skips vouchers that are not REFUNDED, already have an active reissue,
     * or lack receipt evidence (Rule 15).
     *
     * @param  array<string>  $voucherIds
     * @return array{created: Collection<int, PettyCashVoucher>, skipped_count: int}
     */
    public function execute(array $voucherIds, User $actor, ?string $ipAddress = null): array
    {
        if (! Auth::check()) {
            Auth::setUser($actor);
        }

        if (! in_array($actor->role, ['SAC', 'SM'], true)) {
            throw new AuthorizationException('FORBIDDEN_ROLE: Hanya SAC atau SM yang dapat mengajukan ulang bon secara massal.');
        }

        $uniqueIds = array_values(array_unique($voucherIds));

        $vouchers = PettyCashVoucher::with(['requester', 'activeReissue'])
            ->where('store_id', $actor->store_id)
            ->whereIn('id', $uniqueIds)
            ->orderBy('created_at')
            ->get();

        $eligible = $vouchers->filter(function (PettyCashVoucher $voucher): bool {
            return $voucher->status === PettyCashVoucher::STATUS_REFUNDED
                && ! $voucher->hasActiveReissue()
                && ! empty($voucher->getRawOriginal('receipt_image_url'));
        })->values();

        $skippedCount = count($uniqueIds) - $eligible->count();

        if ($eligible->isEmpty()) {
            return [
                'created' => collect(),
                'skipped_count' => $skippedCount,
            ];
        }

        $created = DB::transaction(function () use ($eligible, $actor, $ipAddress) {
            $newVouchers = collect();

            foreach ($eligible as $voucher) {
                $newVouchers->push(
                    $this->reissueAction->execute($voucher, $actor, true, $ipAddress)
                );
            }

            return $newVouchers;
        });

        return [
            'created' => $created,
            'skipped_count' => $skippedCount,
        ];
    }
}
