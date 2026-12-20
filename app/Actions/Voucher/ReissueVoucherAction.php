<?php

namespace App\Actions\Voucher;

use App\Actions\Notification\SendNotificationAction;
use App\Exceptions\InvalidVoucherStateException;
use App\Models\Attachment;
use App\Models\AuditLog;
use App\Models\BriSubLedger;
use App\Models\PettyCashVoucher;
use App\Models\Store;
use App\Models\StoreOpnameConfig;
use App\Models\User;
use App\Services\DocumentNumberGenerator;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use InvalidArgumentException;

class ReissueVoucherAction
{
    public function __construct(
        protected DocumentNumberGenerator $numberGenerator,
        protected SendNotificationAction $notificationAction
    ) {}

    /**
     * Reissue a REFUNDED petty cash voucher as a brand-new voucher with a new document number,
     * preserving original transaction data and cloning receipt/item attachments.
     */
    public function execute(
        PettyCashVoucher $sourceVoucher,
        User $actor,
        bool $asSubmitted = false,
        ?string $ipAddress = null
    ): PettyCashVoucher {
        if (! Auth::check()) {
            Auth::setUser($actor);
        }

        if ($actor->role === 'SYSTEM_ADMIN' || $actor->store_id !== $sourceVoucher->store_id) {
            throw new AuthorizationException('Anda tidak memiliki izin untuk mengajukan ulang bon pada toko ini.');
        }

        $isManagerOrSac = in_array($actor->role, ['SAC', 'SM'], true);
        $isOriginalRequester = $sourceVoucher->requester_id === $actor->id
            && in_array($actor->role, [...User::REQUESTER_ROLES, 'SS', 'SAC'], true);

        if (! $isManagerOrSac && ! $isOriginalRequester) {
            throw new AuthorizationException('Hanya pemohon asli, SAC, atau SM yang dapat mengajukan ulang bon ini.');
        }

        if ($sourceVoucher->status !== PettyCashVoucher::STATUS_REFUNDED) {
            throw new InvalidVoucherStateException(
                "Hanya bon dengan status Dana Dikembalikan yang dapat diajukan ulang (status saat ini: {$sourceVoucher->status})."
            );
        }

        $store = Store::findOrFail($sourceVoucher->store_id);

        $opnameConfig = StoreOpnameConfig::where('store_id', $store->id)
            ->where('opname_type', 'KAS_KECIL')
            ->first();

        if ($opnameConfig && $sourceVoucher->amount_cents > $opnameConfig->imprest_fund_cents) {
            throw new InvalidArgumentException('Nominal bon melebihi batas dana kas kecil yang berlaku saat ini.');
        }

        return DB::transaction(function () use ($sourceVoucher, $actor, $store, $asSubmitted, $ipAddress) {
            $existingReissue = $sourceVoucher->activeReissue()->first();
            if ($existingReissue !== null) {
                throw new InvalidVoucherStateException(
                    "Bon {$sourceVoucher->voucher_number} sudah pernah diajukan ulang dengan nomor {$existingReissue->voucher_number}."
                );
            }

            $sourceRequester = $sourceVoucher->requester;
            $requesterId = ($sourceRequester && $sourceRequester->is_active && $sourceRequester->store_id === $store->id)
                ? $sourceRequester->id
                : $actor->id;

            $clearsSubLedgerId = null;
            if ($sourceVoucher->clears_sub_ledger_id) {
                $isStillPendingFee = BriSubLedger::where('id', $sourceVoucher->clears_sub_ledger_id)
                    ->whereNull('cleared_by_voucher_id')
                    ->where('bank_admin_fee_cents', '>', 0)
                    ->exists();

                if ($isStillPendingFee) {
                    $clearsSubLedgerId = $sourceVoucher->clears_sub_ledger_id;
                }
            }

            $rawReceiptUrl = $sourceVoucher->getRawOriginal('receipt_image_url');
            $rawItemUrl = $sourceVoucher->getRawOriginal('item_photo_url');

            // Rule 15: Only allow direct SUBMITTED when receipt evidence is present
            $shouldSubmit = $asSubmitted && ! empty($rawReceiptUrl);
            $newStatus = $shouldSubmit ? PettyCashVoucher::STATUS_SUBMITTED : PettyCashVoucher::STATUS_DRAFT;
            $voucherNumber = $this->numberGenerator->generateVoucherNumber($store);

            $newVoucher = PettyCashVoucher::create([
                'store_id' => $store->id,
                'clears_sub_ledger_id' => $clearsSubLedgerId,
                'reissued_from_voucher_id' => $sourceVoucher->id,
                'voucher_number' => $voucherNumber,
                'requester_id' => $requesterId,
                'amount_cents' => $sourceVoucher->amount_cents,
                'receipt_date' => $sourceVoucher->receipt_date?->toDateString() ?? now()->toDateString(),
                'purpose' => $sourceVoucher->purpose,
                'category' => $sourceVoucher->category,
                'status' => $newStatus,
                'receipt_image_url' => null,
                'item_photo_url' => null,
            ]);

            $clonedReceiptUrl = $this->cloneVoucherAttachment(
                $rawReceiptUrl,
                $sourceVoucher,
                $newVoucher,
                'RECEIPT_PHOTO',
                $actor
            );

            $clonedItemUrl = $this->cloneVoucherAttachment(
                $rawItemUrl,
                $sourceVoucher,
                $newVoucher,
                'ITEM_PHOTO',
                $actor
            );

            if ($clonedReceiptUrl !== null || $clonedItemUrl !== null) {
                $newVoucher->update([
                    'receipt_image_url' => $clonedReceiptUrl,
                    'item_photo_url' => $clonedItemUrl,
                ]);
            }

            AuditLog::create([
                'store_id' => $store->id,
                'entity_name' => 'PettyCashVoucher',
                'entity_id' => $newVoucher->id,
                'action' => 'REISSUE_VOUCHER',
                'performed_by_id' => $actor->id,
                'old_values' => null,
                'new_values' => [
                    'voucher_number' => $newVoucher->voucher_number,
                    'reissued_from_voucher_id' => $sourceVoucher->id,
                    'reissued_from_voucher_number' => $sourceVoucher->voucher_number,
                    'requester_id' => $newVoucher->requester_id,
                    'amount_cents' => $newVoucher->amount_cents,
                    'receipt_date' => $newVoucher->receipt_date?->toDateString(),
                    'purpose' => $newVoucher->purpose,
                    'category' => $newVoucher->category,
                    'status' => $newVoucher->status,
                ],
                'ip_address' => $ipAddress,
            ]);

            AuditLog::create([
                'store_id' => $store->id,
                'entity_name' => 'PettyCashVoucher',
                'entity_id' => $sourceVoucher->id,
                'action' => 'REISSUED_TO_NEW_VOUCHER',
                'performed_by_id' => $actor->id,
                'old_values' => [
                    'status' => $sourceVoucher->status,
                ],
                'new_values' => [
                    'reissued_to_voucher_id' => $newVoucher->id,
                    'reissued_to_voucher_number' => $newVoucher->voucher_number,
                ],
                'ip_address' => $ipAddress,
            ]);

            if ($shouldSubmit) {
                $formattedAmount = 'Rp '.number_format($newVoucher->amount_cents / 100, 0, ',', '.');
                $this->notificationAction->toStoreRoles(
                    $store->id,
                    ['SS', 'SAC'],
                    'VOUCHER_SUBMITTED',
                    'Pengajuan Ulang Bon Kas Kecil',
                    "Bon {$newVoucher->voucher_number} (pengajuan ulang dari {$sourceVoucher->voucher_number}) sebesar {$formattedAmount} diajukan oleh {$actor->name}.",
                    'VOUCHER',
                    $newVoucher->id,
                    $actor->id
                );
            }

            return $newVoucher;
        });
    }

    /**
     * Clone a voucher attachment file on public disk (if present) and create an Attachment record.
     */
    protected function cloneVoucherAttachment(
        ?string $sourceRawUrl,
        PettyCashVoucher $sourceVoucher,
        PettyCashVoucher $newVoucher,
        string $category,
        User $actor
    ): ?string {
        if (empty($sourceRawUrl)) {
            return null;
        }

        $sourceAttachment = Attachment::where('entity_type', 'VOUCHER')
            ->where('entity_id', $sourceVoucher->id)
            ->where('category', $category)
            ->latest('id')
            ->first();

        $pathOnly = parse_url($sourceRawUrl, PHP_URL_PATH) ?: $sourceRawUrl;
        $relativePath = null;

        if (str_starts_with($pathOnly, '/storage/')) {
            $relativePath = ltrim(substr($pathOnly, strlen('/storage/')), '/');
        }

        $newUrl = $sourceRawUrl;
        $fileName = $sourceAttachment?->file_name ?? basename($pathOnly);
        $fileSize = (int) ($sourceAttachment?->file_size_bytes ?? 0);
        $mimeType = $sourceAttachment?->mime_type ?? 'application/octet-stream';

        if ($relativePath !== null && $relativePath !== '' && Storage::disk('public')->exists($relativePath)) {
            $newVoucher->loadMissing('store:id,code');
            $storeCode = $newVoucher->store?->code ?? 'STORE';
            $extension = pathinfo($relativePath, PATHINFO_EXTENSION);
            $newRelativePath = "uploads/vouchers/{$storeCode}/".now()->format('Y/m').'/'.Str::lower((string) Str::ulid()).($extension ? ".{$extension}" : '');

            if (Storage::disk('public')->copy($relativePath, $newRelativePath)) {
                $newUrl = Storage::url($newRelativePath);
                $fileSize = (int) Storage::disk('public')->size($newRelativePath);
                $mimeType = Storage::disk('public')->mimeType($newRelativePath) ?: $mimeType;
            }
        }

        Attachment::create([
            'store_id' => $newVoucher->store_id,
            'entity_type' => 'VOUCHER',
            'entity_id' => $newVoucher->id,
            'category' => $category,
            'file_name' => $fileName,
            'file_path' => $newUrl,
            'file_size_bytes' => $fileSize,
            'mime_type' => $mimeType,
            'uploaded_by_id' => $actor->id,
            'created_at' => now(),
        ]);

        return $newUrl;
    }
}
