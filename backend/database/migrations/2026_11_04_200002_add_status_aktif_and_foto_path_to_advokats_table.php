<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('advokats')) {
            Schema::table('advokats', function (Blueprint $table) {
                if (! Schema::hasColumn('advokats', 'foto_path')) {
                    $table->string('foto_path')->nullable()->after('foto');
                }
                if (! Schema::hasColumn('advokats', 'status_aktif')) {
                    $table->boolean('status_aktif')->default(true)->after('kontak');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('advokats')) {
            Schema::table('advokats', function (Blueprint $table) {
                if (Schema::hasColumn('advokats', 'foto_path')) {
                    $table->dropColumn('foto_path');
                }
                if (Schema::hasColumn('advokats', 'status_aktif')) {
                    $table->dropColumn('status_aktif');
                }
            });
        }
    }
};

