<?php

use App\Actions\Opname\ConfirmPicSessionAction;
use App\Actions\Opname\OpenSessionAction;
use App\Actions\Opname\RejectSessionAction;
use App\Actions\Opname\SignOffSessionAction;
use App\Actions\Opname\SubmitSessionAction;
use App\Actions\Opname\UpdateCashHolderAction;
use App\Actions\Opname\VerifySessionAction;
use App\Models\AuditLog;
use App\Models\CashOpnameSession;
use App\Models\OpnameItemDefinition;
use App\Models\PettyCashVoucher;
use App\Models\Store;
use App\Models\StoreOpnameConfig;
use App\Models\User;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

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

    StoreOpnameConfig::create([
        'store_id' => $this->store->id,
        'opname_type' => 'KAS_KECIL',
        'imprest_fund_cents' => 500000000, // Rp 5.000.000
        'reconciliation_mode' => 'THREE_POCKETS',
        'has_voucher_integration' => true,
        'has_bank_reconciliation' => true,
        'is_active' => true,
    ]);

    StoreOpnameConfig::create([
        'store_id' => $this->otherStore->id,
        'opname_type' => 'KAS_KECIL',
        'imprest_fund_cents' => 500000000,
        'reconciliation_mode' => 'THREE_POCKETS',
        'has_voucher_integration' => true,
        'has_bank_reconciliation' => true,
        'is_active' => true,
    ]);

    $this->def100k = OpnameItemDefinition::create([
        'store_id' => $this->store->id,
        'opname_type' => 'KAS_KECIL',
        'nominal_cents' => 10000000,
        'group_label' => 'Uang Kertas',
        'label' => 'Rp 100.000',
        'unit' => 'Lembar',
        'sort_order' => 1,
        'is_active' => true,
    ]);

    // SAC User
    $this->sacUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SAC001',
        'name' => 'SAC User',
        'role' => 'SAC',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->sacUser->syncRoles(['SAC']);

    // PIC SS User (Stage 2: Pemegang Kas)
    $this->picSsUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SS002',
        'name' => 'PIC Pemegang Kas',
        'role' => 'SS',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->picSsUser->syncRoles(['SS']);

    // SS User (Stage 3: Disetujui — distinct SS)
    $this->ssUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SS001',
        'name' => 'Store Supervisor',
        'role' => 'SS',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->ssUser->syncRoles(['SS']);

    // SM User
    $this->smUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SM001',
        'name' => 'Store Manager',
        'role' => 'SM',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->smUser->syncRoles(['SM']);

    // Other Store SM
    $this->otherSmUser = User::create([
        'store_id' => $this->otherStore->id,
        'nik' => 'SM002',
        'name' => 'Other Store Manager',
        'role' => 'SM',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->otherSmUser->syncRoles(['SM']);
});

test('T-STM-06: Opname 4-stage lifecycle DRAFT -> SUBMITTED -> CONFIRMED_PIC -> VERIFIED_SS -> APPROVED', function () {
    $session = app(OpenSessionAction::class)->execute($this->sacUser);
    expect($session->status)->toBe(CashOpnameSession::STATUS_DRAFT);

    // 1. Assign PIC & Submit by SAC
    app(UpdateCashHolderAction::class)->execute($session, $this->picSsUser->id, $this->sacUser);
    $submitted = app(SubmitSessionAction::class)->execute($session->fresh(), $this->sacUser);
    expect($submitted->status)->toBe(CashOpnameSession::STATUS_SUBMITTED)
        ->and($submitted->cash_holder_id)->toBe($this->picSsUser->id);

    // 2. Stage 2: Confirmation by designated PIC (SS)
    $confirmedPic = app(ConfirmPicSessionAction::class)->execute($submitted, $this->picSsUser);
    expect($confirmedPic->status)->toBe(CashOpnameSession::STATUS_CONFIRMED_PIC)
        ->and($confirmedPic->confirmed_pic_at)->not->toBeNull();

    // 3. Stage 3: Approval by another SS (different person from PIC)
    $verified = app(VerifySessionAction::class)->execute($confirmedPic, $this->ssUser);
    expect($verified->status)->toBe(CashOpnameSession::STATUS_VERIFIED_SS)
        ->and($verified->verified_by_ss_id)->toBe($this->ssUser->id)
        ->and($verified->verified_ss_at)->not->toBeNull();

    // 4. Stage 4: Final Sign-off (Mengetahui) by SM
    $approved = app(SignOffSessionAction::class)->execute($verified, [
        'confirm_understanding' => true,
        'notes' => 'Kas opname telah diperiksa dan disetujui sesuai fisik brankas.',
    ], $this->smUser);

    expect($approved->status)->toBe(CashOpnameSession::STATUS_APPROVED)
        ->and($approved->approved_by_sm_id)->toBe($this->smUser->id)
        ->and($approved->approved_sm_at)->not->toBeNull()
        ->and($approved->notes)->toContain('Kas opname telah diperiksa')
        ->and($approved->isLocked())->toBeTrue()
        ->and($approved->isApproved())->toBeTrue();
});

test('Submit opname requires an active SS Cash Holder (PIC) from the same store', function () {
    $session = app(OpenSessionAction::class)->execute($this->sacUser);

    // Submitting without cash_holder_id fails
    expect(fn () => app(SubmitSessionAction::class)->execute($session, $this->sacUser))
        ->toThrow(ValidationException::class);

    // Submitting with non-SS role (e.g. SAC or SM) fails
    expect(fn () => app(SubmitSessionAction::class)->execute($session, $this->sacUser, null, $this->smUser->id))
        ->toThrow(ValidationException::class);
});

test('Stage 2 & 3 Strict SoD: only designated PIC confirms SUBMITTED, and PIC cannot approve CONFIRMED_PIC', function () {
    $session = app(OpenSessionAction::class)->execute($this->sacUser);
    $submitted = app(SubmitSessionAction::class)->execute($session, $this->sacUser, null, $this->picSsUser->id);

    // Another SS (not PIC) cannot confirm Stage 2
    expect(fn () => app(ConfirmPicSessionAction::class)->execute($submitted, $this->ssUser))
        ->toThrow(AuthorizationException::class);

    $this->actingAs($this->ssUser)
        ->post("/opname/{$session->id}/confirm-pic")
        ->assertForbidden();

    // Designated PIC confirms Stage 2
    $confirmedPic = app(ConfirmPicSessionAction::class)->execute($submitted, $this->picSsUser);
    expect($confirmedPic->status)->toBe(CashOpnameSession::STATUS_CONFIRMED_PIC);

    // Partial unique index / OpenSessionAction prevents opening a second session while CONFIRMED_PIC
    expect(fn () => app(OpenSessionAction::class)->execute($this->sacUser))
        ->toThrow(DomainException::class);

    // Same PIC SS is FORBIDDEN from approving Stage 3 (must be a different SS)
    expect(fn () => app(VerifySessionAction::class)->execute($confirmedPic, $this->picSsUser))
        ->toThrow(AuthorizationException::class);

    $this->actingAs($this->picSsUser)
        ->post("/opname/{$session->id}/verify")
        ->assertForbidden();

    // Another SS succeeds at Stage 3
    $verified = app(VerifySessionAction::class)->execute($confirmedPic, $this->ssUser);
    expect($verified->status)->toBe(CashOpnameSession::STATUS_VERIFIED_SS)
        ->and($verified->verified_by_ss_id)->toBe($this->ssUser->id);
});

test('T-STM-07: PIC and SS reject return session to DRAFT with reason and reset confirmation', function () {
    $session = app(OpenSessionAction::class)->execute($this->sacUser);
    $submitted = app(SubmitSessionAction::class)->execute($session, $this->sacUser, null, $this->picSsUser->id);

    // Stage 2: PIC rejects back to DRAFT
    $rejectedByPic = app(RejectSessionAction::class)->execute($submitted, [
        'reason' => 'Fisik uang Rp 100.000 tidak sesuai hitungan pada lembar kas.',
    ], $this->picSsUser);

    expect($rejectedByPic->status)->toBe(CashOpnameSession::STATUS_DRAFT)
        ->and($rejectedByPic->cash_holder_id)->toBe($this->picSsUser->id)
        ->and($rejectedByPic->confirmed_pic_at)->toBeNull()
        ->and($rejectedByPic->notes)->toContain('Fisik uang Rp 100.000 tidak sesuai hitungan');

    // Audit log records rejection
    $audit = AuditLog::where('entity_id', $session->id)
        ->where('action', 'REJECT_OPNAME')
        ->first();

    expect($audit)->not->toBeNull()
        ->and($audit->performed_by_id)->toBe($this->picSsUser->id);

    // Resubmit -> PIC confirms -> Stage 3 SS rejects back to DRAFT (clears confirmed_pic_at)
    $resubmitted = app(SubmitSessionAction::class)->execute($rejectedByPic, $this->sacUser);
    $confirmedPic = app(ConfirmPicSessionAction::class)->execute($resubmitted, $this->picSsUser);
    $rejectedBySs = app(RejectSessionAction::class)->execute($confirmedPic, [
        'reason' => 'Perlu verifikasi ulang bon gantung.',
    ], $this->ssUser);

    expect($rejectedBySs->status)->toBe(CashOpnameSession::STATUS_DRAFT)
        ->and($rejectedBySs->confirmed_pic_at)->toBeNull();
});

test('T-STM-08: SM reject returns session to DRAFT and resets PIC & SS approvals', function () {
    $session = app(OpenSessionAction::class)->execute($this->sacUser);
    $submitted = app(SubmitSessionAction::class)->execute($session, $this->sacUser, null, $this->picSsUser->id);
    $confirmedPic = app(ConfirmPicSessionAction::class)->execute($submitted, $this->picSsUser);
    $verified = app(VerifySessionAction::class)->execute($confirmedPic, $this->ssUser);

    expect($verified->verified_by_ss_id)->toBe($this->ssUser->id);

    $rejected = app(RejectSessionAction::class)->execute($verified, [
        'reason' => 'Periksa kembali mutasi BRI yang belum diinput.',
    ], $this->smUser);

    expect($rejected->status)->toBe(CashOpnameSession::STATUS_DRAFT)
        ->and($rejected->confirmed_pic_at)->toBeNull()
        ->and($rejected->verified_by_ss_id)->toBeNull()
        ->and($rejected->verified_ss_at)->toBeNull()
        ->and($rejected->notes)->toContain('Periksa kembali mutasi BRI');
});

test('T-RBAC-03: SS cannot sign-off opname (only SM)', function () {
    $session = app(OpenSessionAction::class)->execute($this->sacUser);
    $submitted = app(SubmitSessionAction::class)->execute($session, $this->sacUser, null, $this->picSsUser->id);
    $confirmedPic = app(ConfirmPicSessionAction::class)->execute($submitted, $this->picSsUser);
    $verified = app(VerifySessionAction::class)->execute($confirmedPic, $this->ssUser);

    expect(fn () => app(SignOffSessionAction::class)->execute($verified, [
        'confirm_understanding' => true,
    ], $this->ssUser))->toThrow(AuthorizationException::class);

    // Also via HTTP
    $response = $this->actingAs($this->ssUser)
        ->post("/opname/{$session->id}/sign-off", [
            'confirm_understanding' => true,
        ]);

    $response->assertForbidden();
});

test('SM from another store cannot sign-off or verify opname', function () {
    $session = app(OpenSessionAction::class)->execute($this->sacUser);
    $submitted = app(SubmitSessionAction::class)->execute($session, $this->sacUser, null, $this->picSsUser->id);
    $confirmedPic = app(ConfirmPicSessionAction::class)->execute($submitted, $this->picSsUser);
    $verified = app(VerifySessionAction::class)->execute($confirmedPic, $this->ssUser);

    expect(fn () => app(SignOffSessionAction::class)->execute($verified, [
        'confirm_understanding' => true,
    ], $this->otherSmUser))->toThrow(AuthorizationException::class);

    $response = $this->actingAs($this->otherSmUser)
        ->post("/opname/{$session->id}/sign-off", [
            'confirm_understanding' => true,
        ]);

    // Cross-store query is blocked by HasStoreScope (404 Not Found) or Policy (403 Forbidden)
    expect($response->status())->toBeIn([403, 404]);
});

test('SM sign-off requires confirm_understanding', function () {
    $session = app(OpenSessionAction::class)->execute($this->sacUser);
    $submitted = app(SubmitSessionAction::class)->execute($session, $this->sacUser, null, $this->picSsUser->id);
    $confirmedPic = app(ConfirmPicSessionAction::class)->execute($submitted, $this->picSsUser);
    $verified = app(VerifySessionAction::class)->execute($confirmedPic, $this->ssUser);

    expect(fn () => app(SignOffSessionAction::class)->execute($verified, [
        'confirm_understanding' => false,
    ], $this->smUser))->toThrow(InvalidArgumentException::class);

    $response = $this->actingAs($this->smUser)
        ->post("/opname/{$session->id}/sign-off", [
            'confirm_understanding' => false,
        ]);

    $response->assertSessionHasErrors('confirm_understanding');
});

test('Rule 4 & 4.6: SM sign-off captures immutable snapshot in AuditLog', function () {
    // Create a disbursed voucher to verify snapshotting
    $voucher = PettyCashVoucher::create([
        'store_id' => $this->store->id,
        'voucher_number' => 'V-TEST-001',
        'requester_id' => $this->sacUser->id,
        'purpose' => 'Pembelian ATK Kasir',
        'amount_cents' => 15000000, // Rp 150.000
        'category' => 'OPERATIONAL',
        'status' => PettyCashVoucher::STATUS_DISBURSED,
        'disbursed_at' => now(),
    ]);

    $session = app(OpenSessionAction::class)->execute($this->sacUser);
    $submitted = app(SubmitSessionAction::class)->execute($session, $this->sacUser, null, $this->picSsUser->id);
    $confirmedPic = app(ConfirmPicSessionAction::class)->execute($submitted, $this->picSsUser);
    $verified = app(VerifySessionAction::class)->execute($confirmedPic, $this->ssUser);

    $approved = app(SignOffSessionAction::class)->execute($verified, [
        'confirm_understanding' => true,
        'notes' => 'Persetujuan dengan voucher snapshot.',
    ], $this->smUser);

    $audit = AuditLog::where('entity_id', $session->id)
        ->where('action', 'SIGN_OFF_SM')
        ->first();

    expect($audit)->not->toBeNull()
        ->and($audit->new_values)->toHaveKey('snapshot')
        ->and($audit->new_values['snapshot'])->toHaveKeys(['vouchers_disbursed', 'item_counts', 'sub_ledger', 'cash_holder'])
        ->and($audit->new_values['snapshot']['cash_holder']['id'])->toBe($this->picSsUser->id)
        ->and(count($audit->new_values['snapshot']['vouchers_disbursed']))->toBeGreaterThanOrEqual(1)
        ->and($audit->new_values['snapshot']['vouchers_disbursed'][0]['id'])->toBe($voucher->id);
});

test('Rule 3: Carry-Forward Chain links approved V_current to next session V_prev', function () {
    $session1 = app(OpenSessionAction::class)->execute($this->sacUser);
    // Artificially simulate variance on session 1
    $session1->current_variance_cents = -5000000; // -Rp 50.000
    $session1->status = CashOpnameSession::STATUS_VERIFIED_SS;
    $session1->cash_holder_id = $this->picSsUser->id;
    $session1->verified_by_ss_id = $this->ssUser->id;
    $session1->save();

    // SM signs off session 1
    app(SignOffSessionAction::class)->execute($session1, [
        'confirm_understanding' => true,
    ], $this->smUser);

    // Open next session (session 2)
    $session2 = app(OpenSessionAction::class)->execute($this->sacUser);

    expect($session2->id)->not->toBe($session1->id)
        ->and($session2->previous_variance_cents)->toBe(-5000000)
        ->and($session2->target_reconciled_cents)->toBe(500000000 + (-5000000)); // Imprest + V_prev
});

test('HTTP workflow endpoints: cash-holder, submit, confirm-pic, verify, reject-sm, sign-off', function () {
    $session = app(OpenSessionAction::class)->execute($this->sacUser);

    // Assign cash holder HTTP
    $this->actingAs($this->sacUser)
        ->put("/opname/{$session->id}/cash-holder", [
            'cash_holder_id' => $this->picSsUser->id,
        ])
        ->assertRedirect();

    expect($session->fresh()->cash_holder_id)->toBe($this->picSsUser->id);

    // Submit HTTP
    $this->actingAs($this->sacUser)
        ->post("/opname/{$session->id}/submit")
        ->assertRedirect();

    expect($session->fresh()->status)->toBe(CashOpnameSession::STATUS_SUBMITTED);

    // Confirm PIC HTTP (Stage 2)
    $this->actingAs($this->picSsUser)
        ->post("/opname/{$session->id}/confirm-pic")
        ->assertRedirect();

    expect($session->fresh()->status)->toBe(CashOpnameSession::STATUS_CONFIRMED_PIC);

    // Verify HTTP (Stage 3 by different SS)
    $this->actingAs($this->ssUser)
        ->post("/opname/{$session->id}/verify")
        ->assertRedirect();

    expect($session->fresh()->status)->toBe(CashOpnameSession::STATUS_VERIFIED_SS);

    // Reject by SM HTTP
    $this->actingAs($this->smUser)
        ->post("/opname/{$session->id}/reject-sm", [
            'reason' => 'Ada kekeliruan fisik uang',
        ])
        ->assertRedirect();

    expect($session->fresh()->status)->toBe(CashOpnameSession::STATUS_DRAFT);

    // Resubmit -> Confirm PIC -> Verify SS
    $this->actingAs($this->sacUser)->post("/opname/{$session->id}/submit");
    $this->actingAs($this->picSsUser)->post("/opname/{$session->id}/confirm-pic");
    $this->actingAs($this->ssUser)->post("/opname/{$session->id}/verify");

    // Sign off HTTP
    $this->actingAs($this->smUser)
        ->post("/opname/{$session->id}/sign-off", [
            'confirm_understanding' => true,
            'notes' => 'Semua sudah beres.',
        ])
        ->assertRedirect();

    expect($session->fresh()->status)->toBe(CashOpnameSession::STATUS_APPROVED)
        ->and($session->fresh()->isLocked())->toBeTrue();
});

test('SM emergency escape hatch can reject SUBMITTED or CONFIRMED_PIC session back to DRAFT', function () {
    $session = app(OpenSessionAction::class)->execute($this->sacUser);
    $submitted = app(SubmitSessionAction::class)->execute($session, $this->sacUser, null, $this->picSsUser->id);

    // Simulate designated PIC becoming inactive while session is SUBMITTED
    $this->picSsUser->update(['is_active' => false]);

    // SM can still reject SUBMITTED session back to DRAFT via HTTP
    $this->actingAs($this->smUser)
        ->post("/opname/{$submitted->id}/reject-sm", [
            'reason' => 'PIC sedang nonaktif, perlu ganti PIC di Draft.',
        ])
        ->assertRedirect();

    expect($session->fresh()->status)->toBe(CashOpnameSession::STATUS_DRAFT);

    // Reactivate PIC, resubmit, PIC confirms -> CONFIRMED_PIC, then SM rejects back to DRAFT
    $this->picSsUser->update(['is_active' => true]);
    $resubmitted = app(SubmitSessionAction::class)->execute($session->fresh(), $this->sacUser, null, $this->picSsUser->id);
    $confirmedPic = app(ConfirmPicSessionAction::class)->execute($resubmitted, $this->picSsUser);

    $this->actingAs($this->smUser)
        ->post("/opname/{$confirmedPic->id}/reject-sm", [
            'reason' => 'Perlu koreksi data sebelum persetujuan SS.',
        ])
        ->assertRedirect();

    $fresh = $session->fresh();
    expect($fresh->status)->toBe(CashOpnameSession::STATUS_DRAFT)
        ->and($fresh->confirmed_pic_at)->toBeNull();
});
