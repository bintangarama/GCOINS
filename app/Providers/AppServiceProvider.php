<?php

namespace App\Providers;

use Carbon\CarbonImmutable;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Laravel\Fortify\Fortify;
use Visus\Cuid2\Cuid2;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        Fortify::ignoreRoutes();
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();

        Str::macro('cuid2', function (int $length = 24): string {
            return (new Cuid2($length))->toString();
        });

        RateLimiter::for('login', function (Request $request): array {
            $nik = Str::upper(trim((string) $request->input('nik', '')));
            $ip = (string) $request->ip();

            $limits = [
                Limit::perMinute(5)->by("login:nik_ip:{$nik}|{$ip}"),
                Limit::perMinute(30)->by("login:ip:{$ip}"),
            ];

            if ($nik !== '') {
                $limits[] = Limit::perMinute(10)->by("login:nik:{$nik}");
            }

            return $limits;
        });

        RateLimiter::for('pin-change', function (Request $request): Limit {
            $actorKey = $request->user()?->id ?? 'guest';

            return Limit::perMinute(5)->by("pin-change:{$actorKey}|{$request->ip()}");
        });

        Model::preventLazyLoading(! app()->isProduction());
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}
