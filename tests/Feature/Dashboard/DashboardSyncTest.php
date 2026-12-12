<?php

use App\Models\BriFundPosting;
use App\Models\CashOpnameSession;
use App\Models\PettyCashSettlement;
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
        'imprest_fund_cents' => 500000000, // Rp 5.000.000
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
});

test('dashboard synchronizes total outstanding bon, BRI allocation balances, and open opname sessions', function () {
    // 1. Disbursed voucher not yet recapped (Rp 100.000)
    PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => 'VCH-001',
        'requester_id' => $this->soaUser->id,
        'amount_cents' => 10000000,
        'purpose' => 'Beli ATK',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_DISBURSED,
    ]);

    // 2. Disbursed voucher bound to SUBMITTED settlement awaiting HO reimbursement (Rp 140.000)
    $settlement = PettyCashSettlement::create([
        'store_id' => $this->store->id,
        'settlement_number' => '001/KKCL/10435/X/2026',
        'total_amount_cents' => 14000000,
        'status' => PettyCashSettlement::STATUS_SUBMITTED,
        'settled_by_id' => $this->sacUser->id,
    ]);

    PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => 'VCH-002',
        'requester_id' => $this->soaUser->id,
        'amount_cents' => 14000000,
        'purpose' => 'Ongkir dokumen',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_DISBURSED,
        'settlement_id' => $settlement->id,
    ]);

    // 3. Ready to disburse voucher (APPROVED_SS)
    PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => 'VCH-003',
        'requester_id' => $this->soaUser->id,
        'amount_cents' => 5000000,
        'purpose' => 'Parkir kurir',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_APPROVED_SS,
    ]);

    // 4. Approved BRI INFLOW (Rp 500.000) minus OUTFLOW (Rp 150.000) = Rp 350.000
    BriFundPosting::create([
        'store_id' => $this->store->id,
        'category' => 'B2B',
        'entity_name' => 'SMA Negeri 1',
        'type' => BriFundPosting::TYPE_INFLOW,
        'amount_cents' => 50000000,
        'purpose' => 'Titipan buku',
        'status' => BriFundPosting::STATUS_APPROVED,
        'created_by_id' => $this->sacUser->id,
    ]);

    BriFundPosting::create([
        'store_id' => $this->store->id,
        'category' => 'B2B',
        'entity_name' => 'SMA Negeri 1',
        'type' => BriFundPosting::TYPE_OUTFLOW,
        'amount_cents' => 15000000,
        'purpose' => 'Pengembalian sebagian',
        'status' => BriFundPosting::STATUS_APPROVED,
        'created_by_id' => $this->sacUser->id,
    ]);

    // 5. Open DRAFT opname session from a previous date (still needs continuation)
    $openSession = CashOpnameSession::create([
        'store_id' => $this->store->id,
        'opname_number' => '001/KKCL/10435/X/2026',
        'opname_type' => CashOpnameSession::TYPE_KAS_KECIL,
        'date' => now()->subDays(2)->toDateString(),
        'status' => CashOpnameSession::STATUS_DRAFT,
        'imprest_fund_cents' => 500000000,
        'physical_total_cents' => 432900000,
        'vouchers_total_cents' => 24000000,
        'bri_clean_balance_cents' => 13254200,
        'total_actual_cents' => 470154200,
        'current_variance_cents' => -29845800,
        'previous_variance_cents' => 0,
        'variance_status' => CashOpnameSession::VARIANCE_SHORTAGE,
        'created_by_id' => $this->sacUser->id,
    ]);
    $openSession->forceFill(['created_at' => now()->subDays(2)])->saveQuietly();

    $this->actingAs($this->sacUser)
        ->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Dashboard')
            ->where('dashboardData.disbursed_pending_settlement_cents', 10000000)
            ->where('dashboardData.pending_reimbursement_cents', 14000000)
            ->where('dashboardData.total_outstanding_bon_cents', 24000000)
            ->where('dashboardData.estimated_physical_cash_cents', 476000000)
            ->where('dashboardData.ready_disburse_count', 1)
            ->where('dashboardData.total_bri_allocation_cents', 35000000)
            ->where('dashboardData.active_bri_entities_count', 1)
            ->where('dashboardData.today_opname.id', $openSession->id)
            ->where('dashboardData.today_opname.is_today', false)
            ->where('dashboardData.today_opname.physical_total_cents', 432900000)
        );
});

test('requester dashboard includes REJECTED_REFUND_PENDING in rejected summary', function () {
    PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => 'VCH-REF-001',
        'requester_id' => $this->soaUser->id,
        'amount_cents' => 5000000,
        'purpose' => 'Wajib refund',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_REJECTED_REFUND_PENDING,
    ]);

    $this->actingAs($this->soaUser)
        ->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Dashboard')
            ->where('dashboardData.my_vouchers_summary.rejected', 1)
            ->where('dashboardData.my_vouchers_summary.refund_pending', 1)
        );
});
