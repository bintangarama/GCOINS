<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsurePinIsChanged
{
    /**
     * Routes accessible even when the user must change their initial or reset PIN.
     *
     * @var list<string>
     */
    private const ALLOWED_ROUTES = [
        'profile.show',
        'profile.update-pin',
        'logout',
    ];

    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && $user->must_change_pin && ! $request->routeIs(...self::ALLOWED_ROUTES)) {
            return redirect()->route('profile.show');
        }

        return $next($request);
    }
}
