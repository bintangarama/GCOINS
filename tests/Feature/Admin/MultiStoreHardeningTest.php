<?php

use App\Actions\BriFund\CreatePostingAction;
use App\Actions\Import\ImportCategoriesAction;
use App\Actions\Opname\OpenSessionAction;
use App\Actions\Opname\UpdateBriSubledgerAction;
use App\Actions\Voucher\CreateVoucherAction;
use App\Actions\Voucher\ReissueVoucherAction;
use App\Actions\Voucher\UpdateVoucherAction;
use App\Models\AuditLog;
use App\Models\BriFundPosting;
use App\Models\CashOpnameSession;
use App\Models\Notification;
use App\Models\PettyCashCategory;
use App\Models\PettyCashVoucher;
use App\Models\Store;
use App\Models\StoreOpnameConfig;
use App\Models\User;
use App\Services\StoreOpnameProvisioner;
use Database\Seeders\PettyCashCategorySeeder;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

beforeEach(function () {
    $this->seed(RoleAndPermissionSeeder::class);
    $this->seed(PettyCashCategorySeeder::class);

    $this->storeA = Store::create([
        'code' => '10435',
        'name' => 'Gramedia World Karawang',
        'city' => 'Karawang',
        'address' => 'Jl. Galuh Mas Raya',
        'is_active' => true,
    ]);
    app(StoreOpnameProvisioner::class)->provision($this->storeA, 500000000);

    $this->storeB = Store::create([
        'code' => '10436',
        'name' => 'Gramedia Cirebon',
        'city' => 'Cirebon',
        'address' => 'Jl. Cipto Mangunkusumo',
        'is_active' => true,
    ]);
    app(StoreOpnameProvisioner::class)->provision($this->storeB, 500000000);

    $this->admin = User::create([
        'store_id' => null,
        'nik' => 'ADMIN901',
        'name' => 'System Admin',
        'role' => 'SYSTEM_ADMIN',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
        'must_change_pin' => false,
    ]);
    $this->admin->syncRoles(['SYSTEM_ADMIN']);

    $this->smA = User::create([
        'store_id' => $this->storeA->id,
        'nik' => 'SM901',
        'name' => 'SM Karawang',
        'role' => 'SM',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
        'must_change_pin' => false,
    ]);
    $this->smA->syncRoles(['SM']);

    $this->ssA = User::create([
        'store_id' => $this->storeA->id,
        'nik' => 'SS901',
        'name' => 'SS Karawang',
        'role' => 'SS',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
        'must_change_pin' => false,
    ]);
    $this->ssA->syncRoles(['SS']);

    $this->sacA = User::create([
        'store_id' => $this->storeA->id,
        'nik' => 'SAC901',
        'name' => 'SAC Karawang',
        'role' => 'SAC',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
        'must_change_pin' => false,
    ]);
    $this->sacA->syncRoles(['SAC']);

    $this->sacB = User::create([
        'store_id' => $this->storeB->id,
        'nik' => 'SAC902',
        'name' => 'SAC Cirebon',
        'role' => 'SAC',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
        'must_change_pin' => false,
    ]);
    $this->sacB->syncRoles(['SAC']);
});

test('category creation blocks bidirectional code collisions between Global and Store scopes while allowing separate stores to share non-global codes', function () {
    // 1. Store cannot create a category whose code already exists as Global (seeded ATK_KEPERLUAN or create fresh global)
    PettyCashCategory::create([
        'store_id' => null,
        'code' => 'GLOBAL_LOCKED',
        'name' => 'Kategori Global Baku',
        'sort_order' => 50,
        'is_active' => true,
    ]);

    $this->actingAs($this->smA)
        ->post('/admin/categories', [
            'code' => 'GLOBAL_LOCKED',
            'name' => 'Coba Timpa Global',
        ])
        ->assertSessionHasErrors('code');

    // 2. Store A creates a store-specific category
    $this->actingAs($this->smA)
        ->post('/admin/categories', [
            'code' => 'PARKIR_KHUSUS',
            'name' => 'Parkir Khusus Karawang',
        ])
        ->assertSessionHasNoErrors();

    // 3. Store B CAN create its own non-global category with the same code
    $this->actingAs($this->admin)
        ->post('/admin/categories', [
            'code' => 'PARKIR_KHUSUS',
            'name' => 'Parkir Khusus Cirebon',
            'store_id' => $this->storeB->id,
        ])
        ->assertSessionHasNoErrors();

    // 4. SYSTEM_ADMIN cannot create a Global category colliding with an existing store-specific code
    $this->actingAs($this->admin)
        ->post('/admin/categories', [
            'code' => 'PARKIR_KHUSUS',
            'name' => 'Parkir Nasional',
            'store_id' => 'global',
        ])
        ->assertSessionHasErrors('code');
});

test('category import uses sort_order cleanly when order column is empty and blocks global collision with other stores', function () {
    PettyCashCategory::create([
        'store_id' => $this->storeB->id,
        'code' => 'KHUSUS_CIREBON',
        'name' => 'Khusus Cirebon',
        'sort_order' => 250,
        'is_active' => true,
    ]);

    $spreadsheet = new Spreadsheet;
    $sheet = $spreadsheet->getActiveSheet();
    $sheet->fromArray([
        ['Kode', 'Nama', 'Deskripsi', 'Urutan', 'Scope'],
        ['NEW_AUTO_ORDER', 'Kategori Baru', 'Tes urutan kosong', '', 'TOKO'],
        ['KHUSUS_CIREBON', 'Tabrakan Global', 'Bentrok dengan toko B', '', 'GLOBAL'],
    ]);

    $tempPath = tempnam(sys_get_temp_dir(), 'cat_import_').'.xlsx';
    (new Xlsx($spreadsheet))->save($tempPath);

    try {
        $preview = app(ImportCategoriesAction::class)->preview($tempPath, $this->storeA, $this->admin);

        expect($preview['valid_rows'])->toHaveCount(1)
            ->and($preview['valid_rows'][0]['code'])->toBe('NEW_AUTO_ORDER')
            ->and($preview['valid_rows'][0]['order'])->toBe(251)
            ->and($preview['error_rows'])->toHaveCount(1)
            ->and($preview['error_rows'][0]['code'])->toBe('KHUSUS_CIREBON');
    } finally {
        @unlink($tempPath);
    }
});

test('user store transfer blocks when SS is active PIC on SUBMITTED opname, cleans DRAFT PIC and old-store notifications otherwise, and scopes notifications to current store', function () {
    // Active SUBMITTED opname with ssA as PIC -> MUST block store transfer and role demotion
    $submittedOpname = CashOpnameSession::create([
        'store_id' => $this->storeA->id,
        'opname_number' => 'OPN-10435-SUBMITTED-01',
        'opname_type' => CashOpnameSession::TYPE_KAS_KECIL,
        'status' => CashOpnameSession::STATUS_SUBMITTED,
        'date' => now()->toDateString(),
        'imprest_fund_cents' => 500000000,
        'physical_total_cents' => 500000000,
        'total_actual_cents' => 500000000,
        'target_reconciled_cents' => 500000000,
        'current_variance_cents' => 0,
        'variance_status' => CashOpnameSession::VARIANCE_BALANCED,
        'created_by_id' => $this->sacA->id,
        'cash_holder_id' => $this->ssA->id,
    ]);

    $this->actingAs($this->admin)
        ->put("/admin/users/{$this->ssA->id}", [
            'name' => $this->ssA->name,
            'role' => 'SS',
            'store_id' => $this->storeB->id,
        ])
        ->assertSessionHasErrors('store_id');

    $this->actingAs($this->admin)
        ->put("/admin/users/{$this->ssA->id}", [
            'name' => $this->ssA->name,
            'role' => 'SOA',
            'store_id' => $this->storeA->id,
        ])
        ->assertSessionHasErrors('role');

    // Approve submitted session and create a DRAFT session referencing ssA + unread old-store notification + pending voucher
    $submittedOpname->update(['status' => CashOpnameSession::STATUS_APPROVED]);

    $draftOpname = CashOpnameSession::create([
        'store_id' => $this->storeA->id,
        'opname_number' => 'OPN-10435-DRAFT-02',
        'opname_type' => CashOpnameSession::TYPE_KAS_BESAR,
        'status' => CashOpnameSession::STATUS_DRAFT,
        'date' => now()->toDateString(),
        'imprest_fund_cents' => 0,
        'physical_total_cents' => 0,
        'total_actual_cents' => 0,
        'target_reconciled_cents' => 0,
        'current_variance_cents' => 0,
        'variance_status' => CashOpnameSession::VARIANCE_BALANCED,
        'created_by_id' => $this->sacA->id,
        'cash_holder_id' => $this->ssA->id,
    ]);

    $oldStoreNotif = Notification::create([
        'store_id' => $this->storeA->id,
        'user_id' => $this->ssA->id,
        'type' => 'OPNAME_SUBMITTED',
        'title' => 'Opname Toko Lama',
        'message' => 'Notif dari Karawang',
        'entity_type' => 'CASH_OPNAME_SESSION',
        'entity_id' => $submittedOpname->id,
        'read_at' => null,
    ]);

    PettyCashVoucher::create([
        'store_id' => $this->storeA->id,
        'voucher_number' => '2612-77',
        'requester_id' => $this->ssA->id,
        'amount_cents' => 5000000,
        'receipt_date' => now()->toDateString(),
        'purpose' => 'Bon belum selesai di toko lama',
        'category' => 'KEP_RT',
        'status' => PettyCashVoucher::STATUS_SUBMITTED,
    ]);

    $response = $this->actingAs($this->admin)
        ->put("/admin/users/{$this->ssA->id}", [
            'name' => $this->ssA->name,
            'role' => 'SS',
            'store_id' => $this->storeB->id,
        ]);

    $response->assertRedirect(route('admin.users.index'))
        ->assertSessionHas('success', fn (string $msg) => str_contains($msg, '1 bon belum selesai'));

    expect($this->ssA->fresh()->store_id)->toBe($this->storeB->id)
        ->and($draftOpname->fresh()->cash_holder_id)->toBeNull()
        ->and($oldStoreNotif->fresh()->read_at)->not->toBeNull();

    // Add a Store B notification and verify Store A notification is never shown on /notifications or Inertia shared props
    $newStoreNotif = Notification::create([
        'store_id' => $this->storeB->id,
        'user_id' => $this->ssA->id,
        'type' => 'VOUCHER_SUBMITTED',
        'title' => 'Bon Toko Baru',
        'message' => 'Notif dari Cirebon',
        'entity_type' => 'VOUCHER',
        'entity_id' => 'dummy-id',
        'read_at' => null,
    ]);

    $this->actingAs($this->ssA->fresh())
        ->get('/notifications')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('unreadCount', 1)
            ->has('notifications.data', 1)
            ->where('notifications.data.0.id', $newStoreNotif->id)
        );

    $this->actingAs($this->ssA->fresh())
        ->get('/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('notifications.unread_count', 1)
            ->has('notifications.recent', 1)
            ->where('notifications.recent.0.id', $newStoreNotif->id)
        );
});

test('SYSTEM_ADMIN detail pages receive store attribution for opname and voucher', function () {
    $sessionB = CashOpnameSession::create([
        'store_id' => $this->storeB->id,
        'opname_number' => 'OPN-10436-SHOW-01',
        'opname_type' => CashOpnameSession::TYPE_KAS_KECIL,
        'status' => CashOpnameSession::STATUS_DRAFT,
        'date' => now()->toDateString(),
        'imprest_fund_cents' => 500000000,
        'physical_total_cents' => 0,
        'total_actual_cents' => 0,
        'target_reconciled_cents' => 500000000,
        'current_variance_cents' => -500000000,
        'variance_status' => CashOpnameSession::VARIANCE_SHORTAGE,
        'created_by_id' => $this->sacB->id,
    ]);

    $voucherB = PettyCashVoucher::create([
        'store_id' => $this->storeB->id,
        'voucher_number' => '2612-88',
        'requester_id' => $this->sacB->id,
        'amount_cents' => 2500000,
        'receipt_date' => now()->toDateString(),
        'purpose' => 'Beli lakban',
        'category' => 'KEP_RT',
        'status' => PettyCashVoucher::STATUS_SUBMITTED,
    ]);

    $this->actingAs($this->admin)
        ->get("/opname/{$sessionB->id}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Opname/Show')
            ->where('session.store.code', '10436')
            ->where('session.store.name', 'Gramedia Cirebon')
        );

    $this->actingAs($this->admin)
        ->get("/vouchers/{$voucherB->id}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('Voucher/Show')
            ->where('voucher.store.code', '10436')
            ->where('voucher.store.name', 'Gramedia Cirebon')
        );
});

test('per-store opname type toggle enforces KAS_KECIL and open-session guards and is respected by active workspace and OpenSessionAction', function () {
    $kasKecilA = StoreOpnameConfig::withoutGlobalScopes()
        ->where('store_id', $this->storeA->id)
        ->where('opname_type', CashOpnameSession::TYPE_KAS_KECIL)
        ->firstOrFail();

    $materaiA = StoreOpnameConfig::withoutGlobalScopes()
        ->where('store_id', $this->storeA->id)
        ->where('opname_type', CashOpnameSession::TYPE_MATERAI)
        ->firstOrFail();

    $materaiB = StoreOpnameConfig::withoutGlobalScopes()
        ->where('store_id', $this->storeB->id)
        ->where('opname_type', CashOpnameSession::TYPE_MATERAI)
        ->firstOrFail();

    // 1. Cannot disable KAS_KECIL
    $this->actingAs($this->smA)
        ->post("/admin/store-settings/opname-configs/{$kasKecilA->id}/toggle")
        ->assertSessionHasErrors('opname_config');

    expect($kasKecilA->fresh()->is_active)->toBeTrue();

    // 2. Cannot disable MATERAI while an open session exists
    $openMaterai = CashOpnameSession::create([
        'store_id' => $this->storeA->id,
        'opname_number' => 'OPN-10435-MAT-01',
        'opname_type' => CashOpnameSession::TYPE_MATERAI,
        'status' => CashOpnameSession::STATUS_DRAFT,
        'date' => now()->toDateString(),
        'imprest_fund_cents' => 0,
        'physical_total_cents' => 0,
        'total_actual_cents' => 0,
        'target_reconciled_cents' => 0,
        'current_variance_cents' => 0,
        'variance_status' => CashOpnameSession::VARIANCE_BALANCED,
        'created_by_id' => $this->sacA->id,
    ]);

    $this->actingAs($this->smA)
        ->post("/admin/store-settings/opname-configs/{$materaiA->id}/toggle")
        ->assertSessionHasErrors('opname_config');

    // Approve the session, then disable MATERAI for Store A
    $openMaterai->update(['status' => CashOpnameSession::STATUS_APPROVED]);

    $this->actingAs($this->smA)
        ->post("/admin/store-settings/opname-configs/{$materaiA->id}/toggle")
        ->assertRedirect(route('admin.store-settings.show'))
        ->assertSessionHas('success');

    expect($materaiA->fresh()->is_active)->toBeFalse()
        ->and($materaiB->fresh()->is_active)->toBeTrue();

    expect(AuditLog::withoutGlobalScopes()
        ->where('action', 'TOGGLE_OPNAME_CONFIG')
        ->where('entity_id', $materaiA->id)
        ->exists()
    )->toBeTrue();

    // 3. SAC in Store A cannot start a disabled MATERAI session; Store B SAC still can
    $this->actingAs($this->sacA)
        ->post('/opname/start', ['opname_type' => CashOpnameSession::TYPE_MATERAI])
        ->assertRedirect(route('opname.active'))
        ->assertSessionHas('error');

    // Active workspace falls back from MATERAI to KAS_KECIL and omits MATERAI from enabledTypes
    $this->actingAs($this->sacA)
        ->get('/opname/active?type=MATERAI')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('activeType', CashOpnameSession::TYPE_KAS_KECIL)
            ->where('enabledTypes', [
                CashOpnameSession::TYPE_KAS_KECIL,
                CashOpnameSession::TYPE_KAS_BESAR,
                CashOpnameSession::TYPE_ACTIVE_SELLING,
                CashOpnameSession::TYPE_GIFT_VOUCHER,
            ])
        );

    // Store B is completely unaffected
    $this->actingAs($this->sacB)
        ->post('/opname/start', ['opname_type' => CashOpnameSession::TYPE_MATERAI])
        ->assertRedirect(route('opname.active', ['type' => CashOpnameSession::TYPE_MATERAI]))
        ->assertSessionHas('success');
});

test('new file uploads across voucher, reissue, BRI posting, and opname subledger are organized under store code and year-month', function () {
    Storage::fake('public');
    $ym = now()->format('Y/m');

    // 1. CreateVoucherAction
    $created = app(CreateVoucherAction::class)->execute([
        'amount_cents' => 1000000,
        'purpose' => 'Beli kertas HVS',
        'category' => 'KEP_RT',
        'receipt_image' => UploadedFile::fake()->image('struk-create.jpg'),
        'is_submit' => false,
    ], $this->sacA);

    expect($created->receipt_image_url)->toStartWith("/storage/uploads/vouchers/10435/{$ym}/");

    // 2. UpdateVoucherAction
    $updated = app(UpdateVoucherAction::class)->execute($created, [
        'amount_cents' => 1500000,
        'purpose' => 'Beli kertas HVS revisi',
        'category' => 'KEP_RT',
        'receipt_image' => UploadedFile::fake()->image('struk-update.jpg'),
        'is_submit' => false,
    ], $this->sacA);

    expect($updated->receipt_image_url)->toStartWith("/storage/uploads/vouchers/10435/{$ym}/");

    // 3. ReissueVoucherAction
    $updated->update(['status' => PettyCashVoucher::STATUS_REFUNDED]);
    $reissued = app(ReissueVoucherAction::class)->execute($updated, $this->sacA, false);

    expect($reissued->receipt_image_url)->toStartWith("/storage/uploads/vouchers/10435/{$ym}/");

    // 4. CreatePostingAction (BRI Fund)
    $posting = app(CreatePostingAction::class)->execute([
        'category' => BriFundPosting::CATEGORY_B2B,
        'entity_name' => 'PT Buku Nusantara',
        'type' => BriFundPosting::TYPE_INFLOW,
        'amount_cents' => 25000000,
        'purpose' => 'Pelunasan B2B',
        'proof_attachment' => UploadedFile::fake()->image('mutasi-bri.jpg'),
    ], $this->sacB);

    expect($posting->proof_attachment_url)->toStartWith("/storage/uploads/bri-postings/10436/{$ym}/");

    // 5. UpdateBriSubledgerAction (Opname)
    $sessionB = app(OpenSessionAction::class)->execute($this->sacB, CashOpnameSession::TYPE_KAS_KECIL);
    $sessionB = app(UpdateBriSubledgerAction::class)->execute($sessionB, [
        'bri_mutation_total_cents' => 25000000,
        'statement_proof' => UploadedFile::fake()->image('rekening-koran.jpg'),
    ], $this->sacB);

    expect($sessionB->subLedger->statement_proof_url)->toStartWith("/storage/uploads/opname/10436/{$ym}/");
});
