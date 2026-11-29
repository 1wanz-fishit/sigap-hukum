<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pengajuans', function (Blueprint $table) {
            $table->text('catatan_revisi')->nullable()->after('status');
            $table->json('kolom_revisi')->nullable()->after('catatan_revisi');
            $table->text('alasan_tolak')->nullable()->after('kolom_revisi');
        });

        if (DB::getDriverName() !== 'sqlite') {
            DB::statement("ALTER TABLE pengajuans MODIFY status ENUM('diajukan', 'perlu_dilengkapi', 'diverifikasi', 'dianalisis', 'ditangani', 'selesai', 'dibatalkan', 'ditolak') NOT NULL DEFAULT 'diajukan'");
        }
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'sqlite') {
            DB::statement("ALTER TABLE pengajuans MODIFY status ENUM('diajukan', 'diverifikasi', 'dianalisis', 'ditangani', 'selesai', 'dibatalkan') NOT NULL DEFAULT 'diajukan'");
        }

        Schema::table('pengajuans', function (Blueprint $table) {
            $table->dropColumn(['catatan_revisi', 'kolom_revisi', 'alasan_tolak']);
        });
    }
};

