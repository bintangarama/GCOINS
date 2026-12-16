<?php

use App\Models\CashOpnameSession;
use App\Models\PettyCashSettlement;
use App\Models\PettyCashVoucher;
use App\Models\Store;
use App\Models\User;
use App\Services\DocumentNumberGenerator;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

uses(TestCase::class, RefreshDatabase::class);

test('T-NUM-01: voucher number format is correct {YYMM}-{SEQ}', function () {
    $store = Store::create([
        'code' => '10435',
        'name' => 'Gramedia World Karawang',
        'is_active' => true,
    ]);

    $generator = new DocumentNumberGenerator;
    $date = Carbon::create(2026, 9, 25); // September 2026 -> 2609

    $voucherNumber = $generator->generateVoucherNumber($store, $date);

    expect($voucherNumber)->toBe('2609-01');
});

test('T-NUM-02: sequential counter increments per month and resets on next month', function () {
    $store = Store::create([
        'code' => '10435',
        'name' => 'Gramedia World Karawang',
        'is_active' => true,
    ]);

    $user = User::create([
        'store_id' => $store->id,
        'nik' => 'SAC001',
        'name' => 'SAC User',
        'role' => 'SAC',
        'pin_hash' => 'hash',
        'is_active' => true,
    ]);

    $generator = new DocumentNumberGenerator;
    $dateSep = Carbon::create(2026, 9, 1);

    // Create 1st voucher in September
    $num1 = $generator->generateVoucherNumber($store, $dateSep);
    expect($num1)->toBe('2609-01');

    PettyCashVoucher::create([
        'store_id' => $store->id,
        'voucher_number' => $num1,
        'requester_id' => $user->id,
        'amount_cents' => 5000000,
        'purpose' => 'First voucher',
        'category' => 'OPERASIONAL',
        'status' => 'DRAFT',
    ]);

    // Create 2nd voucher in September -> should increment to 02
    $num2 = $generator->generateVoucherNumber($store, $dateSep);
    expect($num2)->toBe('2609-02');

    PettyCashVoucher::create([
        'store_id' => $store->id,
        'voucher_number' => $num2,
        'requester_id' => $user->id,
        'amount_cents' => 10000000,
        'purpose' => 'Second voucher',
        'category' => 'OPERASIONAL',
        'status' => 'DRAFT',
    ]);

    // Next month (October) -> counter resets to 01
    $dateOct = Carbon::create(2026, 10, 1);
    $numOct = $generator->generateVoucherNumber($store, $dateOct);
    expect($numOct)->toBe('2610-01');
});

test('T-NUM-03: no duplicate voucher numbers when deleted draft exists', function () {
    $store = Store::create([
        'code' => '10435',
        'name' => 'Gramedia World Karawang',
        'is_active' => true,
    ]);

    $user = User::create([
        'store_id' => $store->id,
        'nik' => 'SAC001',
        'name' => 'SAC User',
        'role' => 'SAC',
        'pin_hash' => 'hash',
        'is_active' => true,
    ]);

    $generator = new DocumentNumberGenerator;
    $date = Carbon::create(2026, 9, 15);

    $num1 = $generator->generateVoucherNumber($store, $date);
    $v1 = PettyCashVoucher::create([
        'store_id' => $store->id,
        'voucher_number' => $num1,
        'requester_id' => $user->id,
        'amount_cents' => 5000000,
        'purpose' => 'Deleted voucher',
        'category' => 'OPERASIONAL',
        'status' => 'DRAFT',
    ]);

    // Soft delete the voucher
    $v1->delete();

    // Next generated voucher should be 02, not duplicate 01!
    $num2 = $generator->generateVoucherNumber($store, $date);
    expect($num2)->toBe('2609-02');
});

test('T-NUM-04: voucher sequence expands cleanly past 99 to 100', function () {
    $store = Store::create([
        'code' => '10435',
        'name' => 'Gramedia World Karawang',
        'is_active' => true,
    ]);

    $user = User::create([
        'store_id' => $store->id,
        'nik' => 'SAC002',
        'name' => 'SAC User 2',
        'role' => 'SAC',
        'pin_hash' => 'hash',
        'is_active' => true,
    ]);

    $generator = new DocumentNumberGenerator;
    $date = Carbon::create(2026, 12, 16);

    PettyCashVoucher::create([
        'store_id' => $store->id,
        'voucher_number' => '2612-99',
        'requester_id' => $user->id,
        'amount_cents' => 5000000,
        'purpose' => 'Voucher 99',
        'category' => 'OPERASIONAL',
        'status' => 'DRAFT',
    ]);

    $num100 = $generator->generateVoucherNumber($store, $date);
    expect($num100)->toBe('2612-100');

    PettyCashVoucher::create([
        'store_id' => $store->id,
        'voucher_number' => $num100,
        'requester_id' => $user->id,
        'amount_cents' => 5000000,
        'purpose' => 'Voucher 100',
        'category' => 'OPERASIONAL',
        'status' => 'DRAFT',
    ]);

    expect($generator->generateVoucherNumber($store, $date))->toBe('2612-101');
});

test('T-NUM-05: different stores can independently issue the same YYMM-XX voucher number', function () {
    $storeA = Store::create([
        'code' => '10435',
        'name' => 'Gramedia World Karawang',
        'is_active' => true,
    ]);

    $storeB = Store::create([
        'code' => '10436',
        'name' => 'Gramedia Bekasi',
        'is_active' => true,
    ]);

    $userA = User::create([
        'store_id' => $storeA->id,
        'nik' => 'SACA01',
        'name' => 'SAC A',
        'role' => 'SAC',
        'pin_hash' => 'hash',
        'is_active' => true,
    ]);

    $userB = User::create([
        'store_id' => $storeB->id,
        'nik' => 'SACB01',
        'name' => 'SAC B',
        'role' => 'SAC',
        'pin_hash' => 'hash',
        'is_active' => true,
    ]);

    $generator = new DocumentNumberGenerator;
    $date = Carbon::create(2026, 12, 16);

    $numA = $generator->generateVoucherNumber($storeA, $date);
    PettyCashVoucher::create([
        'store_id' => $storeA->id,
        'voucher_number' => $numA,
        'requester_id' => $userA->id,
        'amount_cents' => 5000000,
        'purpose' => 'Store A voucher',
        'category' => 'OPERASIONAL',
        'status' => 'DRAFT',
    ]);

    $numB = $generator->generateVoucherNumber($storeB, $date);
    $voucherB = PettyCashVoucher::create([
        'store_id' => $storeB->id,
        'voucher_number' => $numB,
        'requester_id' => $userB->id,
        'amount_cents' => 5000000,
        'purpose' => 'Store B voucher',
        'category' => 'OPERASIONAL',
        'status' => 'DRAFT',
    ]);

    expect($numA)->toBe('2612-01')
        ->and($numB)->toBe('2612-01')
        ->and($voucherB->exists)->toBeTrue();
});

test('T-NUM-06: legacy KKCL vouchers in the same month coexist without blocking YYMM-XX sequence', function () {
    $store = Store::create([
        'code' => '10435',
        'name' => 'Gramedia World Karawang',
        'is_active' => true,
    ]);

    $user = User::create([
        'store_id' => $store->id,
        'nik' => 'SAC003',
        'name' => 'SAC User 3',
        'role' => 'SAC',
        'pin_hash' => 'hash',
        'is_active' => true,
    ]);

    PettyCashVoucher::create([
        'store_id' => $store->id,
        'voucher_number' => '001/KKCL/10435/XII/2026',
        'requester_id' => $user->id,
        'amount_cents' => 5000000,
        'purpose' => 'Legacy December voucher',
        'category' => 'OPERASIONAL',
        'status' => 'SETTLED',
    ]);

    $generator = new DocumentNumberGenerator;
    $date = Carbon::create(2026, 12, 16);

    expect($generator->generateVoucherNumber($store, $date))->toBe('2612-01');
});

test('generateOpnameNumber generates correct format and sequence', function () {
    $store = Store::create([
        'code' => '10435',
        'name' => 'Gramedia World Karawang',
        'is_active' => true,
    ]);

    $generator = new DocumentNumberGenerator;
    $date = Carbon::create(2026, 9, 25);

    $opnameNumber1 = $generator->generateOpnameNumber($store, 'KAS_KECIL', $date);
    expect($opnameNumber1)->toBe('001/KKCL/10435/IX/2026');

    $user = User::create([
        'store_id' => $store->id,
        'nik' => 'SAC999',
        'name' => 'SAC Test',
        'role' => 'SAC',
        'pin_hash' => 'hash',
        'is_active' => true,
    ]);

    CashOpnameSession::create([
        'store_id' => $store->id,
        'opname_number' => $opnameNumber1,
        'opname_type' => 'KAS_KECIL',
        'status' => 'DRAFT',
        'date' => '2026-09-25',
        'created_by_id' => $user->id,
    ]);

    $opnameNumber2 = $generator->generateOpnameNumber($store, 'KAS_KECIL', $date);
    expect($opnameNumber2)->toBe('002/KKCL/10435/IX/2026');
});

test('generateSettlementNumber converts 10435 store code to GAM435 format', function () {
    $store = Store::create([
        'code' => '10435',
        'name' => 'Gramedia World Karawang',
        'is_active' => true,
    ]);

    $generator = new DocumentNumberGenerator;
    $date = Carbon::create(2026, 10, 15); // October 2026 -> X / 2026

    $settlementNumber1 = $generator->generateSettlementNumber($store, $date);
    expect($settlementNumber1)->toBe('001/KKCL/GAM435/X/2026');

    $user = User::create([
        'store_id' => $store->id,
        'nik' => 'SAC123',
        'name' => 'SAC Person',
        'role' => 'SAC',
        'pin_hash' => 'hash',
        'is_active' => true,
    ]);

    PettyCashSettlement::create([
        'store_id' => $store->id,
        'settlement_number' => $settlementNumber1,
        'total_amount_cents' => 15000000,
        'status' => 'SETTLED',
        'settled_by_id' => $user->id,
    ]);

    $settlementNumber2 = $generator->generateSettlementNumber($store, $date);
    expect($settlementNumber2)->toBe('002/KKCL/GAM435/X/2026');
});
