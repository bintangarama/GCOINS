<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" @class(['dark' => ($appearance ?? 'light') == 'dark'])>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
        <meta name="csrf-token" content="{{ csrf_token() }}">

        {{-- Set theme appearance & system bar theme-color (supports light, dark, and system) --}}
        <meta name="apple-mobile-web-app-capable" content="yes">
        <meta name="mobile-web-app-capable" content="yes">
        <meta name="apple-mobile-web-app-status-bar-style" content="default">
        <meta id="theme-color-meta" name="theme-color" content="#ffffff">
        <script>
            (function() {
                const appearance = localStorage.getItem('appearance') || '{{ $appearance ?? "system" }}';
                const isDark = appearance === 'dark' || (appearance === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

                if (isDark) {
                    document.documentElement.classList.add('dark');
                } else {
                    document.documentElement.classList.remove('dark');
                }

                const meta = document.getElementById('theme-color-meta');
                if (meta) {
                    meta.setAttribute('content', isDark ? '#13182b' : '#ffffff');
                }
            })();
        </script>

        {{-- Inline style to set the HTML background color based on our theme in app.css --}}
        <style>
            html {
                background-color: oklch(0.976 0.006 268);
            }

            html.dark {
                background-color: oklch(0.14 0.025 268);
            }
        </style>

        <link rel="icon" href="/favicon.ico?v=gcoins" sizes="any">
        <link rel="icon" href="/favicon.svg?v=gcoins" type="image/svg+xml">
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?v=gcoins">
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png?v=gcoins">
        <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=gcoins">
        <link rel="manifest" href="/site.webmanifest">

        @fonts

        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        <x-inertia::head>
            <title>{{ config('app.name', 'Laravel') }}</title>
        </x-inertia::head>
    </head>
    <body class="font-sans antialiased">
        <x-inertia::app />
    </body>
</html>
