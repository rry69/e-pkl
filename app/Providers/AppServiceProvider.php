<?php

namespace App\Providers;

use App\Models\Assessment;
use App\Models\Attendance;
use App\Models\Journal;
use App\Models\Leave;
use App\Models\Place;
use App\Models\Placement;
use App\Models\Setting;
use App\Support\DashboardCacheVersion;
use App\Support\PklSettings;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;
use Throwable;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // Settings are cached for one application lifecycle to avoid repeated lookups per row.
        PklSettings::forget();

        $this->configureDefaults();
        $this->configureDashboardCacheInvalidation();
    }

    /**
     * Any operational write that feeds dashboard analytics bumps the cache
     * version segment, so the next dashboard read rebuilds instead of
     * serving the previous snapshot until TTL expiry.
     */
    protected function configureDashboardCacheInvalidation(): void
    {
        foreach ([Attendance::class, Leave::class, Journal::class, Assessment::class, Placement::class, Setting::class, Place::class] as $model) {
            $model::created(fn () => $this->bumpDashboardCache());
            $model::updated(fn () => $this->bumpDashboardCache());
            $model::deleted(fn () => $this->bumpDashboardCache());
        }
    }

    /**
     * Model events fire before the surrounding transaction commits, so a
     * dashboard read on another connection could cache a snapshot built
     * without the uncommitted row under the already-bumped version. Bump
     * immediately (rollback then merely invalidates harmlessly) and again
     * after commit, which orphans any such in-flight snapshot.
     */
    protected function bumpDashboardCache(): void
    {
        DashboardCacheVersion::bump();

        if (DB::transactionLevel() > 0) {
            try {
                DB::afterCommit(fn () => DashboardCacheVersion::bump());
            } catch (Throwable) {
                // No transactions manager: the immediate bump above stands.
            }
        }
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

        Password::defaults(fn (): Password => Password::min(8)->letters()->numbers());
    }
}
