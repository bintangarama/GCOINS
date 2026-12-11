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
        Schema::table('petty_cash_settlements', function (Blueprint $table) {
            $table->timestamp('reimbursed_at')->nullable()->after('notes');
            $table->string('reimbursed_by_id', 32)->nullable()->after('reimbursed_at');
            $table->text('reimbursement_notes')->nullable()->after('reimbursed_by_id');

            $table->foreign('reimbursed_by_id')->references('id')->on('users')->nullOnDelete();
            $table->index(['store_id', 'status'], 'settlements_store_status_idx');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('petty_cash_settlements', function (Blueprint $table) {
            $table->dropForeign(['reimbursed_by_id']);
            $table->dropIndex('settlements_store_status_idx');
            $table->dropColumn(['reimbursed_at', 'reimbursed_by_id', 'reimbursement_notes']);
        });
    }
};
