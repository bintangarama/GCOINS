<?php

namespace App\Http\Controllers;

use App\Actions\Voucher\ApproveVoucherAction;
use App\Actions\Voucher\BatchSettleVouchersAction;
use App\Actions\Voucher\BulkApproveVouchersAction;
use App\Actions\Voucher\BulkDisburseVouchersAction;
use App\Actions\Voucher\BulkReissueVouchersAction;
use App\Actions\Voucher\CancelVoucherAction;
use App\Actions\Voucher\CreateVoucherAction;
use App\Actions\Voucher\DeleteVoucherAction;
use App\Actions\Voucher\DisburseVoucherAction;
use App\Actions\Voucher\RecallVoucherAction;
use App\Actions\Voucher\ReclassifyVoucherCategoryAction;
use App\Actions\Voucher\RefundVoucherAction;
use App\Actions\Voucher\ReissueVoucherAction;
use App\Actions\Voucher\RejectVoucherAction;
use App\Actions\Voucher\SubmitVoucherAction;
use App\Actions\Voucher\UpdateVoucherAction;
use App\Exceptions\ForbiddenSelfApprovalException;
use App\Exports\VoucherRecapExport;
use App\Http\Requests\Voucher\BatchSettleVoucherRequest;
use App\Http\Requests\Voucher\ReclassifyVoucherCategoryRequest;
use App\Http\Requests\Voucher\RejectVoucherRequest;
use App\Http\Requests\Voucher\StoreVoucherRequest;
use App\Http\Requests\Voucher\UpdateVoucherRequest;
use App\Models\BriSubLedger;
use App\Models\CashOpnameSession;
use App\Models\PettyCashCategory;
use App\Models\PettyCashVoucher;
use App\Models\Store;
use App\Models\StoreOpnameConfig;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class VoucherController extends Controller
{
    /**
     * Export petty cash vouchers to Excel (.xlsx) (FR-RPT-03).
     */
    public function export(Request $request): BinaryFileResponse
    {
        Gate::authorize('export', PettyCashVoucher::class);

        $user = $request->user();
        $isSystemAdmin = $user->role === 'SYSTEM_ADMIN';
        $requestedStoreId = $request->query('store_id');
        $storeId = $isSystemAdmin
            ? ($requestedStoreId && $requestedStoreId !== 'ALL' ? (string) $requestedStoreId : null)
            : $user->store_id;

        $store = $storeId ? Store::find($storeId) : null;
        $storeCode = $store?->code ?? ($isSystemAdmin ? 'ALL-STORES' : 'STORE');
        $filters = $request->only(['status', 'category', 'requester_id', 'date_from', 'date_to', 'search', 'voucher_ids']);

        $filename = "Voucher-Recap-{$storeCode}-".now()->format('Ymd-His').'.xlsx';

        return Excel::download(new VoucherRecapExport($storeId, $filters), $filename);
    }

    /**
     * Display a paginated listing of petty cash vouchers with filters.
     */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', PettyCashVoucher::class);

        $currentUser = $request->user();
        $isRequester = $currentUser->isRequesterRole();
        $isSystemAdmin = $currentUser->role === 'SYSTEM_ADMIN';
        $selectedStoreId = $isSystemAdmin && $request->filled('store_id') && $request->input('store_id') !== 'ALL'
            ? (string) $request->input('store_id')
            : null;

        $query = PettyCashVoucher::with([
            'store:id,code,name',
            'requester',
            'approvedBy',
            'disbursedBy',
            'settlement:id,settlement_number,status',
            'reissuedFrom:id,voucher_number,status',
            'activeReissue:id,voucher_number,status,reissued_from_voucher_id',
        ]);

        if ($isSystemAdmin && $selectedStoreId) {
            $query->where('store_id', $selectedStoreId);
        }

        if ($isRequester) {
            $query->where('requester_id', $currentUser->id);
        } elseif ($currentUser->role !== 'SYSTEM_ADMIN') {
            $query->where(function ($q) use ($currentUser) {
                $q->where('status', '!=', PettyCashVoucher::STATUS_DRAFT)
                    ->orWhere('requester_id', $currentUser->id)
                    ->orWhereNotNull('reissued_from_voucher_id');
            });
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        if ($request->filled('category')) {
            $query->where('category', $request->input('category'));
        }

        if (! $isRequester && $request->filled('requester_id')) {
            $query->where('requester_id', $request->input('requester_id'));
        }

        if ($request->filled('date_from')) {
            $dateFrom = $request->input('date_from');
            $query->where(function ($q) use ($dateFrom) {
                $q->whereDate('receipt_date', '>=', $dateFrom)
                    ->orWhere(fn ($sq) => $sq->whereNull('receipt_date')->whereDate('created_at', '>=', $dateFrom));
            });
        }

        if ($request->filled('date_to')) {
            $dateTo = $request->input('date_to');
            $query->where(function ($q) use ($dateTo) {
                $q->whereDate('receipt_date', '<=', $dateTo)
                    ->orWhere(fn ($sq) => $sq->whereNull('receipt_date')->whereDate('created_at', '<=', $dateTo));
            });
        }

        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(function ($q) use ($search) {
                $q->where('voucher_number', 'like', "%{$search}%")
                    ->orWhere('purpose', 'like', "%{$search}%");
            });
        }

        $sort = $request->query('sort', 'created_at');
        $direction = strtolower($request->query('direction', 'desc')) === 'asc' ? 'asc' : 'desc';

        $allowedSorts = [
            'voucher_number' => 'voucher_number',
            'amount_cents' => 'amount_cents',
            'receipt_date' => 'receipt_date',
            'status' => 'status',
            'category' => 'category',
            'created_at' => 'created_at',
        ];

        if ($sort === 'voucher_number') {
            $query->orderByRaw("CASE WHEN INSTR(voucher_number, '-') = 5 THEN 1 ELSE 0 END {$direction}")
                ->orderByRaw("CASE WHEN INSTR(voucher_number, '-') = 5 THEN SUBSTR(voucher_number, 1, 4) ELSE '' END {$direction}")
                ->orderByRaw("CASE WHEN INSTR(voucher_number, '-') = 5 THEN CAST(SUBSTR(voucher_number, 6) AS INTEGER) ELSE 0 END {$direction}")
                ->orderBy('voucher_number', $direction);
        } elseif (array_key_exists($sort, $allowedSorts)) {
            $query->orderBy($allowedSorts[$sort], $direction);
        } else {
            $query->latest('created_at');
        }

        $perPage = $this->resolvePerPage($request);
        $vouchers = $query->paginate($perPage)->withQueryString();

        $requesterStoreId = $isSystemAdmin ? $selectedStoreId : $currentUser->store_id;
        $requesters = $isRequester
            ? collect()
            : User::query()
                ->when($requesterStoreId, fn ($q) => $q->where('store_id', $requesterStoreId))
                ->when($isSystemAdmin && ! $requesterStoreId, fn ($q) => $q->whereNotNull('store_id'))
                ->where('is_active', true)
                ->select('id', 'name', 'nik', 'role')
                ->orderBy('name')
                ->get();

        $categoriesQuery = $isSystemAdmin && ! $selectedStoreId
            ? PettyCashCategory::query()
            : PettyCashCategory::forStore($isSystemAdmin ? $selectedStoreId : $currentUser->store_id);

        $categories = $categoriesQuery
            ->active()
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'code', 'name'])
            ->unique('code')
            ->values();

        if ($categories->isEmpty()) {
            $categories = collect(PettyCashVoucher::CATEGORIES)->map(fn ($c) => [
                'id' => $c,
                'code' => $c,
                'name' => $c,
            ]);
        }

        $stores = $isSystemAdmin
            ? Store::orderBy('code')->get(['id', 'code', 'name', 'is_active'])
            : [];

        return Inertia::render('Voucher/Index', [
            'vouchers' => $vouchers,
            'filters' => array_merge(
                $request->only($isRequester
                    ? ['status', 'category', 'date_from', 'date_to', 'search']
                    : ['status', 'category', 'requester_id', 'date_from', 'date_to', 'search']),
                [
                    'store_id' => $isSystemAdmin ? ($selectedStoreId ?? '') : '',
                    'sort' => $sort,
                    'direction' => $direction,
                ]
            ),
            'categories' => $categories,
            'requesters' => $requesters,
            'stores' => $stores,
        ]);
    }

    /**
     * Show the form for creating a new voucher.
     */
    public function create(Request $request): Response
    {
        Gate::authorize('create', PettyCashVoucher::class);

        $currentUser = $request->user();
        $imprestFundCents = 500000000;

        if ($currentUser->store_id) {
            $config = StoreOpnameConfig::where('store_id', $currentUser->store_id)
                ->where('opname_type', 'KAS_KECIL')
                ->first();
            if ($config) {
                $imprestFundCents = $config->imprest_fund_cents;
            }
        }

        $categories = PettyCashCategory::forStore($currentUser->store_id)
            ->active()
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'code', 'name']);

        if ($categories->isEmpty()) {
            $categories = collect(PettyCashVoucher::CATEGORIES)->map(fn ($c) => [
                'id' => $c,
                'code' => $c,
                'name' => $c,
            ]);
        }

        $pendingBankFee = null;
        if ($currentUser->store_id && $currentUser->role === 'SAC') {
            $fromSubLedgerId = $request->query('from_sub_ledger');
            $subLedgerQuery = BriSubLedger::query()
                ->whereHas('session', function ($q) use ($currentUser) {
                    $q->where('store_id', $currentUser->store_id)
                        ->where('opname_type', CashOpnameSession::TYPE_KAS_KECIL);
                })
                ->with('session:id,opname_number,date,status')
                ->where('bank_admin_fee_cents', '>', 0)
                ->whereNull('cleared_by_voucher_id');

            $targetSubLedger = $fromSubLedgerId
                ? (clone $subLedgerQuery)->where('id', $fromSubLedgerId)->first()
                : $subLedgerQuery->latest('updated_at')->first();

            if ($targetSubLedger) {
                $pendingBankFee = [
                    'sub_ledger_id' => $targetSubLedger->id,
                    'opname_number' => $targetSubLedger->session?->opname_number,
                    'amount_cents' => (int) $targetSubLedger->bank_admin_fee_cents,
                    'notes' => $targetSubLedger->bank_admin_fee_notes,
                    'auto_apply' => (bool) $fromSubLedgerId,
                ];
            }
        }

        return Inertia::render('Voucher/Create', [
            'categories' => $categories,
            'imprestFundCents' => $imprestFundCents,
            'pendingBankFee' => $pendingBankFee,
        ]);
    }

    /**
     * Store a newly created voucher.
     */
    public function store(StoreVoucherRequest $request, CreateVoucherAction $action): RedirectResponse
    {
        $data = $request->validated();
        if ($request->user()->role !== 'SAC') {
            $data['clears_sub_ledger_id'] = null;
        }
        if ($request->hasFile('receipt_image')) {
            $data['receipt_image'] = $request->file('receipt_image');
        }
        if ($request->hasFile('item_photo')) {
            $data['item_photo'] = $request->file('item_photo');
        }

        $voucher = $action->execute($data, $request->user(), $request->ip());

        $message = $voucher->status === PettyCashVoucher::STATUS_SUBMITTED
            ? "Voucher {$voucher->voucher_number} berhasil diajukan untuk ditinjau."
            : "Voucher {$voucher->voucher_number} berhasil disimpan sebagai draft.";

        return redirect()->route('vouchers.show', $voucher)->with('success', $message);
    }

    /**
     * Show the form for editing an existing DRAFT voucher.
     */
    public function edit(Request $request, PettyCashVoucher $voucher): Response
    {
        Gate::authorize('update', $voucher);

        $currentUser = $request->user();
        $imprestFundCents = 500000000;

        if ($currentUser->store_id) {
            $config = StoreOpnameConfig::where('store_id', $currentUser->store_id)
                ->where('opname_type', 'KAS_KECIL')
                ->first();
            if ($config) {
                $imprestFundCents = $config->imprest_fund_cents;
            }
        }

        $categories = PettyCashCategory::forStore($currentUser->store_id)
            ->active()
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'code', 'name']);

        if ($categories->isEmpty()) {
            $categories = collect(PettyCashVoucher::CATEGORIES)->map(fn ($c) => [
                'id' => $c,
                'code' => $c,
                'name' => $c,
            ]);
        }

        return Inertia::render('Voucher/Edit', [
            'voucher' => $voucher,
            'categories' => $categories,
            'imprestFundCents' => $imprestFundCents,
        ]);
    }

    /**
     * Update an existing DRAFT voucher (and optionally submit it).
     */
    public function update(
        UpdateVoucherRequest $request,
        PettyCashVoucher $voucher,
        UpdateVoucherAction $action
    ): RedirectResponse {
        $data = $request->validated();
        if ($request->user()->role !== 'SAC') {
            $data['clears_sub_ledger_id'] = null;
        }
        if ($request->hasFile('receipt_image')) {
            $data['receipt_image'] = $request->file('receipt_image');
        }
        if ($request->hasFile('item_photo')) {
            $data['item_photo'] = $request->file('item_photo');
        }

        $updated = $action->execute($voucher, $data, $request->user(), $request->ip());

        $message = $updated->status === PettyCashVoucher::STATUS_SUBMITTED
            ? "Voucher {$updated->voucher_number} berhasil diperbarui dan diajukan untuk ditinjau."
            : "Perubahan draft voucher {$updated->voucher_number} berhasil disimpan.";

        return redirect()->route('vouchers.show', $updated)->with('success', $message);
    }

    /**
     * Display the specified voucher with relations, timeline, and capabilities.
     */
    public function show(Request $request, PettyCashVoucher $voucher): Response
    {
        Gate::authorize('view', $voucher);

        $currentUser = $request->user();

        $voucher->load([
            'store',
            'requester',
            'approvedBy',
            'disbursedBy',
            'settlement:id,settlement_number,status,reimbursed_at',
            'reissuedFrom:id,voucher_number,status',
            'activeReissue:id,voucher_number,status,reissued_from_voucher_id',
            'attachments',
            'auditLogs.performedBy',
        ]);

        return Inertia::render('Voucher/Show', [
            'voucher' => $voucher,
            'categories' => $this->resolveStoreCategories($voucher->store_id),
            'can' => [
                'update' => $currentUser->can('update', $voucher),
                'delete' => $currentUser->can('delete', $voucher),
                'submit' => $currentUser->can('submit', $voucher),
                'recall' => $currentUser->can('recall', $voucher),
                'reclassifyCategory' => $currentUser->can('reclassifyCategory', $voucher),
                'approve' => $currentUser->can('approve', $voucher),
                'reject' => $currentUser->can('reject', $voucher),
                'disburse' => $currentUser->can('disburse', $voucher),
                'settle' => $currentUser->can('settle', $voucher),
                'cancel' => $currentUser->can('cancel', $voucher),
                'refund' => $currentUser->can('refund', $voucher),
                'reissue' => $currentUser->can('reissue', $voucher),
            ],
        ]);
    }

    /**
     * Remove (soft delete) the specified voucher draft.
     */
    public function destroy(Request $request, PettyCashVoucher $voucher, DeleteVoucherAction $action): RedirectResponse
    {
        Gate::authorize('delete', $voucher);

        $action->execute($voucher, $request->user(), $request->ip());

        return redirect()->route('vouchers.index')->with('success', 'Draft voucher berhasil dihapus.');
    }

    /**
     * Submit draft voucher for review.
     */
    public function submit(Request $request, PettyCashVoucher $voucher, SubmitVoucherAction $action): RedirectResponse
    {
        Gate::authorize('submit', $voucher);

        $action->execute($voucher, $request->user(), $request->ip());

        return redirect()->route('vouchers.show', $voucher)->with('success', 'Voucher berhasil diajukan untuk ditinjau.');
    }

    /**
     * Recall (withdraw) a submitted voucher back to DRAFT by its original requester.
     */
    public function recall(Request $request, PettyCashVoucher $voucher, RecallVoucherAction $action): RedirectResponse
    {
        Gate::authorize('recall', $voucher);

        $action->execute($voucher, $request->user(), $request->ip());

        return redirect()
            ->route('vouchers.show', $voucher)
            ->with('success', 'Pengajuan voucher berhasil ditarik kembali ke Draft. Anda sekarang dapat mengedit atau menghapus draft ini.');
    }

    /**
     * Reclassify a voucher's expense category prior to settlement.
     */
    public function reclassifyCategory(
        ReclassifyVoucherCategoryRequest $request,
        PettyCashVoucher $voucher,
        ReclassifyVoucherCategoryAction $action
    ): RedirectResponse {
        $oldCategory = $voucher->category;
        $updated = $action->execute(
            $voucher,
            $request->validated('category'),
            $request->user(),
            $request->ip(),
            $request->validated('reason')
        );

        if ($oldCategory === $updated->category) {
            return redirect()->back()->with('info', 'Kategori voucher tidak berubah.');
        }

        return redirect()
            ->back()
            ->with('success', "Kategori voucher {$updated->voucher_number} berhasil diubah dari {$oldCategory} menjadi {$updated->category}.");
    }

    /**
     * Approve a submitted voucher.
     */
    public function approve(Request $request, PettyCashVoucher $voucher, ApproveVoucherAction $action): RedirectResponse
    {
        Gate::authorize('approve', $voucher);

        $action->execute($voucher, $request->user(), $request->ip());

        return redirect()->route('vouchers.show', $voucher)->with('success', 'Voucher berhasil disetujui.');
    }

    /**
     * Reject a voucher.
     */
    public function reject(RejectVoucherRequest $request, PettyCashVoucher $voucher, RejectVoucherAction $action): RedirectResponse
    {
        Gate::authorize('reject', $voucher);

        $action->execute($voucher, $request->validated('reason'), $request->user(), $request->ip());

        return redirect()->route('vouchers.show', $voucher)->with('success', 'Voucher berhasil ditolak.');
    }

    /**
     * Disburse cash for an approved voucher (SAC only).
     */
    public function disburse(Request $request, PettyCashVoucher $voucher, DisburseVoucherAction $action): RedirectResponse
    {
        Gate::authorize('disburse', $voucher);

        $action->execute($voucher, $request->user(), $request->ip());

        return redirect()->route('vouchers.show', $voucher)->with('success', 'Kas kecil berhasil dicairkan.');
    }

    /**
     * Cancel voucher post-disbursement.
     */
    public function cancel(RejectVoucherRequest $request, PettyCashVoucher $voucher, CancelVoucherAction $action): RedirectResponse
    {
        Gate::authorize('cancel', $voucher);

        $action->execute($voucher, $request->validated('reason'), $request->user(), $request->ip());

        return redirect()->route('vouchers.show', $voucher)->with('warning', 'Voucher dibatalkan. Menunggu pengembalian dana fisik ke kasir.');
    }

    /**
     * Confirm refund of cash (SAC only).
     */
    public function refund(Request $request, PettyCashVoucher $voucher, RefundVoucherAction $action): RedirectResponse
    {
        Gate::authorize('refund', $voucher);

        $action->execute($voucher, $request->user(), $request->ip());

        return redirect()->route('vouchers.show', $voucher)->with('success', 'Pengembalian kas telah dikonfirmasi.');
    }

    /**
     * Reissue a REFUNDED voucher as a brand-new voucher with copied data & attachments.
     */
    public function reissue(Request $request, PettyCashVoucher $voucher, ReissueVoucherAction $action): RedirectResponse
    {
        Gate::authorize('reissue', $voucher);

        $currentUser = $request->user();
        $asSubmitted = in_array($currentUser->role, ['SAC', 'SM'], true)
            && $request->boolean('submit_immediately', true);

        $newVoucher = $action->execute($voucher, $currentUser, $asSubmitted, $request->ip());

        if ($newVoucher->status === PettyCashVoucher::STATUS_SUBMITTED) {
            return redirect()
                ->route('vouchers.show', $newVoucher)
                ->with('success', "Bon {$newVoucher->voucher_number} berhasil diajukan ulang dari {$voucher->voucher_number}.");
        }

        if ($newVoucher->requester_id === $currentUser->id) {
            return redirect()
                ->route('vouchers.edit', $newVoucher)
                ->with('success', "Draft pengajuan ulang {$newVoucher->voucher_number} berhasil dibuat dari {$voucher->voucher_number}. Silakan periksa data dan lampiran sebelum mengajukan.");
        }

        return redirect()
            ->route('vouchers.show', $newVoucher)
            ->with('warning', "Draft pengajuan ulang {$newVoucher->voucher_number} dibuat karena bon asal tidak memiliki lampiran kuitansi. Pemohon asli perlu melampirkan kuitansi lalu mengajukan bon ini.");
    }

    /**
     * Bulk reissue multiple REFUNDED vouchers directly to SUBMITTED status (SAC / SM only).
     */
    public function bulkReissue(Request $request, BulkReissueVouchersAction $action): RedirectResponse
    {
        $request->validate([
            'voucher_ids' => ['required', 'array', 'min:1'],
            'voucher_ids.*' => ['required', 'string'],
        ]);

        $currentUser = $request->user();
        if (! in_array($currentUser->role, ['SAC', 'SM'], true)) {
            abort(403, 'Anda tidak memiliki hak untuk mengajukan ulang bon secara massal.');
        }

        try {
            $result = $action->execute(
                $request->input('voucher_ids'),
                $currentUser,
                $request->ip()
            );

            $createdCount = $result['created']->count();
            $skippedCount = $result['skipped_count'];

            if ($createdCount === 0) {
                return redirect()->back()->with(
                    'warning',
                    'Tidak ada bon terpilih yang memenuhi syarat pengajuan ulang (harus berstatus Dana Dikembalikan, memiliki bukti kuitansi, dan belum pernah diajukan ulang).'
                );
            }

            $message = $skippedCount > 0
                ? "{$createdCount} bon berhasil diajukan ulang dengan nomor baru ({$skippedCount} bon lain dilewati otomatis)."
                : "{$createdCount} bon berhasil diajukan ulang dengan nomor baru dan siap diverifikasi.";

            return redirect()->back()->with('success', $message);
        } catch (\Throwable $e) {
            return redirect()->back()->with('error', 'Gagal memproses pengajuan ulang massal: '.$e->getMessage());
        }
    }

    /**
     * Bulk disburse multiple approved vouchers (SAC only).
     */
    public function bulkDisburse(Request $request, BulkDisburseVouchersAction $action): RedirectResponse
    {
        $request->validate([
            'voucher_ids' => ['required', 'array', 'min:1'],
            'voucher_ids.*' => ['required', 'string'],
        ]);

        $currentUser = $request->user();
        if ($currentUser->role !== 'SAC') {
            abort(403, 'Hanya SAC yang berwenang mencairkan bon kas kecil secara massal.');
        }

        try {
            $disbursed = $action->execute(
                $request->input('voucher_ids'),
                $currentUser,
                $request->ip()
            );

            if ($disbursed->isEmpty()) {
                return redirect()->back()->with(
                    'warning',
                    'Tidak ada bon berstatus Disetujui (Siap Cair) yang dapat dicairkan dari pilihan Anda.'
                );
            }

            return redirect()->back()->with('success', "{$disbursed->count()} bon berhasil dicairkan sekaligus.");
        } catch (\Throwable $e) {
            return redirect()->back()->with('error', 'Gagal memproses pencairan massal: '.$e->getMessage());
        }
    }

    /**
     * Display pending approvals queue for SS / SAC / SM.
     */
    public function pending(Request $request): Response
    {
        $currentUser = $request->user();

        if (! in_array($currentUser->role, ['SS', 'SAC', 'SM', 'SYSTEM_ADMIN'], true)) {
            abort(403, 'Anda tidak memiliki hak akses ke antrean persetujuan voucher.');
        }

        $query = PettyCashVoucher::with('requester')
            ->where('status', PettyCashVoucher::STATUS_SUBMITTED);

        $sort = $request->query('sort', 'created_at');
        $direction = strtolower($request->query('direction', 'desc')) === 'asc' ? 'asc' : 'desc';

        $allowedSorts = [
            'voucher_number' => 'voucher_number',
            'amount_cents' => 'amount_cents',
            'receipt_date' => 'receipt_date',
            'category' => 'category',
            'created_at' => 'created_at',
        ];

        if ($sort === 'voucher_number') {
            $query->orderByRaw("CASE WHEN INSTR(voucher_number, '-') = 5 THEN 1 ELSE 0 END {$direction}")
                ->orderByRaw("CASE WHEN INSTR(voucher_number, '-') = 5 THEN SUBSTR(voucher_number, 1, 4) ELSE '' END {$direction}")
                ->orderByRaw("CASE WHEN INSTR(voucher_number, '-') = 5 THEN CAST(SUBSTR(voucher_number, 6) AS INTEGER) ELSE 0 END {$direction}")
                ->orderBy('voucher_number', $direction);
        } elseif (array_key_exists($sort, $allowedSorts)) {
            $query->orderBy($allowedSorts[$sort], $direction);
        } else {
            $query->latest('created_at');
        }

        $perPage = $this->resolvePerPage($request);
        $vouchers = $query->paginate($perPage)->withQueryString();

        return Inertia::render('Voucher/Pending', [
            'vouchers' => $vouchers,
            'currentUserId' => $currentUser->id,
            'currentUserRole' => $currentUser->role,
            'filters' => [
                'sort' => $sort,
                'direction' => $direction,
            ],
        ]);
    }

    /**
     * Bulk approve multiple submitted vouchers.
     */
    public function bulkApprove(Request $request, BulkApproveVouchersAction $action): RedirectResponse
    {
        $request->validate([
            'voucher_ids' => ['required', 'array', 'min:1'],
            'voucher_ids.*' => ['required', 'string'],
        ]);

        $currentUser = $request->user();
        if (! in_array($currentUser->role, ['SS', 'SAC', 'SM'], true)) {
            abort(403, 'Anda tidak memiliki hak untuk menyetujui voucher.');
        }

        try {
            $approved = $action->execute(
                $request->input('voucher_ids'),
                $currentUser,
                $request->ip()
            );

            return redirect()->back()->with('success', "{$approved->count()} voucher berhasil disetujui sekaligus.");
        } catch (ForbiddenSelfApprovalException $e) {
            abort(403, $e->getMessage());
        } catch (\Throwable $e) {
            return redirect()->back()->with('error', 'Gagal memproses approval massal: '.$e->getMessage());
        }
    }

    /**
     * Display disbursed vouchers ready for settlement (SAC only).
     */
    public function settlement(Request $request): Response
    {
        $currentUser = $request->user();
        if ($currentUser->role !== 'SAC' && $currentUser->role !== 'SYSTEM_ADMIN') {
            abort(403, 'Hanya SAC yang dapat mengakses halaman penyelesaian voucher.');
        }

        $vouchers = PettyCashVoucher::with(['requester', 'approvedBy', 'disbursedBy'])
            ->where('status', PettyCashVoucher::STATUS_DISBURSED)
            ->whereNull('settlement_id')
            ->latest('disbursed_at')
            ->get();

        return Inertia::render('Voucher/Settlement', [
            'vouchers' => $vouchers,
            'categories' => $this->resolveStoreCategories($currentUser->store_id),
        ]);
    }

    /**
     * Batch settle multiple disbursed vouchers.
     */
    public function batchSettle(BatchSettleVoucherRequest $request, BatchSettleVouchersAction $action): RedirectResponse
    {
        $settled = $action->execute(
            $request->validated('voucher_ids'),
            $request->user(),
            $request->ip(),
            $request->input('notes')
        );

        $settlement = $settled->first()?->settlement;
        $settlementNumber = $settlement?->settlement_number;

        $message = $settlementNumber
            ? "{$settled->count()} bon berhasil direkap dalam dokumen {$settlementNumber} (Menunggu Cair Pusat). Konfirmasi pencairan setelah dana pengganti dari pusat masuk ke rekening BRI."
            : "{$settled->count()} bon berhasil direkap dan menunggu pencairan dari pusat.";

        return redirect()->route('vouchers.settlement')->with([
            'success' => $message,
            'settlement_id' => $settlement?->id,
            'settlement_number' => $settlementNumber,
        ]);
    }

    /**
     * Resolve active petty cash categories for the given store with fallback defaults.
     *
     * @return Collection<int, mixed>
     */
    private function resolveStoreCategories(?string $storeId): Collection
    {
        $categories = PettyCashCategory::forStore($storeId)
            ->active()
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get(['id', 'code', 'name']);

        if ($categories->isEmpty()) {
            return collect(PettyCashVoucher::CATEGORIES)->map(fn ($c) => [
                'id' => $c,
                'code' => $c,
                'name' => $c,
            ]);
        }

        return $categories;
    }
}
