<?php

use App\Models\BriSubLedger;
use App\Models\CashOpnameSession;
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

    StoreOpnameConfig::create([
        'store_id' => $this->store->id,
        'opname_type' => CashOpnameSession::TYPE_KAS_KECIL,
        'imprest_fund_cents' => 500000000,
        'reconciliation_mode' => 'THREE_POCKETS',
        'has_voucher_integration' => true,
        'has_bank_reconciliation' => true,
        'is_active' => true,
    ]);

    $this->sacUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SAC001',
        'name' => 'Kasir Utama',
        'role' => 'SAC',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->sacUser->syncRoles(['SAC']);

    $this->soaUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SOA001',
        'name' => 'Staf Operasional',
        'role' => 'SOA',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->soaUser->syncRoles(['SOA']);

    $this->session = CashOpnameSession::create([
        'store_id' => $this->store->id,
        'opname_number' => '001/KKCL/10435/X/2026',
        'opname_type' => CashOpnameSession::TYPE_KAS_KECIL,
        'date' => '2026-10-29',
        'status' => CashOpnameSession::STATUS_DRAFT,
        'imprest_fund_cents' => 500000000,
        'physical_total_cents' => 0,
        'vouchers_total_cents' => 0,
        'bri_clean_balance_cents' => 0,
        'total_actual_cents' => 0,
        'current_variance_cents' => 0,
        'previous_variance_cents' => 0,
        'variance_status' => CashOpnameSession::VARIANCE_BALANCED,
        'created_by_id' => $this->sacUser->id,
    ]);

    $this->subLedger = BriSubLedger::create([
        'session_id' => $this->session->id,
        'bri_mutation_total_cents' => 100000000,
        'bank_admin_fee_cents' => 20050000,
        'bank_admin_fee_notes' => 'Biaya admin & transfer BI-Fast',
        'b2b_allocation_cents' => 0,
        'event_allocation_cents' => 0,
        'aksel_allocation_cents' => 0,
        'anonymous_allocation_cents' => 0,
        'custom_allocations_total_cents' => 0,
        'net_kas_kecil_bri_cents' => 120050000,
    ]);
});

test('SOA does not receive pendingBankFee on voucher create page', function () {
    $this->actingAs($this->soaUser)
        ->get('/vouchers/create')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Voucher/Create')
            ->where('pendingBankFee', null)
        );
});

test('SAC receives pendingBankFee on voucher create page', function () {
    $this->actingAs($this->sacUser)
        ->get('/vouchers/create')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Voucher/Create')
            ->where('pendingBankFee.sub_ledger_id', $this->subLedger->id)
            ->where('pendingBankFee.amount_cents', 20050000)
        );
});

test('SOA cannot attach clears_sub_ledger_id when creating a voucher', function () {
    $this->actingAs($this->soaUser)
        ->post('/vouchers', [
            'amount_cents' => 20050000,
            'purpose' => 'Pengajuan reguler SOA',
            'category' => 'OPERASIONAL',
            'is_submit' => false,
            'clears_sub_ledger_id' => $this->subLedger->id,
        ])
        ->assertRedirect();

    $voucher = PettyCashVoucher::withoutGlobalScopes()->latest('created_at')->first();
    expect($voucher)->not->toBeNull();
    expect($voucher->clears_sub_ledger_id)->toBeNull();
});
