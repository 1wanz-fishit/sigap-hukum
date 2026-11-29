<?php

namespace App\Support;

use App\Models\AuditLog;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Request;

class Audit
{
    /**
     * Catat aktivitas ke tabel audit_logs.
     */
    public static function catat(
        string $aksi,
        ?string $deskripsi = null,
        ?int $userId = null,
        ?string $peran = null,
        ?string $ip = null
    ): ?AuditLog {
        try {
            $user = Auth::user();
            $resolvedUserId = $userId ?? $user?->id;
            $resolvedPeran = $peran ?? $user?->role;
            $resolvedIp = $ip ?? Request::ip();

            return AuditLog::create([
                'user_id' => $resolvedUserId,
                'peran' => $resolvedPeran,
                'aksi' => $aksi,
                'deskripsi' => $deskripsi,
                'ip_address' => $resolvedIp,
            ]);
        } catch (\Throwable $e) {
            report($e);
            return null;
        }
    }
}

