<?php

namespace App\Actions\Voucher;

use App\Actions\Concerns\CalculatesVariance;
use App\Models\AuditLog;
use App\Models\CashOpnameSession;
use App\Models\PettyCashSettlement;
use App\Models\PettyCashVoucher;
use App\Models\User;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

class CancelSettlementAction
{
    use CalculatesVariance;

    /**
     * Cancel / undo a petty cash settlement recap.
     * Reverts all bound vouchers back to DISBURSED, clears settlement_id and settled_at,
     * writes comprehensive audit logs, and deletes the settlement document.
     *
     * @return Collection<int, PettyCashVoucher>
     */
    public function execute(
        PettyCashSettlement $settlement,
        User $actor,
        string $reason,
        ?string $ipAddress = null
    ): Collection {
        if (! Auth::check()) {
            Auth::setUser($actor);
        }

        if (! in_array($actor->role, ['SAC', 'SM', 'SYSTEM_ADMIN'], true)) {
            throw new AuthorizationException('FORBIDDEN_ROLE: Hanya SAC, SM, atau SYSTEM_ADMIN yang berwenang membatalkan rekapitulasi kas kecil.');
        }

        if ($actor->role !== 'SYSTEM_ADMIN' && $actor->store_id !== $settlement->store_id) {
            throw new AuthorizationException('FORBIDDEN_STORE: Anda tidak berwenang membatalkan rekapitulasi dari toko lain.');
        }

        $trimmedReason = trim($reason);
        if ($trimmedReason === '' || mb_strlen($trimmedReason) < 5) {
            throw new InvalidArgumentException('Alasan pembatalan rekapitulasi wajib diisi minimal 5 karakter.');
        }

        return DB::transaction(function () use ($settlement, $actor, $trimmedReason, $ipAddress) {
            // Lock settlement and vouchers
            $vouchers = PettyCashVoucher::where('settlement_id', $settlement->id)
                ->lockForUpdate()
                ->get();

            $settlementNumber = $settlement->settlement_number;
            $settlementStatus = $settlement->status;
            $settlementTotalCents = $settlement->total_amount_cents;
            $settlementStoreId = $settlement->store_id;
            $voucherCount = $vouchers->count();
            $voucherIds = $vouchers->pluck('id')->all();

            $revertedVouchers = collect();

            foreach ($vouchers as $voucher) {
                $oldValues = [
                    'status' => $voucher->status,
                    'settled_at' => $voucher->settled_at?->toISOString(),
                    'settlement_id' => $voucher->settlement_id,
                ];

                $voucher->update([
                    'settlement_id' => null,
                    'status' => PettyCashVoucher::STATUS_DISBURSED,
                    'settled_at' => null,
                ]);

                AuditLog::create([
                    'store_id' => $voucher->store_id,
                    'entity_name' => 'PettyCashVoucher',
                    'entity_id' => $voucher->id,
                    'action' => 'UNSETTLE_VOUCHER',
                    'performed_by_id' => $actor->id,
                    'old_values' => $oldValues,
                    'new_values' => [
                        'status' => PettyCashVoucher::STATUS_DISBURSED,
                        'settled_at' => null,
                        'settlement_id' => null,
                        'cancelled_settlement_number' => $settlementNumber,
                        'reason' => $trimmedReason,
                    ],
                    'ip_address' => $ipAddress,
                ]);

                $voucher->setRelation('settlement', null);
                $revertedVouchers->push($voucher);
            }

            // Create audit log for settlement cancellation before deleting the record
            AuditLog::create([
                'store_id' => $settlementStoreId,
                'entity_name' => 'PettyCashSettlement',
                'entity_id' => $settlement->id,
                'action' => 'CANCEL_SETTLEMENT_RECAP',
                'performed_by_id' => $actor->id,
                'old_values' => [
                    'settlement_number' => $settlementNumber,
                    'status' => $settlementStatus,
                    'total_amount_cents' => $settlementTotalCents,
                    'voucher_count' => $voucherCount,
                    'voucher_ids' => $voucherIds,
                ],
                'new_values' => [
                    'status' => 'CANCELLED',
                    'reason' => $trimmedReason,
                ],
                'ip_address' => $ipAddress,
            ]);

            $settlement->delete();

            $this->syncActiveDraftOpnameSession($settlementStoreId);

            return $revertedVouchers;
        });
    }

    /**
     * Keep any open DRAFT KAS_KECIL Cash Opname session synchronized with current K_bon.
     */
    protected function syncActiveDraftOpnameSession(string $storeId): void
    {
        $draftSession = CashOpnameSession::withoutGlobalScopes()
            ->where('store_id', $storeId)
            ->where('opname_type', CashOpnameSession::TYPE_KAS_KECIL)
            ->where('status', CashOpnameSession::STATUS_DRAFT)
            ->latest()
            ->first();

        if (! $draftSession) {
            return;
        }

        $vouchersTotalCents = (int) PettyCashVoucher::withoutGlobalScopes()
            ->where('store_id', $storeId)
            ->where('status', PettyCashVoucher::STATUS_DISBURSED)
            ->sum('amount_cents');

        $briCleanBalanceCents = (int) ($draftSession->subLedger?->net_kas_kecil_bri_cents ?? $draftSession->bri_clean_balance_cents);
        $totalActualCents = (int) $draftSession->physical_total_cents + $vouchersTotalCents + $briCleanBalanceCents;
        $varianceData = $this->computeVariance($totalActualCents, (int) $draftSession->imprest_fund_cents, $draftSession->id);

        $draftSession->update([
            'vouchers_total_cents' => $vouchersTotalCents,
            'total_actual_cents' => $totalActualCents,
            'raw_discrepancy_cents' => $varianceData['raw_discrepancy_cents'],
            'cumulative_resolved_cents' => $varianceData['cumulative_resolved_cents'],
            'outstanding_variance_cents' => $varianceData['outstanding_variance_cents'],
            'current_variance_cents' => $varianceData['outstanding_variance_cents'],
            'variance_status' => $varianceData['variance_status'],
        ]);
    }
}
