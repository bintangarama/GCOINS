<?php

use App\Actions\Voucher\ApproveVoucherAction;
use App\Actions\Voucher\CancelVoucherAction;
use App\Actions\Voucher\CreateVoucherAction;
use App\Actions\Voucher\DisburseVoucherAction;
use App\Actions\Voucher\RefundVoucherAction;
use App\Actions\Voucher\ReissueVoucherAction;
use App\Exceptions\InvalidVoucherStateException;
use App\Models\Attachment;
use App\Models\AuditLog;
use App\Models\BriSubLedger;
use App\Models\CashOpnameSession;
use App\Models\PettyCashVoucher;
use App\Models\Store;
use App\Models\User;
use App\Services\DocumentNumberGenerator;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Http\UploadedFile;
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

    $this->otherStore = Store::create([
        'code' => '10999',
        'name' => 'Gramedia Store Lain',
        'is_active' => true,
    ]);

    $this->soaUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SOA001',
        'name' => 'Staff Operasional',
        'role' => 'SOA',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->soaUser->syncRoles(['SOA']);

    $this->ssUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SS001',
        'name' => 'Supervisor Toko',
        'role' => 'SS',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->ssUser->syncRoles(['SS']);

    $this->sacUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SAC001',
        'name' => 'Kasir SAC',
        'role' => 'SAC',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->sacUser->syncRoles(['SAC']);

    $this->smUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SM001',
        'name' => 'Store Manager',
        'role' => 'SM',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->smUser->syncRoles(['SM']);

    $this->otherSacUser = User::create([
        'store_id' => $this->otherStore->id,
        'nik' => 'SAC999',
        'name' => 'SAC Toko Lain',
        'role' => 'SAC',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->otherSacUser->syncRoles(['SAC']);
});

function createRefundedVoucher(
    User $requester,
    User $approver,
    User $sac,
    array $overrides = [],
    bool $withReceipt = true,
    bool $withItemPhoto = false
): PettyCashVoucher {
    $createAction = app(CreateVoucherAction::class);
    $approveAction = app(ApproveVoucherAction::class);
    $disburseAction = app(DisburseVoucherAction::class);
    $cancelAction = app(CancelVoucherAction::class);
    $refundAction = app(RefundVoucherAction::class);

    $payload = array_merge([
        'amount_cents' => 12500000,
        'receipt_date' => '2026-11-20',
        'purpose' => 'Pembelian ATK operasional',
        'category' => 'OPERASIONAL',
        'is_submit' => true,
    ], $overrides);

    if ($withReceipt) {
        $payload['receipt_image'] = UploadedFile::fake()->image('kuitansi.jpg', 400, 600);
    }
    if ($withItemPhoto) {
        $payload['item_photo'] = UploadedFile::fake()->image('barang.jpg', 400, 400);
    }

    if (! $withReceipt) {
        // Simulate legacy/imported refunded voucher without receipt image
        $voucher = PettyCashVoucher::create([
            'store_id' => $requester->store_id,
            'voucher_number' => app(DocumentNumberGenerator::class)->generateVoucherNumber($requester->store),
            'requester_id' => $requester->id,
            'amount_cents' => $payload['amount_cents'],
            'receipt_date' => $payload['receipt_date'],
            'purpose' => $payload['purpose'],
            'category' => $payload['category'],
            'status' => PettyCashVoucher::STATUS_REFUNDED,
            'receipt_image_url' => null,
            'item_photo_url' => null,
            'rejection_reason' => 'Salah rekap sebelumnya',
        ]);

        return $voucher;
    }

    $voucher = $createAction->execute($payload, $requester);
    $approveAction->execute($voucher, $approver);
    $disburseAction->execute($voucher->fresh(), $sac);
    $cancelAction->execute($voucher->fresh(), 'Salah rekap sebelumnya', $sac);
    $refundAction->execute($voucher->fresh(), $sac);

    return $voucher->fresh();
}

test('original requester can reissue own REFUNDED voucher as DRAFT with cloned physical attachments and audit logs', function () {
    $refunded = createRefundedVoucher($this->soaUser, $this->ssUser, $this->sacUser, [], true, true);

    $response = $this->actingAs($this->soaUser)
        ->post(route('vouchers.reissue', $refunded));

    $newVoucher = PettyCashVoucher::where('reissued_from_voucher_id', $refunded->id)->first();

    expect($newVoucher)->not->toBeNull();
    $response->assertRedirect(route('vouchers.edit', $newVoucher));

    expect($newVoucher->voucher_number)->not->toBe($refunded->voucher_number);
    expect($newVoucher->status)->toBe(PettyCashVoucher::STATUS_DRAFT);
    expect($newVoucher->requester_id)->toBe($this->soaUser->id);
    expect($newVoucher->amount_cents)->toBe($refunded->amount_cents);
    expect($newVoucher->receipt_date->toDateString())->toBe('2026-11-20');
    expect($newVoucher->purpose)->toBe($refunded->purpose);
    expect($newVoucher->category)->toBe($refunded->category);

    // Physical files are cloned to distinct storage paths
    expect($newVoucher->receipt_image_url)->not->toBeNull();
    expect($newVoucher->receipt_image_url)->not->toBe($refunded->receipt_image_url);
    expect($newVoucher->item_photo_url)->not->toBeNull();
    expect($newVoucher->item_photo_url)->not->toBe($refunded->item_photo_url);

    $newReceiptRel = ltrim(substr(parse_url($newVoucher->receipt_image_url, PHP_URL_PATH), strlen('/storage/')), '/');
    $newItemRel = ltrim(substr(parse_url($newVoucher->item_photo_url, PHP_URL_PATH), strlen('/storage/')), '/');
    Storage::disk('public')->assertExists($newReceiptRel);
    Storage::disk('public')->assertExists($newItemRel);

    // Attachments table records exist for new voucher
    expect(Attachment::where('entity_type', 'VOUCHER')->where('entity_id', $newVoucher->id)->count())->toBe(2);

    // Audit logs recorded on both old and new vouchers
    expect(AuditLog::where('entity_id', $newVoucher->id)->where('action', 'REISSUE_VOUCHER')->exists())->toBeTrue();
    expect(AuditLog::where('entity_id', $refunded->id)->where('action', 'REISSUED_TO_NEW_VOUCHER')->exists())->toBeTrue();

    // Old voucher stays REFUNDED (immutable)
    expect($refunded->fresh()->status)->toBe(PettyCashVoucher::STATUS_REFUNDED);
});

test('SAC can bulk reissue multiple REFUNDED vouchers directly to SUBMITTED preserving original requesters and sequential document numbers', function () {
    $v1 = createRefundedVoucher($this->soaUser, $this->ssUser, $this->sacUser, ['amount_cents' => 5000000, 'purpose' => 'Bon SOA 1']);
    $v2 = createRefundedVoucher($this->ssUser, $this->sacUser, $this->sacUser, ['amount_cents' => 7500000, 'purpose' => 'Bon SS 2']);
    $v3 = createRefundedVoucher($this->sacUser, $this->ssUser, $this->sacUser, ['amount_cents' => 3000000, 'purpose' => 'Bon SAC 3']);
    $vNoReceipt = createRefundedVoucher($this->soaUser, $this->ssUser, $this->sacUser, ['purpose' => 'Bon Import Tanpa Struk'], false);

    $response = $this->actingAs($this->sacUser)
        ->post(route('vouchers.bulk-reissue'), [
            'voucher_ids' => [$v1->id, $v2->id, $v3->id, $vNoReceipt->id],
        ]);

    $response->assertRedirect();
    $response->assertSessionHas('success');

    $reissued = PettyCashVoucher::whereNotNull('reissued_from_voucher_id')
        ->orderBy('voucher_number')
        ->get();

    // vNoReceipt skipped automatically due to Rule 15 (no receipt image)
    expect($reissued)->toHaveCount(3);
    expect($reissued->pluck('voucher_number')->unique())->toHaveCount(3);
    expect($reissued->every(fn ($v) => $v->status === PettyCashVoucher::STATUS_SUBMITTED))->toBeTrue();

    // Original requesters are preserved
    expect($reissued->firstWhere('reissued_from_voucher_id', $v1->id)->requester_id)->toBe($this->soaUser->id);
    expect($reissued->firstWhere('reissued_from_voucher_id', $v2->id)->requester_id)->toBe($this->ssUser->id);
    expect($reissued->firstWhere('reissued_from_voucher_id', $v3->id)->requester_id)->toBe($this->sacUser->id);
});

test('anti-duplicate guard prevents reissuing a REFUNDED voucher twice while an active replacement exists, but allows again if replacement is deleted', function () {
    $refunded = createRefundedVoucher($this->soaUser, $this->ssUser, $this->sacUser);

    // First reissue succeeds
    $this->actingAs($this->sacUser)
        ->post(route('vouchers.reissue', $refunded))
        ->assertRedirect();

    $replacement = PettyCashVoucher::where('reissued_from_voucher_id', $refunded->id)->firstOrFail();

    // Second single reissue is forbidden by policy & action
    $this->actingAs($this->sacUser)
        ->post(route('vouchers.reissue', $refunded))
        ->assertForbidden();

    expect(fn () => app(ReissueVoucherAction::class)->execute($refunded->fresh(), $this->sacUser, true))
        ->toThrow(InvalidVoucherStateException::class);

    // Bulk reissue skips it too
    $this->actingAs($this->sacUser)
        ->post(route('vouchers.bulk-reissue'), ['voucher_ids' => [$refunded->id]])
        ->assertSessionHas('warning');

    expect(PettyCashVoucher::where('reissued_from_voucher_id', $refunded->id)->count())->toBe(1);

    // If replacement becomes REJECTED, source voucher may be reissued again
    $replacement->update(['status' => PettyCashVoucher::STATUS_REJECTED]);

    $this->actingAs($this->sacUser)
        ->post(route('vouchers.reissue', $refunded))
        ->assertRedirect();

    expect(PettyCashVoucher::where('reissued_from_voucher_id', $refunded->id)->count())->toBe(2);
});

test('chained reissue->refund->reissue locks superseded parent and allows reissuing only the latest refunded leaf', function () {
    $v1 = createRefundedVoucher($this->soaUser, $this->ssUser, $this->sacUser, ['purpose' => 'Rantai bon']);

    // v1 (REFUNDED) -> v2 (SUBMITTED -> APPROVED -> DISBURSED -> REFUNDED)
    $v2 = app(ReissueVoucherAction::class)->execute($v1, $this->sacUser, true);
    app(ApproveVoucherAction::class)->execute($v2, $this->ssUser);
    app(DisburseVoucherAction::class)->execute($v2->fresh(), $this->sacUser);
    app(CancelVoucherAction::class)->execute($v2->fresh(), 'Batal lagi', $this->sacUser);
    app(RefundVoucherAction::class)->execute($v2->fresh(), $this->sacUser);

    // v1 must remain permanently superseded/locked even after v2 is REFUNDED (prevents transitive double-claim)
    $this->actingAs($this->sacUser)
        ->post(route('vouchers.reissue', $v1->fresh()))
        ->assertForbidden();

    // v2 (the latest REFUNDED leaf) can be reissued into v3
    $this->actingAs($this->sacUser)
        ->post(route('vouchers.reissue', $v2->fresh()))
        ->assertRedirect();

    $v3 = PettyCashVoucher::where('reissued_from_voucher_id', $v2->id)->first();
    expect($v3)->not->toBeNull();
    expect($v3->status)->toBe(PettyCashVoucher::STATUS_SUBMITTED);

    // Once v3 exists, both v1 and v2 are locked
    $this->actingAs($this->sacUser)
        ->post(route('vouchers.reissue', $v2->fresh()))
        ->assertForbidden();
});

test('REJECTED vouchers cannot be reissued (scoped strictly to REFUNDED only)', function () {
    $voucher = app(CreateVoucherAction::class)->execute([
        'amount_cents' => 4000000,
        'purpose' => 'Bon ditolak',
        'category' => 'OPERASIONAL',
        'is_submit' => true,
        'receipt_image' => UploadedFile::fake()->image('struk.jpg'),
    ], $this->soaUser);

    $voucher->update(['status' => PettyCashVoucher::STATUS_REJECTED, 'rejection_reason' => 'Ditolak']);

    $this->actingAs($this->sacUser)
        ->post(route('vouchers.reissue', $voucher))
        ->assertForbidden();
});

test('reissue falls back to actor when original requester is inactive and skips clears_sub_ledger_id if already cleared', function () {
    $session = CashOpnameSession::create([
        'store_id' => $this->store->id,
        'opname_type' => CashOpnameSession::TYPE_KAS_KECIL,
        'opname_number' => '001/KKCL/10435/XII/2026',
        'date' => now()->toDateString(),
        'status' => CashOpnameSession::STATUS_APPROVED,
        'imprest_fund_cents' => 500000000,
        'created_by_id' => $this->sacUser->id,
    ]);

    $alreadyClearedSubLedger = BriSubLedger::create([
        'session_id' => $session->id,
        'bri_mutation_total_cents' => 100000000,
        'bank_admin_fee_cents' => 650000,
        'cleared_by_voucher_id' => 'some-other-voucher-id',
        'cleared_at' => now(),
    ]);

    $refunded = createRefundedVoucher($this->soaUser, $this->ssUser, $this->sacUser, [
        'category' => 'BIAYA_ADMIN_BANK',
        'amount_cents' => 650000,
        'purpose' => 'Biaya admin bank',
    ]);
    $refunded->update(['clears_sub_ledger_id' => $alreadyClearedSubLedger->id]);

    // Deactivate original requester
    $this->soaUser->update(['is_active' => false]);

    $newVoucher = app(ReissueVoucherAction::class)->execute($refunded->fresh(), $this->sacUser, true);

    expect($newVoucher->requester_id)->toBe($this->sacUser->id);
    expect($newVoucher->clears_sub_ledger_id)->toBeNull();
});

test('cross-store users and non-SAC/SM requesters cannot bulk reissue or reissue other users vouchers', function () {
    $refunded = createRefundedVoucher($this->soaUser, $this->ssUser, $this->sacUser);

    // Other store SAC cannot reissue
    $this->actingAs($this->otherSacUser)
        ->post(route('vouchers.reissue', $refunded))
        ->assertNotFound(); // Global store scope hides cross-store record

    // SS cannot reissue SOA's voucher
    $this->actingAs($this->ssUser)
        ->post(route('vouchers.reissue', $refunded))
        ->assertForbidden();

    // SOA cannot bulk reissue
    $this->actingAs($this->soaUser)
        ->post(route('vouchers.bulk-reissue'), ['voucher_ids' => [$refunded->id]])
        ->assertForbidden();
});

test('SAC can bulk disburse multiple APPROVED_SS vouchers and non-SAC roles are forbidden', function () {
    $createAction = app(CreateVoucherAction::class);
    $approveAction = app(ApproveVoucherAction::class);

    $v1 = $createAction->execute([
        'amount_cents' => 5000000,
        'purpose' => 'Siap cair 1',
        'category' => 'OPERASIONAL',
        'is_submit' => true,
        'receipt_image' => UploadedFile::fake()->image('r1.jpg'),
    ], $this->soaUser);
    $approveAction->execute($v1, $this->ssUser);

    $v2 = $createAction->execute([
        'amount_cents' => 8000000,
        'purpose' => 'Siap cair 2',
        'category' => 'KONSUMSI',
        'is_submit' => true,
        'receipt_image' => UploadedFile::fake()->image('r2.jpg'),
    ], $this->soaUser);
    $approveAction->execute($v2, $this->ssUser);

    // Draft voucher should be ignored by bulk disburse
    $vDraft = $createAction->execute([
        'amount_cents' => 1000000,
        'purpose' => 'Masih draft',
        'category' => 'OPERASIONAL',
        'is_submit' => false,
    ], $this->soaUser);

    // SS cannot bulk disburse
    $this->actingAs($this->ssUser)
        ->post(route('vouchers.bulk-disburse'), ['voucher_ids' => [$v1->id, $v2->id]])
        ->assertForbidden();

    // SAC can bulk disburse
    $response = $this->actingAs($this->sacUser)
        ->post(route('vouchers.bulk-disburse'), ['voucher_ids' => [$v1->id, $v2->id, $vDraft->id]]);

    $response->assertRedirect();
    $response->assertSessionHas('success');

    expect($v1->fresh()->status)->toBe(PettyCashVoucher::STATUS_DISBURSED);
    expect($v1->fresh()->disbursed_by_id)->toBe($this->sacUser->id);
    expect($v2->fresh()->status)->toBe(PettyCashVoucher::STATUS_DISBURSED);
    expect($v2->fresh()->disbursed_by_id)->toBe($this->sacUser->id);
    expect($vDraft->fresh()->status)->toBe(PettyCashVoucher::STATUS_DRAFT);

    expect(AuditLog::where('entity_id', $v1->id)->where('action', 'DISBURSE_VOUCHER')->exists())->toBeTrue();
    expect(AuditLog::where('entity_id', $v2->id)->where('action', 'DISBURSE_VOUCHER')->exists())->toBeTrue();
});
