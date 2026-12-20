<?php

namespace App\Http\Requests\User;

use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class StoreUserRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('create', User::class) ?? false;
    }

    /**
     * Normalize input before validation.
     */
    protected function prepareForValidation(): void
    {
        $merge = [];

        if ($this->filled('nik')) {
            $merge['nik'] = Str::upper(trim((string) $this->input('nik')));
        }

        if ($this->input('role') === 'SYSTEM_ADMIN') {
            $merge['store_id'] = null;
        } elseif ($this->input('store_id') === '') {
            $merge['store_id'] = null;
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
        $actor = $this->user();

        $allowedRoles = match ($actor?->role) {
            'SYSTEM_ADMIN' => User::ALL_ROLES,
            'SM' => User::STORE_ROLES,
            'SAC' => User::SAC_ASSIGNABLE_ROLES,
            default => [],
        };

        $rules = [
            'nik' => ['required', 'string', 'max:20', 'unique:users,nik'],
            'name' => ['required', 'string', 'max:100'],
            'role' => ['required', 'string', Rule::in($allowedRoles)],
            'phone_number' => ['nullable', 'string', 'max:20'],
            'pin' => ['nullable', 'string', 'digits:6'],
        ];

        if ($actor?->role === 'SYSTEM_ADMIN') {
            $rules['store_id'] = $this->input('role') === 'SYSTEM_ADMIN'
                ? ['nullable']
                : ['required', 'string', 'exists:stores,id'];
        }

        return $rules;
    }

    /**
     * Custom error messages.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'pin.digits' => 'PIN awal harus terdiri dari 6 digit angka.',
            'store_id.required' => 'Toko penempatan wajib dipilih untuk peran ini.',
            'store_id.exists' => 'Toko penempatan yang dipilih tidak ditemukan.',
        ];
    }
}
