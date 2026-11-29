<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('profil_pkbh', function (Blueprint $table) {
            $table->id();
            $table->string('nama_ketua')->nullable();
            $table->string('jabatan_ketua')->default('Ketua PKBH');
            $table->string('foto_ketua')->nullable();
            $table->text('sambutan')->nullable();
            $table->text('tentang')->nullable();
            $table->text('visi')->nullable();
            $table->text('misi')->nullable();
            $table->string('alamat')->nullable();
            $table->string('kontak')->nullable();
            $table->string('gambar_struktur')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('profil_pkbh');
    }
};

