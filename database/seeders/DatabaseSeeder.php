<?php

namespace Database\Seeders;

use App\Models\Advokat;
use App\Models\Analisis;
use App\Models\Evaluasi;
use App\Models\Pengajuan;
use App\Models\Penugasan;
use App\Models\StatusLog;
use App\Models\StrukturAnggota;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        $password = Hash::make('password');

        // ---------- Akun Resmi Pengelola PKBH ----------
        User::firstOrCreate(
            ['email' => 'superadmin@sigaphukum.test'],
            ['nama' => 'Super Admin', 'password' => $password, 'role' => 'super_admin']
        );
        User::firstOrCreate(
            ['email' => 'pengurus@sigaphukum.test'],
            ['nama' => 'Admin Pengurus', 'password' => $password, 'role' => 'admin_pengurus']
        );
        // ---------- 2 Akun Resmi Admin Relawan PKBH ----------
        User::firstOrCreate(
            ['email' => 'relawan1@sigaphukum.test'],
            ['nama' => 'Admin Relawan 1', 'password' => $password, 'role' => 'admin_relawan']
        );
        User::firstOrCreate(
            ['email' => 'relawan2@sigaphukum.test'],
            ['nama' => 'Admin Relawan 2', 'password' => $password, 'role' => 'admin_relawan']
        );
        User::firstOrCreate(
            ['email' => 'relawan@sigaphukum.test'],
            ['nama' => 'Admin Relawan', 'password' => $password, 'role' => 'admin_relawan']
        );

        // ---------- Struktur Kepengurusan Resmi PKBH ----------
        $struktur = [
            ['nama' => 'Prof. Dr. H. Aan Jaelani, M.Ag.', 'jabatan' => 'Pembina', 'kelompok' => 'Dewan Pembina', 'urutan' => 1],
            ['nama' => 'Dr. Ayus Ahmad Yusuf, M.Si.', 'jabatan' => 'Pengarah', 'kelompok' => 'Dewan Pengarah', 'urutan' => 2],
            ['nama' => 'Prof. Dr. H. Jamali, M.Ag.', 'jabatan' => 'Pengarah', 'kelompok' => 'Dewan Pengarah', 'urutan' => 3],
            ['nama' => 'Prof. Dr. Hajam, M.Ag.', 'jabatan' => 'Pengarah', 'kelompok' => 'Dewan Pengarah', 'urutan' => 4],
            ['nama' => 'Dr. H. Didi Sukardi, MH', 'jabatan' => 'Penanggung Jawab', 'kelompok' => 'Penanggung Jawab', 'urutan' => 5],
            ['nama' => 'Dr. H. Edy Setyawan, Lc., MA', 'jabatan' => 'Penanggung Jawab', 'kelompok' => 'Penanggung Jawab', 'urutan' => 6],
            ['nama' => 'H. Ahmad Khoirudin, Lc., M.H., C.Md.', 'jabatan' => 'Ketua', 'kelompok' => 'Pimpinan Harian', 'urutan' => 7],
            ['nama' => 'Ahmad Dzuizzin, MH', 'jabatan' => 'Wakil Ketua', 'kelompok' => 'Pimpinan Harian', 'urutan' => 8],
            ['nama' => 'Ahmad Ibrizul Izzi, MH', 'jabatan' => 'Sekretaris', 'kelompok' => 'Sekretariat', 'urutan' => 9],
            ['nama' => 'Mohamad Riski Ramadhan, SH', 'jabatan' => 'Wakil Sekretaris', 'kelompok' => 'Sekretariat', 'urutan' => 10],
            ['nama' => 'Novi Fitriani, MH', 'jabatan' => 'Bendahara', 'kelompok' => 'Keuangan', 'urutan' => 11],
        ];

        foreach ($struktur as $item) {
            StrukturAnggota::firstOrCreate(
                ['nama' => $item['nama']],
                $item
            );
        }
    }
}