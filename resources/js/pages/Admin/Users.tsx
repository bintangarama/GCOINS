import React, { useState } from 'react';
import { Head, useForm, router, usePage } from '@inertiajs/react';
import {
    Users as UsersIcon,
    UserPlus,
    KeyRound,
    CheckCircle2,
    XCircle,
    Edit2,
    Shield,
    Phone,
    Building2,
    Search,
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/shared/PageHeader';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    DataTable,
    DataTableHead,
    DataTableHeaderCell,
    DataTableBody,
    DataTableRow,
    DataTableCell,
    DataTableEmpty,
    DataTableMobileList,
    DataTableMobileCard,
} from '@/components/shared/DataTable';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { getActivePerPageParam } from '@/lib/list-url-memory';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { Pagination } from '@/components/shared/Pagination';
import { PageProps, Role, Store, User } from '@/types/auth';
import usersRoutes from '@/routes/admin/users';

interface PaginatedUsers {
    data: User[];
    current_page: number;
    last_page: number;
    total: number;
    from?: number | null;
    to?: number | null;
    links: { url: string | null; label: string; active: boolean }[];
}

interface UsersProps {
    users: PaginatedUsers;
    stores: Store[];
    filters?: {
        search?: string;
        store_id?: string;
        sort?: string;
        direction?: 'asc' | 'desc';
    };
}

export default function UsersPage({ users, stores, filters }: UsersProps) {
    const { auth } = usePage<PageProps>().props;
    const currentUser = auth.user;
    const isSystemAdmin = currentUser?.role === 'SYSTEM_ADMIN';
    const defaultStoreId =
        stores.find((s) => s.is_active)?.id || stores[0]?.id || '';

    const [search, setSearch] = useState(filters?.search || '');
    const [storeFilter, setStoreFilter] = useState(filters?.store_id || 'ALL');
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [editDialogOpen, setEditDialogOpen] = useState(false);
    const [resetPinDialogOpen, setResetPinDialogOpen] = useState(false);
    const [selectedUser, setSelectedUser] = useState<User | null>(null);

    React.useEffect(() => {
        setSearch(filters?.search || '');
        setStoreFilter(filters?.store_id || 'ALL');
    }, [filters?.search, filters?.store_id]);

    const handleSort = (field: string) => {
        const currentSort = filters?.sort || 'created_at';
        const isCurrent = currentSort === field;
        const nextDirection = isCurrent && filters?.direction === 'asc' ? 'desc' : 'asc';
        const perPage = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('per_page') || undefined : undefined;
        router.get(
            usersRoutes.index.url(),
            {
                search: search || undefined,
                store_id: isSystemAdmin && storeFilter !== 'ALL' ? storeFilter : undefined,
                sort: field,
                direction: nextDirection,
                per_page: perPage,
            },
            { preserveState: true, preserveScroll: true, replace: true }
        );
    };

    const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') {
            const perPage = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('per_page') || undefined : undefined;
            router.get(
                usersRoutes.index.url(),
                {
                    search: search || undefined,
                    store_id: isSystemAdmin && storeFilter !== 'ALL' ? storeFilter : undefined,
                    sort: filters?.sort || undefined,
                    direction: filters?.direction || undefined,
                    per_page: perPage,
                },
                { preserveState: true, replace: true }
            );
        }
    };

    const handleStoreFilterChange = (val: string) => {
        setStoreFilter(val);
        const perPage = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('per_page') || undefined : undefined;
        router.get(
            usersRoutes.index.url(),
            {
                search: search || undefined,
                store_id: val !== 'ALL' ? val : undefined,
                sort: filters?.sort || undefined,
                direction: filters?.direction || undefined,
                per_page: perPage,
            },
            { preserveState: true, replace: true }
        );
    };

    // Create User Form
    const createForm = useForm({
        nik: '',
        name: '',
        role: 'SOA' as Role,
        store_id: defaultStoreId,
        phone_number: '',
        pin: '123456',
    });

    // Edit User Form
    const editForm = useForm({
        name: '',
        role: 'SOA' as Role,
        store_id: '',
        phone_number: '',
    });

    // Reset PIN Form
    const resetPinForm = useForm({
        pin: '123456',
    });

    const handleOpenCreate = () => {
        createForm.reset();
        createForm.setData('store_id', defaultStoreId);
        createForm.clearErrors();
        setCreateDialogOpen(true);
    };

    const handleOpenEdit = (user: User) => {
        setSelectedUser(user);
        editForm.setData({
            name: user.name,
            role: user.role,
            store_id: user.store_id || (user.role === 'SYSTEM_ADMIN' ? '' : defaultStoreId),
            phone_number: user.phone_number || '',
        });
        editForm.clearErrors();
        setEditDialogOpen(true);
    };

    const handleOpenResetPin = (user: User) => {
        setSelectedUser(user);
        resetPinForm.setData({ pin: '123456' });
        setResetPinDialogOpen(true);
    };

    const submitCreate = (e: React.FormEvent) => {
        e.preventDefault();
        createForm.post(usersRoutes.store.url(), {
            onSuccess: () => setCreateDialogOpen(false),
        });
    };

    const submitEdit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedUser) return;
        editForm.put(usersRoutes.update.url(selectedUser.id), {
            onSuccess: () => setEditDialogOpen(false),
        });
    };

    const submitResetPin = (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedUser) return;
        resetPinForm.post(usersRoutes.resetPin.url(selectedUser.id), {
            onSuccess: () => setResetPinDialogOpen(false),
        });
    };

    const [statusConfirmUser, setStatusConfirmUser] = useState<User | null>(null);

    const canManageUser = (target: User): boolean => {
        if (!currentUser || currentUser.id === target.id) {
            return false;
        }

        if (currentUser.role === 'SYSTEM_ADMIN') {
            return true;
        }

        if (currentUser.role === 'SAC' && ['SS', 'SM', 'SYSTEM_ADMIN'].includes(target.role)) {
            return false;
        }

        return ['SAC', 'SM'].includes(currentUser.role) && currentUser.store_id === target.store_id;
    };

    const handleToggleStatus = (user: User) => {
        setStatusConfirmUser(user);
    };

    const confirmToggleStatus = () => {
        if (!statusConfirmUser) return;
        router.post(usersRoutes.toggleStatus.url(statusConfirmUser.id), {}, {
            onSuccess: () => setStatusConfirmUser(null),
        });
    };

    return (
        <AppLayout title="Manajemen Pengguna">
            <div className="space-y-6">
                <PageHeader
                    title="Manajemen Pengguna"
                    icon={UsersIcon}
                    description="Kelola akun, peran, dan PIN karyawan toko"
                >
                    <Button onClick={handleOpenCreate} className="shadow-xs gap-2">
                        <UserPlus className="size-4" />
                        Tambah Pengguna Baru
                    </Button>
                </PageHeader>

                {/* Filter and Search Bar */}
                <Card>
                    <CardContent className="p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:max-w-xl">
                            <div className="flex items-center gap-2 flex-1">
                                <div className="relative flex-1">
                                    <Search className="size-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2" />
                                    <Input
                                        placeholder="Cari NIK, nama, atau peran..."
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        onKeyDown={handleSearchKeyDown}
                                        className="pl-9 h-10 sm:h-9 text-base sm:text-xs"
                                    />
                                </div>
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={() =>
                                        router.get(
                                            usersRoutes.index.url(),
                                            {
                                                search: search || undefined,
                                                store_id: isSystemAdmin && storeFilter !== 'ALL' ? storeFilter : undefined,
                                                per_page: getActivePerPageParam(),
                                            },
                                            { preserveState: true }
                                        )
                                    }
                                    className="h-10 sm:h-9 px-3.5 text-xs shrink-0"
                                >
                                    Cari
                                </Button>
                            </div>
                            {isSystemAdmin && stores.length > 0 && (
                                <Select value={storeFilter} onValueChange={handleStoreFilterChange}>
                                    <SelectTrigger className="w-full sm:w-56 h-10 sm:h-9 text-base sm:text-xs">
                                        <SelectValue placeholder="Semua Toko" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="ALL" className="text-xs">Semua Toko</SelectItem>
                                        <SelectItem value="global" className="text-xs">Global / Pusat</SelectItem>
                                        {stores.map((s) => (
                                            <SelectItem key={s.id} value={s.id} className="text-xs">
                                                <span className="font-mono">{s.code}</span> — {s.name}
                                                {!s.is_active ? ' (Nonaktif)' : ''}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}
                        </div>
                        <div className="text-xs text-muted-foreground font-medium self-end sm:self-center">
                            Total Pengguna Terdaftar: <span className="font-bold num text-foreground">{users.total}</span>
                        </div>
                    </CardContent>
                </Card>

                {/* Desktop Table (>= lg) & Mobile Cards (< lg) */}
                <div className="flex flex-col gap-3">
                    <div className="hidden lg:block">
                        <DataTable>
                            <DataTableHead>
                                <tr>
                                    <DataTableHeaderCell
                                        sortable
                                        sortField="nik"
                                        currentSort={filters?.sort || 'created_at'}
                                        currentDirection={filters?.direction || 'desc'}
                                        onSort={handleSort}
                                    >
                                        NIK
                                    </DataTableHeaderCell>
                                    <DataTableHeaderCell
                                        sortable
                                        sortField="name"
                                        currentSort={filters?.sort || 'created_at'}
                                        currentDirection={filters?.direction || 'desc'}
                                        onSort={handleSort}
                                    >
                                        Nama Lengkap
                                    </DataTableHeaderCell>
                                    <DataTableHeaderCell
                                        sortable
                                        sortField="role"
                                        currentSort={filters?.sort || 'created_at'}
                                        currentDirection={filters?.direction || 'desc'}
                                        onSort={handleSort}
                                    >
                                        Peran
                                    </DataTableHeaderCell>
                                    <DataTableHeaderCell>Toko / Unit</DataTableHeaderCell>
                                    <DataTableHeaderCell>No. HP</DataTableHeaderCell>
                                    <DataTableHeaderCell
                                        sortable
                                        sortField="is_active"
                                        currentSort={filters?.sort || 'created_at'}
                                        currentDirection={filters?.direction || 'desc'}
                                        onSort={handleSort}
                                    >
                                        Status
                                    </DataTableHeaderCell>
                                    <DataTableHeaderCell align="right">Aksi</DataTableHeaderCell>
                                </tr>
                            </DataTableHead>
                            <DataTableBody>
                                {users.data.length === 0 ? (
                                    <DataTableEmpty
                                        colSpan={7}
                                        icon={<UsersIcon className="size-10 text-muted-foreground/40 stroke-1" />}
                                        message="Tidak ada data pengguna yang ditemukan"
                                        description={search ? 'Coba gunakan kata kunci pencarian yang lain.' : 'Belum ada data pengguna yang terdaftar.'}
                                        action={
                                            search ? (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => {
                                                        setSearch('');
                                                        const perPage = getActivePerPageParam();
                                                        router.get(usersRoutes.index.url(), perPage ? { per_page: perPage } : {});
                                                    }}
                                                    className="text-xs h-9"
                                                >
                                                    Reset Pencarian
                                                </Button>
                                            ) : (
                                                <Button size="sm" onClick={handleOpenCreate} className="text-xs h-9 gap-1.5">
                                                    <UserPlus className="size-3.5" />
                                                    Tambah Pengguna
                                                </Button>
                                            )
                                        }
                                    />
                                ) : (
                                    users.data.map((userItem) => (
                                        <DataTableRow key={userItem.id}>
                                            <DataTableCell mono className="font-medium text-foreground">
                                                {userItem.nik}
                                            </DataTableCell>
                                            <DataTableCell className="font-semibold text-foreground">
                                                {userItem.name}
                                            </DataTableCell>
                                            <DataTableCell>
                                                <StatusBadge status={userItem.role} />
                                            </DataTableCell>
                                            <DataTableCell className="text-xs text-muted-foreground">
                                                {userItem.store ? (
                                                    <span>{userItem.store.code} — {userItem.store.name}</span>
                                                ) : (
                                                    <span className="text-muted-foreground italic">Sistem Pusat</span>
                                                )}
                                            </DataTableCell>
                                            <DataTableCell mono className="text-xs text-muted-foreground">
                                                {userItem.phone_number || '-'}
                                            </DataTableCell>
                                            <DataTableCell>
                                                <StatusBadge status={userItem.is_active ? 'ACTIVE' : 'INACTIVE'} />
                                            </DataTableCell>
                                            <DataTableCell align="right" className="whitespace-nowrap">
                                                {canManageUser(userItem) ? (
                                                    <div className="inline-flex items-center gap-1">
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => handleOpenEdit(userItem)}
                                                            className="size-8 text-muted-foreground hover:text-foreground"
                                                            title="Edit Pengguna"
                                                            aria-label={`Edit ${userItem.name}`}
                                                        >
                                                            <Edit2 className="size-4" />
                                                        </Button>

                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => handleOpenResetPin(userItem)}
                                                            className="size-8 text-primary hover:bg-primary/10"
                                                            title="Reset PIN"
                                                            aria-label={`Reset PIN ${userItem.name}`}
                                                        >
                                                            <KeyRound className="size-4" />
                                                        </Button>

                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => handleToggleStatus(userItem)}
                                                            className={`size-8 ${
                                                                userItem.is_active
                                                                    ? 'text-destructive hover:bg-destructive/10'
                                                                    : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                                                            }`}
                                                            title={userItem.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                                                            aria-label={userItem.is_active ? `Nonaktifkan ${userItem.name}` : `Aktifkan ${userItem.name}`}
                                                        >
                                                            {userItem.is_active ? (
                                                                <XCircle className="size-4" />
                                                            ) : (
                                                                <CheckCircle2 className="size-4" />
                                                            )}
                                                        </Button>
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-muted-foreground">—</span>
                                                )}
                                            </DataTableCell>
                                        </DataTableRow>
                                    ))
                                )}
                            </DataTableBody>
                        </DataTable>
                    </div>

                    {/* Mobile & Tablet Cards (< lg) */}
                    <div className="lg:hidden">
                        {users.data.length === 0 ? (
                            <div className="rounded-xl border border-border bg-card p-8 text-center flex flex-col items-center gap-2 shadow-xs">
                                <UsersIcon className="size-10 text-muted-foreground/40 stroke-1" />
                                <p className="text-sm font-semibold text-foreground">Tidak ada data pengguna</p>
                            </div>
                        ) : (
                            <DataTableMobileList breakpoint="lg">
                                {users.data.map((userItem) => (
                                    <DataTableMobileCard key={userItem.id}>
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="text-sm font-semibold text-foreground truncate">{userItem.name}</p>
                                                <p className="text-xs font-mono text-muted-foreground">{userItem.nik}</p>
                                            </div>
                                            <StatusBadge status={userItem.is_active ? 'ACTIVE' : 'INACTIVE'} />
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                            <StatusBadge status={userItem.role} />
                                            <span>{userItem.store ? `${userItem.store.code} — ${userItem.store.name}` : 'Sistem Pusat'}</span>
                                        </div>
                                        {canManageUser(userItem) && (
                                            <div className="flex flex-wrap items-center justify-end gap-1.5 pt-2 border-t border-border/60">
                                                <Button variant="outline" size="sm" onClick={() => handleOpenEdit(userItem)} className="h-9 text-xs gap-1">
                                                    <Edit2 className="size-3.5" />
                                                    Edit
                                                </Button>
                                                <Button variant="outline" size="sm" onClick={() => handleOpenResetPin(userItem)} className="h-9 text-xs gap-1 text-primary">
                                                    <KeyRound className="size-3.5" />
                                                    Reset PIN
                                                </Button>
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={() => handleToggleStatus(userItem)}
                                                    className={`h-9 text-xs gap-1 ${
                                                        userItem.is_active ? 'text-destructive' : 'text-emerald-600 dark:text-emerald-400'
                                                    }`}
                                                >
                                                    {userItem.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                                                </Button>
                                            </div>
                                        )}
                                    </DataTableMobileCard>
                                ))}
                            </DataTableMobileList>
                        )}
                    </div>

                    <div className="rounded-xl border border-border bg-card shadow-xs">
                        <Pagination
                            links={users.links}
                            currentPage={users.current_page}
                            lastPage={users.last_page}
                            from={users.from}
                            to={users.to}
                            total={users.total}
                            className="border-t-0"
                        />
                    </div>
                </div>
            </div>

            {/* Modal Dialog: Create User */}
            <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold">Tambah Pengguna Baru</DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Masukkan data karyawan untuk didaftarkan ke sistem toko.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitCreate} className="space-y-4 py-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="nik" className="text-xs font-semibold">
                                NIK
                            </Label>
                            <Input
                                id="nik"
                                value={createForm.data.nik}
                                onChange={(e) => createForm.setData('nik', e.target.value.toUpperCase())}
                                placeholder="Contoh: SAC002"
                                required
                            />
                            {createForm.errors.nik && (
                                <p className="text-xs text-destructive">{createForm.errors.nik}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="name" className="text-xs font-semibold">
                                Nama Lengkap
                            </Label>
                            <Input
                                id="name"
                                value={createForm.data.name}
                                onChange={(e) => createForm.setData('name', e.target.value)}
                                placeholder="Nama karyawan..."
                                required
                            />
                            {createForm.errors.name && (
                                <p className="text-xs text-destructive">{createForm.errors.name}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="role" className="text-xs font-semibold">
                                Peran
                            </Label>
                            <Select
                                value={createForm.data.role}
                                onValueChange={(val) => {
                                    const nextRole = val as Role;
                                    createForm.setData('role', nextRole);
                                    if (isSystemAdmin) {
                                        if (nextRole === 'SYSTEM_ADMIN') {
                                            createForm.setData('store_id', '');
                                        } else if (!createForm.data.store_id) {
                                            createForm.setData('store_id', defaultStoreId);
                                        }
                                    }
                                }}
                            >
                                <SelectTrigger className="w-full">
                                    <SelectValue placeholder="Pilih Peran" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="SOA">SOA (Store Operation Associate)</SelectItem>
                                    <SelectItem value="ME">ME (Mechanical & Electrical)</SelectItem>
                                    <SelectItem value="CS">CS (Cleaning Service)</SelectItem>
                                    <SelectItem value="BM">BM (Building Maintenance)</SelectItem>
                                    <SelectItem value="SAC">SAC (Kasir Utama / Admin Kas)</SelectItem>
                                    {currentUser?.role !== 'SAC' && (
                                        <>
                                            <SelectItem value="SS">SS (Sales Superintendent)</SelectItem>
                                            <SelectItem value="SM">SM (Store Manager)</SelectItem>
                                        </>
                                    )}
                                    {currentUser?.role === 'SYSTEM_ADMIN' && (
                                        <SelectItem value="SYSTEM_ADMIN">Administrator Sistem</SelectItem>
                                    )}
                                </SelectContent>
                            </Select>
                            {createForm.errors.role && (
                                <p className="text-xs text-destructive">{createForm.errors.role}</p>
                            )}
                        </div>

                        {isSystemAdmin && (
                            <div className="space-y-1.5">
                                <Label htmlFor="create-store" className="text-xs font-semibold">
                                    Toko / Unit
                                </Label>
                                {createForm.data.role === 'SYSTEM_ADMIN' ? (
                                    <Input
                                        id="create-store"
                                        value="Global / Lintas Toko"
                                        disabled
                                        className="bg-muted text-muted-foreground cursor-not-allowed text-xs"
                                    />
                                ) : (
                                    <Select
                                        value={createForm.data.store_id}
                                        onValueChange={(val) => createForm.setData('store_id', val)}
                                    >
                                        <SelectTrigger id="create-store" className="w-full">
                                            <SelectValue placeholder="Pilih Toko Penempatan" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {stores.map((s) => (
                                                <SelectItem key={s.id} value={s.id}>
                                                    <span className="font-mono">{s.code}</span> — {s.name}
                                                    {!s.is_active ? ' (Nonaktif)' : ''}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                )}
                                {createForm.errors.store_id && (
                                    <p className="text-xs text-destructive">{createForm.errors.store_id}</p>
                                )}
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <Label htmlFor="phone" className="text-xs font-semibold">
                                No. HP / WhatsApp
                            </Label>
                            <Input
                                id="phone"
                                value={createForm.data.phone_number}
                                onChange={(e) => createForm.setData('phone_number', e.target.value)}
                                placeholder="08xxxxxxxxxx"
                            />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="pin" className="text-xs font-semibold">
                                PIN Awal
                            </Label>
                            <Input
                                id="pin"
                                inputMode="numeric"
                                maxLength={6}
                                value={createForm.data.pin}
                                onChange={(e) => createForm.setData('pin', e.target.value.replace(/\D/g, ''))}
                                placeholder="123456"
                                className="font-mono tracking-widest"
                            />
                            {createForm.errors.pin && (
                                <p className="text-xs text-destructive">{createForm.errors.pin}</p>
                            )}
                        </div>

                        <DialogFooter className="gap-2 pt-2">
                            <Button type="button" variant="outline" onClick={() => setCreateDialogOpen(false)}>
                                Batal
                            </Button>
                            <Button type="submit" disabled={createForm.processing}>
                                {createForm.processing ? 'Menyimpan...' : 'Simpan Pengguna'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal Dialog: Edit User */}
            <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
                <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold">Edit Data Pengguna</DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Perbarui informasi karyawan: <span className="font-semibold text-foreground">{selectedUser?.name}</span> ({selectedUser?.nik})
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitEdit} className="space-y-4 py-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="edit-name" className="text-xs font-semibold">
                                Nama Lengkap
                            </Label>
                            <Input
                                id="edit-name"
                                value={editForm.data.name}
                                onChange={(e) => editForm.setData('name', e.target.value)}
                                required
                            />
                            {editForm.errors.name && (
                                <p className="text-xs text-destructive">{editForm.errors.name}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit-role" className="text-xs font-semibold">
                                Peran
                            </Label>
                            <Select
                                value={editForm.data.role}
                                onValueChange={(val) => {
                                    const nextRole = val as Role;
                                    editForm.setData('role', nextRole);
                                    if (isSystemAdmin) {
                                        if (nextRole === 'SYSTEM_ADMIN') {
                                            editForm.setData('store_id', '');
                                        } else if (!editForm.data.store_id) {
                                            editForm.setData('store_id', defaultStoreId);
                                        }
                                    }
                                }}
                            >
                                <SelectTrigger className="w-full">
                                    <SelectValue placeholder="Pilih Peran" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="SOA">SOA (Store Operation Associate)</SelectItem>
                                    <SelectItem value="ME">ME (Mechanical & Electrical)</SelectItem>
                                    <SelectItem value="CS">CS (Cleaning Service)</SelectItem>
                                    <SelectItem value="BM">BM (Building Maintenance)</SelectItem>
                                    <SelectItem value="SAC">SAC (Kasir Utama / Admin Kas)</SelectItem>
                                    {currentUser?.role !== 'SAC' && (
                                        <>
                                            <SelectItem value="SS">SS (Sales Superintendent)</SelectItem>
                                            <SelectItem value="SM">SM (Store Manager)</SelectItem>
                                        </>
                                    )}
                                    {currentUser?.role === 'SYSTEM_ADMIN' && (
                                        <SelectItem value="SYSTEM_ADMIN">Administrator Sistem</SelectItem>
                                    )}
                                </SelectContent>
                            </Select>
                            {editForm.errors.role && (
                                <p className="text-xs text-destructive">{editForm.errors.role}</p>
                            )}
                        </div>

                        {isSystemAdmin && (
                            <div className="space-y-1.5">
                                <Label htmlFor="edit-store" className="text-xs font-semibold">
                                    Toko / Unit
                                </Label>
                                {editForm.data.role === 'SYSTEM_ADMIN' ? (
                                    <Input
                                        id="edit-store"
                                        value="Global / Lintas Toko"
                                        disabled
                                        className="bg-muted text-muted-foreground cursor-not-allowed text-xs"
                                    />
                                ) : (
                                    <Select
                                        value={editForm.data.store_id}
                                        onValueChange={(val) => editForm.setData('store_id', val)}
                                    >
                                        <SelectTrigger id="edit-store" className="w-full">
                                            <SelectValue placeholder="Pilih Toko Penempatan" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {stores.map((s) => (
                                                <SelectItem key={s.id} value={s.id}>
                                                    <span className="font-mono">{s.code}</span> — {s.name}
                                                    {!s.is_active ? ' (Nonaktif)' : ''}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                )}
                                {editForm.errors.store_id && (
                                    <p className="text-xs text-destructive">{editForm.errors.store_id}</p>
                                )}
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <Label htmlFor="edit-phone" className="text-xs font-semibold">
                                No. HP / WhatsApp
                            </Label>
                            <Input
                                id="edit-phone"
                                value={editForm.data.phone_number}
                                onChange={(e) => editForm.setData('phone_number', e.target.value)}
                            />
                        </div>

                        <DialogFooter className="gap-2 pt-2">
                            <Button type="button" variant="outline" onClick={() => setEditDialogOpen(false)}>
                                Batal
                            </Button>
                            <Button type="submit" disabled={editForm.processing}>
                                {editForm.processing ? 'Menyimpan...' : 'Perbarui Data'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Modal Dialog: Reset PIN */}
            <Dialog open={resetPinDialogOpen} onOpenChange={setResetPinDialogOpen}>
                <DialogContent className="sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle className="text-lg font-bold flex items-center gap-2 text-primary">
                            <KeyRound className="w-5 h-5" />
                            Reset PIN Pengguna
                        </DialogTitle>
                        <DialogDescription className="text-xs text-muted-foreground">
                            Atur ulang PIN keamanan untuk: <span className="font-semibold text-foreground">{selectedUser?.name}</span> ({selectedUser?.nik})
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitResetPin} className="space-y-4 py-2">
                        <div className="space-y-1.5">
                            <Label htmlFor="reset-pin" className="text-xs font-semibold">
                                PIN Baru
                            </Label>
                            <Input
                                id="reset-pin"
                                value={resetPinForm.data.pin}
                                onChange={(e) => resetPinForm.setData('pin', e.target.value.replace(/\D/g, ''))}
                                placeholder="123456"
                                inputMode="numeric"
                                maxLength={6}
                                className="font-mono tracking-widest text-center text-lg h-12"
                                required
                            />
                            {resetPinForm.errors.pin && (
                                <p className="text-xs text-destructive">{resetPinForm.errors.pin}</p>
                            )}
                        </div>

                        <DialogFooter className="gap-2 pt-2">
                            <Button type="button" variant="outline" onClick={() => setResetPinDialogOpen(false)}>
                                Batal
                            </Button>
                            <Button type="submit" disabled={resetPinForm.processing}>
                                {resetPinForm.processing ? 'Memproses...' : 'Reset PIN'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Confirm Dialog for Status Toggle */}
            <ConfirmDialog
                open={Boolean(statusConfirmUser)}
                onOpenChange={(open) => !open && setStatusConfirmUser(null)}
                title={statusConfirmUser?.is_active ? 'Nonaktifkan Pengguna?' : 'Aktifkan Pengguna?'}
                description={`Apakah Anda yakin ingin ${statusConfirmUser?.is_active ? 'menonaktifkan' : 'mengaktifkan'} akun ${statusConfirmUser?.name}?`}
                riskNote={statusConfirmUser?.is_active ? 'Pengguna yang dinonaktifkan tidak akan dapat masuk ke sistem atau melakukan proses cash opname.' : undefined}
                confirmText={statusConfirmUser?.is_active ? 'Ya, Nonaktifkan' : 'Ya, Aktifkan'}
                variant={statusConfirmUser?.is_active ? 'destructive' : 'default'}
                onConfirm={confirmToggleStatus}
            />
        </AppLayout>
    );
}
