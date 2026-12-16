<?php

namespace App\Http\Controllers;

use App\Actions\Auth\ChangePinAction;
use App\Rules\StrongPinRule;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    /**
     * Show the user profile page.
     */
    public function show(Request $request): Response
    {
        $user = $request->user()->loadMissing('store');

        return Inertia::render('Profile/Index', [
            'user' => $user,
        ]);
    }

    /**
     * Update user's PIN.
     */
    public function updatePin(Request $request, ChangePinAction $changePinAction): RedirectResponse
    {
        $user = $request->user();

        $validated = $request->validate([
            'current_pin' => ['required', 'string', 'max:64'],
            'new_pin' => [
                'required',
                'string',
                'digits_between:6,14',
                'different:current_pin',
                new StrongPinRule($user->nik),
                'confirmed',
            ],
        ], [
            'current_pin.required' => __('PIN saat ini wajib diisi.'),
            'current_pin.max' => __('PIN saat ini tidak valid.'),
            'new_pin.required' => __('PIN baru wajib diisi.'),
            'new_pin.digits_between' => __('PIN baru harus terdiri dari 6 hingga 14 digit angka.'),
            'new_pin.different' => __('PIN baru tidak boleh sama dengan PIN saat ini.'),
            'new_pin.confirmed' => __('Konfirmasi PIN baru tidak sesuai.'),
        ]);

        $wasForced = (bool) $user->must_change_pin;
        $currentSessionId = $request->hasSession() ? $request->session()->getId() : null;

        $changePinAction->execute(
            user: $user,
            currentPin: $validated['current_pin'],
            newPin: $validated['new_pin'],
            ipAddress: $request->ip(),
            currentSessionId: $currentSessionId,
        );

        if ($request->hasSession()) {
            $request->session()->regenerate();
        }

        if ($wasForced) {
            return redirect()->route('dashboard')->with('success', __('PIN berhasil diperbarui.'));
        }

        return back()->with('success', __('PIN berhasil diperbarui.'));
    }
}
