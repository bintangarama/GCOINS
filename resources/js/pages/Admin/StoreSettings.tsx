import React, { useEffect, useState } from 'react';
import { useForm, router, usePage } from '@inertiajs/react';
import {
    Building2,
    Coins,
    Save,
    CheckCircle2,
    Layers,
    Plus,
    Power,
    Users,
} from 'lucide-react';
import { AppLayout } from '@/components/layout/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeader } from '@/components/shared/PageHeader';
import { NoticeBanner } from '@/components/shared/NoticeBanner';
import { MoneyInput } from '@/components/shared/MoneyInput';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { getOpnameTypeLabel } from '@/components/shared/StatusBadge';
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
import { Badge } from '@/components/ui/badge';
import { formatRupiah } from '@/lib/money';
import { PageProps } from '@/types/auth';

interface StoreOpnameConfig {
    id: string;
    opname_type: string;
    imprest_fund_cents: number;
    reconciliation_mode: string;
    has_voucher_integration: boolean;
    has_bank_reconciliation: boolean;
    is_active: boolean;
}

interface OpnameItemDefinition {
    id: string;
    opname_type: string;
    denomination_group?: string;
    denomination_value_cents?: number;
    label: string;
    sort_order: number;
    is_active: boolean;
}

interface StoreData {
    id: string;
    code: string;
    name: string;
    city?: string | null;
    address: string | null;
    is_active: boolean;
    users_count?: number;
    opname_configs?: StoreOpnameConfig[];
    item_definitions?: OpnameItemDefinition[];
}

interface StoreOption {
    id: string;
    code: string;
    name: string;
    city?: string | null;
    is_active: boolean;
    users_count?: number;
}

interface StoreSettingsProps {
    store: StoreData;
    allStores?: StoreOption[];
    kasKecilConfig?: StoreOpnameConfig | null;
    openOpnameTypes?: string[];
}

export default function StoreSettings({
    store,
    allStores = [],
    kasKecilConfig,
    openOpnameTypes = [],
}: StoreSettingsProps) {
    const { auth } = usePage<PageProps>().props;
    const isSystemAdmin = auth.user?.role === 'SYSTEM_ADMIN';

    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [toggleConfirmOpen, setToggleConfirmOpen] = useState(false);
    const [pendingDisableConfig, setPendingDisableConfig] = useState<StoreOpnameConfig | null>(null);
    const [togglingConfigId, setTogglingConfigId] = useState<string | null>(null);
    const [opnameConfigError, setOpnameConfigError] = useState<string | null>(null);

    const { data, setData, put, processing, errors, recentlySuccessful } = useForm({
        store_id: store.id,
        name: store.name || '',
        city: store.city || '',
        address: store.address || '',
        imprest_fund_cents: kasKecilConfig?.imprest_fund_cents || 0,
    });

    useEffect(() => {
        setData({
            store_id: store.id,
            name: store.name || '',
            city: store.city || '',
            address: store.address || '',
            imprest_fund_cents: kasKecilConfig?.imprest_fund_cents || 0,
        });
    }, [store.id, store.name, store.city, store.address, kasKecilConfig?.imprest_fund_cents]);

    const createForm = useForm({
        code: '',
        name: '',
        city: '',
        address: '',
        imprest_fund_cents: 500000000,
        create_initial_sm: false,
        sm_nik: '',
        sm_name: '',
        sm_phone_number: '',
        sm_pin: '123456',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        put('/admin/store-settings', {
            preserveScroll: true,
        });
    };

    const handleStoreChange = (newStoreId: string) => {
        router.visit(`/admin/store-settings?store_id=${newStoreId}`);
    };

    const handleOpenCreateDialog = () => {
        createForm.reset();
        createForm.clearErrors();
        setCreateDialogOpen(true);
    };

    const handleCreateStore = (e: React.FormEvent) => {
        e.preventDefault();
        createForm.post('/admin/stores', {
            onSuccess: () => {
                setCreateDialogOpen(false);
                createForm.reset();
            },
        });
    };

    const handleConfirmToggleStatus = () => {
        router.post(
            `/admin/stores/${store.id}/toggle-status`,
            {},
            {
                preserveScroll: true,
                onFinish: () => setToggleConfirmOpen(false),
            }
        );
    };

    const submitToggleOpnameConfig = (cfg: StoreOpnameConfig) => {
        setOpnameConfigError(null);
        setTogglingConfigId(cfg.id);
        router.post(
            `/admin/store-settings/opname-configs/${cfg.id}/toggle`,
            {},
            {
                preserveScroll: true,
                onError: (errs) => {
                    if (errs.opname_config) {
                        setOpnameConfigError(errs.opname_config);
                    }
                },
                onFinish: () => {
                    setTogglingConfigId(null);
                    setPendingDisableConfig(null);
                },
            }
        );
    };

    const handleToggleOpnameConfigClick = (cfg: StoreOpnameConfig) => {
        setOpnameConfigError(null);
        if (cfg.is_active) {
            setPendingDisableConfig(cfg);
        } else {
            submitToggleOpnameConfig(cfg);
        }
    };

    const activeStoresCount = allStores.filter((s) => s.is_active).length;
    const isLastActiveStore = store.is_active && activeStoresCount <= 1;

    return (
        <AppLayout title="Pengaturan Toko">
            <div className="max-w-5xl mx-auto flex flex-col gap-6">
                <PageHeader
                    title="Pengaturan Toko"
                    description="Identitas unit cabang, kota dokumen, dan plafon kas kecil"
                    badge={
                        <Badge
                            variant="outline"
                            className={
                                store.is_active
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                                    : 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950/60 dark:text-red-300 dark:border-red-800'
                            }
                        >
                            {store.is_active ? 'Toko Aktif' : 'Toko Nonaktif'}
                        </Badge>
                    }
                >
                    {isSystemAdmin && allStores.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2">
                            <Select value={store.id} onValueChange={handleStoreChange}>
                                <SelectTrigger id="store-select" className="w-60 h-9 text-xs font-medium">
                                    <SelectValue placeholder="Pilih Toko" />
                                </SelectTrigger>
                                <SelectContent>
                                    {allStores.map((s) => (
                                        <SelectItem key={s.id} value={s.id} className="text-xs">
                                            <span className="font-mono">{s.code}</span> — {s.name}
                                            {!s.is_active ? ' (Nonaktif)' : ''}
                                        </SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>

                            <Button type="button" onClick={handleOpenCreateDialog} size="sm" className="h-9 gap-1.5">
                                <Plus className="size-4" />
                                Tambah Toko
                            </Button>
                        </div>
                    )}
                </PageHeader>

                {!store.is_active && (
                    <NoticeBanner
                        tone="danger"
                        icon={Power}
                        title="Unit Toko Sedang Dinonaktifkan"
                    >
                        Seluruh staf pada toko ini tidak dapat masuk ke aplikasi hingga status toko diaktifkan kembali.
                    </NoticeBanner>
                )}

                <form onSubmit={handleSubmit} className="space-y-6">
                    {/* Store Profile Card */}
                    <Card>
                        <CardHeader className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                            <div>
                                <CardTitle className="text-lg flex items-center gap-2 text-foreground">
                                    <Building2 className="w-5 h-5 text-muted-foreground" />
                                    Informasi Identitas Toko
                                </CardTitle>
                                <CardDescription>
                                    Digunakan pada kop Berita Acara Cash Opname (BACO) dan Rekap Kas Kecil (KKCL).
                                </CardDescription>
                            </div>
                            {isSystemAdmin && (
                                <Button
                                    type="button"
                                    variant={store.is_active ? 'destructive' : 'outline'}
                                    size="sm"
                                    disabled={isLastActiveStore}
                                    onClick={() => setToggleConfirmOpen(true)}
                                    title={
                                        isLastActiveStore
                                            ? 'Tidak dapat menonaktifkan satu-satunya toko yang masih aktif'
                                            : undefined
                                    }
                                    className="h-9 gap-1.5 shrink-0"
                                >
                                    <Power className="size-3.5" />
                                    {store.is_active ? 'Nonaktifkan Toko' : 'Aktifkan Toko'}
                                </Button>
                            )}
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-6 gap-4">
                                <div className="space-y-1.5 sm:col-span-2">
                                    <Label className="text-xs font-medium text-foreground">Kode Toko</Label>
                                    <Input
                                        value={store.code}
                                        disabled
                                        className="bg-muted font-mono text-muted-foreground cursor-not-allowed font-medium"
                                    />
                                    <p className="text-[11px] text-muted-foreground">Kode unit toko permanen.</p>
                                </div>

                                <div className="space-y-1.5 sm:col-span-2">
                                    <Label htmlFor="name" className="text-xs font-medium text-foreground">
                                        Nama Toko <span className="text-destructive">*</span>
                                    </Label>
                                    <Input
                                        id="name"
                                        value={data.name}
                                        onChange={(e) => setData('name', e.target.value)}
                                        placeholder="Contoh: Gramedia Cirebon"
                                        required
                                    />
                                    {errors.name && (
                                        <p className="text-xs text-destructive">{errors.name}</p>
                                    )}
                                </div>

                                <div className="space-y-1.5 sm:col-span-2">
                                    <Label htmlFor="city" className="text-xs font-medium text-foreground">
                                        Kota
                                    </Label>
                                    <Input
                                        id="city"
                                        value={data.city}
                                        onChange={(e) => setData('city', e.target.value)}
                                        placeholder="Contoh: Karawang"
                                    />
                                    <p className="text-[11px] text-muted-foreground">
                                        Ditampilkan pada tanggal tanda tangan Rekap KKCL.
                                    </p>
                                    {errors.city && (
                                        <p className="text-xs text-destructive">{errors.city}</p>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="address" className="text-xs font-medium text-foreground">
                                    Alamat Lengkap Unit Toko
                                </Label>
                                <Input
                                    id="address"
                                    value={data.address}
                                    onChange={(e) => setData('address', e.target.value)}
                                    placeholder="Jl. Raya Cabang No. 10, Kota"
                                />
                                {errors.address && (
                                    <p className="text-xs text-destructive">{errors.address}</p>
                                )}
                            </div>

                            {typeof store.users_count === 'number' && (
                                <div className="pt-2 border-t border-border flex items-center gap-2 text-xs text-muted-foreground">
                                    <Users className="size-3.5" />
                                    <span>
                                        Pengguna terdaftar pada unit ini:{' '}
                                        <strong className="font-mono text-foreground">{store.users_count}</strong> akun
                                    </span>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Plafon Kas Kecil */}
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-lg flex items-center gap-2 text-foreground">
                                <Coins className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                                Plafon Kas Kecil
                            </CardTitle>
                            <CardDescription>
                                Nilai modal kas kecil tetap untuk acuan cash opname toko.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="max-w-md space-y-1.5">
                                <Label htmlFor="imprest_fund" className="text-xs font-medium text-foreground">
                                    Nominal Plafon Kas Kecil <span className="text-destructive">*</span>
                                </Label>
                                <MoneyInput
                                    id="imprest_fund"
                                    value={data.imprest_fund_cents}
                                    onChange={(cents) => setData('imprest_fund_cents', cents)}
                                    error={errors.imprest_fund_cents}
                                    className="font-medium"
                                />
                                <p className="text-xs text-muted-foreground">
                                    Acuan modal tetap kas kecil; perubahan langsung diterapkan pada sesi cash opname berikutnya.
                                </p>
                                {errors.imprest_fund_cents && (
                                    <p className="text-xs text-destructive">{errors.imprest_fund_cents}</p>
                                )}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Active Opname Configs Overview */}
                    {store.opname_configs && store.opname_configs.length > 0 && (
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base flex items-center gap-2 text-foreground">
                                    <Layers className="w-4 h-4 text-muted-foreground" />
                                    Tipe Opname Aktif
                                </CardTitle>
                                <CardDescription>
                                    Nonaktifkan tipe opname yang tidak digunakan di toko ini agar halaman penutupan harian lebih ringkas.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                {opnameConfigError && (
                                    <NoticeBanner tone="danger" title="Tidak Dapat Mengubah Status Tipe Opname">
                                        {opnameConfigError}
                                    </NoticeBanner>
                                )}

                                <div className="divide-y divide-border text-xs">
                                    {store.opname_configs.map((cfg) => {
                                        const isMandatory = cfg.opname_type === 'KAS_KECIL';
                                        const hasOpenSession = openOpnameTypes.includes(cfg.opname_type);
                                        const isBusy = togglingConfigId === cfg.id;

                                        return (
                                            <div key={cfg.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                                                <div className="space-y-0.5">
                                                    <span className="font-semibold text-foreground">
                                                        {getOpnameTypeLabel(cfg.opname_type)}
                                                    </span>
                                                    <div className="text-[11px] text-muted-foreground flex items-center gap-2">
                                                        {cfg.opname_type === 'KAS_KECIL' && (
                                                            <span className="font-mono num">
                                                                Plafon: {formatRupiah(cfg.imprest_fund_cents)}
                                                            </span>
                                                        )}
                                                        {hasOpenSession && (
                                                            <span className="text-amber-600 dark:text-amber-400 font-medium">
                                                                Sesi sedang berjalan
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    <Badge
                                                        variant="outline"
                                                        className={
                                                            cfg.is_active
                                                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                                                                : 'bg-muted text-muted-foreground'
                                                        }
                                                    >
                                                        {cfg.is_active ? 'Aktif' : 'Nonaktif'}
                                                    </Badge>

                                                    {isMandatory ? (
                                                        <span className="text-[11px] text-muted-foreground px-2">
                                                            Wajib Aktif
                                                        </span>
                                                    ) : (
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            size="sm"
                                                            disabled={isBusy || (cfg.is_active && hasOpenSession)}
                                                            title={
                                                                cfg.is_active && hasOpenSession
                                                                    ? 'Selesaikan sesi opname yang sedang berjalan sebelum menonaktifkan tipe ini'
                                                                    : undefined
                                                            }
                                                            onClick={() => handleToggleOpnameConfigClick(cfg)}
                                                            className="h-7 px-2.5 text-xs"
                                                        >
                                                            {isBusy
                                                                ? 'Memproses...'
                                                                : cfg.is_active
                                                                  ? 'Nonaktifkan'
                                                                  : 'Aktifkan'}
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {/* Bottom Actions */}
                    <div className="flex items-center justify-between pt-2">
                        {recentlySuccessful ? (
                            <p className="text-sm text-emerald-600 font-medium flex items-center gap-1.5">
                                <CheckCircle2 className="w-4 h-4" />
                                Pengaturan toko berhasil disimpan.
                            </p>
                        ) : (
                            <span />
                        )}

                        <Button
                            type="submit"
                            disabled={processing}
                            className="h-10 font-medium px-6"
                        >
                            <Save className="size-4 mr-2" />
                            {processing ? 'Menyimpan...' : 'Simpan Perubahan'}
                        </Button>
                    </div>
                </form>
            </div>

            {/* Modal: Tambah Toko Baru (SYSTEM_ADMIN) */}
            {isSystemAdmin && (
                <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
                    <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
                        <DialogHeader>
                            <DialogTitle className="text-lg font-bold">Tambah Toko Baru</DialogTitle>
                            <DialogDescription className="text-xs text-muted-foreground">
                                Konfigurasi 5 tipe opname dan daftar pecahan standar akan disiapkan otomatis untuk toko baru.
                            </DialogDescription>
                        </DialogHeader>
                        <form onSubmit={handleCreateStore} className="space-y-4 py-1">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="space-y-1.5">
                                    <Label htmlFor="new-store-code" className="text-xs font-medium">
                                        Kode Toko <span className="text-destructive">*</span>
                                    </Label>
                                    <Input
                                        id="new-store-code"
                                        value={createForm.data.code}
                                        onChange={(e) => createForm.setData('code', e.target.value.toUpperCase())}
                                        placeholder="10436"
                                        maxLength={10}
                                        className="font-mono"
                                        required
                                    />
                                    {createForm.errors.code && (
                                        <p className="text-xs text-destructive">{createForm.errors.code}</p>
                                    )}
                                </div>

                                <div className="space-y-1.5 sm:col-span-2">
                                    <Label htmlFor="new-store-name" className="text-xs font-medium">
                                        Nama Toko <span className="text-destructive">*</span>
                                    </Label>
                                    <Input
                                        id="new-store-name"
                                        value={createForm.data.name}
                                        onChange={(e) => createForm.setData('name', e.target.value)}
                                        placeholder="Contoh: Gramedia Cirebon"
                                        required
                                    />
                                    {createForm.errors.name && (
                                        <p className="text-xs text-destructive">{createForm.errors.name}</p>
                                    )}
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div className="space-y-1.5">
                                    <Label htmlFor="new-store-city" className="text-xs font-medium">
                                        Kota
                                    </Label>
                                    <Input
                                        id="new-store-city"
                                        value={createForm.data.city}
                                        onChange={(e) => createForm.setData('city', e.target.value)}
                                        placeholder="Contoh: Cirebon"
                                    />
                                    {createForm.errors.city && (
                                        <p className="text-xs text-destructive">{createForm.errors.city}</p>
                                    )}
                                </div>

                                <div className="space-y-1.5">
                                    <Label htmlFor="new-store-imprest" className="text-xs font-medium">
                                        Plafon Kas Kecil <span className="text-destructive">*</span>
                                    </Label>
                                    <MoneyInput
                                        id="new-store-imprest"
                                        value={createForm.data.imprest_fund_cents}
                                        onChange={(cents) => createForm.setData('imprest_fund_cents', cents)}
                                        error={createForm.errors.imprest_fund_cents}
                                    />
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="new-store-address" className="text-xs font-medium">
                                    Alamat Lengkap
                                </Label>
                                <Input
                                    id="new-store-address"
                                    value={createForm.data.address}
                                    onChange={(e) => createForm.setData('address', e.target.value)}
                                    placeholder="Alamat unit toko..."
                                />
                                {createForm.errors.address && (
                                    <p className="text-xs text-destructive">{createForm.errors.address}</p>
                                )}
                            </div>

                            <div className="pt-2 border-t border-border space-y-3">
                                <label
                                    htmlFor="create-initial-sm"
                                    className="flex items-center gap-2.5 cursor-pointer select-none"
                                >
                                    <Checkbox
                                        id="create-initial-sm"
                                        checked={createForm.data.create_initial_sm}
                                        onCheckedChange={(checked) =>
                                            createForm.setData('create_initial_sm', checked === true)
                                        }
                                    />
                                    <span className="text-xs font-medium text-foreground">
                                        Sekaligus buat akun Store Manager pertama
                                    </span>
                                </label>

                                {createForm.data.create_initial_sm && (
                                    <div className="p-3.5 rounded-lg bg-muted/40 border border-border space-y-3">
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div className="space-y-1.5">
                                                <Label htmlFor="sm-nik" className="text-xs font-medium">
                                                    NIK <span className="text-destructive">*</span>
                                                </Label>
                                                <Input
                                                    id="sm-nik"
                                                    value={createForm.data.sm_nik}
                                                    onChange={(e) =>
                                                        createForm.setData('sm_nik', e.target.value.toUpperCase())
                                                    }
                                                    placeholder="Contoh: 005123"
                                                    className="font-mono"
                                                    required
                                                />
                                                {createForm.errors.sm_nik && (
                                                    <p className="text-xs text-destructive">{createForm.errors.sm_nik}</p>
                                                )}
                                            </div>

                                            <div className="space-y-1.5">
                                                <Label htmlFor="sm-name" className="text-xs font-medium">
                                                    Nama Lengkap <span className="text-destructive">*</span>
                                                </Label>
                                                <Input
                                                    id="sm-name"
                                                    value={createForm.data.sm_name}
                                                    onChange={(e) => createForm.setData('sm_name', e.target.value)}
                                                    placeholder="Nama Store Manager..."
                                                    required
                                                />
                                                {createForm.errors.sm_name && (
                                                    <p className="text-xs text-destructive">{createForm.errors.sm_name}</p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                            <div className="space-y-1.5">
                                                <Label htmlFor="sm-phone" className="text-xs font-medium">
                                                    No. HP / WhatsApp
                                                </Label>
                                                <Input
                                                    id="sm-phone"
                                                    value={createForm.data.sm_phone_number}
                                                    onChange={(e) =>
                                                        createForm.setData('sm_phone_number', e.target.value)
                                                    }
                                                    placeholder="08xxxxxxxxxx"
                                                />
                                            </div>

                                            <div className="space-y-1.5">
                                                <Label htmlFor="sm-pin" className="text-xs font-medium">
                                                    PIN Awal
                                                </Label>
                                                <Input
                                                    id="sm-pin"
                                                    inputMode="numeric"
                                                    maxLength={6}
                                                    value={createForm.data.sm_pin}
                                                    onChange={(e) =>
                                                        createForm.setData(
                                                            'sm_pin',
                                                            e.target.value.replace(/\D/g, '')
                                                        )
                                                    }
                                                    placeholder="123456"
                                                    className="font-mono tracking-widest"
                                                />
                                                {createForm.errors.sm_pin && (
                                                    <p className="text-xs text-destructive">{createForm.errors.sm_pin}</p>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            <DialogFooter className="gap-2 pt-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => setCreateDialogOpen(false)}
                                >
                                    Batal
                                </Button>
                                <Button type="submit" disabled={createForm.processing}>
                                    {createForm.processing ? 'Menyimpan...' : 'Simpan Toko'}
                                </Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            )}

            {/* Confirm Dialog: Toggle Store Active Status */}
            <ConfirmDialog
                open={toggleConfirmOpen}
                onOpenChange={setToggleConfirmOpen}
                title={store.is_active ? 'Nonaktifkan Unit Toko?' : 'Aktifkan Unit Toko?'}
                description={
                    store.is_active
                        ? `Apakah Anda yakin ingin menonaktifkan toko ${store.name} (${store.code})?`
                        : `Apakah Anda yakin ingin mengaktifkan kembali toko ${store.name} (${store.code})?`
                }
                riskNote={
                    store.is_active
                        ? 'Seluruh sesi login aktif staf pada toko ini akan langsung dicabut dan mereka tidak dapat masuk hingga toko diaktifkan kembali.'
                        : undefined
                }
                confirmText={store.is_active ? 'Ya, Nonaktifkan' : 'Ya, Aktifkan'}
                variant={store.is_active ? 'destructive' : 'default'}
                onConfirm={handleConfirmToggleStatus}
            />

            {/* Confirm Dialog: Disable Opname Type */}
            <ConfirmDialog
                open={pendingDisableConfig !== null}
                onOpenChange={(open) => {
                    if (!open) setPendingDisableConfig(null);
                }}
                title="Nonaktifkan Tipe Opname?"
                description={
                    pendingDisableConfig
                        ? `Tipe opname ${getOpnameTypeLabel(pendingDisableConfig.opname_type)} tidak akan tampil di halaman penutupan harian toko ${store.name}.`
                        : ''
                }
                riskNote="Riwayat sesi yang sudah pernah disetujui tetap tersimpan dan tipe ini dapat diaktifkan kembali kapan saja."
                confirmText="Ya, Nonaktifkan"
                variant="destructive"
                onConfirm={() => {
                    if (pendingDisableConfig) {
                        submitToggleOpnameConfig(pendingDisableConfig);
                    }
                }}
            />
        </AppLayout>
    );
}
