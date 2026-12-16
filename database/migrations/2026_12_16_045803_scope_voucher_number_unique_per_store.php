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
            $table->dropUnique('petty_cash_vouchers_voucher_number_unique');
            $table->unique(['store_id', 'voucher_number'], 'vouchers_store_number_unique');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('petty_cash_vouchers', function (Blueprint $table) {
            $table->dropUnique('vouchers_store_number_unique');
            $table->unique('voucher_number', 'petty_cash_vouchers_voucher_number_unique');
        });
    }
};
