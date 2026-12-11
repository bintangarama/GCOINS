<?php

namespace App\Http\Requests\Voucher;

use Illuminate\Foundation\Http\FormRequest;

class ConfirmSettlementReimbursementRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->role === 'SAC';
    }

    public function rules(): array
    {
        return [
            'reimbursed_date' => ['nullable', 'date', 'before_or_equal:today'],
            'reimbursement_notes' => ['nullable', 'string', 'max:500'],
        ];
    }

    public function messages(): array
    {
        return [
            'reimbursed_date.date' => 'Format tanggal pencairan dana tidak valid.',
            'reimbursed_date.before_or_equal' => 'Tanggal pencairan dana tidak boleh melebihi hari ini.',
            'reimbursement_notes.max' => 'Catatan pencairan maksimal 500 karakter.',
        ];
    }
}
