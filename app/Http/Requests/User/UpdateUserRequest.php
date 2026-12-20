<?php

namespace App\Http\Requests\User;

use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateUserRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $targetUser = $this->route('user');

        return $this->user()?->can('update', $targetUser) ?? false;
    }

    /**
     * Normalize input before validation.
     */
    protected function prepareForValidation(): void
    {
        if ($this->user()?->role !== 'SYSTEM_ADMIN') {
            return;
        }

        if ($this->input('role') === 'SYSTEM_ADMIN') {
            $this->merge(['store_id' => null]);
        } elseif ($this->input('store_id') === '') {
            $this->merge(['store_id' => null]);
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
        $targetUser = $this->route('user');

        $allowedRoles = match ($actor?->role) {
            'SYSTEM_ADMIN' => User::ALL_ROLES,
            'SM' => User::STORE_ROLES,
            'SAC' => User::SAC_ASSIGNABLE_ROLES,
            default => [],
        };

        // User cannot change their own role (anti self-privilege escalation)
        if ($actor && $targetUser && $actor->id === $targetUser->id) {
            $allowedRoles = [$actor->role];
        }

        $rules = [
            'name' => ['required', 'string', 'max:100'],
            'role' => ['required', 'string', Rule::in($allowedRoles)],
            'phone_number' => ['nullable', 'string', 'max:20'],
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
            'store_id.required' => 'Toko penempatan wajib dipilih untuk peran ini.',
            'store_id.exists' => 'Toko penempatan yang dipilih tidak ditemukan.',
        ];
    }
}
