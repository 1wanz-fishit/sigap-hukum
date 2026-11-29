<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('form_pengaturan', function (Blueprint $table) {
            $table->id();
            $table->string('judul')->default('Formulir Permohonan Bantuan Hukum');
            $table->text('catatan')->nullable();
            $table->timestamps();
        });

        // Masukkan data awal hanya jika tabel masih kosong
        if (DB::table('form_pengaturan')->count() === 0) {
            DB::table('form_pengaturan')->insert([
                'judul' => 'Formulir Permohonan Bantuan Hukum',
                'catatan' => 'Siapkan KTP, SKTM, dan dokumen pendukung terkait perkara sebelum mengisi formulir.',
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('form_pengaturan');
    }
};

