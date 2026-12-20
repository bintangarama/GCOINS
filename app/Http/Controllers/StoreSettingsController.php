<?php

namespace App\Http\Controllers;

use App\Actions\Store\CreateStoreAction;
use App\Actions\Store\ToggleOpnameConfigAction;
use App\Actions\Store\ToggleStoreStatusAction;
use App\Actions\Store\UpdateStoreSettingsAction;
use App\Http\Requests\Store\StoreStoreRequest;
use App\Models\CashOpnameSession;
use App\Models\Store;
use App\Models\StoreOpnameConfig;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class StoreSettingsController extends Controller
{
    /**
     * Display the store settings page.
     */
    public function show(Request $request): Response
    {
        $user = $request->user();

        if (! in_array($user->role, ['SM', 'SYSTEM_ADMIN'], true)) {
            abort(403, __('Hanya SM atau SYSTEM_ADMIN yang dapat mengakses halaman pengaturan toko.'));
        }

        $isSystemAdmin = $user->role === 'SYSTEM_ADMIN';
        $storeId = $isSystemAdmin ? $request->query('store_id') : $user->store_id;

        $storeQuery = Store::with(['opnameConfigs', 'itemDefinitions'])->withCount('users');
        $store = $storeId
            ? $storeQuery->findOrFail($storeId)
            : $storeQuery->orderByDesc('is_active')->orderBy('code')->firstOrFail();

        $allStores = $isSystemAdmin
            ? Store::withCount('users')
                ->orderBy('code')
                ->get(['id', 'code', 'name', 'city', 'is_active'])
            : [];

        $kasKecilConfig = $store->opnameConfigs->firstWhere('opname_type', 'KAS_KECIL');

        $typeOrder = array_flip(CashOpnameSession::TYPES);
        $store->setRelation(
            'opnameConfigs',
            $store->opnameConfigs->sortBy(fn (StoreOpnameConfig $cfg) => $typeOrder[$cfg->opname_type] ?? 99)->values()
        );

        $openOpnameTypes = CashOpnameSession::withoutGlobalScopes()
            ->where('store_id', $store->id)
            ->whereIn('status', [
                CashOpnameSession::STATUS_DRAFT,
                CashOpnameSession::STATUS_SUBMITTED,
                CashOpnameSession::STATUS_CONFIRMED_PIC,
                CashOpnameSession::STATUS_VERIFIED_SS,
            ])
            ->distinct()
            ->pluck('opname_type')
            ->values()
            ->all();

        return Inertia::render('Admin/StoreSettings', [
            'store' => $store,
            'allStores' => $allStores,
            'kasKecilConfig' => $kasKecilConfig,
            'openOpnameTypes' => $openOpnameTypes,
        ]);
    }

    /**
     * Create a new store (SYSTEM_ADMIN only).
     */
    public function store(StoreStoreRequest $request, CreateStoreAction $action): RedirectResponse
    {
        $validated = $request->validated();
        $store = $action->execute(
            actor: $request->user(),
            data: $validated,
            ipAddress: $request->ip()
        );

        $message = ! empty($validated['create_initial_sm'])
            ? __("Toko {$store->name} ({$store->code}) beserta akun Store Manager awal berhasil ditambahkan.")
            : __("Toko {$store->name} ({$store->code}) berhasil ditambahkan.");

        return redirect()
            ->route('admin.store-settings.show', ['store_id' => $store->id])
            ->with('success', $message);
    }

    /**
     * Update store settings.
     */
    public function update(Request $request, UpdateStoreSettingsAction $action): RedirectResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'store_id' => ['nullable', 'string', 'exists:stores,id'],
            'name' => ['required', 'string', 'max:100'],
            'city' => ['nullable', 'string', 'max:100'],
            'address' => ['nullable', 'string', 'max:255'],
            'imprest_fund_cents' => ['required', 'integer', 'min:0'],
        ], [
            'name.required' => __('Nama toko wajib diisi.'),
            'imprest_fund_cents.required' => __('Plafon kas kecil wajib diisi.'),
            'imprest_fund_cents.min' => __('Plafon kas kecil tidak boleh bernilai negatif.'),
        ]);

        $storeId = $user->role === 'SYSTEM_ADMIN'
            ? ($validated['store_id'] ?? $user->store_id)
            : $user->store_id;
        $store = Store::findOrFail($storeId);

        $action->execute(
            store: $store,
            user: $user,
            data: $validated,
            ipAddress: $request->ip()
        );

        return back()->with('success', __('Pengaturan toko berhasil diperbarui.'));
    }

    /**
     * Toggle a store's active status (SYSTEM_ADMIN only).
     */
    public function toggleStatus(Request $request, Store $store, ToggleStoreStatusAction $action): RedirectResponse
    {
        $updated = $action->execute(
            store: $store,
            actor: $request->user(),
            ipAddress: $request->ip()
        );

        $statusLabel = $updated->is_active ? 'diaktifkan' : 'dinonaktifkan';

        return redirect()
            ->route('admin.store-settings.show', ['store_id' => $updated->id])
            ->with('success', __("Toko {$updated->name} ({$updated->code}) berhasil {$statusLabel}."));
    }

    /**
     * Toggle active status of a store's opname type configuration.
     */
    public function toggleOpnameConfig(
        Request $request,
        StoreOpnameConfig $config,
        ToggleOpnameConfigAction $action
    ): RedirectResponse {
        $updated = $action->execute(
            config: $config,
            actor: $request->user(),
            ipAddress: $request->ip()
        );

        $labels = [
            CashOpnameSession::TYPE_KAS_KECIL => 'Kas Kecil',
            CashOpnameSession::TYPE_KAS_BESAR => 'Kas Besar',
            CashOpnameSession::TYPE_ACTIVE_SELLING => 'Kas Bazar / Event',
            CashOpnameSession::TYPE_MATERAI => 'Stok Bea Materai',
            CashOpnameSession::TYPE_GIFT_VOUCHER => 'Stok Gift Voucher',
        ];

        $typeLabel = $labels[$updated->opname_type] ?? $updated->opname_type;
        $statusLabel = $updated->is_active ? 'diaktifkan' : 'dinonaktifkan';

        $redirectParams = $request->user()->role === 'SYSTEM_ADMIN'
            ? ['store_id' => $updated->store_id]
            : [];

        return redirect()
            ->route('admin.store-settings.show', $redirectParams)
            ->with('success', __("Tipe opname {$typeLabel} berhasil {$statusLabel}."));
    }
}
