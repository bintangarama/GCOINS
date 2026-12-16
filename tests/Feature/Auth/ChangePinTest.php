<?php

use App\Models\Store;
use App\Models\User;
use Database\Seeders\RoleAndPermissionSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

beforeEach(function () {
    $this->seed(RoleAndPermissionSeeder::class);

    $this->store = Store::create([
        'code' => '10435',
        'name' => 'Gramedia World Karawang',
        'is_active' => true,
    ]);

    $this->user = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SAC001',
        'name' => 'Staff Admin Clerk',
        'role' => 'SAC',
        'pin_hash' => Hash::make('123456'),
        'is_active' => true,
    ]);
    $this->user->syncRoles(['SAC']);
});

test('profile page can be rendered for authenticated user', function () {
    $response = $this->actingAs($this->user)->get('/profile');

    $response->assertStatus(200);
});

test('T-AUTH-05: change PIN requires valid current PIN', function () {
    $response = $this->actingAs($this->user)->put('/profile/pin', [
        'current_pin' => 'wrongpin',
        'new_pin' => '482916',
        'new_pin_confirmation' => '482916',
    ]);

    $response->assertSessionHasErrors('current_pin');
    expect(Hash::check('123456', $this->user->fresh()->pin_hash))->toBeTrue();
});

test('user can successfully change PIN with valid inputs', function () {
    $response = $this->actingAs($this->user)->put('/profile/pin', [
        'current_pin' => '123456',
        'new_pin' => '482916',
        'new_pin_confirmation' => '482916',
    ]);

    $response->assertRedirect();
    $response->assertSessionHas('success');

    $freshUser = $this->user->fresh();
    expect(Hash::check('482916', $freshUser->pin_hash))->toBeTrue();

    // Verify audit log
    $this->assertDatabaseHas('audit_logs', [
        'action' => 'CHANGE_PIN',
        'performed_by_id' => $this->user->id,
        'entity_name' => 'User',
    ]);
});

test('change PIN fails when new PIN is less than 6 characters', function () {
    $response = $this->actingAs($this->user)->put('/profile/pin', [
        'current_pin' => '123456',
        'new_pin' => '48291',
        'new_pin_confirmation' => '48291',
    ]);

    $response->assertSessionHasErrors('new_pin');
});

test('change PIN fails when confirmation does not match', function () {
    $response = $this->actingAs($this->user)->put('/profile/pin', [
        'current_pin' => '123456',
        'new_pin' => '482916',
        'new_pin_confirmation' => '918273',
    ]);

    $response->assertSessionHasErrors('new_pin');
});

test('user can change PIN up to 14 digits and log in with the new PIN', function () {
    $newPin = '48291605371924';

    $response = $this->actingAs($this->user)->put('/profile/pin', [
        'current_pin' => '123456',
        'new_pin' => $newPin,
        'new_pin_confirmation' => $newPin,
    ]);

    $response->assertRedirect();
    $response->assertSessionHas('success');
    expect(Hash::check($newPin, $this->user->fresh()->pin_hash))->toBeTrue();

    $this->post('/logout');
    $this->assertGuest();

    $loginResponse = $this->post('/login', [
        'nik' => 'SAC001',
        'pin' => $newPin,
    ]);

    $this->assertAuthenticatedAs($this->user);
    $loginResponse->assertRedirect('/dashboard');
});

test('change PIN fails when new PIN exceeds 14 digits or contains non-digits', function (string $invalidPin) {
    $response = $this->actingAs($this->user)->put('/profile/pin', [
        'current_pin' => '123456',
        'new_pin' => $invalidPin,
        'new_pin_confirmation' => $invalidPin,
    ]);

    $response->assertSessionHasErrors('new_pin');
    expect(Hash::check('123456', $this->user->fresh()->pin_hash))->toBeTrue();
})->with([
    '15 digits' => '482916053719245',
    'alphanumeric' => '4829ab',
]);

test('change PIN rejects reused current PIN, NIK, repeated digits, and sequential digits', function (string $weakPin) {
    $numericNikUser = User::create([
        'store_id' => $this->store->id,
        'nik' => '089573',
        'name' => 'Numeric NIK Staff',
        'role' => 'SOA',
        'pin_hash' => Hash::make('482916'),
        'is_active' => true,
    ]);
    $numericNikUser->syncRoles(['SOA']);

    $response = $this->actingAs($numericNikUser)->put('/profile/pin', [
        'current_pin' => '482916',
        'new_pin' => $weakPin,
        'new_pin_confirmation' => $weakPin,
    ]);

    $response->assertSessionHasErrors('new_pin');
    expect(Hash::check('482916', $numericNikUser->fresh()->pin_hash))->toBeTrue();
})->with([
    'same as current PIN' => '482916',
    'same as NIK' => '089573',
    'all zeros' => '000000',
    'all same 8 digits' => '77777777',
    'ascending 6 digits' => '123456',
    'descending 6 digits' => '654321',
    'ascending wrap 10 digits' => '1234567890',
    'descending wrap 8 digits' => '21098765',
]);

test('change PIN is rate limited after 5 attempts per minute', function () {
    for ($i = 0; $i < 5; $i++) {
        $this->actingAs($this->user)->put('/profile/pin', [
            'current_pin' => '000000',
            'new_pin' => '482916',
            'new_pin_confirmation' => '482916',
        ]);
    }

    $response = $this->actingAs($this->user)->put('/profile/pin', [
        'current_pin' => '000000',
        'new_pin' => '482916',
        'new_pin_confirmation' => '482916',
    ]);

    $response->assertStatus(429);
});

test('change PIN revokes other active sessions and rotates remember token', function () {
    $this->user->forceFill(['remember_token' => 'old-remember-token'])->save();

    $this->actingAs($this->user)->get('/profile')->assertOk();
    $currentSessionId = session()->getId();

    DB::table('sessions')->insert([
        [
            'id' => $currentSessionId,
            'user_id' => $this->user->id,
            'ip_address' => '127.0.0.1',
            'user_agent' => 'CurrentDevice',
            'payload' => 'current',
            'last_activity' => time(),
        ],
        [
            'id' => 'other-device-session-id',
            'user_id' => $this->user->id,
            'ip_address' => '10.0.0.5',
            'user_agent' => 'OtherDevice',
            'payload' => 'other',
            'last_activity' => time(),
        ],
    ]);

    $response = $this->actingAs($this->user)->put('/profile/pin', [
        'current_pin' => '123456',
        'new_pin' => '482916',
        'new_pin_confirmation' => '482916',
    ]);

    $response->assertRedirect();
    $this->assertDatabaseMissing('sessions', ['id' => 'other-device-session-id']);
    expect($this->user->fresh()->remember_token)
        ->not->toBeNull()
        ->not->toBe('old-remember-token');
});

test('user with must_change_pin is redirected to profile until PIN is updated', function () {
    $this->user->forceFill(['must_change_pin' => true])->save();

    $this->actingAs($this->user)->get('/dashboard')->assertRedirect('/profile');
    $this->actingAs($this->user)->get('/vouchers')->assertRedirect('/profile');
    $this->actingAs($this->user)->get('/profile')->assertOk();

    // User can still change PIN and is redirected to dashboard once cleared
    $updateResponse = $this->actingAs($this->user)->put('/profile/pin', [
        'current_pin' => '123456',
        'new_pin' => '482916',
        'new_pin_confirmation' => '482916',
    ]);

    $updateResponse->assertRedirect('/dashboard');
    expect($this->user->fresh()->must_change_pin)->toBeFalse();

    $this->actingAs($this->user->fresh())->get('/dashboard')->assertOk();
});

test('user with must_change_pin can still log out', function () {
    $this->user->forceFill(['must_change_pin' => true])->save();

    $response = $this->actingAs($this->user)->post('/logout');

    $response->assertRedirect('/login');
    $this->assertGuest();
});
