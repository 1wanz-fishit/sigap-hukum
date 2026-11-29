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
            if (! Schema::hasColumn('pengajuans', 'catatan_admin')) {
                $table->text('catatan_admin')->nullable()->after('status');
            }
            if (! Schema::hasColumn('pengajuans', 'advokat_pendamping')) {
                $table->string('advokat_pendamping')->nullable()->after('catatan_admin');
            }
        });

        if (DB::getDriverName() !== 'sqlite') {
            DB::statement("ALTER TABLE pengajuans MODIFY status ENUM('diajukan', 'perlu_dilengkapi', 'diverifikasi', 'terverifikasi', 'dianalisis', 'ditangani', 'penanganan', 'selesai', 'dibatalkan', 'ditolak') NOT NULL DEFAULT 'diajukan'");
        }
    }

    public function down(): void
    {
        Schema::table('pengajuans', function (Blueprint $table) {
            if (Schema::hasColumn('pengajuans', 'catatan_admin')) {
                $table->dropColumn('catatan_admin');
            }
            if (Schema::hasColumn('pengajuans', 'advokat_pendamping')) {
                $table->dropColumn('advokat_pendamping');
            }
        });
    }
};

