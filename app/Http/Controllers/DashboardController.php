<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\BriFundPosting;
use App\Models\CashOpnameSession;
use App\Models\PettyCashCategory;
use App\Models\PettyCashSettlement;
use App\Models\PettyCashVoucher;
use App\Models\Store;
use App\Models\StoreOpnameConfig;
use App\Models\User;
use App\Services\BriBalanceService;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function __construct(
        protected BriBalanceService $briBalanceService
    ) {}

    public function __invoke(Request $request): Response
    {
        /** @var User $user */
        $user = $request->user();
        $isSystemAdmin = $user->role === 'SYSTEM_ADMIN';
        $canViewStoreFinancials = ! $user->isRequesterRole();

        $stores = $isSystemAdmin
            ? Store::orderBy('code')->get(['id', 'code', 'name', 'city', 'is_active'])
            : collect();

        $selectedStore = null;
        $selectedStoreId = null;

        if ($isSystemAdmin) {
            $requestedStoreId = $request->query('store_id');
            if ($requestedStoreId && $requestedStoreId !== 'ALL') {
                $selectedStore = $stores->firstWhere('id', $requestedStoreId);
                $selectedStoreId = $selectedStore?->id;
            }
        } else {
            $selectedStoreId = $user->store_id;
        }

        // Empty baseline structure
        $dashboardData = $this->emptyDashboardData();
        $multiStoreOverview = null;

        if ($isSystemAdmin && $selectedStoreId === null) {
            $multiStoreOverview = $this->buildMultiStoreOverview($stores);
            $dashboardData['recent_activity'] = $this->getRecentActivity(null, 8);
        } elseif ($selectedStoreId && $canViewStoreFinancials) {
            $dashboardData = array_merge(
                $dashboardData,
                $this->buildStoreDashboardMetrics($selectedStoreId)
            );
        }

        // Requester roles (SOA, ME, CS, BM) specific: My Recent Vouchers and Status Summary
        if ($user->isRequesterRole()) {
            $dashboardData['my_recent_vouchers'] = PettyCashVoucher::where('requester_id', $user->id)
                ->latest('created_at')
                ->limit(4)
                ->get()
                ->map(fn ($v) => [
                    'id' => $v->id,
                    'voucher_number' => $v->voucher_number,
                    'purpose' => $v->purpose,
                    'amount_cents' => (int) $v->amount_cents,
                    'status' => $v->status,
                    'rejection_reason' => $v->rejection_reason,
                    'created_at' => $v->created_at->copy()->locale('id')->translatedFormat('d M Y, H:i'),
                ])
                ->toArray();

            $dashboardData['my_vouchers_summary'] = [
                'approved_ready' => PettyCashVoucher::where('requester_id', $user->id)
                    ->whereIn('status', ['APPROVED', PettyCashVoucher::STATUS_APPROVED_SS])
                    ->count(),
                'in_review' => PettyCashVoucher::where('requester_id', $user->id)
                    ->whereIn('status', [PettyCashVoucher::STATUS_SUBMITTED, 'PENDING_SS'])
                    ->count(),
                'refund_pending' => PettyCashVoucher::where('requester_id', $user->id)
                    ->where('status', PettyCashVoucher::STATUS_REJECTED_REFUND_PENDING)
                    ->count(),
                'rejected' => PettyCashVoucher::where('requester_id', $user->id)
                    ->whereIn('status', [
                        PettyCashVoucher::STATUS_REJECTED,
                        PettyCashVoucher::STATUS_REJECTED_REFUND_PENDING,
                    ])
                    ->count(),
            ];
        }

        return Inertia::render('Dashboard', [
            'dashboardData' => $dashboardData,
            'stores' => $stores->values(),
            'selectedStoreId' => $selectedStoreId,
            'selectedStore' => $selectedStore ? [
                'id' => $selectedStore->id,
                'code' => $selectedStore->code,
                'name' => $selectedStore->name,
                'city' => $selectedStore->city,
                'is_active' => (bool) $selectedStore->is_active,
            ] : null,
            'multiStoreOverview' => $multiStoreOverview,
        ]);
    }

    /**
     * Build complete KPI metrics strictly scoped to a single store.
     *
     * @return array<string, mixed>
     */
    protected function buildStoreDashboardMetrics(string $storeId): array
    {
        $config = StoreOpnameConfig::withoutGlobalScopes()
            ->where('store_id', $storeId)
            ->where('opname_type', 'KAS_KECIL')
            ->where('is_active', true)
            ->first();
        $imprestCents = (int) ($config?->imprest_fund_cents ?? 0);

        $pendingVouchersCount = PettyCashVoucher::where('store_id', $storeId)
            ->where('status', PettyCashVoucher::STATUS_SUBMITTED)
            ->count();
        $readyDisburseCount = PettyCashVoucher::where('store_id', $storeId)
            ->where('status', PettyCashVoucher::STATUS_APPROVED_SS)
            ->count();

        $pendingOutflowsCount = BriFundPosting::where('store_id', $storeId)
            ->where('status', BriFundPosting::STATUS_PENDING_SS)
            ->count();
        $categoryBalances = $this->briBalanceService->getAllCategoryBalances($storeId);
        $totalBriAllocationCents = (int) ($categoryBalances['TOTAL'] ?? 0);
        $activeBriEntitiesCount = $this->briBalanceService
            ->getEntitiesWithBalances($storeId)
            ->filter(fn (array $entity): bool => ($entity['running_balance_cents'] ?? 0) > 0)
            ->count();

        $lastOpname = null;
        $session = CashOpnameSession::where('store_id', $storeId)
            ->latest('created_at')
            ->first();
        if ($session) {
            $sessionDate = $session->date ?? $session->created_at;
            $lastOpname = [
                'id' => $session->id,
                'session_number' => $session->opname_number ?? 'OPN-'.substr($session->id, 0, 8),
                'status' => $session->status,
                'variance_status' => $session->variance_status,
                'opname_type' => $session->opname_type ?? CashOpnameSession::TYPE_KAS_KECIL,
                'physical_total_cents' => (int) ($session->physical_total_cents ?? 0),
                'current_variance_cents' => (int) ($session->current_variance_cents ?? 0),
                'date' => $sessionDate->toDateString(),
                'date_formatted' => $sessionDate->copy()->locale('id')->translatedFormat('d M Y'),
            ];
        }

        // Disbursed vouchers waiting for recap vs recapped awaiting HO reimbursement (Two-Stage Rule 12)
        $unsettledQuery = PettyCashVoucher::where('store_id', $storeId)
            ->where('status', PettyCashVoucher::STATUS_DISBURSED)
            ->whereNull('settlement_id');
        $disbursedPendingSettlementCents = (int) (clone $unsettledQuery)->sum('amount_cents');
        $unsettledVouchersCount = (clone $unsettledQuery)->count();

        $pendingReimbursementCents = (int) PettyCashVoucher::where('store_id', $storeId)
            ->where('status', PettyCashVoucher::STATUS_DISBURSED)
            ->whereNotNull('settlement_id')
            ->sum('amount_cents');
        $pendingReimbursementSettlementsCount = PettyCashSettlement::where('store_id', $storeId)
            ->where('status', PettyCashSettlement::STATUS_SUBMITTED)
            ->count();

        $totalOutstandingBonCents = $disbursedPendingSettlementCents + $pendingReimbursementCents;
        $estimatedPhysicalCashCents = max(0, $imprestCents - $totalOutstandingBonCents);
        $burnRatePercentage = $imprestCents > 0
            ? min(100, (int) round(($totalOutstandingBonCents / $imprestCents) * 100))
            : 0;

        $todayOpname = $this->resolveTodayOrOpenOpname($storeId);

        // Aging vouchers (> 3 days disbursed without settlement)
        $agingQuery = PettyCashVoucher::where('store_id', $storeId)
            ->where('status', PettyCashVoucher::STATUS_DISBURSED)
            ->whereNull('settlement_id')
            ->where('created_at', '<', now()->subDays(3));
        $agingVouchersCount = $agingQuery->count();
        $agingVouchersAmountCents = (int) $agingQuery->sum('amount_cents');

        // Category breakdown of spending for current month
        $categoryBreakdown = [];
        $monthVouchers = PettyCashVoucher::where('store_id', $storeId)
            ->whereIn('status', [
                PettyCashVoucher::STATUS_DISBURSED,
                PettyCashVoucher::STATUS_SETTLED,
            ])
            ->whereMonth('created_at', now()->month)
            ->whereYear('created_at', now()->year)
            ->get();

        $totalMonthSpentCents = $monthVouchers->sum('amount_cents');
        if ($totalMonthSpentCents > 0) {
            $categoryNames = PettyCashCategory::forStore($storeId)->pluck('name', 'code')->toArray();

            $categoryBreakdown = $monthVouchers
                ->groupBy('category')
                ->map(function ($items, $categoryCode) use ($totalMonthSpentCents, $categoryNames) {
                    $amount = $items->sum('amount_cents');
                    $name = $categoryNames[$categoryCode] ?? ($categoryCode ?: 'Lain-lain');

                    return [
                        'code' => $categoryCode,
                        'category' => $name,
                        'amount_cents' => (int) $amount,
                        'percentage' => (int) round(($amount / $totalMonthSpentCents) * 100),
                    ];
                })
                ->sortByDesc('amount_cents')
                ->take(5)
                ->values()
                ->toArray();
        }

        return [
            'imprest_cents' => $imprestCents,
            'pending_vouchers_count' => $pendingVouchersCount,
            'ready_disburse_count' => $readyDisburseCount,
            'pending_outflows_count' => $pendingOutflowsCount,
            'total_bri_allocation_cents' => $totalBriAllocationCents,
            'active_bri_entities_count' => $activeBriEntitiesCount,
            'last_opname' => $lastOpname,
            'recent_activity' => $this->getRecentActivity($storeId, 5),
            'disbursed_pending_settlement_cents' => $disbursedPendingSettlementCents,
            'unsettled_vouchers_count' => $unsettledVouchersCount,
            'pending_reimbursement_cents' => $pendingReimbursementCents,
            'pending_reimbursement_settlements_count' => $pendingReimbursementSettlementsCount,
            'total_outstanding_bon_cents' => $totalOutstandingBonCents,
            'estimated_physical_cash_cents' => $estimatedPhysicalCashCents,
            'burn_rate_percentage' => $burnRatePercentage,
            'today_opname' => $todayOpname,
            'aging_vouchers_count' => $agingVouchersCount,
            'aging_vouchers_amount_cents' => $agingVouchersAmountCents,
            'category_breakdown' => $categoryBreakdown,
        ];
    }

    /**
     * Build cross-store overview aggregates and comparison rows for SYSTEM_ADMIN "Semua Toko" mode.
     *
     * @param  Collection<int, Store>  $stores
     * @return array<string, mixed>
     */
    protected function buildMultiStoreOverview(Collection $stores): array
    {
        $totalImprestCents = 0;
        $totalOutstandingBonCents = 0;
        $totalEstimatedPhysicalCashCents = 0;
        $totalBriAllocationCents = 0;
        $totalPendingVouchersCount = 0;
        $storesWithOpenOpnameCount = 0;
        $storesWithApprovedTodayCount = 0;
        $activeStoresCount = 0;

        $storesSummary = [];

        foreach ($stores as $store) {
            $storeId = $store->id;
            $isActive = (bool) $store->is_active;

            $config = StoreOpnameConfig::withoutGlobalScopes()
                ->where('store_id', $storeId)
                ->where('opname_type', 'KAS_KECIL')
                ->where('is_active', true)
                ->first();
            $imprestCents = (int) ($config?->imprest_fund_cents ?? 0);

            $outstandingBonCents = (int) PettyCashVoucher::where('store_id', $storeId)
                ->where('status', PettyCashVoucher::STATUS_DISBURSED)
                ->sum('amount_cents');

            $estimatedCashCents = max(0, $imprestCents - $outstandingBonCents);
            $burnRatePct = $imprestCents > 0
                ? min(100, (int) round(($outstandingBonCents / $imprestCents) * 100))
                : 0;

            $pendingVouchers = PettyCashVoucher::where('store_id', $storeId)
                ->where('status', PettyCashVoucher::STATUS_SUBMITTED)
                ->count();

            $briBalances = $this->briBalanceService->getAllCategoryBalances($storeId);
            $briTotalCents = (int) ($briBalances['TOTAL'] ?? 0);

            $todayOpname = $this->resolveTodayOrOpenOpname($storeId);

            $activeUsersCount = User::where('store_id', $storeId)
                ->where('is_active', true)
                ->count();

            if ($isActive) {
                $activeStoresCount++;
                $totalImprestCents += $imprestCents;
                $totalOutstandingBonCents += $outstandingBonCents;
                $totalEstimatedPhysicalCashCents += $estimatedCashCents;
                $totalBriAllocationCents += $briTotalCents;
                $totalPendingVouchersCount += $pendingVouchers;

                if ($todayOpname) {
                    if ($todayOpname['status'] === CashOpnameSession::STATUS_APPROVED && ($todayOpname['is_today'] ?? false)) {
                        $storesWithApprovedTodayCount++;
                    } elseif ($todayOpname['status'] !== CashOpnameSession::STATUS_APPROVED) {
                        $storesWithOpenOpnameCount++;
                    }
                }
            }

            $storesSummary[] = [
                'id' => $store->id,
                'code' => $store->code,
                'name' => $store->name,
                'city' => $store->city,
                'is_active' => $isActive,
                'imprest_cents' => $imprestCents,
                'total_outstanding_bon_cents' => $outstandingBonCents,
                'estimated_physical_cash_cents' => $estimatedCashCents,
                'burn_rate_percentage' => $burnRatePct,
                'pending_vouchers_count' => $pendingVouchers,
                'total_bri_allocation_cents' => $briTotalCents,
                'active_users_count' => $activeUsersCount,
                'today_opname' => $todayOpname,
            ];
        }

        return [
            'total_stores' => $stores->count(),
            'active_stores_count' => $activeStoresCount,
            'total_imprest_cents' => $totalImprestCents,
            'total_outstanding_bon_cents' => $totalOutstandingBonCents,
            'total_estimated_physical_cash_cents' => $totalEstimatedPhysicalCashCents,
            'total_bri_allocation_cents' => $totalBriAllocationCents,
            'total_pending_vouchers_count' => $totalPendingVouchersCount,
            'stores_with_open_opname_count' => $storesWithOpenOpnameCount,
            'stores_with_approved_today_count' => $storesWithApprovedTodayCount,
            'stores_summary' => $storesSummary,
        ];
    }

    /**
     * Resolve today's opname session, falling back to any still-open unapproved session.
     *
     * @return array<string, mixed>|null
     */
    protected function resolveTodayOrOpenOpname(string $storeId): ?array
    {
        $todaySession = CashOpnameSession::where('store_id', $storeId)
            ->where(function ($query) {
                $query->whereDate('date', today())
                    ->orWhereDate('created_at', today());
            })
            ->latest('created_at')
            ->first();

        $activeSession = $todaySession ?? CashOpnameSession::where('store_id', $storeId)
            ->whereIn('status', [
                CashOpnameSession::STATUS_DRAFT,
                CashOpnameSession::STATUS_SUBMITTED,
                CashOpnameSession::STATUS_CONFIRMED_PIC,
                CashOpnameSession::STATUS_VERIFIED_SS,
            ])
            ->latest('created_at')
            ->first();

        if (! $activeSession) {
            return null;
        }

        $sessionDate = $activeSession->date ?? $activeSession->created_at;

        return [
            'id' => $activeSession->id,
            'session_number' => $activeSession->opname_number ?? 'OPN-'.substr($activeSession->id, 0, 8),
            'status' => $activeSession->status,
            'variance_status' => $activeSession->variance_status,
            'physical_total_cents' => (int) ($activeSession->physical_total_cents ?? 0),
            'current_variance_cents' => (int) ($activeSession->current_variance_cents ?? 0),
            'opname_type' => $activeSession->opname_type ?? CashOpnameSession::TYPE_KAS_KECIL,
            'date_formatted' => $sessionDate->copy()->locale('id')->translatedFormat('d M Y'),
            'is_today' => $todaySession !== null,
        ];
    }

    /**
     * Fetch recent audit activity feed for a specific store or across all stores.
     *
     * @return array<int, array<string, mixed>>
     */
    protected function getRecentActivity(?string $storeId, int $limit): array
    {
        $query = AuditLog::with(['performedBy:id,name,nik', 'store:id,code,name'])
            ->latest('created_at')
            ->limit($limit);

        if ($storeId !== null) {
            $query->where('store_id', $storeId);
        }

        return $query->get()
            ->map(fn (AuditLog $log) => [
                'id' => $log->id,
                'action' => $log->action,
                'entity_name' => $log->entity_name,
                'entity_id' => $log->entity_id,
                'performer' => $log->performedBy?->name ?? 'System',
                'performer_nik' => $log->performedBy?->nik,
                'store_code' => $log->store?->code,
                'store_name' => $log->store?->name,
                'created_at' => $log->created_at->toIso8601String(),
            ])
            ->toArray();
    }

    /**
     * Baseline empty dashboard payload.
     *
     * @return array<string, mixed>
     */
    protected function emptyDashboardData(): array
    {
        return [
            'imprest_cents' => 0,
            'pending_vouchers_count' => 0,
            'ready_disburse_count' => 0,
            'pending_outflows_count' => 0,
            'total_bri_allocation_cents' => 0,
            'active_bri_entities_count' => 0,
            'last_opname' => null,
            'recent_activity' => [],
            'disbursed_pending_settlement_cents' => 0,
            'unsettled_vouchers_count' => 0,
            'pending_reimbursement_cents' => 0,
            'pending_reimbursement_settlements_count' => 0,
            'total_outstanding_bon_cents' => 0,
            'estimated_physical_cash_cents' => 0,
            'burn_rate_percentage' => 0,
            'today_opname' => null,
            'aging_vouchers_count' => 0,
            'aging_vouchers_amount_cents' => 0,
            'category_breakdown' => [],
            'my_recent_vouchers' => [],
            'my_vouchers_summary' => [
                'approved_ready' => 0,
                'in_review' => 0,
                'rejected' => 0,
                'refund_pending' => 0,
            ],
        ];
    }
}
