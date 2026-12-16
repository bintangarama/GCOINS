<?php

namespace App\Rules;

use Closure;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Translation\PotentiallyTranslatedString;

class StrongPinRule implements ValidationRule
{
    public function __construct(public readonly ?string $nik = null) {}

    /**
     * Run the validation rule.
     *
     * @param  Closure(string, ?string=): PotentiallyTranslatedString  $fail
     */
    public function validate(string $attribute, mixed $value, Closure $fail): void
    {
        $pin = (string) $value;

        if ($this->nik !== null && trim($this->nik) !== '' && strcasecmp($pin, trim($this->nik)) === 0) {
            $fail('PIN baru tidak boleh sama dengan NIK Anda.');

            return;
        }

        if (preg_match('/^(\d)\1+$/', $pin) === 1) {
            $fail('PIN baru tidak boleh menggunakan angka yang sama semua.');

            return;
        }

        if ($this->isSequential($pin)) {
            $fail('PIN baru terlalu mudah ditebak (jangan gunakan deret angka berurutan).');
        }
    }

    /**
     * Determine whether all digits form a strictly ascending or descending sequence (including mod-10 wrap).
     */
    private function isSequential(string $pin): bool
    {
        $length = strlen($pin);

        if ($length < 2 || ! ctype_digit($pin)) {
            return false;
        }

        $isAscending = true;
        $isDescending = true;

        for ($i = 1; $i < $length; $i++) {
            $prev = (int) $pin[$i - 1];
            $curr = (int) $pin[$i];

            if (($prev + 1) % 10 !== $curr) {
                $isAscending = false;
            }

            if (($prev + 9) % 10 !== $curr) {
                $isDescending = false;
            }

            if (! $isAscending && ! $isDescending) {
                return false;
            }
        }

        return $isAscending || $isDescending;
    }
}
