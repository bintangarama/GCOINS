<?php

use App\Actions\Opname\OpenSessionAction;
use App\Models\AuditLog;
use App\Models\BriFundPosting;
use App\Models\CashOpnameSession;
use App\Models\OpnameItemDefinition;
use App\Models\PettyCashVoucher;
use App\Models\Store;
use App\Models\StoreOpnameConfig;
use App\Models\User;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->seed(RoleAndPermissionSeeder::class);

    $this->store = Store::create([
        'code' => '10435',
        'name' => 'Gramedia World Karawang',
        'is_active' => true,
    ]);

    $this->otherStore = Store::create([
        'code' => '10436',
        'name' => 'Gramedia Matraman',
        'is_active' => true,
    ]);

    StoreOpnameConfig::withoutGlobalScopes()->create([
        'store_id' => $this->store->id,
        'opname_type' => CashOpnameSession::TYPE_KAS_KECIL,
        'imprest_fund_cents' => 500000000,
        'reconciliation_mode' => 'THREE_POCKETS',
        'has_voucher_integration' => true,
        'has_bank_reconciliation' => true,
        'is_active' => true,
    ]);

    OpnameItemDefinition::withoutGlobalScopes()->create([
        'store_id' => $this->store->id,
        'opname_type' => CashOpnameSession::TYPE_KAS_KECIL,
        'nominal_cents' => 10000000,
        'group_label' => 'Uang Kertas',
        'label' => 'Rp 100.000',
        'unit' => 'Lembar',
        'sort_order' => 1,
        'is_active' => true,
    ]);

    $this->sacUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SAC001',
        'name' => 'SAC Kasir',
        'role' => 'SAC',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->sacUser->syncRoles(['SAC']);

    $this->ssUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SS001',
        'name' => 'Supervisor Toko',
        'role' => 'SS',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->ssUser->syncRoles(['SS']);

    $this->smUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SM001',
        'name' => 'Store Manager',
        'role' => 'SM',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->smUser->syncRoles(['SM']);

    $this->soaUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SOA001',
        'name' => 'Staf SOA Satu',
        'role' => 'SOA',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->soaUser->syncRoles(['SOA']);

    $this->otherSoaUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SOA002',
        'name' => 'Staf SOA Dua',
        'role' => 'SOA',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->otherSoaUser->syncRoles(['SOA']);
});

test('requester roles only see their own vouchers in GET /vouchers even when tampering requester_id filter', function (string $role) {
    $requester = User::create([
        'store_id' => $this->store->id,
        'nik' => "{$role}901",
        'name' => "Staf {$role}",
        'role' => $role,
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $requester->syncRoles([$role]);

    $ownVoucher = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '2612-01',
        'requester_id' => $requester->id,
        'amount_cents' => 5000000,
        'purpose' => 'Bon milik sendiri',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_SUBMITTED,
    ]);

    PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '2612-02',
        'requester_id' => $this->otherSoaUser->id,
        'amount_cents' => 7500000,
        'purpose' => 'Bon milik staf lain',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_DISBURSED,
    ]);

    PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '2612-03',
        'requester_id' => $this->sacUser->id,
        'amount_cents' => 10000000,
        'purpose' => 'Bon milik SAC',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_SETTLED,
    ]);

    $this->actingAs($requester)
        ->get("/vouchers?requester_id={$this->otherSoaUser->id}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Voucher/Index')
            ->has('vouchers.data', 1)
            ->where('vouchers.data.0.id', $ownVoucher->id)
            ->has('requesters', 0)
            ->missing('filters.requester_id')
        );
})->with(User::REQUESTER_ROLES);

test('requester roles cannot view another user voucher detail but can view their own', function () {
    $ownVoucher = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '2612-10',
        'requester_id' => $this->soaUser->id,
        'amount_cents' => 5000000,
        'purpose' => 'Bon sendiri',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_SUBMITTED,
    ]);

    $otherVoucher = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '2612-11',
        'requester_id' => $this->otherSoaUser->id,
        'amount_cents' => 7500000,
        'purpose' => 'Bon rekan lain',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_DISBURSED,
    ]);

    $this->actingAs($this->soaUser)
        ->get("/vouchers/{$ownVoucher->id}")
        ->assertOk();

    $this->actingAs($this->soaUser)
        ->get("/vouchers/{$otherVoucher->id}")
        ->assertForbidden();
});

test('other users ordinary DRAFT vouchers stay hidden from SS, SAC, and SM while own drafts and reissued drafts remain visible', function () {
    $soaPrivateDraft = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '2612-20',
        'requester_id' => $this->soaUser->id,
        'amount_cents' => 4000000,
        'purpose' => 'Draft pribadi SOA',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_DRAFT,
    ]);

    $soaSubmitted = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '2612-21',
        'requester_id' => $this->soaUser->id,
        'amount_cents' => 6000000,
        'purpose' => 'Bon sudah diajukan',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_SUBMITTED,
    ]);

    $sacOwnDraft = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '2612-22',
        'requester_id' => $this->sacUser->id,
        'amount_cents' => 3000000,
        'purpose' => 'Draft milik SAC sendiri',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_DRAFT,
    ]);

    $refundedSource = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '2612-23',
        'requester_id' => $this->soaUser->id,
        'amount_cents' => 5000000,
        'purpose' => 'Bon lama refunded',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_REFUNDED,
    ]);

    $reissuedDraft = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '2612-24',
        'requester_id' => $this->soaUser->id,
        'reissued_from_voucher_id' => $refundedSource->id,
        'amount_cents' => 5000000,
        'purpose' => 'Draft hasil reissue tanpa struk',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_DRAFT,
    ]);

    // SAC sees: soaSubmitted, sacOwnDraft, refundedSource, reissuedDraft (NOT soaPrivateDraft)
    $this->actingAs($this->sacUser)
        ->get('/vouchers')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('vouchers.data', 4)
            ->where('vouchers.data', fn ($items) => ! collect($items)->pluck('id')->contains($soaPrivateDraft->id))
        );

    // Direct URL access to another user's ordinary DRAFT is forbidden for SAC, SS, SM
    $this->actingAs($this->sacUser)->get("/vouchers/{$soaPrivateDraft->id}")->assertForbidden();
    $this->actingAs($this->ssUser)->get("/vouchers/{$soaPrivateDraft->id}")->assertForbidden();
    $this->actingAs($this->smUser)->get("/vouchers/{$soaPrivateDraft->id}")->assertForbidden();

    // SAC can view own DRAFT and reissued DRAFT
    $this->actingAs($this->sacUser)->get("/vouchers/{$sacOwnDraft->id}")->assertOk();
    $this->actingAs($this->sacUser)->get("/vouchers/{$reissuedDraft->id}")->assertOk();
    $this->actingAs($this->smUser)->get("/vouchers/{$reissuedDraft->id}")->assertOk();
    $this->actingAs($this->ssUser)->get("/vouchers/{$soaSubmitted->id}")->assertOk();
});

test('requester roles are forbidden from all Cash Opname read endpoints including active workspace', function (string $role) {
    $requester = User::create([
        'store_id' => $this->store->id,
        'nik' => "{$role}801",
        'name' => "Requester {$role}",
        'role' => $role,
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $requester->syncRoles([$role]);

    $session = app(OpenSessionAction::class)->execute($this->sacUser);

    $this->actingAs($requester)->get('/opname')->assertForbidden();
    $this->actingAs($requester)->get('/opname/active')->assertForbidden();
    $this->actingAs($requester)->get("/opname/{$session->id}")->assertForbidden();
})->with(User::REQUESTER_ROLES);

test('requester dashboard does not leak store-wide financial KPIs, opname totals, BRI balances, or audit logs', function () {
    PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '2612-30',
        'requester_id' => $this->otherSoaUser->id,
        'amount_cents' => 25000000,
        'purpose' => 'Pengeluaran sensitif toko',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_DISBURSED,
    ]);

    BriFundPosting::create([
        'store_id' => $this->store->id,
        'category' => 'B2B',
        'entity_name' => 'PT Mitra Rahasia',
        'type' => BriFundPosting::TYPE_INFLOW,
        'amount_cents' => 100000000,
        'purpose' => 'Titipan dana',
        'status' => BriFundPosting::STATUS_APPROVED,
        'created_by_id' => $this->sacUser->id,
    ]);

    app(OpenSessionAction::class)->execute($this->sacUser);

    AuditLog::create([
        'store_id' => $this->store->id,
        'entity_name' => 'Store',
        'entity_id' => $this->store->id,
        'action' => 'UPDATE_STORE_SETTINGS',
        'performed_by_id' => $this->smUser->id,
        'old_values' => null,
        'new_values' => ['imprest_fund_cents' => 500000000],
    ]);

    $this->actingAs($this->soaUser)
        ->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Dashboard')
            ->where('dashboardData.imprest_cents', 0)
            ->where('dashboardData.total_bri_allocation_cents', 0)
            ->where('dashboardData.active_bri_entities_count', 0)
            ->where('dashboardData.total_outstanding_bon_cents', 0)
            ->where('dashboardData.estimated_physical_cash_cents', 0)
            ->where('dashboardData.last_opname', null)
            ->where('dashboardData.today_opname', null)
            ->where('dashboardData.recent_activity', [])
            ->where('dashboardData.category_breakdown', [])
        );
});

test('audit log filter dropdown options are scoped to current store for SAC and SM', function () {
    AuditLog::create([
        'store_id' => $this->store->id,
        'entity_name' => 'StoreLocalEntity',
        'entity_id' => 'local-1',
        'action' => 'LOCAL_STORE_ACTION',
        'performed_by_id' => $this->sacUser->id,
    ]);

    AuditLog::create([
        'store_id' => $this->otherStore->id,
        'entity_name' => 'OtherStoreSecretEntity',
        'entity_id' => 'other-1',
        'action' => 'OTHER_STORE_SECRET_ACTION',
        'performed_by_id' => $this->sacUser->id,
    ]);

    $this->actingAs($this->sacUser)
        ->get('/admin/audit-logs')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Admin/AuditLogs')
            ->where('availableActions', fn ($actions) => collect($actions)->contains('LOCAL_STORE_ACTION') && ! collect($actions)->contains('OTHER_STORE_SECRET_ACTION'))
            ->where('availableEntities', fn ($entities) => collect($entities)->contains('StoreLocalEntity') && ! collect($entities)->contains('OtherStoreSecretEntity'))
        );
});
