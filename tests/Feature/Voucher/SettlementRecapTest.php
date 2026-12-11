<?php

use App\Actions\Voucher\BatchSettleVouchersAction;
use App\Exceptions\InvalidVoucherStateException;
use App\Models\CashOpnameSession;
use App\Models\PettyCashSettlement;
use App\Models\PettyCashVoucher;
use App\Models\Store;
use App\Models\User;
use App\Services\Opname\Reconcilers\ThreePocketsReconciler;
use Database\Seeders\PettyCashCategorySeeder;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use PhpOffice\PhpSpreadsheet\IOFactory;

uses(RefreshDatabase::class);

beforeEach(function () {
    $this->seed(RoleAndPermissionSeeder::class);
    $this->seed(PettyCashCategorySeeder::class);

    $this->store = Store::create([
        'code' => 'GAM435',
        'name' => 'Gramedia World Karawang',
        'address' => 'Jl. Galuh Mas Raya Blok V',
        'is_active' => true,
    ]);

    $this->sacUser = User::create([
        'name' => 'Aulia Nur Endayani',
        'nik' => '101003',
        'role' => 'SAC',
        'pin_hash' => Hash::make('123456'),
        'store_id' => $this->store->id,
        'is_active' => true,
    ]);
    $this->sacUser->syncRoles(['SAC']);

    $this->smUser = User::create([
        'name' => 'Eny Susanti',
        'nik' => '004838',
        'role' => 'SM',
        'pin_hash' => Hash::make('123456'),
        'store_id' => $this->store->id,
        'is_active' => true,
    ]);
    $this->smUser->syncRoles(['SM']);

    $this->soaUser = User::create([
        'name' => 'Andra',
        'nik' => '101024',
        'role' => 'SOA',
        'pin_hash' => Hash::make('123456'),
        'store_id' => $this->store->id,
        'is_active' => true,
    ]);
    $this->soaUser->syncRoles(['SOA']);
});

test('SAC batch settle creates a PettyCashSettlement with correct KKCL number format and binds vouchers', function () {
    $v1 = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '001/KKCL/GAM435/X/2026',
        'requester_id' => $this->soaUser->id,
        'amount_cents' => 36600000, // Rp 366.000
        'purpose' => 'Biaya Dinas Luar Telagasari',
        'category' => 'BDL',
        'status' => PettyCashVoucher::STATUS_DISBURSED,
        'disbursed_by_id' => $this->sacUser->id,
        'disbursed_at' => now(),
    ]);

    $v2 = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '002/KKCL/GAM435/X/2026',
        'requester_id' => $this->soaUser->id,
        'amount_cents' => 203485000, // Rp 2.034.850
        'purpose' => 'Konsumsi Meeting & RT Toko',
        'category' => 'KEP_RT',
        'status' => PettyCashVoucher::STATUS_DISBURSED,
        'disbursed_by_id' => $this->sacUser->id,
        'disbursed_at' => now(),
    ]);

    $this->actingAs($this->sacUser);
    $response = $this->post('/vouchers/batch-settle', [
        'voucher_ids' => [$v1->id, $v2->id],
        'notes' => 'Klaim kas kecil periode awal Oktober 2026',
    ]);

    $response->assertRedirect('/vouchers/settlement');
    $response->assertSessionHas('settlement_id');

    $settlement = PettyCashSettlement::first();
    expect($settlement)->not->toBeNull()
        ->and($settlement->settlement_number)->toContain('/KKCL/GAM435/')
        ->and($settlement->total_amount_cents)->toBe(240085000)
        ->and($settlement->status)->toBe(PettyCashSettlement::STATUS_SUBMITTED)
        ->and($settlement->settled_by_id)->toBe($this->sacUser->id)
        ->and($settlement->vouchers()->count())->toBe(2);

    // Stage 1: Bound to recap, still DISBURSED so they remain in K_bon until HO reimbursement
    expect($v1->fresh()->settlement_id)->toBe($settlement->id)
        ->and($v1->fresh()->status)->toBe(PettyCashVoucher::STATUS_DISBURSED)
        ->and($v2->fresh()->settlement_id)->toBe($settlement->id)
        ->and($v2->fresh()->status)->toBe(PettyCashVoucher::STATUS_DISBURSED);
});

test('settlement detail page loads with matrix columnar categories, approver attribution, and store manager', function () {
    $settlement = PettyCashSettlement::create([
        'store_id' => $this->store->id,
        'settlement_number' => '026/KKCL/GAM435/X/2026',
        'total_amount_cents' => 240085000,
        'status' => 'SETTLED',
        'settled_by_id' => $this->sacUser->id,
    ]);

    PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'settlement_id' => $settlement->id,
        'voucher_number' => '001/KKCL/GAM435/X/2026',
        'requester_id' => $this->soaUser->id,
        'approved_by_id' => $this->smUser->id,
        'approved_at' => now(),
        'amount_cents' => 36600000,
        'purpose' => 'Biaya Dinas Luar',
        'category' => 'BDL',
        'status' => PettyCashVoucher::STATUS_SETTLED,
        'settled_at' => now(),
    ]);

    $this->actingAs($this->sacUser);
    $response = $this->get("/vouchers/settlements/{$settlement->id}");

    $response->assertStatus(200);
    $response->assertInertia(fn ($page) => $page
        ->component('Voucher/SettlementDetail')
        ->has('settlement')
        ->has('categories')
        ->where('storeManager.name', 'Eny Susanti')
        ->where('settlement.vouchers.0.approved_by.name', 'Eny Susanti')
        ->where('settlement.vouchers.0.approved_by.nik', '004838')
    );
});

test('settlement matrix excel export generates valid spreadsheet response with approver in Employee Id column', function () {
    $settlement = PettyCashSettlement::create([
        'store_id' => $this->store->id,
        'settlement_number' => '026/KKCL/GAM435/X/2026',
        'total_amount_cents' => 36600000,
        'status' => 'SETTLED',
        'settled_by_id' => $this->sacUser->id,
    ]);

    PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'settlement_id' => $settlement->id,
        'voucher_number' => '001/KKCL/GAM435/X/2026',
        'requester_id' => $this->soaUser->id,
        'approved_by_id' => $this->smUser->id,
        'approved_at' => now(),
        'amount_cents' => 36600000,
        'purpose' => 'Biaya Dinas Luar',
        'category' => 'BDL',
        'status' => PettyCashVoucher::STATUS_SETTLED,
        'settled_at' => now(),
    ]);

    $this->actingAs($this->sacUser);
    $response = $this->get("/vouchers/settlements/{$settlement->id}/export-excel");

    $response->assertStatus(200);
    expect($response->headers->get('content-disposition'))->toContain('Rekap-Kas-Kecil');

    $filePath = $response->getFile()->getPathname();
    $spreadsheet = IOFactory::load($filePath);
    $sheet = $spreadsheet->getActiveSheet();

    expect($sheet->getCell('B6')->getValue())->toBe('Employee Id')
        ->and($sheet->getCell('B7')->getValue())->toBe('Eny 004838');
});

test('paginated list endpoints support whitelisted per_page options 20, 50, 100 and fallback to 20 for invalid values', function () {
    $this->actingAs($this->sacUser);

    $this->get('/vouchers/settlements?per_page=50')
        ->assertStatus(200)
        ->assertInertia(fn ($page) => $page
            ->component('Voucher/SettlementIndex')
            ->where('settlements.per_page', 50)
        );

    $this->get('/vouchers?per_page=100')
        ->assertStatus(200)
        ->assertInertia(fn ($page) => $page
            ->component('Voucher/Index')
            ->where('vouchers.per_page', 100)
        );

    $this->get('/vouchers?per_page=9999')
        ->assertStatus(200)
        ->assertInertia(fn ($page) => $page
            ->component('Voucher/Index')
            ->where('vouchers.per_page', 20)
        );
});

test('two-stage settlement locks vouchers from double-recap, cancel, and reclassify while SUBMITTED, keeps them in K_bon, and clears K_bon upon SAC confirmation', function () {
    $v1 = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '010/KKCL/GAM435/XII/2026',
        'requester_id' => $this->soaUser->id,
        'amount_cents' => 150000000, // Rp 1.500.000
        'purpose' => 'Belanja operasional',
        'category' => 'BDL',
        'status' => PettyCashVoucher::STATUS_DISBURSED,
        'disbursed_by_id' => $this->sacUser->id,
        'disbursed_at' => now(),
    ]);

    $draftOpname = CashOpnameSession::create([
        'store_id' => $this->store->id,
        'opname_type' => CashOpnameSession::TYPE_KAS_KECIL,
        'opname_number' => '001/KKCL/10435/XII/2026',
        'date' => now()->toDateString(),
        'status' => CashOpnameSession::STATUS_DRAFT,
        'imprest_fund_cents' => 500000000,
        'physical_total_cents' => 200000000,
        'vouchers_total_cents' => 150000000,
        'bri_clean_balance_cents' => 150000000,
        'total_actual_cents' => 500000000,
        'created_by_id' => $this->sacUser->id,
    ]);

    // Stage 1: SAC creates recap -> status SUBMITTED
    $this->actingAs($this->sacUser)
        ->post('/vouchers/batch-settle', ['voucher_ids' => [$v1->id]])
        ->assertRedirect('/vouchers/settlement');

    $settlement = PettyCashSettlement::firstOrFail();
    expect($settlement->status)->toBe(PettyCashSettlement::STATUS_SUBMITTED);

    // Blindspot #1: Bound voucher no longer appears in settlement queue & cannot be double-recapped
    $this->actingAs($this->sacUser)
        ->get('/vouchers/settlement')
        ->assertOk()
        ->assertInertia(fn ($page) => $page->has('vouchers', 0));

    expect(fn () => app(BatchSettleVouchersAction::class)->execute([$v1->id], $this->sacUser))
        ->toThrow(InvalidVoucherStateException::class);

    // Blindspot #2 & #3: Bound voucher cannot be cancelled or reclassified while bound to SUBMITTED recap
    $this->actingAs($this->sacUser)
        ->post("/vouchers/{$v1->id}/cancel", ['reason' => 'Coba batalkan bon yang sudah direkap'])
        ->assertForbidden();

    $this->actingAs($this->sacUser)
        ->put("/vouchers/{$v1->id}/category", ['category' => 'KEP_RT', 'reason' => 'Ubah kategori'])
        ->assertForbidden();

    // Cash Opname K_bon STILL includes the voucher while SUBMITTED (no false shortage!)
    $reconciledBefore = app(ThreePocketsReconciler::class)->compute($draftOpname->fresh());
    expect($reconciledBefore->vouchersTotalCents)->toBe(150000000)
        ->and($reconciledBefore->outstandingVarianceCents)->toBe(0);

    // Non-SAC (SM) is forbidden from confirming reimbursement
    $this->actingAs($this->smUser)
        ->post("/vouchers/settlements/{$settlement->id}/confirm-reimbursement")
        ->assertForbidden();

    // Stage 2: SAC confirms reimbursement -> settlement & voucher become SETTLED and open DRAFT opname K_bon syncs to 0
    $this->actingAs($this->sacUser)
        ->post("/vouchers/settlements/{$settlement->id}/confirm-reimbursement", [
            'reimbursed_date' => now()->toDateString(),
            'reimbursement_notes' => 'Transfer HO masuk BRI',
        ])
        ->assertRedirect();

    expect($settlement->fresh()->status)->toBe(PettyCashSettlement::STATUS_SETTLED)
        ->and($settlement->fresh()->reimbursed_by_id)->toBe($this->sacUser->id)
        ->and($settlement->fresh()->reimbursement_notes)->toBe('Transfer HO masuk BRI')
        ->and($v1->fresh()->status)->toBe(PettyCashVoucher::STATUS_SETTLED)
        ->and($v1->fresh()->settled_at)->not->toBeNull();

    // Active DRAFT opname session automatically refreshed vouchers_total_cents to 0
    expect($draftOpname->fresh()->vouchers_total_cents)->toBe(0);

    $this->assertDatabaseHas('audit_logs', [
        'entity_id' => $settlement->id,
        'action' => 'CONFIRM_SETTLEMENT_REIMBURSEMENT',
    ]);
});
