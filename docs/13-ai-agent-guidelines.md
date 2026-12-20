# 13 — AI Agent Guidelines

> Rules and conventions for AI agents working on the G-COINS codebase. Read this before every task.

## 1. Mandatory Pre-Task Checklist

Before writing any code, the AI agent MUST:

1. **Read the relevant `/docs` file** for the module being worked on
2. **Check `DESIGN.md`** before any UI, component, or CSS change
3. **Check `05-business-rules.md`** — all 14 business rules are non-negotiable
4. **Check `07-database-design.md`** — ensure schema consistency
5. **Check existing Action classes** — avoid duplicating logic
6. **Run `php artisan test`** after every meaningful change

## 2. Code Conventions

### PHP / Laravel

| Convention | Rule |
|---|---|
| **PHP Version** | 8.4+ features allowed (typed properties, enums, match, constructor property promotion) |
| **Style** | PSR-12, enforced via Laravel Pint (`./vendor/bin/pint --dirty --format agent`) |
| **Models** | Eloquent models in `app/Models/`. Use `$casts`, `$fillable`, relationships. |
| **Controllers** | Thin controllers — delegate business logic to Action classes |
| **Actions** | One class = one business operation. Located in `app/Actions/{Domain}/` |
| **Form Requests** | All validation in dedicated `FormRequest` classes in `app/Http/Requests/` |
| **Policies** | Authorization in `app/Policies/`. Register in `AuthServiceProvider`. |
| **Money** | **ALWAYS INTEGER CENTS**. Never use float/double for money. Column suffix: `_cents` |
| **Naming** | snake_case for DB columns, camelCase for PHP variables, PascalCase for classes |
| **Enums** | Use PHP backed enums for status, role, category values |
| **Tests** | Pest PHP. Feature tests for business flows, Unit tests for calculations. |

### TypeScript / React

| Convention | Rule |
|---|---|
| **Components** | Functional components only. PascalCase filenames. |
| **Pages** | In `resources/js/pages/`. Match Inertia route structure. |
| **Types** | Strict TypeScript. Define types in `resources/js/types/`. |
| **shadcn/ui** | Use shadcn components for ALL UI elements. Do not create custom components that replicate shadcn functionality. |
| **Styling** | Tailwind CSS only. No inline styles. No custom CSS except for print layout. |
| **Money Display** | Use `formatMoney(cents)` helper from `resources/js/lib/money.ts` |
| **Forms** | Use Inertia's `useForm` hook. Mirror Laravel validation with Zod on client. |
| **State** | Minimal client state. Prefer server-side data via Inertia props. |

### Database

| Convention | Rule |
|---|---|
| **Migrations** | One migration per table or per change. Descriptive names. |
| **Column naming** | snake_case. Money columns end with `_cents`. |
| **Primary keys** | CUID v2 string (VARCHAR 32). Use `Str::cuid2()`. |
| **Timestamps** | Always include `created_at`, `updated_at`. UTC storage. |
| **Soft delete** | Only where specified (voucher drafts). Use `SoftDeletes` trait. |
| **Foreign keys** | Always define FK constraints. `PRAGMA foreign_keys = ON`. |
| **Indexes** | Add indexes on columns used in WHERE, JOIN, ORDER BY. |

## 3. Critical Do's and Don'ts

### ✅ DO

- **DO** use Action classes for all business logic (not controllers)
- **DO** wrap financial state changes in database transactions
- **DO** create audit log entries for every financial status change
- **DO** check permissions via Policies before every action
- **DO** validate anti self-approval and tiered dual control at the Action layer (not just UI)
- **DO** validate zero-deficit guard at both creation AND approval time
- **DO** calculate variance via the Outstanding Variance + Resolution Ledger formula
- **DO** use `store_id` scope on every query (via Global Scope)
- **DO** write tests for new business rules immediately
- **DO** use Inertia's `router.visit()` or `useForm` for navigation/forms
- **DO** compress images client-side before upload (WebP $\le$ 250KB)
- **DO** use proper HTTP methods (GET for reads, POST for actions, PUT for updates)
- **DO** format money consistently: `Rp 5.000.000` (no decimals for display) and ALWAYS use `<MoneyInput>` for Rupiah form fields (never raw `<Input type="number">` for `_cents` fields)
- **DO** format displayed dates in Indonesian (`29 Okt 2026`, never raw ISO timestamps or English month abbreviations)
- **DO** use `ResponsiveFilterBar` on multi-filter list pages (`< md` 1-row search + Bottom Sheet, `>= md` inline card with `w-full` selects)
- **DO** set `modal={false}` on topbar `<DropdownMenu>` components and preserve `overflow-x: clip` + `scrollbar-gutter: stable` on `html`
- **DO** synchronize Dashboard metrics directly with domain services (`BriBalanceService`, live $K_{\text{bon}}$ including pending HO reimbursement, open opname sessions)
- **DO** restrict `pendingBankFee` and `clears_sub_ledger_id` strictly to `SAC`
- **DO** use role tier constants for requester checks (`User::REQUESTER_ROLES` / `$user->isRequesterRole()` in PHP, `REQUESTER_ROLES` / `isRequesterRole()` in TypeScript)
- **DO** follow `/DESIGN.md`: self-host all fonts via `laravel-vite-plugin/fonts` (`General Sans`, `DM Sans`, `JetBrains Mono`) with the global `@theme` weight ceiling at `600`, use `<NoticeBanner />` (`bg-card` + inner `w-[3px]` accent bar) for operational banners, and borderless soft-tint dot pills for `StatusBadge` / `<Badge variant="destructive">`
- **DO** keep `avoidCollisions = true` default on Radix `<SelectContent>` (`side="top"` in `Pagination`) and use `aria-current="page"` + `pointer-events-none` (never `disabled`) for active `Pagination` buttons
- **DO** drop SQLite partial unique indexes (`DROP INDEX IF EXISTS uq_active_opname_session`) **before** `Schema::table()` operations that rebuild a table (e.g., adding foreign keys) and recreate them with their `WHERE` clause **after** `Schema::table()` (in both `up()` and `down()`)
- **DO** write `YYMM-XX` `voucher_number` cells to PhpSpreadsheet (`VoucherRecapExport`, `BacoExport`) using `setCellValueExplicit(..., DataType::TYPE_STRING)` so Excel never coerces them into dates
- **DO** enforce 4-stage BACO Strict SoD (`cash_holder_id !== verified_by_ss_id`), keep SM emergency escape-hatch rejection (`reject-sm`) available on `SUBMITTED`/`CONFIRMED_PIC`/`VERIFIED_SS`, render Opname status badges via `getOpnameStatusKey()`, and include `?type={opname_type}` on `/opname/active` links
- **DO** auto-provision every new store via `StoreOpnameProvisioner::provision()`, use `stores.city` + dynamic store/SM metadata in KKCL exports/views, apply explicit `where('store_id', $storeId)` in `SYSTEM_ADMIN` single-store queries, enforce bidirectional Global ↔ Store category code uniqueness (using `sort_order`), route user updates through `UpdateUserAction` (PIC anti-deadlock + active `store_id` notification scoping), honor `StoreOpnameConfig.is_active` across opname flows, and store all new uploads under `uploads/{module}/{storeCode}/YYYY/MM`

### ❌ DON'T

- **DON'T** use float/double for money. EVER.
- **DON'T** bypass RBAC or SoD checks — SAC cannot manage $\ge$ SS roles or reset SS/SM PINs
- **DON'T** check hardcoded `'SOA'` role string alone when checking requester capabilities or rendering staff requester views — use `REQUESTER_ROLES` (SOA, ME, CS, BM)
- **DON'T** modify APPROVED opname sessions — they are immutable
- **DON'T** bypass the Outstanding Variance & Resolution Ledger model
- **DON'T** create REST API endpoints — use Inertia controllers only
- **DON'T** put business logic in controllers — use Actions
- **DON'T** hardcode store-specific values — use `store_opname_configs`
- **DON'T** hardcode item definitions — use `opname_item_definitions` table
- **DON'T** skip audit logging for financial operations
- **DON'T** create custom UI components when shadcn has an equivalent
- **DON'T** use `any` type in TypeScript — define proper types
- **DON'T** write raw SQL — use Eloquent builder
- **DON'T** pair a top-left mobile hamburger drawer with `MobileBottomNav` — mobile uses `MobileBottomNav` + Bottom Sheet `"Menu"` only
- **DON'T** use `overflow-x: hidden` on root wrappers (breaks `position: sticky`) — use `overflow-x: clip`
- **DON'T** add redundant parenthetical hints on labels (`(6 Digit)`, `(Role)`, `(RBAC)`, `(Default: 123456)`) or decorative AI-slop footers/badges
- **DON'T** build pastel-on-pastel alert boxes, decorative gradients, `blur-3xl` glow orbs, static card/button/input shadows, or preachy permanent info banners without a contextual trigger
- **DON'T** add a `border-b` divider or decorative `h1` icon on `PageHeader`, add a redundant `Home` icon on `Breadcrumbs`, or apply `font-mono` to Indonesian sentences (reserve `font-mono` for document codes and money figures)
- **DON'T** overwrite the shared `SUBMITTED` entry in `STATUS_META` (`StatusBadge.tsx`) for Opname-specific labels — use `getOpnameStatusKey()` (`OPNAME_SUBMITTED`) so Voucher `SUBMITTED` badges stay unaffected
- **DON'T** let a designated Cash Holder / PIC (`cash_holder_id`) approve or reject Stage 3 (`CONFIRMED_PIC`) of their own opname session, and **DON'T** mutate legacy `/KKCL/` voucher numbers when generating new `YYMM-XX` vouchers
- **DON'T** hardcode `"Gramedia World Karawang"`, `"GAM435"`, `"Karawang"`, or fixed manager names in any UI or export, **DON'T** expose store-operational CTAs (`Ajukan Bon Baru`, `Catat Mutasi`, `Buka Sesi Aktif`) to `SYSTEM_ADMIN`, and **DON'T** pass multiple space-separated test files in one `vendor/bin/pest` call on Windows (pass a single file/directory or run `php artisan test --compact`)

## 4. Multi-Tenancy Reminder

Every model with `store_id` MUST:

1. Use the `HasStoreScope` trait (which adds the Global Scope)
2. Include `store_id` in `$fillable`
3. Set `store_id` automatically from auth context in Action classes
4. Have `store_id` in relevant indexes

**Exception**: `stores` table itself, `audit_logs` (SYSTEM_ADMIN may have global logs)

## 5. Money Handling Cheat Sheet

```php
// INPUT: User enters "50000" (Rupiah)
$cents = 50000 * 100; // → 5000000 cents

// STORAGE: Always integer cents in DB
$voucher->amount_cents = 5000000;

// CALCULATION: All math on cents
$total = $k_fisik_cents + $k_bon_cents + $k_bri_cents;
$variance = $total - $target_cents;

// OUTPUT: Display formatted Rupiah
formatRupiah(5000000); // → "Rp 50.000"
```

```typescript
// TypeScript equivalent
const formatMoney = (cents: number): string => {
  const rupiah = Math.floor(cents / 100);
  return `Rp ${rupiah.toLocaleString('id-ID')}`;
};
```

## 6. File Organization Quick Reference

```
app/Actions/{Domain}/{ActionName}Action.php  ← Business logic
app/Http/Controllers/{Name}Controller.php    ← Thin, delegates to Actions
app/Http/Requests/{Domain}/{Name}Request.php ← Validation rules
app/Models/{ModelName}.php                   ← Eloquent model
app/Policies/{ModelName}Policy.php           ← Authorization
app/Scopes/StoreScope.php                    ← Multi-tenancy
app/Exports/{Name}Export.php                 ← Excel exports

DESIGN.md                                    ← Visual design system (Genesis × G-COINS)
resources/fonts/                             ← Self-hosted display fonts (General Sans WOFF2)
resources/js/pages/{Domain}/{PageName}.tsx   ← Inertia pages
resources/js/components/ui/                  ← shadcn components
resources/js/components/domain/{domain}/     ← Domain-specific components
resources/js/components/shared/              ← Shared components (DataTable, NoticeBanner, PageHeader, Pagination, StatusBadge)
resources/js/lib/money.ts                    ← Money formatting
resources/js/types/                          ← TypeScript types

tests/Unit/{CalculationName}Test.php         ← Calculation tests
tests/Feature/{Domain}/{ActionName}Test.php  ← Business flow tests
```

## 7. Commit Message Format

```
feat(voucher): add batch settlement action
fix(opname): correct carry-forward V_prev query
test(bri): add zero-deficit guard test cases
refactor(auth): extract PIN validation to action
docs: update database design for notifications table
```

Format: `{type}({scope}): {description}`

Types: `feat`, `fix`, `test`, `refactor`, `docs`, `chore`, `style`
