<?php

namespace Database\Seeders;

use App\Models\Store;
use App\Services\StoreOpnameProvisioner;
use Illuminate\Database\Seeder;

class StoreSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $defaultStore = Store::firstOrCreate(
            ['code' => '10435'],
            [
                'name' => 'Gramedia World Karawang',
                'city' => 'Karawang',
                'address' => 'Jl. Galuh Mas Raya, Sukaharja, Kec. Telukjambe Timur, Karawang, Jawa Barat 41361',
                'is_active' => true,
            ]
        );

        $stores = Store::all();
        if ($stores->isEmpty()) {
            $stores = collect([$defaultStore]);
        }

        $provisioner = app(StoreOpnameProvisioner::class);

        foreach ($stores as $store) {
            $provisioner->provision($store);
        }
    }
}
