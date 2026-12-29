<?php

namespace App\Http\Middleware;

use App\Models\BriFundPosting;
use App\Models\CashOpnameSession;
use App\Models\Notification;
use App\Models\PettyCashSettlement;
use App\Models\PettyCashVoucher;
use App\Models\User;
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
                    ->when($user->store_id, fn ($q) => $q->where('store_id', $user->store_id))
                    ->whereNull('read_at')
                    ->count(),
                'recent' => Notification::withoutGlobalScopes()
                    ->where('user_id', $user->id)
                    ->when($user->store_id, fn ($q) => $q->where('store_id', $user->store_id))
                    ->latest('created_at')
                    ->limit(10)
                    ->get(),
            ] : null,
            'navBadges' => fn () => $user && $user->store_id ? [
                'pending_vouchers' => in_array($user->role, ['SS', 'SAC', 'SM'], true)
                    ? PettyCashVoucher::where('status', PettyCashVoucher::STATUS_SUBMITTED)
                        ->where('requester_id', '!=', $user->id)
                        ->count()
                    : 0,
                'ready_disburse_vouchers' => $user->role === 'SAC'
                    ? PettyCashVoucher::where('status', PettyCashVoucher::STATUS_APPROVED_SS)->count()
                    : 0,
                'refund_pending_vouchers' => in_array($user->role, User::STORE_ROLES, true)
                    ? PettyCashVoucher::where('requester_id', $user->id)
                        ->where('status', PettyCashVoucher::STATUS_REJECTED_REFUND_PENDING)
                        ->count()
                    : 0,
                'unsettled_vouchers' => $user->role === 'SAC'
                    ? PettyCashVoucher::where('status', PettyCashVoucher::STATUS_DISBURSED)
                        ->whereNull('settlement_id')
                        ->count()
                    : 0,
                'pending_reimbursement_settlements' => $user->role === 'SAC'
                    ? PettyCashSettlement::where('status', PettyCashSettlement::STATUS_SUBMITTED)->count()
                    : 0,
                'actionable_opnames' => match ($user->role) {
                    'SAC' => CashOpnameSession::where('status', CashOpnameSession::STATUS_DRAFT)->count(),
                    'SS' => CashOpnameSession::where(function ($q) use ($user) {
                        $q->where(fn ($sub) => $sub->where('status', CashOpnameSession::STATUS_SUBMITTED)
                            ->where('cash_holder_id', $user->id))
                            ->orWhere(fn ($sub) => $sub->where('status', CashOpnameSession::STATUS_CONFIRMED_PIC)
                                ->where(fn ($w) => $w->whereNull('cash_holder_id')->orWhere('cash_holder_id', '!=', $user->id)));
                    })->count(),
                    'SM' => CashOpnameSession::where('status', CashOpnameSession::STATUS_VERIFIED_SS)->count(),
                    default => 0,
                },
                'pending_bri_outflows' => in_array($user->role, ['SS', 'SM'], true)
                    ? BriFundPosting::pending()->outflow()->count()
                    : 0,
            ] : null,
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }
}
