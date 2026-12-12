<?php

namespace App\Http\Middleware;

use App\Models\BriFundPosting;
use App\Models\Notification;
use App\Models\PettyCashVoucher;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $user = $request->user();
        if ($user) {
            $user->loadMissing('store');
        }

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'auth' => [
                'user' => $user,
            ],
            'flash' => [
                'success' => $request->session()->get('success'),
                'error' => $request->session()->get('error'),
            ],
            'notifications' => fn () => $user ? [
                'unread_count' => Notification::withoutGlobalScopes()
                    ->where('user_id', $user->id)
                    ->whereNull('read_at')
                    ->count(),
                'recent' => Notification::withoutGlobalScopes()
                    ->where('user_id', $user->id)
                    ->latest('created_at')
                    ->limit(10)
                    ->get(),
            ] : null,
            'navBadges' => fn () => $user && $user->store_id ? [
                'pending_vouchers' => in_array($user->role, ['SS', 'SAC', 'SM'], true)
                    ? PettyCashVoucher::where('status', PettyCashVoucher::STATUS_SUBMITTED)->count()
                    : 0,
                'ready_disburse_vouchers' => $user->role === 'SAC'
                    ? PettyCashVoucher::where('status', PettyCashVoucher::STATUS_APPROVED_SS)->count()
                    : 0,
                'pending_bri_outflows' => in_array($user->role, ['SS', 'SM'], true)
                    ? BriFundPosting::pending()->outflow()->count()
                    : 0,
            ] : null,
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }
}
