<?php

use App\Actions\Voucher\ApproveVoucherAction;
use App\Actions\Voucher\RejectVoucherAction;
use App\Exceptions\ForbiddenSelfApprovalException;
use App\Models\PettyCashVoucher;
use App\Models\Store;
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

    $this->sacUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SAC001',
        'name' => 'SAC Officer',
        'role' => 'SAC',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->sacUser->syncRoles(['SAC']);

    $this->ssUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SS001',
        'name' => 'Store Supervisor',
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
        'name' => 'SOA Staff',
        'role' => 'SOA',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->soaUser->syncRoles(['SOA']);

    $this->approveAction = app(ApproveVoucherAction::class);
    $this->rejectAction = app(RejectVoucherAction::class);
});

test('T-SAP-01: SAC cannot approve own voucher at Action layer (FORBIDDEN_SELF_APPROVAL exception)', function () {
    $voucher = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '001/KKCL/10435/IX/2026',
        'requester_id' => $this->sacUser->id,
        'amount_cents' => 15000000,
        'purpose' => 'Pengadaan ATK kasir',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_SUBMITTED,
        'receipt_image_url' => '/storage/vouchers/test.webp',
    ]);

    expect(fn () => $this->approveAction->execute($voucher, $this->sacUser))
        ->toThrow(ForbiddenSelfApprovalException::class, 'FORBIDDEN_SELF_APPROVAL');
});

test('T-SAP-01 (HTTP): SAC cannot approve own voucher via HTTP route (returns 403)', function () {
    $voucher = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '001/KKCL/10435/IX/2026',
        'requester_id' => $this->sacUser->id,
        'amount_cents' => 15000000,
        'purpose' => 'Pengadaan ATK kasir',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_SUBMITTED,
        'receipt_image_url' => '/storage/vouchers/test.webp',
    ]);

    $this->actingAs($this->sacUser);
    $response = $this->post("/vouchers/{$voucher->id}/approve");

    $response->assertStatus(403);
    $this->assertDatabaseHas('petty_cash_vouchers', [
        'id' => $voucher->id,
        'status' => PettyCashVoucher::STATUS_SUBMITTED,
        'approved_by_id' => null,
    ]);
});

test('T-SAP-02: SAC can approve voucher requested by others (e.g. SOA)', function () {
    $voucher = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '002/KKCL/10435/IX/2026',
        'requester_id' => $this->soaUser->id,
        'amount_cents' => 7500000,
        'purpose' => 'Bensin kurir logistik',
        'category' => 'LOGISTIK',
        'status' => PettyCashVoucher::STATUS_SUBMITTED,
        'receipt_image_url' => '/storage/vouchers/test.webp',
    ]);

    // Test at Action layer
    $approvedVoucher = $this->approveAction->execute($voucher, $this->sacUser);

    expect($approvedVoucher->status)->toBe(PettyCashVoucher::STATUS_APPROVED_SS)
        ->and($approvedVoucher->approved_by_id)->toBe($this->sacUser->id);

    $this->assertDatabaseHas('petty_cash_vouchers', [
        'id' => $voucher->id,
        'status' => PettyCashVoucher::STATUS_APPROVED_SS,
        'approved_by_id' => $this->sacUser->id,
    ]);
});

test('T-SAP-03: SS can approve SAC own voucher', function () {
    $voucher = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '003/KKCL/10435/IX/2026',
        'requester_id' => $this->sacUser->id,
        'amount_cents' => 20000000,
        'purpose' => 'Perbaikan AC kasir',
        'category' => 'MAINTENANCE',
        'status' => PettyCashVoucher::STATUS_SUBMITTED,
        'receipt_image_url' => '/storage/vouchers/test.webp',
    ]);

    // Test via HTTP route
    $this->actingAs($this->ssUser);
    $response = $this->post("/vouchers/{$voucher->id}/approve");

    $response->assertRedirect("/vouchers/{$voucher->id}");

    $voucher->refresh();
    expect($voucher->status)->toBe(PettyCashVoucher::STATUS_APPROVED_SS)
        ->and($voucher->approved_by_id)->toBe($this->ssUser->id);
});

test('T-SAP-04: SS cannot approve own voucher at Action layer or HTTP route (Universal Anti Self-Approval)', function () {
    $voucher = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '004/KKCL/10435/IX/2026',
        'requester_id' => $this->ssUser->id,
        'amount_cents' => 18000000,
        'purpose' => 'Konsumsi briefing tim toko',
        'category' => 'KONSUMSI',
        'status' => PettyCashVoucher::STATUS_SUBMITTED,
        'receipt_image_url' => '/storage/vouchers/test.webp',
    ]);

    expect(fn () => $this->approveAction->execute($voucher, $this->ssUser))
        ->toThrow(ForbiddenSelfApprovalException::class, 'FORBIDDEN_SELF_APPROVAL');

    $this->actingAs($this->ssUser)
        ->post("/vouchers/{$voucher->id}/approve")
        ->assertForbidden();

    $this->assertDatabaseHas('petty_cash_vouchers', [
        'id' => $voucher->id,
        'status' => PettyCashVoucher::STATUS_SUBMITTED,
        'approved_by_id' => null,
    ]);
});

test('T-SAP-05: SS and SAC cannot reject their own voucher', function () {
    $ssVoucher = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '005/KKCL/10435/IX/2026',
        'requester_id' => $this->ssUser->id,
        'amount_cents' => 12000000,
        'purpose' => 'Lampu gudang',
        'category' => 'MAINTENANCE',
        'status' => PettyCashVoucher::STATUS_SUBMITTED,
        'receipt_image_url' => '/storage/vouchers/test.webp',
    ]);

    expect(fn () => $this->rejectAction->execute($ssVoucher, 'Salah nominal', $this->ssUser))
        ->toThrow(ForbiddenSelfApprovalException::class, 'FORBIDDEN_SELF_APPROVAL');

    $this->actingAs($this->ssUser)
        ->post("/vouchers/{$ssVoucher->id}/reject", ['reason' => 'Salah nominal'])
        ->assertForbidden();
});

test('T-SAP-06: SAC can approve voucher requested by SS', function () {
    $ssVoucher = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '006/KKCL/10435/IX/2026',
        'requester_id' => $this->ssUser->id,
        'amount_cents' => 12000000,
        'purpose' => 'Lampu area kasir',
        'category' => 'MAINTENANCE',
        'status' => PettyCashVoucher::STATUS_SUBMITTED,
        'receipt_image_url' => '/storage/vouchers/test.webp',
    ]);

    $this->actingAs($this->sacUser)
        ->post("/vouchers/{$ssVoucher->id}/approve")
        ->assertRedirect("/vouchers/{$ssVoucher->id}");

    $ssVoucher->refresh();
    expect($ssVoucher->status)->toBe(PettyCashVoucher::STATUS_APPROVED_SS)
        ->and($ssVoucher->approved_by_id)->toBe($this->sacUser->id);
});

test('T-SAP-07: SM cannot approve or reject own voucher (single or bulk) while SAC and SS can approve SM voucher', function () {
    $smVoucher1 = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '2612-07',
        'requester_id' => $this->smUser->id,
        'amount_cents' => 15000000,
        'purpose' => 'Biaya koordinasi operasional SM',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_SUBMITTED,
        'receipt_image_url' => '/storage/vouchers/sm1.webp',
    ]);

    $smVoucher2 = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '2612-08',
        'requester_id' => $this->smUser->id,
        'amount_cents' => 11000000,
        'purpose' => 'Konsumsi tamu regional',
        'category' => 'KONSUMSI',
        'status' => PettyCashVoucher::STATUS_SUBMITTED,
        'receipt_image_url' => '/storage/vouchers/sm2.webp',
    ]);

    // SM blocked from self-approving and self-rejecting at Action & HTTP layers (single + bulk)
    expect(fn () => $this->approveAction->execute($smVoucher1, $this->smUser))
        ->toThrow(ForbiddenSelfApprovalException::class, 'FORBIDDEN_SELF_APPROVAL');
    expect(fn () => $this->rejectAction->execute($smVoucher1, 'Revisi sendiri', $this->smUser))
        ->toThrow(ForbiddenSelfApprovalException::class, 'FORBIDDEN_SELF_APPROVAL');

    $this->actingAs($this->smUser);
    $this->post("/vouchers/{$smVoucher1->id}/approve")->assertForbidden();
    $this->post("/vouchers/{$smVoucher1->id}/reject", ['reason' => 'Revisi sendiri'])->assertForbidden();
    $this->post('/vouchers/bulk-approve', ['voucher_ids' => [$smVoucher1->id]])->assertForbidden();

    // SAC can approve SM's voucher
    $this->actingAs($this->sacUser)
        ->post("/vouchers/{$smVoucher1->id}/approve")
        ->assertRedirect("/vouchers/{$smVoucher1->id}");
    expect($smVoucher1->fresh()->status)->toBe(PettyCashVoucher::STATUS_APPROVED_SS)
        ->and($smVoucher1->fresh()->approved_by_id)->toBe($this->sacUser->id);

    // SS can also approve SM's voucher
    $this->actingAs($this->ssUser)
        ->post("/vouchers/{$smVoucher2->id}/approve")
        ->assertRedirect("/vouchers/{$smVoucher2->id}");
    expect($smVoucher2->fresh()->status)->toBe(PettyCashVoucher::STATUS_APPROVED_SS)
        ->and($smVoucher2->fresh()->approved_by_id)->toBe($this->ssUser->id);
});

test('T-SAP-08: navBadges excludes own SUBMITTED vouchers from pending_vouchers and tracks own REJECTED_REFUND_PENDING for SM', function () {
    $smVoucher = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => '2612-09',
        'requester_id' => $this->smUser->id,
        'amount_cents' => 8500000,
        'purpose' => 'Transportasi dinas toko',
        'category' => 'OPERASIONAL',
        'status' => PettyCashVoucher::STATUS_SUBMITTED,
        'receipt_image_url' => '/storage/vouchers/sm3.webp',
    ]);

    // SM sees 0 actionable pending_vouchers for own voucher, while SAC and SS see 1
    $this->actingAs($this->smUser)
        ->get('/vouchers')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('navBadges.pending_vouchers', 0)
            ->where('navBadges.refund_pending_vouchers', 0)
        );

    $this->actingAs($this->sacUser)
        ->get('/vouchers')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('navBadges.pending_vouchers', 1)
        );

    $this->actingAs($this->ssUser)
        ->get('/vouchers')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('navBadges.pending_vouchers', 1)
        );

    // When SM's voucher is cancelled post-disbursement (REJECTED_REFUND_PENDING), SM gets refund_pending_vouchers badge
    $smVoucher->update(['status' => PettyCashVoucher::STATUS_REJECTED_REFUND_PENDING]);

    $this->actingAs($this->smUser)
        ->get('/vouchers')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('navBadges.pending_vouchers', 0)
            ->where('navBadges.refund_pending_vouchers', 1)
        );
});
