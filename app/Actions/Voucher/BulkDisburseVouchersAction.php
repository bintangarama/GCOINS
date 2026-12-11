<?php

namespace App\Actions\Voucher;

use App\Models\PettyCashVoucher;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class BulkDisburseVouchersAction
{
    public function __construct(
        protected DisburseVoucherAction $disburseAction
    ) {}

    /**
     * Bulk disburse multiple APPROVED_SS vouchers to DISBURSED status (SAC only).
     *
     * @param  array<string>  $voucherIds
     * @return Collection<int, PettyCashVoucher>
     */
    public function execute(array $voucherIds, User $actor, ?string $ipAddress = null): Collection
    {
        if (! Auth::check()) {
            Auth::setUser($actor);
        }

        if ($actor->role !== 'SAC') {
            throw new AuthorizationException('FORBIDDEN_ROLE: Hanya SAC yang berwenang mencairkan bon kas kecil secara massal.');
        }

        $vouchers = PettyCashVoucher::where('store_id', $actor->store_id)
            ->whereIn('id', array_values(array_unique($voucherIds)))
            ->where('status', PettyCashVoucher::STATUS_APPROVED_SS)
            ->orderBy('approved_at')
            ->get();

        if ($vouchers->isEmpty()) {
            return collect();
        }

        return DB::transaction(function () use ($vouchers, $actor, $ipAddress) {
            $disbursed = collect();

            foreach ($vouchers as $voucher) {
                $disbursed->push($this->disburseAction->execute($voucher, $actor, $ipAddress));
            }

            return $disbursed;
        });
    }
}
