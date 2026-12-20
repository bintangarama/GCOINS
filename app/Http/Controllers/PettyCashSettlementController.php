<?php

namespace App\Http\Controllers;

use App\Actions\Voucher\CancelSettlementAction;
use App\Actions\Voucher\ConfirmSettlementReimbursementAction;
use App\Exports\PettyCashMatrixRecapExport;
use App\Http\Requests\Voucher\CancelSettlementRequest;
use App\Http\Requests\Voucher\ConfirmSettlementReimbursementRequest;
use App\Models\PettyCashCategory;
use App\Models\PettyCashSettlement;
use App\Models\Store;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class PettyCashSettlementController extends Controller
{
    /**
     * Display a listing of settlement recaps.
     */
    public function index(Request $request): Response
    {
        $currentUser = $request->user();
        $isSystemAdmin = $currentUser->role === 'SYSTEM_ADMIN';
        $selectedStoreId = $isSystemAdmin && $request->filled('store_id') && $request->input('store_id') !== 'ALL'
            ? (string) $request->input('store_id')
            : null;

        if (! in_array($currentUser->role, ['SAC', 'SS', 'SM', 'SYSTEM_ADMIN'], true)) {
            abort(403, __('Anda tidak memiliki hak akses untuk melihat daftar rekap penyelesaian kas kecil.'));
        }

        $query = PettyCashSettlement::with(['store:id,code,name', 'settledBy:id,name,nik', 'reimbursedBy:id,name,nik'])
            ->withCount('vouchers')
            ->latest('created_at');

        if ($isSystemAdmin && $selectedStoreId) {
            $query->where('store_id', $selectedStoreId);
        }

        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where('settlement_number', 'like', "%{$search}%");
        }

        if ($request->filled('status') && in_array($request->input('status'), PettyCashSettlement::STATUSES, true)) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('date_from')) {
            $query->whereDate('created_at', '>=', $request->input('date_from'));
        }

        if ($request->filled('date_to')) {
            $query->whereDate('created_at', '<=', $request->input('date_to'));
        }

        $perPage = $this->resolvePerPage($request);
        $settlements = $query->paginate($perPage)->withQueryString();

        $pendingQuery = PettyCashSettlement::where('status', PettyCashSettlement::STATUS_SUBMITTED)
            ->when($isSystemAdmin && $selectedStoreId, fn ($q) => $q->where('store_id', $selectedStoreId));
        $pendingSummary = [
            'count' => (clone $pendingQuery)->count(),
            'total_amount_cents' => (int) (clone $pendingQuery)->sum('total_amount_cents'),
        ];

        $stores = $isSystemAdmin
            ? Store::orderBy('code')->get(['id', 'code', 'name', 'is_active'])
            : [];

        return Inertia::render('Voucher/SettlementIndex', [
            'settlements' => $settlements,
            'stores' => $stores,
            'filters' => array_merge(
                $request->only(['search', 'status', 'date_from', 'date_to']),
                ['store_id' => $isSystemAdmin ? ($selectedStoreId ?? '') : '']
            ),
            'pendingSummary' => $pendingSummary,
            'canConfirmReimbursement' => $currentUser->role === 'SAC',
        ]);
    }

    /**
     * Display the specified settlement recap with matrix columnar data.
     */
    public function show(Request $request, PettyCashSettlement $settlement): Response
    {
        $currentUser = $request->user();

        if (! in_array($currentUser->role, ['SAC', 'SS', 'SM', 'SYSTEM_ADMIN'], true)) {
            abort(403, __('Anda tidak memiliki hak akses untuk melihat detail rekap kas kecil.'));
        }

        if ($currentUser->role !== 'SYSTEM_ADMIN' && $currentUser->store_id !== $settlement->store_id) {
            abort(403);
        }

        $settlement->load([
            'store',
            'settledBy',
            'reimbursedBy:id,name,nik',
            'vouchers' => function ($q) {
                $q->with(['requester:id,name,nik', 'approvedBy:id,name,nik'])->orderBy('disbursed_at')->orderBy('created_at');
            },
        ]);

        $dbCategories = PettyCashCategory::forStore($settlement->store_id)
            ->active()
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['code', 'name', 'sort_order']);

        $categoryMap = [];
        foreach ($dbCategories as $cat) {
            $categoryMap[$cat->code] = [
                'code' => $cat->code,
                'name' => $cat->name,
            ];
        }

        // Include any categories present in vouchers
        foreach ($settlement->vouchers as $v) {
            if (! isset($categoryMap[$v->category])) {
                $categoryMap[$v->category] = [
                    'code' => $v->category,
                    'name' => $v->category,
                ];
            }
        }

        $orderedCategories = array_values($categoryMap);

        // Find store manager for signature block (prefer active SM for this store)
        $storeManager = User::where('store_id', $settlement->store_id)
            ->where('role', 'SM')
            ->orderByDesc('is_active')
            ->first(['id', 'name', 'nik', 'role']);

        return Inertia::render('Voucher/SettlementDetail', [
            'settlement' => $settlement,
            'categories' => $orderedCategories,
            'storeManager' => $storeManager,
            'canConfirmReimbursement' => $currentUser->role === 'SAC' && $settlement->isPendingReimbursement(),
        ]);
    }

    /**
     * Confirm reimbursement funds received from Head Office (SAC only).
     */
    public function confirmReimbursement(
        ConfirmSettlementReimbursementRequest $request,
        PettyCashSettlement $settlement,
        ConfirmSettlementReimbursementAction $action
    ): RedirectResponse {
        $currentUser = $request->user();

        if ($currentUser->store_id !== $settlement->store_id) {
            abort(403, __('Anda tidak berwenang mengonfirmasi rekapitulasi dari toko lain.'));
        }

        $updated = $action->execute(
            settlement: $settlement,
            actor: $currentUser,
            reimbursedDate: $request->validated('reimbursed_date'),
            reimbursementNotes: $request->validated('reimbursement_notes'),
            ipAddress: $request->ip()
        );

        return redirect()
            ->back()
            ->with(
                'success',
                "Pencairan dana dari pusat untuk rekap {$updated->settlement_number} berhasil dikonfirmasi. Seluruh bon kini berstatus Selesai Direkap."
            );
    }

    /**
     * Export settlement recap to Excel matrix format.
     */
    public function exportExcel(Request $request, PettyCashSettlement $settlement): BinaryFileResponse
    {
        $currentUser = $request->user();

        if (! in_array($currentUser->role, ['SAC', 'SS', 'SM', 'SYSTEM_ADMIN'], true)) {
            abort(403, __('Anda tidak memiliki hak akses untuk mengekspor rekap kas kecil.'));
        }

        if ($currentUser->role !== 'SYSTEM_ADMIN' && $currentUser->store_id !== $settlement->store_id) {
            abort(403);
        }

        $cleanNumber = str_replace(['/', '\\'], '-', $settlement->settlement_number);
        $filename = "Rekap-Kas-Kecil-{$cleanNumber}.xlsx";

        return Excel::download(new PettyCashMatrixRecapExport($settlement), $filename);
    }

    /**
     * Cancel / undo a settlement recap.
     */
    public function destroy(
        CancelSettlementRequest $request,
        PettyCashSettlement $settlement,
        CancelSettlementAction $action
    ): RedirectResponse {
        $currentUser = $request->user();

        if ($currentUser->role !== 'SYSTEM_ADMIN' && $currentUser->store_id !== $settlement->store_id) {
            abort(403, __('Anda tidak berwenang membatalkan rekapitulasi dari toko lain.'));
        }

        $settlementNumber = $settlement->settlement_number;
        $revertedVouchers = $action->execute(
            settlement: $settlement,
            actor: $currentUser,
            reason: $request->validated('reason'),
            ipAddress: $request->ip()
        );

        return redirect()->route('vouchers.settlements.index')->with(
            'success',
            "Rekapitulasi {$settlementNumber} berhasil dibatalkan. Sebanyak {$revertedVouchers->count()} voucher dikembalikan ke status DISBURSED."
        );
    }
}
