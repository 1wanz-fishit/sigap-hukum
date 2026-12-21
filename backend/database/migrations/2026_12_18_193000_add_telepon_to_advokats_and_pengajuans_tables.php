<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('advokats', function (Blueprint $table) {
            if (! Schema::hasColumn('advokats', 'telepon')) {
                $table->string('telepon', 30)->nullable()->after('kontak');
            }
            if (! Schema::hasColumn('advokats', 'email')) {
                $table->string('email')->nullable()->after('telepon');
            }
        });

        Schema::table('pengajuans', function (Blueprint $table) {
            if (! Schema::hasColumn('pengajuans', 'advokat_id')) {
                $table->foreignId('advokat_id')
                    ->nullable()
                    ->after('advokat_pendamping')
                    ->constrained('advokats')
                    ->nullOnDelete();
            }
            if (! Schema::hasColumn('pengajuans', 'advokat_telepon')) {
                $table->string('advokat_telepon', 30)->nullable()->after('advokat_id');
            }
        });

        // Isi kolom telepon / email dari kontak lama jika belum terisi
        if (Schema::hasTable('advokats')) {
            $advokats = DB::table('advokats')->select(['id', 'kontak', 'telepon', 'email'])->get();
            foreach ($advokats as $row) {
                $kontak = trim((string) ($row->kontak ?? ''));
                if ($kontak === '') {
                    continue;
                }
                $updates = [];
                if (str_contains($kontak, '@')) {
                    if (empty($row->email)) {
                        $updates['email'] = $kontak;
                    }
                } elseif (empty($row->telepon) && preg_match('/^[0-9+\-\s]{7,20}$/', $kontak)) {
                    $updates['telepon'] = $kontak;
                }
                if (! empty($updates)) {
                    DB::table('advokats')->where('id', $row->id)->update($updates);
                }
            }
        }
    }

    public function down(): void
    {
        Schema::table('pengajuans', function (Blueprint $table) {
            if (Schema::hasColumn('pengajuans', 'advokat_id')) {
                $table->dropConstrainedForeignId('advokat_id');
            }
            if (Schema::hasColumn('pengajuans', 'advokat_telepon')) {
                $table->dropColumn('advokat_telepon');
            }
        });

        Schema::table('advokats', function (Blueprint $table) {
            if (Schema::hasColumn('advokats', 'telepon')) {
                $table->dropColumn('telepon');
            }
            if (Schema::hasColumn('advokats', 'email')) {
                $table->dropColumn('email');
            }
        });
    }
};
