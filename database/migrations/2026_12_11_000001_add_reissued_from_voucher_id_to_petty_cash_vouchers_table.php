<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('petty_cash_vouchers', function (Blueprint $table) {
            $table->string('reissued_from_voucher_id', 32)->nullable()->after('clears_sub_ledger_id');
            $table->foreign('reissued_from_voucher_id')->references('id')->on('petty_cash_vouchers')->nullOnDelete();
            $table->index('reissued_from_voucher_id', 'vouchers_reissued_from_idx');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('petty_cash_vouchers', function (Blueprint $table) {
            $table->dropForeign(['reissued_from_voucher_id']);
            $table->dropIndex('vouchers_reissued_from_idx');
            $table->dropColumn('reissued_from_voucher_id');
        });
    }
};
