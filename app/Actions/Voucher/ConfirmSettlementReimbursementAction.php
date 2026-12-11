<?php

namespace App\Actions\Voucher;

use App\Actions\Concerns\CalculatesVariance;
use App\Exceptions\InvalidVoucherStateException;
use App\Models\AuditLog;
use App\Models\CashOpnameSession;
use App\Models\PettyCashSettlement;
use App\Models\PettyCashVoucher;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class ConfirmSettlementReimbursementAction
{
    use CalculatesVariance;

    /**
     * Confirm that reimbursement funds from Head Office have been received for a SUBMITTED recap (SAC only).
     * Transitions settlement and all bound vouchers to SETTLED and removes them from K_bon in Cash Opname.
     */
    public function execute(
        PettyCashSettlement $settlement,
        User $actor,
        ?string $reimbursedDate = null,
        ?string $reimbursementNotes = null,
        ?string $ipAddress = null
    ): PettyCashSettlement {
        if (! Auth::check()) {
            Auth::setUser($actor);
        }

        if ($actor->role !== 'SAC') {
            throw new AuthorizationException('FORBIDDEN_ROLE: Hanya SAC yang berwenang mengonfirmasi pencairan dana rekap dari pusat.');
        }

        if ($actor->store_id !== $settlement->store_id) {
            throw new AuthorizationException('FORBIDDEN_STORE: Anda tidak berwenang mengonfirmasi rekapitulasi dari toko lain.');
        }

        if ($settlement->status !== PettyCashSettlement::STATUS_SUBMITTED) {
            throw new InvalidVoucherStateException(
                "Rekapitulasi {$settlement->settlement_number} sudah berstatus {$settlement->status} dan tidak menunggu pencairan."
            );
        }

        $reimbursedAt = $reimbursedDate
            ? Carbon::parse($reimbursedDate)->setTimeFrom(now())
            : now();
        $cleanNotes = $reimbursementNotes !== null && trim($reimbursementNotes) !== ''
            ? trim($reimbursementNotes)
            : null;

        return DB::transaction(function () use ($settlement, $actor, $reimbursedAt, $cleanNotes, $ipAddress) {
            $oldSettlementValues = [
                'status' => $settlement->status,
                'reimbursed_at' => $settlement->reimbursed_at?->toISOString(),
                'reimbursed_by_id' => $settlement->reimbursed_by_id,
                'reimbursement_notes' => $settlement->reimbursement_notes,
            ];

            $vouchers = PettyCashVoucher::where('settlement_id', $settlement->id)
                ->lockForUpdate()
                ->get();

            $settlement->update([
                'status' => PettyCashSettlement::STATUS_SETTLED,
                'reimbursed_at' => $reimbursedAt,
                'reimbursed_by_id' => $actor->id,
                'reimbursement_notes' => $cleanNotes,
            ]);

            foreach ($vouchers as $voucher) {
                $oldValues = [
                    'status' => $voucher->status,
                    'settled_at' => $voucher->settled_at?->toISOString(),
                ];

                $voucher->update([
                    'status' => PettyCashVoucher::STATUS_SETTLED,
                    'settled_at' => $reimbursedAt,
                ]);

                AuditLog::create([
                    'store_id' => $voucher->store_id,
                    'entity_name' => 'PettyCashVoucher',
                    'entity_id' => $voucher->id,
                    'action' => 'SETTLE_VOUCHER',
                    'performed_by_id' => $actor->id,
                    'old_values' => $oldValues,
                    'new_values' => [
                        'status' => $voucher->status,
                        'settled_at' => $reimbursedAt->toISOString(),
                        'settlement_id' => $settlement->id,
                        'settlement_number' => $settlement->settlement_number,
                    ],
                    'ip_address' => $ipAddress,
                ]);
            }

            AuditLog::create([
                'store_id' => $settlement->store_id,
                'entity_name' => 'PettyCashSettlement',
                'entity_id' => $settlement->id,
                'action' => 'CONFIRM_SETTLEMENT_REIMBURSEMENT',
                'performed_by_id' => $actor->id,
                'old_values' => $oldSettlementValues,
                'new_values' => [
                    'settlement_number' => $settlement->settlement_number,
                    'status' => $settlement->status,
                    'reimbursed_at' => $reimbursedAt->toISOString(),
                    'reimbursed_by_id' => $actor->id,
                    'reimbursement_notes' => $cleanNotes,
                    'voucher_count' => $vouchers->count(),
                    'total_amount_cents' => $settlement->total_amount_cents,
                ],
                'ip_address' => $ipAddress,
            ]);

            $this->syncActiveDraftOpnameSession($settlement->store_id);

            return $settlement->fresh(['settledBy', 'reimbursedBy', 'vouchers']);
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
