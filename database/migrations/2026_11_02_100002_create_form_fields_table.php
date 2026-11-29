<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('form_fields', function (Blueprint $table) {
            $table->id();
            $table->string('kunci')->unique();
            $table->string('label');
            $table->string('tipe'); // teks | teks_panjang | angka | email | telepon | pilihan | tanggal | berkas
            $table->string('petunjuk')->nullable();
            $table->json('pilihan')->nullable();
            $table->boolean('wajib')->default(false);
            $table->boolean('banyak')->default(false); // khusus berkas: boleh beberapa file, maks 5
            $table->boolean('aktif')->default(true);
            $table->boolean('inti')->default(false);
            $table->unsignedInteger('urutan');
            $table->timestamps();
        });

        // Masukkan data awal hanya jika tabel masih kosong
        if (DB::table('form_fields')->count() === 0) {
            $now = now();
            DB::table('form_fields')->insert([
                [
                    'kunci' => 'email',
                    'label' => 'Email',
                    'tipe' => 'email',
                    'petunjuk' => null,
                    'pilihan' => null,
                    'wajib' => true,
                    'banyak' => false,
                    'aktif' => true,
                    'inti' => false,
                    'urutan' => 1,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'kunci' => 'nama_lengkap',
                    'label' => 'Nama lengkap',
                    'tipe' => 'teks',
                    'petunjuk' => null,
                    'pilihan' => null,
                    'wajib' => true,
                    'banyak' => false,
                    'aktif' => true,
                    'inti' => false,
                    'urutan' => 2,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'kunci' => 'umur',
                    'label' => 'Umur',
                    'tipe' => 'angka',
                    'petunjuk' => null,
                    'pilihan' => null,
                    'wajib' => true,
                    'banyak' => false,
                    'aktif' => true,
                    'inti' => false,
                    'urutan' => 3,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'kunci' => 'jenis_kelamin',
                    'label' => 'Jenis kelamin',
                    'tipe' => 'pilihan',
                    'petunjuk' => null,
                    'pilihan' => json_encode(['Laki-laki', 'Perempuan']),
                    'wajib' => true,
                    'banyak' => false,
                    'aktif' => true,
                    'inti' => false,
                    'urutan' => 4,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'kunci' => 'pekerjaan',
                    'label' => 'Pekerjaan / status',
                    'tipe' => 'teks',
                    'petunjuk' => 'Contoh: Mahasiswa, Karyawan swasta',
                    'pilihan' => null,
                    'wajib' => true,
                    'banyak' => false,
                    'aktif' => true,
                    'inti' => false,
                    'urutan' => 5,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'kunci' => 'alamat',
                    'label' => 'Alamat',
                    'tipe' => 'teks_panjang',
                    'petunjuk' => null,
                    'pilihan' => null,
                    'wajib' => true,
                    'banyak' => false,
                    'aktif' => true,
                    'inti' => false,
                    'urutan' => 6,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'kunci' => 'no_telepon',
                    'label' => 'No. telepon',
                    'tipe' => 'telepon',
                    'petunjuk' => null,
                    'pilihan' => null,
                    'wajib' => true,
                    'banyak' => false,
                    'aktif' => true,
                    'inti' => false,
                    'urutan' => 7,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'kunci' => 'kategori',
                    'label' => 'Kasus',
                    'tipe' => 'pilihan',
                    'petunjuk' => null,
                    'pilihan' => json_encode(['Perdata', 'Pidana', 'Ketenagakerjaan', 'Keluarga', 'Pertanahan', 'Hak Cipta', 'Lainnya']),
                    'wajib' => true,
                    'banyak' => false,
                    'aktif' => true,
                    'inti' => true,
                    'urutan' => 8,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'kunci' => 'kronologi',
                    'label' => 'Kronologi singkat',
                    'tipe' => 'teks_panjang',
                    'petunjuk' => null,
                    'pilihan' => null,
                    'wajib' => true,
                    'banyak' => false,
                    'aktif' => true,
                    'inti' => true,
                    'urutan' => 9,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'kunci' => 'saran_diminta',
                    'label' => 'Saran yang diminta',
                    'tipe' => 'teks_panjang',
                    'petunjuk' => null,
                    'pilihan' => null,
                    'wajib' => false,
                    'banyak' => false,
                    'aktif' => true,
                    'inti' => false,
                    'urutan' => 10,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'kunci' => 'bantuan_hukum',
                    'label' => 'Bantuan hukum yang dibutuhkan',
                    'tipe' => 'pilihan',
                    'petunjuk' => null,
                    'pilihan' => json_encode(['Konsultasi', 'Membutuhkan pendampingan hukum']),
                    'wajib' => true,
                    'banyak' => false,
                    'aktif' => true,
                    'inti' => false,
                    'urutan' => 11,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'kunci' => 'ktp',
                    'label' => 'Upload KTP',
                    'tipe' => 'berkas',
                    'petunjuk' => null,
                    'pilihan' => null,
                    'wajib' => true,
                    'banyak' => false,
                    'aktif' => true,
                    'inti' => false,
                    'urutan' => 12,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'kunci' => 'sktm',
                    'label' => 'Upload SKTM',
                    'tipe' => 'berkas',
                    'petunjuk' => 'Surat Keterangan Tidak Mampu',
                    'pilihan' => null,
                    'wajib' => false,
                    'banyak' => false,
                    'aktif' => true,
                    'inti' => false,
                    'urutan' => 13,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
                [
                    'kunci' => 'dokumen_pendukung',
                    'label' => 'Dokumen pendukung',
                    'tipe' => 'berkas',
                    'petunjuk' => 'Dokumen terkait perkara, maksimal 5 berkas',
                    'pilihan' => null,
                    'wajib' => false,
                    'banyak' => true,
                    'aktif' => true,
                    'inti' => false,
                    'urutan' => 14,
                    'created_at' => $now,
                    'updated_at' => $now,
                ],
            ]);
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('form_fields');
    }
};

