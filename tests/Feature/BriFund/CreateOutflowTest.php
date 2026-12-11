<?php

use App\Actions\BriFund\CreatePostingAction;
use App\Models\AuditLog;
use App\Models\BriFundPosting;
use App\Models\Store;
use App\Models\User;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    $this->seed(RoleAndPermissionSeeder::class);
    Storage::fake('public');

    $this->store = Store::create([
        'code' => '10435',
        'name' => 'Gramedia World Karawang',
        'is_active' => true,
    ]);

    $this->sacUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SAC001',
        'name' => 'SAC Officer',
        'role' => 'SAC',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->sacUser->syncRoles(['SAC']);

    $this->createAction = app(CreatePostingAction::class);

    // Initial deposit: Rp 5.000.000
    $this->createAction->execute([
        'category' => 'B2B',
        'entity_name' => 'SMA Negeri 1 Karawang',
        'type' => 'INFLOW',
        'amount_cents' => 500000000,
        'purpose' => 'Deposit awal',
    ], $this->sacUser);
});

test('T-STM-10: BRI OUTFLOW creates posting with status APPROVED under SAC operational control', function () {
    $posting = $this->createAction->execute([
        'category' => 'B2B',
        'entity_name' => 'SMA Negeri 1 Karawang',
        'type' => 'OUTFLOW',
        'amount_cents' => 150000000, // Rp 1.500.000
        'purpose' => 'Pengembalian kelebihan dana',
    ], $this->sacUser);

    expect($posting)->toBeInstanceOf(BriFundPosting::class);
    expect($posting->status)->toBe('APPROVED');
    expect($posting->type)->toBe('OUTFLOW');
    expect($posting->amount_cents)->toBe(150000000);
    expect($posting->approved_by_id)->toBe($this->sacUser->id);
    expect($posting->approved_at)->not->toBeNull();
});

test('BRI OUTFLOW creates audit log with CREATE_BRI_OUTFLOW action', function () {
    $posting = $this->createAction->execute([
        'category' => 'B2B',
        'entity_name' => 'SMA Negeri 1 Karawang',
        'type' => 'OUTFLOW',
        'amount_cents' => 100000000,
        'purpose' => 'Penarikan dana',
    ], $this->sacUser, '192.168.1.1');

    $auditLog = AuditLog::where('entity_id', $posting->id)
        ->where('entity_name', 'BriFundPosting')
        ->first();

    expect($auditLog)->not->toBeNull();
    expect($auditLog->action)->toBe('CREATE_BRI_OUTFLOW');
    expect($auditLog->performed_by_id)->toBe($this->sacUser->id);
    expect($auditLog->ip_address)->toBe('192.168.1.1');
});

test('BRI OUTFLOW via HTTP succeeds within balance and redirects', function () {
    $response = $this->actingAs($this->sacUser)
        ->post(route('bri-funds.store'), [
            'category' => 'B2B',
            'entity_name' => 'SMA Negeri 1 Karawang',
            'type' => 'OUTFLOW',
            'amount_cents' => 200000000,
            'purpose' => 'Transfer pengembalian dana',
        ]);

    $response->assertRedirect(route('bri-funds.postings'));
    $this->assertDatabaseHas('bri_fund_postings', [
        'category' => 'B2B',
        'entity_name' => 'SMA Negeri 1 Karawang',
        'status' => 'APPROVED',
        'type' => 'OUTFLOW',
        'amount_cents' => 200000000,
        'approved_by_id' => $this->sacUser->id,
    ]);
});

test('BRI OUTFLOW via HTTP succeeds for existing imported CUSTOM entity without custom_category_name', function () {
    // Simulate legacy/imported MAGANG records: B2B settled at Rp 0, CUSTOM with Rp 3.634.000 and null custom_category_name
    BriFundPosting::create([
        'store_id' => $this->store->id,
        'category' => 'B2B',
        'custom_category_name' => null,
        'entity_name' => 'MAGANG',
        'type' => 'INFLOW',
        'amount_cents' => 1228000000,
        'purpose' => '-',
        'status' => 'APPROVED',
        'created_by_id' => $this->sacUser->id,
        'approved_by_id' => $this->sacUser->id,
        'approved_at' => now(),
    ]);
    BriFundPosting::create([
        'store_id' => $this->store->id,
        'category' => 'B2B',
        'custom_category_name' => null,
        'entity_name' => 'MAGANG',
        'type' => 'OUTFLOW',
        'amount_cents' => 1228000000,
        'purpose' => '-',
        'status' => 'APPROVED',
        'created_by_id' => $this->sacUser->id,
        'approved_by_id' => $this->sacUser->id,
        'approved_at' => now(),
    ]);
    BriFundPosting::create([
        'store_id' => $this->store->id,
        'category' => 'CUSTOM',
        'custom_category_name' => null,
        'entity_name' => 'MAGANG',
        'type' => 'INFLOW',
        'amount_cents' => 1008000000,
        'purpose' => '-',
        'status' => 'APPROVED',
        'created_by_id' => $this->sacUser->id,
        'approved_by_id' => $this->sacUser->id,
        'approved_at' => now(),
    ]);
    BriFundPosting::create([
        'store_id' => $this->store->id,
        'category' => 'CUSTOM',
        'custom_category_name' => null,
        'entity_name' => 'MAGANG',
        'type' => 'OUTFLOW',
        'amount_cents' => 644600000,
        'purpose' => '-',
        'status' => 'APPROVED',
        'created_by_id' => $this->sacUser->id,
        'approved_by_id' => $this->sacUser->id,
        'approved_at' => now(),
    ]);

    $response = $this->actingAs($this->sacUser)
        ->post(route('bri-funds.store'), [
            'category' => 'CUSTOM',
            'custom_category_name' => '',
            'entity_name' => 'MAGANG',
            'type' => 'OUTFLOW',
            'amount_cents' => 363400000,
            'purpose' => 'Tarik semua',
        ]);

    $response->assertRedirect(route('bri-funds.postings'));
    $response->assertSessionHasNoErrors();

    $this->assertDatabaseHas('bri_fund_postings', [
        'category' => 'CUSTOM',
        'custom_category_name' => null,
        'entity_name' => 'MAGANG',
        'type' => 'OUTFLOW',
        'amount_cents' => 363400000,
        'purpose' => 'Tarik semua',
        'status' => 'APPROVED',
    ]);
});

test('BRI OUTFLOW inherits existing custom_category_name when omitted for registered CUSTOM entity', function () {
    $this->createAction->execute([
        'category' => 'CUSTOM',
        'custom_category_name' => 'Sewa Booth',
        'entity_name' => 'Vendor Kopi',
        'type' => 'INFLOW',
        'amount_cents' => 50000000,
        'purpose' => 'Deposit sewa booth',
    ], $this->sacUser);

    $response = $this->actingAs($this->sacUser)
        ->post(route('bri-funds.store'), [
            'category' => 'CUSTOM',
            'custom_category_name' => '',
            'entity_name' => 'Vendor Kopi',
            'type' => 'OUTFLOW',
            'amount_cents' => 50000000,
            'purpose' => 'Pengembalian deposit',
        ]);

    $response->assertRedirect(route('bri-funds.postings'));
    $this->assertDatabaseHas('bri_fund_postings', [
        'category' => 'CUSTOM',
        'custom_category_name' => 'Sewa Booth',
        'entity_name' => 'Vendor Kopi',
        'type' => 'OUTFLOW',
        'amount_cents' => 50000000,
    ]);
});

test('BRI INFLOW via HTTP still requires custom_category_name for brand new CUSTOM entity', function () {
    $response = $this->actingAs($this->sacUser)
        ->post(route('bri-funds.store'), [
            'category' => 'CUSTOM',
            'custom_category_name' => '',
            'entity_name' => 'Entitas Baru Belum Ada',
            'type' => 'INFLOW',
            'amount_cents' => 10000000,
            'purpose' => 'Setoran awal',
        ]);

    $response->assertSessionHasErrors('custom_category_name');
});

test('BRI entity detail isolates balances and postings by category query parameter', function () {
    BriFundPosting::create([
        'store_id' => $this->store->id,
        'category' => 'B2B',
        'entity_name' => 'MAGANG',
        'type' => 'INFLOW',
        'amount_cents' => 1228000000,
        'purpose' => 'Inflow B2B',
        'status' => 'APPROVED',
        'created_by_id' => $this->sacUser->id,
        'approved_by_id' => $this->sacUser->id,
        'approved_at' => now(),
    ]);
    BriFundPosting::create([
        'store_id' => $this->store->id,
        'category' => 'B2B',
        'entity_name' => 'MAGANG',
        'type' => 'OUTFLOW',
        'amount_cents' => 1228000000,
        'purpose' => 'Outflow B2B',
        'status' => 'APPROVED',
        'created_by_id' => $this->sacUser->id,
        'approved_by_id' => $this->sacUser->id,
        'approved_at' => now(),
    ]);
    BriFundPosting::create([
        'store_id' => $this->store->id,
        'category' => 'CUSTOM',
        'entity_name' => 'MAGANG',
        'type' => 'INFLOW',
        'amount_cents' => 1008000000,
        'purpose' => 'Inflow Custom',
        'status' => 'APPROVED',
        'created_by_id' => $this->sacUser->id,
        'approved_by_id' => $this->sacUser->id,
        'approved_at' => now(),
    ]);
    BriFundPosting::create([
        'store_id' => $this->store->id,
        'category' => 'CUSTOM',
        'entity_name' => 'MAGANG',
        'type' => 'OUTFLOW',
        'amount_cents' => 644600000,
        'purpose' => 'Outflow Custom',
        'status' => 'APPROVED',
        'created_by_id' => $this->sacUser->id,
        'approved_by_id' => $this->sacUser->id,
        'approved_at' => now(),
    ]);

    $this->actingAs($this->sacUser)
        ->get(route('bri-funds.entity-detail', ['entityName' => 'MAGANG', 'category' => 'CUSTOM']))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('BriFund/EntityDetail')
            ->where('entityName', 'MAGANG')
            ->where('category', 'CUSTOM')
            ->where('inflowTotalCents', 1008000000)
            ->where('outflowTotalCents', 644600000)
            ->where('runningBalanceCents', 363400000)
            ->where('postings.total', 2)
        );

    $this->actingAs($this->sacUser)
        ->get(route('bri-funds.entity-detail', ['entityName' => 'MAGANG', 'category' => 'B2B']))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('BriFund/EntityDetail')
            ->where('entityName', 'MAGANG')
            ->where('category', 'B2B')
            ->where('inflowTotalCents', 1228000000)
            ->where('outflowTotalCents', 1228000000)
            ->where('runningBalanceCents', 0)
            ->where('postings.total', 2)
        );
});
