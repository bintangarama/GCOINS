<?php

use App\Models\BriFundPosting;
use App\Models\CashOpnameSession;
use App\Models\OpnameItemDefinition;
use App\Models\PettyCashSettlement;
use App\Models\PettyCashVoucher;
use App\Models\Store;
use App\Models\StoreOpnameConfig;
use App\Models\User;
use App\Services\StoreOpnameProvisioner;
use Database\Seeders\PettyCashCategorySeeder;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;
use Maatwebsite\Excel\Facades\Excel;
use PhpOffice\PhpSpreadsheet\IOFactory;

beforeEach(function () {
    $this->seed(RoleAndPermissionSeeder::class);
    $this->seed(PettyCashCategorySeeder::class);

    $this->storeA = Store::create([
        'code' => '10435',
        'name' => 'Gramedia World Karawang',
        'city' => 'Karawang',
        'address' => 'Jl. Galuh Mas Raya',
        'is_active' => true,
    ]);
    app(StoreOpnameProvisioner::class)->provision($this->storeA, 500000000);

    $this->admin = User::create([
        'store_id' => null,
        'nik' => 'ADMIN001',
        'name' => 'System Admin',
        'role' => 'SYSTEM_ADMIN',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
        'must_change_pin' => false,
    ]);
    $this->admin->syncRoles(['SYSTEM_ADMIN']);

    $this->smA = User::create([
        'store_id' => $this->storeA->id,
        'nik' => 'SM10435',
        'name' => 'SM Karawang',
        'role' => 'SM',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
        'must_change_pin' => false,
    ]);
    $this->smA->syncRoles(['SM']);

    $this->sacA = User::create([
        'store_id' => $this->storeA->id,
        'nik' => 'SAC10435',
        'name' => 'SAC Karawang',
        'role' => 'SAC',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
        'must_change_pin' => false,
    ]);
    $this->sacA->syncRoles(['SAC']);
});

test('SYSTEM_ADMIN can create a new store with auto-provisioned opname configs, item definitions, and optional initial SM', function () {
    $response = $this->actingAs($this->admin)->post('/admin/stores', [
        'code' => '10436',
        'name' => 'Gramedia Cirebon',
        'city' => 'Cirebon',
        'address' => 'Jl. Cipto Mangunkusumo No. 10',
        'imprest_fund_cents' => 750000000,
        'create_initial_sm' => true,
        'sm_nik' => 'sm10436',
        'sm_name' => 'Rina Kusuma',
        'sm_phone_number' => '081234500001',
        'sm_pin' => '654321',
    ]);

    $storeB = Store::where('code', '10436')->firstOrFail();

    $response->assertRedirect(route('admin.store-settings.show', ['store_id' => $storeB->id]));
    $response->assertSessionHas('success');

    expect($storeB->name)->toBe('Gramedia Cirebon')
        ->and($storeB->city)->toBe('Cirebon')
        ->and($storeB->is_active)->toBeTrue();

    expect(StoreOpnameConfig::withoutGlobalScopes()->where('store_id', $storeB->id)->count())->toBe(5);
    expect(StoreOpnameConfig::withoutGlobalScopes()
        ->where('store_id', $storeB->id)
        ->where('opname_type', 'KAS_KECIL')
        ->value('imprest_fund_cents'))->toBe(750000000);
    expect(OpnameItemDefinition::withoutGlobalScopes()->where('store_id', $storeB->id)->count())->toBe(40);

    $smB = User::where('nik', 'SM10436')->firstOrFail();
    expect($smB->store_id)->toBe($storeB->id)
        ->and($smB->role)->toBe('SM')
        ->and($smB->must_change_pin)->toBeTrue()
        ->and($smB->hasRole('SM'))->toBeTrue()
        ->and(Hash::check('654321', $smB->pin_hash))->toBeTrue();

    $this->assertDatabaseHas('audit_logs', [
        'store_id' => $storeB->id,
        'entity_name' => 'Store',
        'entity_id' => $storeB->id,
        'action' => 'CREATE_STORE',
        'performed_by_id' => $this->admin->id,
    ]);
});

test('non-SYSTEM_ADMIN cannot create or toggle stores and duplicate store codes are rejected', function () {
    $this->actingAs($this->smA)->post('/admin/stores', [
        'code' => '10999',
        'name' => 'Unauthorized Store',
        'imprest_fund_cents' => 500000000,
    ])->assertStatus(403);

    $this->actingAs($this->admin)->post('/admin/stores', [
        'code' => '10435',
        'name' => 'Duplicate Code Store',
        'imprest_fund_cents' => 500000000,
    ])->assertSessionHasErrors('code');

    $this->actingAs($this->smA)
        ->post("/admin/stores/{$this->storeA->id}/toggle-status")
        ->assertStatus(403);
});

test('deactivating a store revokes active sessions, blocks staff login, and prevents deactivating the last active store', function () {
    // Cannot deactivate the only active store
    $this->actingAs($this->admin)
        ->post("/admin/stores/{$this->storeA->id}/toggle-status")
        ->assertSessionHasErrors('store');
    expect($this->storeA->fresh()->is_active)->toBeTrue();

    // Add second store + staff
    $storeB = Store::create([
        'code' => '10436',
        'name' => 'Gramedia Cirebon',
        'city' => 'Cirebon',
        'is_active' => true,
    ]);
    $smB = User::create([
        'store_id' => $storeB->id,
        'nik' => 'SM10436',
        'name' => 'SM Cirebon',
        'role' => 'SM',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
        'must_change_pin' => false,
    ]);
    $smB->syncRoles(['SM']);

    // Insert fake active session for SM Cirebon
    DB::table('sessions')->insert([
        'id' => 'sess-store-b-1',
        'user_id' => $smB->id,
        'ip_address' => '127.0.0.1',
        'user_agent' => 'Pest',
        'payload' => 'test',
        'last_activity' => time(),
    ]);

    // Deactivate Store B
    $this->actingAs($this->admin)
        ->post("/admin/stores/{$storeB->id}/toggle-status")
        ->assertRedirect(route('admin.store-settings.show', ['store_id' => $storeB->id]))
        ->assertSessionHas('success');

    expect($storeB->fresh()->is_active)->toBeFalse();
    expect(DB::table('sessions')->where('user_id', $smB->id)->count())->toBe(0);

    // Login attempt by Store B staff is blocked
    $this->post('/logout');
    $this->post('/login', [
        'nik' => 'SM10436',
        'pin' => '123456',
    ])->assertSessionHasErrors('nik');

    // Active middleware request by Store B staff redirects to login
    $this->actingAs($smB)
        ->get('/dashboard')
        ->assertRedirect(route('login'));

    // Reactivate Store B → login succeeds again
    $this->actingAs($this->admin)
        ->post("/admin/stores/{$storeB->id}/toggle-status")
        ->assertSessionHas('success');
    expect($storeB->fresh()->is_active)->toBeTrue();

    $this->post('/logout');
    $this->post('/login', [
        'nik' => 'SM10436',
        'pin' => '123456',
    ])->assertRedirect('/dashboard');
});

test('KKCL recap print and Excel export use store city dynamically without Karawang hardcode', function () {
    $storeCirebon = Store::create([
        'code' => '10436',
        'name' => 'Gramedia Supermall CSB',
        'city' => 'Cirebon',
        'address' => null,
        'is_active' => true,
    ]);
    $smCirebon = User::create([
        'store_id' => $storeCirebon->id,
        'nik' => 'SM436',
        'name' => 'Dewi Anggraini',
        'role' => 'SM',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
        'must_change_pin' => false,
    ]);
    $smCirebon->syncRoles(['SM']);

    $sacCirebon = User::create([
        'store_id' => $storeCirebon->id,
        'nik' => 'SAC436',
        'name' => 'Budi Hartono',
        'role' => 'SAC',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
        'must_change_pin' => false,
    ]);
    $sacCirebon->syncRoles(['SAC']);

    $settlement = PettyCashSettlement::withoutGlobalScopes()->create([
        'store_id' => $storeCirebon->id,
        'settlement_number' => '001/KKCL/GAM436/XII/2026',
        'total_amount_cents' => 15000000,
        'status' => PettyCashSettlement::STATUS_SUBMITTED,
        'settled_by_id' => $sacCirebon->id,
    ]);

    PettyCashVoucher::withoutGlobalScopes()->create([
        'store_id' => $storeCirebon->id,
        'settlement_id' => $settlement->id,
        'voucher_number' => '2612-01',
        'requester_id' => $sacCirebon->id,
        'approved_by_id' => $smCirebon->id,
        'amount_cents' => 15000000,
        'purpose' => 'Beli ATK',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_DISBURSED,
    ]);

    // Check Inertia props for SettlementDetail
    $this->actingAs($sacCirebon)
        ->get("/vouchers/settlements/{$settlement->id}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Voucher/SettlementDetail')
            ->where('settlement.store.city', 'Cirebon')
            ->where('storeManager.name', 'Dewi Anggraini')
        );

    // Check Excel export signature block uses Cirebon & Dewi Anggraini (no Karawang)
    $excelResponse = $this->actingAs($sacCirebon)
        ->get("/vouchers/settlements/{$settlement->id}/export-excel");
    $excelResponse->assertOk();

    $sheet = IOFactory::load($excelResponse->getFile()->getPathname())->getActiveSheet();
    $allValues = collect($sheet->toArray())->flatten()->filter()->implode(' | ');
    expect($allValues)->toContain('Cirebon,')
        ->and($allValues)->toContain('DEWI ANGGRAINI')
        ->and($allValues)->toContain('BUDI HARTONO')
        ->and($allValues)->not->toContain('Karawang');

    // Store with null city and generic mall name should NOT fall back to Karawang
    $storeNoCity = Store::create([
        'code' => '10437',
        'name' => 'Gramedia Plaza Baru',
        'city' => null,
        'address' => null,
        'is_active' => true,
    ]);
    $settlementNoCity = PettyCashSettlement::withoutGlobalScopes()->create([
        'store_id' => $storeNoCity->id,
        'settlement_number' => '001/KKCL/GAM437/XII/2026',
        'total_amount_cents' => 5000000,
        'status' => PettyCashSettlement::STATUS_SUBMITTED,
        'settled_by_id' => $sacCirebon->id,
    ]);
    $noCityExport = $this->actingAs($this->admin)
        ->get("/vouchers/settlements/{$settlementNoCity->id}/export-excel");
    $noCityExport->assertOk();
    $noCityValues = collect(IOFactory::load($noCityExport->getFile()->getPathname())->getActiveSheet()->toArray())
        ->flatten()
        ->filter()
        ->implode(' | ');
    expect($noCityValues)->not->toContain('Karawang');
});

test('SYSTEM_ADMIN can assign and move users across stores and non-admin cannot spoof store_id', function () {
    $storeB = Store::create([
        'code' => '10436',
        'name' => 'Gramedia Cirebon',
        'city' => 'Cirebon',
        'is_active' => true,
    ]);

    // SYSTEM_ADMIN requires store_id when creating store role
    $this->actingAs($this->admin)->post('/admin/users', [
        'nik' => 'NOSTORE1',
        'name' => 'Missing Store',
        'role' => 'SM',
        'pin' => '123456',
    ])->assertSessionHasErrors('store_id');

    // SYSTEM_ADMIN creates SM for Store B
    $this->actingAs($this->admin)->post('/admin/users', [
        'nik' => 'SMB001',
        'name' => 'SM Store B',
        'role' => 'SM',
        'store_id' => $storeB->id,
        'pin' => '123456',
    ])->assertRedirect('/admin/users');

    $userB = User::where('nik', 'SMB001')->firstOrFail();
    expect($userB->store_id)->toBe($storeB->id);

    // Filter /admin/users by store_id
    $this->actingAs($this->admin)
        ->get("/admin/users?store_id={$storeB->id}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Users')
            ->has('users.data', 1)
            ->where('users.data.0.nik', 'SMB001')
        );

    // Moving user to Store A revokes their active session
    DB::table('sessions')->insert([
        'id' => 'sess-move-1',
        'user_id' => $userB->id,
        'ip_address' => '127.0.0.1',
        'user_agent' => 'Pest',
        'payload' => 'test',
        'last_activity' => time(),
    ]);

    $this->actingAs($this->admin)->put("/admin/users/{$userB->id}", [
        'name' => 'SM Store B Moved',
        'role' => 'SM',
        'store_id' => $this->storeA->id,
    ])->assertRedirect('/admin/users');

    expect($userB->fresh()->store_id)->toBe($this->storeA->id);
    expect(DB::table('sessions')->where('user_id', $userB->id)->count())->toBe(0);

    // Non-admin SM cannot spoof store_id to Store B
    $this->actingAs($this->smA)->post('/admin/users', [
        'nik' => 'SPOOF01',
        'name' => 'Spoof Attempt',
        'role' => 'SOA',
        'store_id' => $storeB->id,
        'pin' => '123456',
    ])->assertRedirect('/admin/users');

    expect(User::where('nik', 'SPOOF01')->value('store_id'))->toBe($this->storeA->id);
});

test('SYSTEM_ADMIN dashboard supports all-stores overview and isolated single-store drill-down', function () {
    $storeB = Store::create([
        'code' => '10436',
        'name' => 'Gramedia Cirebon',
        'city' => 'Cirebon',
        'is_active' => true,
    ]);
    app(StoreOpnameProvisioner::class)->provision($storeB, 800000000);

    $sacB = User::create([
        'store_id' => $storeB->id,
        'nik' => 'SAC436',
        'name' => 'SAC Cirebon',
        'role' => 'SAC',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
        'must_change_pin' => false,
    ]);
    $sacB->syncRoles(['SAC']);

    // Store A: Rp 100.000 disbursed voucher + Rp 200.000 BRI inflow
    PettyCashVoucher::withoutGlobalScopes()->create([
        'store_id' => $this->storeA->id,
        'voucher_number' => '2612-01',
        'requester_id' => $this->sacA->id,
        'amount_cents' => 10000000,
        'purpose' => 'Bon A',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_DISBURSED,
    ]);
    BriFundPosting::withoutGlobalScopes()->create([
        'store_id' => $this->storeA->id,
        'category' => 'B2B',
        'entity_name' => 'Mitra A',
        'type' => BriFundPosting::TYPE_INFLOW,
        'amount_cents' => 20000000,
        'purpose' => 'Titipan A',
        'status' => BriFundPosting::STATUS_APPROVED,
        'created_by_id' => $this->sacA->id,
    ]);

    // Store B: Rp 300.000 disbursed voucher + Rp 450.000 BRI inflow
    PettyCashVoucher::withoutGlobalScopes()->create([
        'store_id' => $storeB->id,
        'voucher_number' => '2612-01',
        'requester_id' => $sacB->id,
        'amount_cents' => 30000000,
        'purpose' => 'Bon B',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_DISBURSED,
    ]);
    BriFundPosting::withoutGlobalScopes()->create([
        'store_id' => $storeB->id,
        'category' => 'EVENT',
        'entity_name' => 'Mitra B',
        'type' => BriFundPosting::TYPE_INFLOW,
        'amount_cents' => 45000000,
        'purpose' => 'Titipan B',
        'status' => BriFundPosting::STATUS_APPROVED,
        'created_by_id' => $sacB->id,
    ]);

    // 1. All-stores mode
    $this->actingAs($this->admin)
        ->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Dashboard')
            ->where('selectedStoreId', null)
            ->where('multiStoreOverview.active_stores_count', 2)
            ->where('multiStoreOverview.total_imprest_cents', 1300000000)
            ->where('multiStoreOverview.total_outstanding_bon_cents', 40000000)
            ->where('multiStoreOverview.total_bri_allocation_cents', 65000000)
            ->has('multiStoreOverview.stores_summary', 2)
        );

    // 2. Single-store mode (strictly isolated to Store B — zero bleed from Store A!)
    $this->actingAs($this->admin)
        ->get("/dashboard?store_id={$storeB->id}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Dashboard')
            ->where('selectedStoreId', $storeB->id)
            ->where('multiStoreOverview', null)
            ->where('dashboardData.imprest_cents', 800000000)
            ->where('dashboardData.total_outstanding_bon_cents', 30000000)
            ->where('dashboardData.total_bri_allocation_cents', 45000000)
            ->where('dashboardData.active_bri_entities_count', 1)
        );
});

test('SYSTEM_ADMIN can monitor vouchers, BRI, opname, settlements, audit logs, and import/export per store in read-only mode', function () {
    $storeB = Store::create([
        'code' => '10436',
        'name' => 'Gramedia Cirebon',
        'city' => 'Cirebon',
        'is_active' => true,
    ]);
    app(StoreOpnameProvisioner::class)->provision($storeB, 500000000);

    $sacB = User::create([
        'store_id' => $storeB->id,
        'nik' => 'SAC436',
        'name' => 'SAC Cirebon',
        'role' => 'SAC',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
        'must_change_pin' => false,
    ]);
    $sacB->syncRoles(['SAC']);

    PettyCashVoucher::withoutGlobalScopes()->create([
        'store_id' => $this->storeA->id,
        'voucher_number' => '2612-01',
        'requester_id' => $this->sacA->id,
        'amount_cents' => 10000000,
        'purpose' => 'Voucher Store A',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_DISBURSED,
    ]);
    PettyCashVoucher::withoutGlobalScopes()->create([
        'store_id' => $storeB->id,
        'voucher_number' => '2612-01',
        'requester_id' => $sacB->id,
        'amount_cents' => 25000000,
        'purpose' => 'Voucher Store B',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_DISBURSED,
    ]);

    BriFundPosting::withoutGlobalScopes()->create([
        'store_id' => $this->storeA->id,
        'category' => 'B2B',
        'entity_name' => 'Sekolah A',
        'type' => BriFundPosting::TYPE_INFLOW,
        'amount_cents' => 10000000,
        'purpose' => 'Inflow A',
        'status' => BriFundPosting::STATUS_APPROVED,
        'created_by_id' => $this->sacA->id,
    ]);
    BriFundPosting::withoutGlobalScopes()->create([
        'store_id' => $storeB->id,
        'category' => 'B2B',
        'entity_name' => 'Sekolah B',
        'type' => BriFundPosting::TYPE_INFLOW,
        'amount_cents' => 30000000,
        'purpose' => 'Inflow B',
        'status' => BriFundPosting::STATUS_APPROVED,
        'created_by_id' => $sacB->id,
    ]);

    CashOpnameSession::withoutGlobalScopes()->create([
        'store_id' => $storeB->id,
        'opname_number' => '001/KKCL/10436/XII/2026',
        'opname_type' => CashOpnameSession::TYPE_KAS_KECIL,
        'date' => today()->toDateString(),
        'status' => CashOpnameSession::STATUS_APPROVED,
        'imprest_fund_cents' => 500000000,
        'physical_total_cents' => 500000000,
        'total_actual_cents' => 500000000,
        'current_variance_cents' => 0,
        'variance_status' => CashOpnameSession::VARIANCE_BALANCED,
        'created_by_id' => $sacB->id,
    ]);

    // 1. Vouchers filtered by Store B + export
    $this->actingAs($this->admin)
        ->get("/vouchers?store_id={$storeB->id}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Voucher/Index')
            ->has('vouchers.data', 1)
            ->where('vouchers.data.0.purpose', 'Voucher Store B')
        );

    $this->actingAs($this->admin)
        ->get("/vouchers/export?store_id={$storeB->id}")
        ->assertOk();

    // 2. BRI Overview, Postings, Entity Detail, Export filtered by Store B
    $this->actingAs($this->admin)
        ->get("/bri-funds?store_id={$storeB->id}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('BriFund/Overview')
            ->where('selectedStoreId', $storeB->id)
            ->where('categoryBalances.B2B', 30000000)
            ->where('categoryBalances.TOTAL', 30000000)
        );

    $this->actingAs($this->admin)
        ->get("/bri-funds/postings?store_id={$storeB->id}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('BriFund/Postings')
            ->has('postings.data', 1)
            ->where('postings.data.0.entity_name', 'Sekolah B')
        );

    $this->actingAs($this->admin)
        ->get('/bri-funds/entity/Sekolah%20B?category=B2B&store_id='.$storeB->id)
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('BriFund/EntityDetail')
            ->where('runningBalanceCents', 30000000)
            ->where('inflowTotalCents', 30000000)
        );

    $this->actingAs($this->admin)
        ->get("/bri-funds/export?store_id={$storeB->id}")
        ->assertOk();

    // 3. Opname history filtered by Store B
    $this->actingAs($this->admin)
        ->get("/opname?store_id={$storeB->id}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Opname/Index')
            ->has('sessions.data', 1)
            ->where('stats.total_sessions', 1)
        );

    // 4. Import/Export BRI summary fix + target store commit
    $this->actingAs($this->admin)
        ->get("/admin/import-export/export/bri-postings?store_id={$storeB->id}")
        ->assertOk();

    $this->actingAs($this->admin)
        ->post('/admin/import-export/commit', [
            'type' => 'users',
            'store_id' => $storeB->id,
            'valid_rows' => [
                [
                    'nik' => 'IMP43601',
                    'name' => 'Imported Staff B',
                    'role' => 'SOA',
                    'phone_number' => '081234567899',
                    'pin' => '123456',
                ],
            ],
        ])
        ->assertRedirect();

    expect(User::where('nik', 'IMP43601')->value('store_id'))->toBe($storeB->id);

    // 5. Read-only governance: SYSTEM_ADMIN still cannot create vouchers, BRI postings, or opname sessions
    $this->actingAs($this->admin)->get('/vouchers/create')->assertStatus(403);
    $this->actingAs($this->admin)->get('/bri-funds/create')->assertStatus(403);
    $this->actingAs($this->admin)->post('/opname/start', ['opname_type' => 'KAS_KECIL'])->assertStatus(403);
});
