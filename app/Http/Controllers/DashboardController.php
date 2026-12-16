<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\BriFundPosting;
use App\Models\CashOpnameSession;
use App\Models\PettyCashCategory;
use App\Models\PettyCashSettlement;
use App\Models\PettyCashVoucher;
use App\Models\StoreOpnameConfig;
use App\Models\User;
use App\Services\BriBalanceService;
use Illuminate\Http\Request;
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
        $storeId = $user->store_id;
        $canViewStoreFinancials = ! $user->isRequesterRole();

        // Imprest fund from store opname config
        $imprestCents = 0;
        if ($storeId && $canViewStoreFinancials) {
            $config = StoreOpnameConfig::where('store_id', $storeId)
                ->where('opname_type', 'KAS_KECIL')
                ->where('is_active', true)
                ->first();
            $imprestCents = $config?->imprest_fund_cents ?? 0;
        }

        // Pending vouchers count (SUBMITTED status, needing approval) & ready-to-disburse count (APPROVED_SS)
        $pendingVouchersCount = 0;
        $readyDisburseCount = 0;
        if ($storeId && $canViewStoreFinancials) {
            $pendingVouchersCount = PettyCashVoucher::where('status', PettyCashVoucher::STATUS_SUBMITTED)
                ->count();
            $readyDisburseCount = PettyCashVoucher::where('status', PettyCashVoucher::STATUS_APPROVED_SS)
                ->count();
        }

        // BRI allocation summary & pending outflows count
        $pendingOutflowsCount = 0;
        $totalBriAllocationCents = 0;
        $activeBriEntitiesCount = 0;
        if ($storeId && $canViewStoreFinancials) {
            $pendingOutflowsCount = BriFundPosting::where('status', BriFundPosting::STATUS_PENDING_SS)
                ->count();
            $categoryBalances = $this->briBalanceService->getAllCategoryBalances($storeId);
            $totalBriAllocationCents = (int) ($categoryBalances['TOTAL'] ?? 0);
            $activeBriEntitiesCount = $this->briBalanceService
                ->getEntitiesWithBalances($storeId)
                ->filter(fn (array $entity): bool => ($entity['running_balance_cents'] ?? 0) > 0)
                ->count();
        }

        // Last opname session
        $lastOpname = null;
        if ($storeId && $canViewStoreFinancials) {
            $session = CashOpnameSession::latest('created_at')->first();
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
        }

        // Recent activity feed (last 5 audit logs for this store)
        $recentActivity = [];
        if ($storeId && $canViewStoreFinancials) {
            $recentActivity = AuditLog::where('store_id', $storeId)
                ->with('performedBy:id,name,nik')
                ->latest('created_at')
                ->limit(5)
                ->get()
                ->map(fn (AuditLog $log) => [
                    'id' => $log->id,
                    'action' => $log->action,
                    'entity_name' => $log->entity_name,
                    'entity_id' => $log->entity_id,
                    'performer' => $log->performedBy?->name ?? 'System',
                    'performer_nik' => $log->performedBy?->nik,
                    'created_at' => $log->created_at->toIso8601String(),
                ])
                ->toArray();
        }

        // Disbursed vouchers waiting for recap vs recapped awaiting HO reimbursement (Two-Stage Rule 12)
        $disbursedPendingSettlementCents = 0;
        $unsettledVouchersCount = 0;
        $pendingReimbursementCents = 0;
        $pendingReimbursementSettlementsCount = 0;
        if ($storeId && $canViewStoreFinancials) {
            $unsettledQuery = PettyCashVoucher::where('status', PettyCashVoucher::STATUS_DISBURSED)
                ->whereNull('settlement_id');
            $disbursedPendingSettlementCents = (int) (clone $unsettledQuery)->sum('amount_cents');
            $unsettledVouchersCount = (clone $unsettledQuery)->count();

            $pendingReimbursementCents = (int) PettyCashVoucher::where('status', PettyCashVoucher::STATUS_DISBURSED)
                ->whereNotNull('settlement_id')
                ->sum('amount_cents');
            $pendingReimbursementSettlementsCount = PettyCashSettlement::where('status', PettyCashSettlement::STATUS_SUBMITTED)
                ->count();
        }
        $totalOutstandingBonCents = $disbursedPendingSettlementCents + $pendingReimbursementCents;
        $estimatedPhysicalCashCents = max(0, $imprestCents - $totalOutstandingBonCents);
        $burnRatePercentage = $imprestCents > 0
            ? min(100, (int) round(($totalOutstandingBonCents / $imprestCents) * 100))
            : 0;

        // Today's opname session check, falling back to any still-open (unapproved) session so Dashboard stays in sync with /opname/active
        $todayOpname = null;
        if ($storeId && $canViewStoreFinancials) {
            $todaySession = CashOpnameSession::where(function ($query) {
                $query->whereDate('date', today())
                    ->orWhereDate('created_at', today());
            })
                ->latest('created_at')
                ->first();

            $activeSession = $todaySession ?? CashOpnameSession::whereIn('status', [
                CashOpnameSession::STATUS_DRAFT,
                CashOpnameSession::STATUS_SUBMITTED,
                CashOpnameSession::STATUS_CONFIRMED_PIC,
                CashOpnameSession::STATUS_VERIFIED_SS,
            ])
                ->latest('created_at')
                ->first();

            if ($activeSession) {
                $sessionDate = $activeSession->date ?? $activeSession->created_at;
                $isToday = $todaySession !== null;
                $todayOpname = [
                    'id' => $activeSession->id,
                    'session_number' => $activeSession->opname_number ?? 'OPN-'.substr($activeSession->id, 0, 8),
                    'status' => $activeSession->status,
                    'variance_status' => $activeSession->variance_status,
                    'physical_total_cents' => (int) ($activeSession->physical_total_cents ?? 0),
                    'current_variance_cents' => (int) ($activeSession->current_variance_cents ?? 0),
                    'opname_type' => $activeSession->opname_type ?? CashOpnameSession::TYPE_KAS_KECIL,
                    'date_formatted' => $sessionDate->copy()->locale('id')->translatedFormat('d M Y'),
                    'is_today' => $isToday,
                ];
            }
        }

        // Aging vouchers (> 3 days disbursed without settlement)
        $agingVouchersCount = 0;
        $agingVouchersAmountCents = 0;
        if ($storeId && $canViewStoreFinancials) {
            $agingQuery = PettyCashVoucher::where('status', PettyCashVoucher::STATUS_DISBURSED)
                ->whereNull('settlement_id')
                ->where('created_at', '<', now()->subDays(3));

            $agingVouchersCount = $agingQuery->count();
            $agingVouchersAmountCents = (int) $agingQuery->sum('amount_cents');
        }

        // Category breakdown of spending for current month
        $categoryBreakdown = [];
        if ($storeId && $canViewStoreFinancials) {
            $monthVouchers = PettyCashVoucher::whereIn('status', [
                PettyCashVoucher::STATUS_DISBURSED,
                PettyCashVoucher::STATUS_SETTLED,
            ])
                ->whereMonth('created_at', now()->month)
                ->whereYear('created_at', now()->year)
                ->get();

            $totalMonthSpentCents = $monthVouchers->sum('amount_cents');

            if ($totalMonthSpentCents > 0) {
                $categoryNames = PettyCashCategory::pluck('name', 'code')->toArray();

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
        }

        // Requester roles (SOA, ME, CS, BM) specific: My Recent Vouchers and Status Summary
        $myRecentVouchers = [];
        $myVouchersSummary = [
            'approved_ready' => 0,
            'in_review' => 0,
            'rejected' => 0,
            'refund_pending' => 0,
        ];
        if ($user->isRequesterRole()) {
            $myRecentVouchers = PettyCashVoucher::where('requester_id', $user->id)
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

            $myVouchersSummary['approved_ready'] = PettyCashVoucher::where('requester_id', $user->id)
                ->whereIn('status', ['APPROVED', PettyCashVoucher::STATUS_APPROVED_SS])
                ->count();

            $myVouchersSummary['in_review'] = PettyCashVoucher::where('requester_id', $user->id)
                ->whereIn('status', [PettyCashVoucher::STATUS_SUBMITTED, 'PENDING_SS'])
                ->count();

            $myVouchersSummary['refund_pending'] = PettyCashVoucher::where('requester_id', $user->id)
                ->where('status', PettyCashVoucher::STATUS_REJECTED_REFUND_PENDING)
                ->count();

            $myVouchersSummary['rejected'] = PettyCashVoucher::where('requester_id', $user->id)
                ->whereIn('status', [
                    PettyCashVoucher::STATUS_REJECTED,
                    PettyCashVoucher::STATUS_REJECTED_REFUND_PENDING,
                ])
                ->count();
        }

        return Inertia::render('Dashboard', [
            'dashboardData' => [
                'imprest_cents' => $imprestCents,
                'pending_vouchers_count' => $pendingVouchersCount,
                'ready_disburse_count' => $readyDisburseCount,
                'pending_outflows_count' => $pendingOutflowsCount,
                'total_bri_allocation_cents' => $totalBriAllocationCents,
                'active_bri_entities_count' => $activeBriEntitiesCount,
                'last_opname' => $lastOpname,
                'recent_activity' => $recentActivity,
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
                'my_recent_vouchers' => $myRecentVouchers,
                'my_vouchers_summary' => $myVouchersSummary,
            ],
        ]);
    }
}
