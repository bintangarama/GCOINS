<?php

use App\Actions\Voucher\CreateVoucherAction;
use App\Models\PettyCashVoucher;
use App\Models\Store;
use App\Models\StoreOpnameConfig;
use App\Models\User;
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

    StoreOpnameConfig::create([
        'store_id' => $this->store->id,
        'opname_type' => 'KAS_KECIL',
        'imprest_fund_cents' => 500000000, // Rp 5.000.000
        'reconciliation_mode' => 'THREE_POCKETS',
        'has_voucher_integration' => true,
        'has_bank_reconciliation' => true,
        'is_active' => true,
    ]);

    $this->smUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SM001',
        'name' => 'Store Manager',
        'role' => 'SM',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->smUser->syncRoles(['SM']);

    $this->sacUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SAC001',
        'name' => 'SAC Staff',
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

    $this->soaUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SOA001',
        'name' => 'SOA Associate',
        'role' => 'SOA',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->soaUser->syncRoles(['SOA']);

    $this->createAction = app(CreateVoucherAction::class);
});

test('SOA can create a draft voucher', function () {
    $this->actingAs($this->soaUser);

    $response = $this->post('/vouchers', [
        'amount_cents' => 7500000,
        'purpose' => 'Beli sapu dan pel toko',
        'category' => 'OPERASIONAL',
        'is_submit' => false,
    ]);

    $voucher = PettyCashVoucher::where('purpose', 'Beli sapu dan pel toko')->first();
    expect($voucher)->not->toBeNull()
        ->and($voucher->status)->toBe(PettyCashVoucher::STATUS_DRAFT)
        ->and($voucher->amount_cents)->toBe(7500000)
        ->and($voucher->requester_id)->toBe($this->soaUser->id)
        ->and($voucher->voucher_number)->toBe(now()->format('ym').'-01');

    $response->assertRedirect("/vouchers/{$voucher->id}");

    $this->assertDatabaseHas('audit_logs', [
        'entity_name' => 'PettyCashVoucher',
        'entity_id' => $voucher->id,
        'action' => 'CREATE_VOUCHER',
    ]);
});

test('SOA can create and submit voucher directly with receipt photo', function () {
    $this->actingAs($this->soaUser);

    $file = UploadedFile::fake()->image('receipt.webp');

    $response = $this->post('/vouchers', [
        'amount_cents' => 12000000,
        'purpose' => 'Konsumsi lembur tim audit',
        'category' => 'KONSUMSI',
        'receipt_image' => $file,
        'is_submit' => true,
    ]);

    $voucher = PettyCashVoucher::where('purpose', 'Konsumsi lembur tim audit')->first();
    expect($voucher)->not->toBeNull()
        ->and($voucher->status)->toBe(PettyCashVoucher::STATUS_SUBMITTED)
        ->and($voucher->receipt_image_url)->not->toBeNull();

    $response->assertRedirect("/vouchers/{$voucher->id}");

    $this->assertDatabaseHas('audit_logs', [
        'entity_name' => 'PettyCashVoucher',
        'entity_id' => $voucher->id,
        'action' => 'SUBMIT_VOUCHER',
    ]);

    // Check notifications dispatched to SS and SAC
    $this->assertDatabaseHas('notifications', [
        'store_id' => $this->store->id,
        'user_id' => $this->ssUser->id,
        'type' => 'VOUCHER_SUBMITTED',
        'entity_id' => $voucher->id,
    ]);
    $this->assertDatabaseHas('notifications', [
        'store_id' => $this->store->id,
        'user_id' => $this->sacUser->id,
        'type' => 'VOUCHER_SUBMITTED',
        'entity_id' => $voucher->id,
    ]);
});

test('T-RBAC-04: SM can create, submit, recall, and delete own vouchers while SYSTEM_ADMIN remains forbidden', function () {
    $this->actingAs($this->smUser);

    $this->get('/vouchers/create')->assertOk();

    // 1. SM can create and soft-delete own DRAFT voucher
    $draftResponse = $this->post('/vouchers', [
        'amount_cents' => 5000000,
        'purpose' => 'Keperluan rapat koordinasi SM',
        'category' => 'OPERASIONAL',
        'is_submit' => false,
    ]);

    $draftVoucher = PettyCashVoucher::where('purpose', 'Keperluan rapat koordinasi SM')->first();
    expect($draftVoucher)->not->toBeNull()
        ->and($draftVoucher->status)->toBe(PettyCashVoucher::STATUS_DRAFT)
        ->and($draftVoucher->requester_id)->toBe($this->smUser->id);
    $draftResponse->assertRedirect("/vouchers/{$draftVoucher->id}");

    $this->delete("/vouchers/{$draftVoucher->id}")->assertRedirect('/vouchers');
    expect($draftVoucher->fresh()->trashed())->toBeTrue();

    // 2. SM can submit voucher with receipt photo (notifying SS & SAC) and recall back to DRAFT
    $file = UploadedFile::fake()->image('sm-receipt.webp');
    $submitResponse = $this->post('/vouchers', [
        'amount_cents' => 9000000,
        'purpose' => 'Jamuan tamu kantor pusat',
        'category' => 'KONSUMSI',
        'receipt_image' => $file,
        'is_submit' => true,
    ]);

    $submittedVoucher = PettyCashVoucher::where('purpose', 'Jamuan tamu kantor pusat')->first();
    expect($submittedVoucher)->not->toBeNull()
        ->and($submittedVoucher->status)->toBe(PettyCashVoucher::STATUS_SUBMITTED)
        ->and($submittedVoucher->requester_id)->toBe($this->smUser->id);
    $submitResponse->assertRedirect("/vouchers/{$submittedVoucher->id}");

    $this->assertDatabaseHas('notifications', [
        'store_id' => $this->store->id,
        'user_id' => $this->ssUser->id,
        'type' => 'VOUCHER_SUBMITTED',
        'entity_id' => $submittedVoucher->id,
    ]);
    $this->assertDatabaseHas('notifications', [
        'store_id' => $this->store->id,
        'user_id' => $this->sacUser->id,
        'type' => 'VOUCHER_SUBMITTED',
        'entity_id' => $submittedVoucher->id,
    ]);

    $this->post("/vouchers/{$submittedVoucher->id}/recall")
        ->assertRedirect("/vouchers/{$submittedVoucher->id}");
    expect($submittedVoucher->fresh()->status)->toBe(PettyCashVoucher::STATUS_DRAFT);

    // 3. SYSTEM_ADMIN remains strictly forbidden (403)
    $sysAdmin = User::create([
        'store_id' => null,
        'nik' => 'SYS001',
        'name' => 'System Admin',
        'role' => 'SYSTEM_ADMIN',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $sysAdmin->syncRoles(['SYSTEM_ADMIN']);

    $this->actingAs($sysAdmin);
    $this->get('/vouchers/create')->assertForbidden();
    $this->post('/vouchers', [
        'amount_cents' => 5000000,
        'purpose' => 'percobaan admin',
        'category' => 'OPERASIONAL',
    ])->assertForbidden();
});

test('Cannot create voucher with amount 0 or negative', function () {
    $this->actingAs($this->soaUser);

    $response = $this->post('/vouchers', [
        'amount_cents' => 0,
        'purpose' => 'Test nol',
        'category' => 'OPERASIONAL',
    ]);

    $response->assertSessionHasErrors('amount_cents');
});

test('Cannot create voucher with amount exceeding imprest fund', function () {
    $this->actingAs($this->soaUser);

    // Imprest fund is 500.000.000 cents (Rp 5.000.000)
    $response = $this->post('/vouchers', [
        'amount_cents' => 500000001,
        'purpose' => 'Melebihi plafon',
        'category' => 'OPERASIONAL',
    ]);

    $response->assertSessionHasErrors('amount_cents');
});

test('Submitting voucher directly without receipt photo fails with validation error', function () {
    $this->actingAs($this->soaUser);

    $response = $this->post('/vouchers', [
        'amount_cents' => 12000000,
        'purpose' => 'Konsumsi lembur tim audit',
        'category' => 'OPERASIONAL',
        'is_submit' => true,
    ]);

    $response->assertSessionHasErrors([
        'receipt_image' => 'Foto kuitansi/bukti wajib dilampirkan sebelum pengajuan.',
    ]);
});

test('Draft voucher can be created without receipt photo', function () {
    $this->actingAs($this->soaUser);

    $response = $this->post('/vouchers', [
        'amount_cents' => 5000000,
        'purpose' => 'Draft tanpa foto',
        'category' => 'OPERASIONAL',
        'is_submit' => false,
    ]);

    $response->assertSessionHasNoErrors();
    $this->assertDatabaseHas('petty_cash_vouchers', [
        'purpose' => 'Draft tanpa foto',
        'status' => PettyCashVoucher::STATUS_DRAFT,
    ]);
});

test('Voucher stores explicit receipt_date when provided', function () {
    $this->actingAs($this->soaUser);

    $response = $this->post('/vouchers', [
        'amount_cents' => 3500000,
        'purpose' => 'Beli bensin kirim buku',
        'category' => 'LOGISTIK',
        'receipt_date' => '2026-10-10',
        'is_submit' => false,
    ]);

    $response->assertSessionHasNoErrors();
    $voucher = PettyCashVoucher::where('purpose', 'Beli bensin kirim buku')->first();
    expect($voucher)->not->toBeNull()
        ->and($voucher->receipt_date?->format('Y-m-d'))->toBe('2026-10-10');
});

test('Voucher defaults receipt_date to today when not provided', function () {
    $this->actingAs($this->soaUser);

    $response = $this->post('/vouchers', [
        'amount_cents' => 2500000,
        'purpose' => 'Beli materai',
        'category' => 'OPERASIONAL',
        'is_submit' => false,
    ]);

    $response->assertSessionHasNoErrors();
    $voucher = PettyCashVoucher::where('purpose', 'Beli materai')->first();
    expect($voucher)->not->toBeNull()
        ->and($voucher->receipt_date?->format('Y-m-d'))->toBe(now()->toDateString());
});

test('Voucher normalizes legacy localhost receipt_image_url to relative path', function () {
    $voucher = new PettyCashVoucher([
        'receipt_image_url' => 'http://localhost:8000/storage/vouchers/receipt_123.webp',
        'item_photo_url' => 'http://127.0.0.1/storage/vouchers/item_456.webp',
    ]);

    expect($voucher->receipt_image_url)->toBe('/storage/vouchers/receipt_123.webp')
        ->and($voucher->item_photo_url)->toBe('/storage/vouchers/item_456.webp');
});

test('Requester roles ME, CS, and BM have equivalent SOA access to create vouchers and view requester dashboard', function (string $requesterRole) {
    $user = User::create([
        'store_id' => $this->store->id,
        'nik' => "{$requesterRole}001",
        'name' => "Staff {$requesterRole}",
        'role' => $requesterRole,
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $user->syncRoles([$requesterRole]);

    expect($user->isRequesterRole())->toBeTrue();

    $this->actingAs($user);

    // Can create draft voucher
    $response = $this->post('/vouchers', [
        'amount_cents' => 4500000,
        'purpose' => "Keperluan operasional {$requesterRole}",
        'category' => 'OPERASIONAL',
        'is_submit' => false,
    ]);

    $voucher = PettyCashVoucher::where('purpose', "Keperluan operasional {$requesterRole}")->first();
    expect($voucher)->not->toBeNull()
        ->and($voucher->requester_id)->toBe($user->id);
    $response->assertRedirect("/vouchers/{$voucher->id}");

    // Can access dashboard with requester summary
    $dashResponse = $this->get('/dashboard');
    $dashResponse->assertStatus(200);

    // Cannot access admin user management
    $adminResponse = $this->get('/admin/users');
    $adminResponse->assertStatus(403);
})->with(['ME', 'CS', 'BM']);
