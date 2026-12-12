import React, { FormEventHandler } from 'react';
import { Head, useForm } from '@inertiajs/react';
import { Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { login } from '@/routes';
import { useFlashToast } from '@/hooks/use-flash-toast';

export default function Login() {
    useFlashToast();
    const { data, setData, post, processing, errors, reset } = useForm({
        nik: '',
        pin: '',
        remember: false,
    });

    const submit: FormEventHandler = (e) => {
        e.preventDefault();
        post(login.url(), {
            onFinish: () => reset('pin'),
        });
    };

    return (
        <div className="min-h-screen flex flex-col justify-center items-center bg-background p-4 sm:p-6 lg:p-8">
            <Head title="Masuk - G-COINS" />

            <div className="w-full max-w-md flex flex-col gap-6">
                {/* Brand Header — Opsi C Corporate Indigo */}
                <div className="text-center flex flex-col items-center gap-2">
                    <div className="inline-flex items-center justify-center size-14 rounded-2xl bg-sidebar text-sidebar-foreground border border-sidebar-border shadow-lg mb-1">
                        <span className="font-bold text-2xl tracking-tighter text-sidebar-primary-foreground bg-sidebar-primary size-10 rounded-xl flex items-center justify-center">
                            GC
                        </span>
                    </div>
                    <h1 className="text-2xl font-bold tracking-tight text-foreground">G-COINS</h1>
                    <p className="text-xs text-muted-foreground uppercase tracking-wider font-semibold">
                        Sistem Kas & Opname Toko
                    </p>
                </div>

                {/* Login Card */}
                <Card className="border-border shadow-md">
                    <CardHeader className="pb-4">
                        <CardTitle className="text-xl font-bold text-foreground">Masuk</CardTitle>
                        <CardDescription className="text-xs text-muted-foreground">
                            Masukkan NIK dan PIN terdaftar
                        </CardDescription>
                    </CardHeader>
                    <form onSubmit={submit}>
                        <CardContent className="flex flex-col gap-4 pt-0">
                            {/* NIK Field */}
                            <div className="flex flex-col gap-1.5">
                                <Label htmlFor="nik" className="text-xs font-semibold text-foreground">
                                    NIK
                                </Label>
                                <Input
                                    id="nik"
                                    type="text"
                                    name="nik"
                                    value={data.nik}
                                    onChange={(e) => setData('nik', e.target.value.toUpperCase())}
                                    placeholder="Masukkan NIK"
                                    autoFocus
                                    required
                                    aria-invalid={Boolean(errors.nik) || undefined}
                                    className="h-11 sm:h-10 text-base sm:text-sm font-mono tracking-wide"
                                />
                                <InputError message={errors.nik} />
                            </div>

                            {/* PIN Field */}
                            <div className="flex flex-col gap-1.5">
                                <Label htmlFor="pin" className="text-xs font-semibold text-foreground">
                                    PIN Keamanan
                                </Label>
                                <PasswordInput
                                    id="pin"
                                    name="pin"
                                    value={data.pin}
                                    onChange={(e) => setData('pin', e.target.value)}
                                    placeholder="••••••"
                                    inputMode="numeric"
                                    maxLength={6}
                                    required
                                    aria-invalid={Boolean(errors.pin) || undefined}
                                    className="h-11 sm:h-10 text-base sm:text-sm font-mono tracking-widest"
                                />
                                <InputError message={errors.pin} />
                            </div>

                            {/* Remember Checkbox */}
                            <label
                                htmlFor="remember"
                                className="flex items-center gap-2.5 py-1.5 cursor-pointer select-none"
                            >
                                <Checkbox
                                    id="remember"
                                    checked={data.remember}
                                    onCheckedChange={(checked) => setData('remember', checked === true)}
                                />
                                <span className="text-xs text-muted-foreground">
                                    Tetap masuk di perangkat ini
                                </span>
                            </label>
                        </CardContent>

                        <CardFooter className="pt-2">
                            <Button type="submit" disabled={processing} className="w-full h-11 sm:h-10 font-semibold gap-2">
                                {processing && <Loader2 className="size-4 animate-spin" />}
                                {processing ? 'Memproses...' : 'Masuk'}
                            </Button>
                        </CardFooter>
                    </form>
                </Card>
            </div>
        </div>
    );
}
