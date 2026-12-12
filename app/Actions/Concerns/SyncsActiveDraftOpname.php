<?php

namespace App\Actions\Concerns;

use App\Models\CashOpnameSession;
use App\Models\PettyCashVoucher;

trait SyncsActiveDraftOpname
{
    use CalculatesVariance;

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
