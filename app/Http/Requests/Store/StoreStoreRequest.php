<?php

namespace App\Http\Requests\Store;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;

class StoreStoreRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->role === 'SYSTEM_ADMIN';
    }

    /**
     * Prepare input data before validation.
     */
    protected function prepareForValidation(): void
    {
        $merge = [];

        if ($this->filled('code')) {
            $merge['code'] = Str::upper(trim((string) $this->input('code')));
        }

        if ($this->filled('sm_nik')) {
            $merge['sm_nik'] = Str::upper(trim((string) $this->input('sm_nik')));
        }

        if ($merge !== []) {
            $this->merge($merge);
        }
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $createSm = $this->boolean('create_initial_sm');

        return [
            'code' => ['required', 'string', 'max:10', 'alpha_dash', 'unique:stores,code'],
            'name' => ['required', 'string', 'max:100'],
            'city' => ['nullable', 'string', 'max:100'],
            'address' => ['nullable', 'string', 'max:255'],
            'imprest_fund_cents' => ['required', 'integer', 'min:0'],
            'create_initial_sm' => ['nullable', 'boolean'],
            'sm_nik' => $createSm
                ? ['required', 'string', 'max:20', 'unique:users,nik']
                : ['nullable', 'string', 'max:20'],
            'sm_name' => $createSm
                ? ['required', 'string', 'max:100']
                : ['nullable', 'string', 'max:100'],
            'sm_phone_number' => ['nullable', 'string', 'max:20'],
            'sm_pin' => $createSm
                ? ['nullable', 'string', 'digits:6']
                : ['nullable', 'string', 'digits:6'],
        ];
    }

    /**
     * Custom error messages.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'code.required' => 'Kode toko wajib diisi.',
            'code.alpha_dash' => 'Kode toko hanya boleh berisi huruf, angka, tanda hubung, atau garis bawah.',
            'code.unique' => 'Kode toko tersebut sudah terdaftar.',
            'name.required' => 'Nama toko wajib diisi.',
            'imprest_fund_cents.required' => 'Plafon kas kecil wajib diisi.',
            'imprest_fund_cents.min' => 'Plafon kas kecil tidak boleh bernilai negatif.',
            'sm_nik.required' => 'NIK Store Manager pertama wajib diisi.',
            'sm_nik.unique' => 'NIK tersebut sudah terdaftar di sistem.',
            'sm_name.required' => 'Nama Store Manager pertama wajib diisi.',
            'sm_pin.digits' => 'PIN awal harus terdiri dari 6 digit angka.',
        ];
    }
}
