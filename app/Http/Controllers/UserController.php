<?php

namespace App\Http\Controllers;

use App\Actions\User\CreateUserAction;
use App\Actions\User\DeactivateUserAction;
use App\Actions\User\ResetPinAction;
use App\Actions\User\UpdateUserAction;
use App\Http\Requests\User\StoreUserRequest;
use App\Http\Requests\User\UpdateUserRequest;
use App\Models\Store;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class UserController extends Controller
{
    /**
     * Display a listing of the users.
     */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', User::class);

        $currentUser = $request->user();
        $query = User::with('store');

        if ($currentUser->role !== 'SYSTEM_ADMIN') {
            $query->where('store_id', $currentUser->store_id);
        } elseif ($request->filled('store_id')) {
            $storeFilter = $request->input('store_id');
            if ($storeFilter === 'global') {
                $query->whereNull('store_id');
            } else {
                $query->where('store_id', $storeFilter);
            }
        }

        if ($request->filled('search')) {
            $search = $request->input('search');
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('nik', 'like', "%{$search}%")
                    ->orWhere('role', 'like', "%{$search}%")
                    ->orWhere('phone_number', 'like', "%{$search}%");
            });
        }

        $sort = $request->query('sort', 'created_at');
        $direction = strtolower($request->query('direction', 'desc')) === 'asc' ? 'asc' : 'desc';

        $allowedSorts = [
            'name' => 'name',
            'nik' => 'nik',
            'role' => 'role',
            'is_active' => 'is_active',
            'created_at' => 'created_at',
        ];

        if (array_key_exists($sort, $allowedSorts)) {
            $query->orderBy($allowedSorts[$sort], $direction);
        } else {
            $query->latest();
        }

        $perPage = $this->resolvePerPage($request);
        $users = $query->paginate($perPage)->withQueryString();
        $stores = $currentUser->role === 'SYSTEM_ADMIN'
            ? Store::orderBy('code')->get(['id', 'code', 'name', 'city', 'is_active'])
            : [];

        return Inertia::render('Admin/Users', [
            'users' => $users,
            'stores' => $stores,
            'filters' => [
                'search' => $request->input('search', ''),
                'store_id' => $currentUser->role === 'SYSTEM_ADMIN' ? $request->input('store_id', '') : '',
                'sort' => $sort,
                'direction' => $direction,
            ],
        ]);
    }

    /**
     * Store a newly created user.
     */
    public function store(StoreUserRequest $request, CreateUserAction $createUserAction): RedirectResponse
    {
        $createUserAction->execute($request->validated(), $request->ip());

        return redirect()->route('admin.users.index')->with('success', 'Pengguna berhasil ditambahkan.');
    }

    /**
     * Update the specified user.
     */
    public function update(UpdateUserRequest $request, User $user, UpdateUserAction $updateUserAction): RedirectResponse
    {
        Gate::authorize('update', $user);

        $result = $updateUserAction->execute(
            user: $user,
            validated: $request->validated(),
            actor: $request->user(),
            ipAddress: $request->ip()
        );

        $message = 'Data pengguna berhasil diperbarui.';
        if ($result['pending_old_store_vouchers_count'] > 0) {
            $count = $result['pending_old_store_vouchers_count'];
            $message .= " Catatan: masih terdapat {$count} bon belum selesai milik pengguna ini di toko sebelumnya.";
        }

        return redirect()->route('admin.users.index')->with('success', $message);
    }

    /**
     * Reset a user's PIN.
     */
    public function resetPin(Request $request, User $user, ResetPinAction $resetPinAction): RedirectResponse
    {
        Gate::authorize('resetPin', $user);

        $request->validate([
            'pin' => ['nullable', 'string', 'digits:6'],
        ], [
            'pin.digits' => 'PIN baru harus terdiri dari 6 digit angka.',
        ]);

        $newPin = $request->input('pin', '123456') ?: '123456';
        $resetPinAction->execute($user, $newPin, $request->ip());

        return redirect()->route('admin.users.index')->with('success', "PIN pengguna {$user->name} berhasil di-reset.");
    }

    /**
     * Toggle a user's active status.
     */
    public function toggleStatus(Request $request, User $user, DeactivateUserAction $deactivateUserAction): RedirectResponse
    {
        Gate::authorize('toggleStatus', $user);

        $deactivateUserAction->execute($user, null, $request->ip());

        $statusText = $user->is_active ? 'diaktifkan' : 'dinonaktifkan';

        return redirect()->route('admin.users.index')->with('success', "Akun pengguna {$user->name} berhasil {$statusText}.");
    }
}
