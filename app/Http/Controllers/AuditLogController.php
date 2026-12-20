<?php

namespace App\Http\Controllers;

use App\Exports\AuditLogsExport;
use App\Models\AuditLog;
use App\Models\Store;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class AuditLogController extends Controller
{
    /**
     * Display a listing of audit logs.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();

        if (! in_array($user->role, ['SAC', 'SM', 'SYSTEM_ADMIN'])) {
            abort(403, __('Anda tidak memiliki hak akses untuk melihat audit log.'));
        }

        $query = AuditLog::with(['performedBy', 'store'])->latest('created_at');

        // Store scoping: SYSTEM_ADMIN can see all, SAC/SM see their own store
        if ($user->role !== 'SYSTEM_ADMIN') {
            $query->where('store_id', $user->store_id);
        } elseif ($request->filled('store_id')) {
            $query->where('store_id', $request->query('store_id'));
        }

        if ($request->filled('entity_name')) {
            $query->where('entity_name', $request->query('entity_name'));
        }

        if ($request->filled('action')) {
            $query->where('action', $request->query('action'));
        }

        if ($request->filled('date_from')) {
            $query->whereDate('created_at', '>=', $request->query('date_from'));
        }

        if ($request->filled('date_to')) {
            $query->whereDate('created_at', '<=', $request->query('date_to'));
        }

        if ($request->filled('search')) {
            $search = $request->query('search');
            $query->where(function ($q) use ($search) {
                $q->where('entity_id', 'like', "%{$search}%")
                    ->orWhere('action', 'like', "%{$search}%")
                    ->orWhereHas('performedBy', function ($userQuery) use ($search) {
                        $userQuery->where('name', 'like', "%{$search}%")
                            ->orWhere('nik', 'like', "%{$search}%");
                    });
            });
        }

        $sort = $request->query('sort', 'created_at');
        $direction = strtolower($request->query('direction', 'desc')) === 'asc' ? 'asc' : 'desc';

        $allowedSorts = [
            'created_at' => 'created_at',
            'action' => 'action',
            'entity_name' => 'entity_name',
        ];

        if (array_key_exists($sort, $allowedSorts)) {
            $query->orderBy($allowedSorts[$sort], $direction);
        } else {
            $query->latest('created_at');
        }

        $perPage = $this->resolvePerPage($request);
        $logs = $query->paginate($perPage)->withQueryString();

        // Distinct actions and entity names for filter dropdowns (scoped to store for non-SYSTEM_ADMIN)
        $dropdownQuery = AuditLog::query();
        if ($user->role !== 'SYSTEM_ADMIN') {
            $dropdownQuery->where('store_id', $user->store_id);
        }

        $availableActions = (clone $dropdownQuery)->select('action')->distinct()->orderBy('action')->pluck('action');
        $availableEntities = (clone $dropdownQuery)->select('entity_name')->distinct()->orderBy('entity_name')->pluck('entity_name');

        $stores = $user->role === 'SYSTEM_ADMIN'
            ? Store::orderBy('code')->get(['id', 'code', 'name', 'is_active'])
            : [];

        return Inertia::render('Admin/AuditLogs', [
            'logs' => $logs,
            'stores' => $stores,
            'filters' => [
                'entity_name' => $request->query('entity_name', ''),
                'action' => $request->query('action', ''),
                'search' => $request->query('search', ''),
                'date_from' => $request->query('date_from', ''),
                'date_to' => $request->query('date_to', ''),
                'store_id' => $user->role === 'SYSTEM_ADMIN' ? $request->query('store_id', '') : '',
                'sort' => $sort,
                'direction' => $direction,
            ],
            'availableActions' => $availableActions,
            'availableEntities' => $availableEntities,
        ]);
    }

    /**
     * Export audit logs to Excel.
     */
    public function export(Request $request): BinaryFileResponse
    {
        $user = $request->user();

        if (! in_array($user->role, ['SAC', 'SM', 'SYSTEM_ADMIN'])) {
            abort(403, __('Anda tidak memiliki hak akses untuk mengekspor audit log.'));
        }

        $storeId = $user->role !== 'SYSTEM_ADMIN' ? $user->store_id : $request->query('store_id');
        $fileName = 'Audit-Logs-'.now()->format('Ymd-His').'.xlsx';

        return (new AuditLogsExport(
            storeId: $storeId,
            entityName: $request->query('entity_name'),
            action: $request->query('action'),
            search: $request->query('search'),
            dateFrom: $request->query('date_from'),
            dateTo: $request->query('date_to')
        ))->download($fileName);
    }
}
