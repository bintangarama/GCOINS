<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // Drop partial unique index BEFORE Schema::table rebuilds the SQLite table for FK addition
        // (Laravel's SQLite table rebuild drops WHERE clauses from partial indexes).
        DB::statement('DROP INDEX IF EXISTS uq_active_opname_session;');

        if (! Schema::hasColumn('cash_opname_sessions', 'cash_holder_id')) {
            Schema::table('cash_opname_sessions', function (Blueprint $table) {
                $table->string('cash_holder_id', 32)->nullable()->after('created_by_id');
                $table->dateTime('confirmed_pic_at')->nullable()->after('cash_holder_id');

                $table->foreign('cash_holder_id')
                    ->references('id')
                    ->on('users')
                    ->nullOnDelete();
            });
        }

        DB::statement("CREATE UNIQUE INDEX IF NOT EXISTS uq_active_opname_session ON cash_opname_sessions (store_id, opname_type) WHERE status IN ('DRAFT', 'SUBMITTED', 'CONFIRMED_PIC', 'VERIFIED_SS');");
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::statement('DROP INDEX IF EXISTS uq_active_opname_session;');

        if (Schema::hasColumn('cash_opname_sessions', 'cash_holder_id')) {
            Schema::table('cash_opname_sessions', function (Blueprint $table) {
                $table->dropForeign(['cash_holder_id']);
                $table->dropColumn(['cash_holder_id', 'confirmed_pic_at']);
            });
        }

        DB::statement("CREATE UNIQUE INDEX IF NOT EXISTS uq_active_opname_session ON cash_opname_sessions (store_id, opname_type) WHERE status IN ('DRAFT', 'SUBMITTED', 'VERIFIED_SS');");
    }
};
