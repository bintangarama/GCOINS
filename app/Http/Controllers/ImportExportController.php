<?php

namespace App\Http\Controllers;

use App\Actions\Import\ImportBriPostingsAction;
use App\Actions\Import\ImportCategoriesAction;
use App\Actions\Import\ImportUsersAction;
use App\Actions\Import\ImportVouchersAction;
use App\Exports\AuditLogsExport;
use App\Exports\BriPostingSummaryExport;
use App\Exports\PettyCashCategoriesExport;
use App\Exports\PettyCashSettlementsExport;
use App\Exports\Templates\BriPostingsImportTemplate;
use App\Exports\Templates\CategoriesImportTemplate;
use App\Exports\Templates\UsersImportTemplate;
use App\Exports\Templates\VouchersImportTemplate;
use App\Exports\UsersExport;
use App\Exports\VoucherRecapExport;
use App\Models\Store;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Maatwebsite\Excel\Facades\Excel;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class ImportExportController extends Controller
{
    /**
     * Resolve target Store for single-store actions (templates, imports, BRI export).
     */
    protected function resolveTargetStore(Request $request): ?Store
    {
        $user = $request->user();

        if ($user->role !== 'SYSTEM_ADMIN') {
            return $user->store;
        }

        $requestedStoreId = $request->input('store_id') ?? $request->query('store_id');
        if ($requestedStoreId && $requestedStoreId !== 'ALL') {
            $store = Store::find($requestedStoreId);
            if ($store) {
                return $store;
            }
        }

        return Store::orderByDesc('is_active')->orderBy('code')->first();
    }

    /**
     * Resolve optional store_id for exports supporting cross-store (null = all stores).
     */
    protected function resolveOptionalStoreId(Request $request): ?string
    {
        $user = $request->user();

        if ($user->role !== 'SYSTEM_ADMIN') {
            return $user->store_id;
        }

        $requested = $request->query('store_id');
        if (! $requested || $requested === 'ALL') {
            return null;
        }

        return Store::whereKey($requested)->value('id');
    }

    /**
     * Display the Import/Export Center.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();

        if (! in_array($user->role, ['SAC', 'SM', 'SYSTEM_ADMIN'], true)) {
            abort(403, __('Anda tidak memiliki hak akses ke Pusat Import/Export.'));
        }

        $isSystemAdmin = $user->role === 'SYSTEM_ADMIN';
        $stores = $isSystemAdmin
            ? Store::orderBy('code')->get(['id', 'code', 'name', 'is_active'])
            : [];
        $store = $this->resolveTargetStore($request);

        return Inertia::render('Admin/ImportExport', [
            'store' => $store,
            'stores' => $stores,
            'selectedStoreId' => $isSystemAdmin ? $store?->id : null,
        ]);
    }

    /**
     * Export users as Excel or CSV.
     */
    public function exportUsers(Request $request): BinaryFileResponse
    {
        $user = $request->user();
        if (! in_array($user->role, ['SAC', 'SM', 'SYSTEM_ADMIN'], true)) {
            abort(403);
        }

        $storeId = $this->resolveOptionalStoreId($request);
        $format = $request->query('format', 'xlsx');
        $fileName = 'Data-Users-'.now()->format('Ymd-His').'.'.$format;

        return (new UsersExport(storeId: $storeId))->download($fileName);
    }

    /**
     * Export vouchers recap as Excel.
     */
    public function exportVouchers(Request $request): BinaryFileResponse
    {
        $user = $request->user();
        if (! in_array($user->role, ['SAC', 'SM', 'SYSTEM_ADMIN'], true)) {
            abort(403);
        }

        $storeId = $this->resolveOptionalStoreId($request);
        $fileName = 'Rekap-Voucher-'.now()->format('Ymd-His').'.xlsx';

        $filters = array_filter([
            'status' => $request->query('status'),
            'category' => $request->query('category'),
            'date_from' => $request->query('start_date') ?? $request->query('date_from'),
            'date_to' => $request->query('end_date') ?? $request->query('date_to'),
            'search' => $request->query('search'),
        ]);

        return (new VoucherRecapExport($storeId, $filters))->download($fileName);
    }

    /**
     * Export master petty cash categories as Excel.
     */
    public function exportCategories(Request $request): BinaryFileResponse
    {
        $user = $request->user();
        if (! in_array($user->role, ['SAC', 'SM', 'SYSTEM_ADMIN'], true)) {
            abort(403);
        }

        $storeId = $this->resolveOptionalStoreId($request);
        $fileName = 'Data-Kategori-Kas-Kecil-'.now()->format('Ymd-His').'.xlsx';

        return (new PettyCashCategoriesExport(
            storeId: $storeId,
            scope: $request->query('scope'),
            isActive: $request->has('is_active') ? $request->boolean('is_active') : null
        ))->download($fileName);
    }

    /**
     * Export settlement recaps (KKCL list) as Excel.
     */
    public function exportSettlements(Request $request): BinaryFileResponse
    {
        $user = $request->user();
        if (! in_array($user->role, ['SAC', 'SM', 'SYSTEM_ADMIN'], true)) {
            abort(403);
        }

        $storeId = $this->resolveOptionalStoreId($request);
        $fileName = 'Daftar-Rekap-Kas-Kecil-'.now()->format('Ymd-His').'.xlsx';

        $filters = array_filter([
            'date_from' => $request->query('start_date') ?? $request->query('date_from'),
            'date_to' => $request->query('end_date') ?? $request->query('date_to'),
            'search' => $request->query('search'),
            'status' => $request->query('status'),
        ]);

        return (new PettyCashSettlementsExport($storeId, $filters))->download($fileName);
    }

    /**
     * Export BRI fund postings summary as Excel.
     */
    public function exportBriPostings(Request $request): BinaryFileResponse
    {
        $user = $request->user();
        if (! in_array($user->role, ['SAC', 'SM', 'SYSTEM_ADMIN'], true)) {
            abort(403);
        }

        $store = $this->resolveTargetStore($request);
        abort_if(! $store, 404, __('Toko tidak ditemukan.'));

        $fileName = 'Rekap-BRI-Postings-'.now()->format('Ymd-His').'.xlsx';

        $filters = array_filter([
            'category' => $request->query('category'),
            'date_from' => $request->query('start_date') ?? $request->query('date_from'),
            'date_to' => $request->query('end_date') ?? $request->query('date_to'),
        ]);

        return Excel::download(new BriPostingSummaryExport($store->id, $filters), $fileName);
    }

    /**
     * Export audit logs as Excel.
     */
    public function exportAuditLogs(Request $request): BinaryFileResponse
    {
        $user = $request->user();
        if (! in_array($user->role, ['SAC', 'SM', 'SYSTEM_ADMIN'], true)) {
            abort(403);
        }

        $storeId = $this->resolveOptionalStoreId($request);
        $fileName = 'Audit-Logs-'.now()->format('Ymd-His').'.xlsx';

        return (new AuditLogsExport(storeId: $storeId))->download($fileName);
    }

    /**
     * Download Excel import template.
     */
    public function downloadTemplate(string $type, Request $request): BinaryFileResponse
    {
        $user = $request->user();
        if (! in_array($user->role, ['SAC', 'SM', 'SYSTEM_ADMIN'], true)) {
            abort(403, __('Anda tidak memiliki hak akses untuk mengunduh template impor.'));
        }

        $storeId = $this->resolveTargetStore($request)?->id;

        return match ($type) {
            'users' => (new UsersImportTemplate)->download('Template-Import-Users.xlsx'),
            'vouchers' => (new VouchersImportTemplate($storeId))->download('Template-Import-Vouchers.xlsx'),
            'bri-postings' => (new BriPostingsImportTemplate)->download('Template-Import-Mutasi-BRI.xlsx'),
            'categories' => (new CategoriesImportTemplate)->download('Template-Import-Kategori.xlsx'),
            default => abort(404, __('Template tidak ditemukan.')),
        };
    }

    /**
     * Preview uploaded spreadsheet data before commit.
     */
    public function preview(
        Request $request,
        ImportUsersAction $usersAction,
        ImportVouchersAction $vouchersAction,
        ImportBriPostingsAction $briAction,
        ImportCategoriesAction $categoriesAction
    ): JsonResponse {
        $user = $request->user();
        if (! in_array($user->role, ['SAC', 'SM', 'SYSTEM_ADMIN'], true)) {
            abort(403);
        }

        $request->validate([
            'type' => ['required', 'string', 'in:users,vouchers,bri-postings,categories'],
            'file' => ['required', 'file', 'mimes:xlsx,xls,csv', 'max:5120'], // Max 5MB
            'store_id' => ['nullable', 'string', 'exists:stores,id'],
        ], [
            'file.required' => __('File spreadsheet wajib diunggah.'),
            'file.mimes' => __('Format file harus berupa .xlsx, .xls, atau .csv.'),
            'file.max' => __('Ukuran file maksimal 5MB.'),
        ]);

        $type = $request->input('type');
        $file = $request->file('file');
        $filePath = $file->getRealPath();

        $store = $this->resolveTargetStore($request);
        abort_if(! $store, 422, __('Toko target impor wajib dipilih.'));

        $result = match ($type) {
            'users' => $usersAction->preview($filePath, $store, $user),
            'vouchers' => $vouchersAction->preview($filePath, $store),
            'bri-postings' => $briAction->preview($filePath, $store),
            'categories' => $categoriesAction->preview($filePath, $store, $user),
        };

        return response()->json($result);
    }

    /**
     * Commit validated rows to the database.
     */
    public function commit(
        Request $request,
        ImportUsersAction $usersAction,
        ImportVouchersAction $vouchersAction,
        ImportBriPostingsAction $briAction,
        ImportCategoriesAction $categoriesAction
    ): RedirectResponse {
        $user = $request->user();
        if (! in_array($user->role, ['SAC', 'SM', 'SYSTEM_ADMIN'], true)) {
            abort(403);
        }

        $request->validate([
            'type' => ['required', 'string', 'in:users,vouchers,bri-postings,categories'],
            'valid_rows' => ['required', 'array', 'min:1'],
            'store_id' => ['nullable', 'string', 'exists:stores,id'],
        ], [
            'valid_rows.required' => __('Tidak ada data valid yang dapat diimpor.'),
            'valid_rows.min' => __('Minimal 1 data valid untuk melakukan impor.'),
        ]);

        $type = $request->input('type');
        $validRows = $request->input('valid_rows');
        $store = $this->resolveTargetStore($request);
        abort_if(! $store, 422, __('Toko target impor wajib dipilih.'));

        $count = match ($type) {
            'users' => $usersAction->commit($validRows, $store, $user, $request->ip()),
            'vouchers' => $vouchersAction->commit($validRows, $store, $user, $request->ip()),
            'bri-postings' => $briAction->commit($validRows, $store, $user, $request->ip()),
            'categories' => $categoriesAction->commit($validRows, $store, $user, $request->ip()),
        };

        return back()->with('success', __(':count data berhasil diimpor ke sistem.', ['count' => $count]));
    }
}
