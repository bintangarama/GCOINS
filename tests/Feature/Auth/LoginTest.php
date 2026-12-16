<?php

use App\Models\Store;
use App\Models\User;
use Database\Seeders\RoleAndPermissionSeeder;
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

test('login screen can be rendered', function () {
    $response = $this->get('/login');

    $response->assertStatus(200);
});

test('user can authenticate using valid nik and pin', function () {
    $response = $this->post('/login', [
        'nik' => 'SAC001',
        'pin' => '123456',
    ]);

    $this->assertAuthenticatedAs($this->user);
    $response->assertRedirect('/dashboard');

    $this->assertDatabaseHas('audit_logs', [
        'action' => 'LOGIN',
        'performed_by_id' => $this->user->id,
        'entity_name' => 'User',
    ]);
});

test('user can authenticate using a 14-digit PIN', function () {
    $this->user->update([
        'pin_hash' => Hash::make('98765432109876'),
    ]);

    $response = $this->post('/login', [
        'nik' => 'SAC001',
        'pin' => '98765432109876',
    ]);

    $this->assertAuthenticatedAs($this->user);
    $response->assertRedirect('/dashboard');
});

test('user cannot authenticate with invalid pin', function () {
    $response = $this->post('/login', [
        'nik' => 'SAC001',
        'pin' => '999999',
    ]);

    $this->assertGuest();
    $response->assertSessionHasErrors('nik');
});

test('inactive user cannot authenticate', function () {
    $this->user->update(['is_active' => false]);

    $response = $this->post('/login', [
        'nik' => 'SAC001',
        'pin' => '123456',
    ]);

    $this->assertGuest();
    $response->assertSessionHasErrors('nik');
});

test('authenticated user can logout', function () {
    $this->actingAs($this->user);

    $response = $this->post('/logout');

    $this->assertGuest();
    $response->assertRedirect('/login');

    $this->assertDatabaseHas('audit_logs', [
        'action' => 'LOGOUT',
        'performed_by_id' => $this->user->id,
    ]);
});

test('unauthenticated user cannot access dashboard', function () {
    $response = $this->get('/dashboard');

    $response->assertRedirect('/login');
});

test('login attempts are rate limited after 5 failed attempts', function () {
    for ($i = 0; $i < 5; $i++) {
        $this->post('/login', [
            'nik' => 'SAC001',
            'pin' => 'wrong',
        ]);
    }

    $response = $this->post('/login', [
        'nik' => 'SAC001',
        'pin' => 'wrong',
    ]);

    $response->assertStatus(429);
});

test('login normalizes lowercase nik to uppercase', function () {
    $response = $this->post('/login', [
        'nik' => 'sac001',
        'pin' => '123456',
    ]);

    $this->assertAuthenticatedAs($this->user);
    $response->assertRedirect('/dashboard');
});

test('login throttle on one NIK does not block another user on the same store IP', function () {
    $otherUser = User::create([
        'store_id' => $this->store->id,
        'nik' => 'SOA001',
        'name' => 'Store Associate',
        'role' => 'SOA',
        'pin_hash' => Hash::make('482916'),
        'is_active' => true,
    ]);
    $otherUser->syncRoles(['SOA']);

    for ($i = 0; $i < 5; $i++) {
        $this->post('/login', [
            'nik' => 'SAC001',
            'pin' => 'wrong',
        ]);
    }

    $this->post('/login', [
        'nik' => 'SAC001',
        'pin' => 'wrong',
    ])->assertStatus(429);

    $otherResponse = $this->post('/login', [
        'nik' => 'SOA001',
        'pin' => '482916',
    ]);

    $this->assertAuthenticatedAs($otherUser);
    $otherResponse->assertRedirect('/dashboard');
});

test('login throttle blocks distributed brute-force against the same NIK across IPs', function () {
    for ($i = 1; $i <= 10; $i++) {
        $this->withServerVariables(['REMOTE_ADDR' => "10.0.0.{$i}"])->post('/login', [
            'nik' => 'SAC001',
            'pin' => 'wrong',
        ]);
    }

    $response = $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.99'])->post('/login', [
        'nik' => 'SAC001',
        'pin' => 'wrong',
    ]);

    $response->assertStatus(429);
});

test('login redirects user with must_change_pin directly to profile', function () {
    $this->user->forceFill(['must_change_pin' => true])->save();

    $response = $this->post('/login', [
        'nik' => 'SAC001',
        'pin' => '123456',
    ]);

    $this->assertAuthenticatedAs($this->user);
    $response->assertRedirect('/profile');
});

test('unused Fortify routes are disabled', function (string $method, string $uri) {
    $response = $this->call($method, $uri);

    $response->assertNotFound();
})->with([
    'GET register' => ['GET', '/register'],
    'POST register' => ['POST', '/register'],
    'GET forgot-password' => ['GET', '/forgot-password'],
    'POST forgot-password' => ['POST', '/forgot-password'],
    'GET reset-password' => ['GET', '/reset-password/fake-token'],
    'POST passkeys login' => ['POST', '/passkeys/login'],
]);
