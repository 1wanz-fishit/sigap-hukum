<?php

namespace App\Support;

use App\Models\Pengajuan;
use App\Models\User;
use App\Notifications\PengajuanNotification;

class Notifikasi
{
    public static function kePelapor(Pengajuan $pengajuan, string $judul, string $pesan): void
    {
        try {
            $pelapor = $pengajuan->user ?? User::find($pengajuan->user_id);
            if (! $pelapor || $pelapor->akun_offline) {
                return;
            }
            $pelapor->notify(new PengajuanNotification($judul, $pesan, $pengajuan));
        } catch (\Throwable $e) {
            report($e);
        }
    }

    public static function keAdmin(Pengajuan $pengajuan, string $judul, string $pesan): void
    {
        try {
            $admins = User::whereIn('role', ['admin_pengurus', 'admin_relawan'])->get();
            foreach ($admins as $admin) {
                $admin->notify(new PengajuanNotification($judul, $pesan, $pengajuan));
            }
        } catch (\Throwable $e) {
            report($e);
        }
    }
}

