<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('dokumentasis')) {
            Schema::table('dokumentasis', function (Blueprint $table) {
                if (! Schema::hasColumn('dokumentasis', 'file_path')) {
                    $table->string('file_path')->nullable()->after('file');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('dokumentasis') && Schema::hasColumn('dokumentasis', 'file_path')) {
            Schema::table('dokumentasis', function (Blueprint $table) {
                $table->dropColumn('file_path');
            });
        }
    }
};

