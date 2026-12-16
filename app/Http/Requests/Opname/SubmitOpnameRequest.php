<?php

namespace App\Http\Requests\Opname;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SubmitOpnameRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null && $this->user()->role === 'SAC';
    }

    /**
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $storeId = $this->user()?->store_id;

        return [
            'cash_holder_id' => [
                'nullable',
                'string',
                Rule::exists('users', 'id')
                    ->where('store_id', $storeId)
                    ->where('role', 'SS')
                    ->where('is_active', true),
            ],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'cash_holder_id.exists' => 'Pemegang Kas (PIC) harus merupakan Supervisor (SS) aktif pada toko ini.',
        ];
    }
}
