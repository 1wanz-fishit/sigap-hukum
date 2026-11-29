<?php

namespace Tests\Feature;

use App\Models\Advokat;
use App\Models\Analisis;
use App\Models\Evaluasi;
use App\Models\Pengajuan;
use App\Models\Penugasan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class LaporanTest extends TestCase
{
    use RefreshDatabase;

    protected User $superAdmin;
    protected User $adminPengurus;
    protected User $adminRelawan;
    protected User $pelapor;

    protected function setUp(): void
    {
        parent::setUp();

        $this->superAdmin = User::create([
            'nama' => 'Super Admin',
            'email' => 'superadmin@test.com',
            'password' => bcrypt('password'),
            'role' => 'super_admin',
        ]);

        $this->adminPengurus = User::create([
            'nama' => 'Admin Pengurus',
            'email' => 'pengurus@test.com',
            'password' => bcrypt('password'),
            'role' => 'admin_pengurus',
        ]);

        $this->adminRelawan = User::create([
            'nama' => 'Admin Relawan',
            'email' => 'relawan@test.com',
            'password' => bcrypt('password'),
            'role' => 'admin_relawan',
        ]);

        $this->pelapor = User::create([
            'nama' => 'Ahmad Pelapor',
            'email' => 'ahmad@test.com',
            'password' => bcrypt('password'),
            'role' => 'pelapor',
            'tipe_pelapor' => 'civitas',
        ]);
    }

    public function test_access_control_laporan_endpoints(): void
    {
        // Unauthenticated -> 401
        $this->getJson('/api/laporan/ringkasan')->assertUnauthorized();
        $this->get('/api/laporan/pengajuan.csv')->assertUnauthorized();

        // Pelapor -> 403
        $this->actingAs($this->pelapor)->getJson('/api/laporan/ringkasan')->assertForbidden();
        $this->actingAs($this->pelapor)->get('/api/laporan/pengajuan.csv')->assertForbidden();

        // Admin relawan -> 403
        $this->actingAs($this->adminRelawan)->getJson('/api/laporan/ringkasan')->assertForbidden();
        $this->actingAs($this->adminRelawan)->get('/api/laporan/pengajuan.csv')->assertForbidden();

        // Admin pengurus -> 200
        $this->actingAs($this->adminPengurus)->getJson('/api/laporan/ringkasan')->assertOk();
        $this->actingAs($this->adminPengurus)->get('/api/laporan/pengajuan.csv')->assertOk();

        // Super admin -> 200
        $this->actingAs($this->superAdmin)->getJson('/api/laporan/ringkasan')->assertOk();
        $this->actingAs($this->superAdmin)->get('/api/laporan/pengajuan.csv')->assertOk();
    }

    public function test_laporan_ringkasan_validation_and_calculation(): void
    {
        // 422 bila sampai < dari
        $this->actingAs($this->superAdmin)
            ->getJson('/api/laporan/ringkasan?dari=2026-11-10&sampai=2026-11-01')
            ->assertStatus(422)
            ->assertJsonValidationErrors(['sampai']);

        // Siapkan data pengajuan uji
        $advokat = Advokat::create([
            'nama' => 'Budi Santoso, S.H.',
            'spesialisasi' => 'Pidana',
        ]);

        // 1. Selesai (2 hari)
        $p1 = Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-2026-0001',
            'jenis_layanan' => 'bantuan_hukum',
            'kategori' => 'Pidana',
            'kronologi' => 'Kronologi kasus pidana',
            'status' => 'selesai',
        ]);
        $p1->created_at = now()->subDays(5);
        $p1->saveQuietly();

        $eval = Evaluasi::create([
            'pengajuan_id' => $p1->id,
            'hasil_evaluasi' => 'Selesai',
            'dibuat_oleh' => $this->adminPengurus->id,
        ]);
        $eval->created_at = now()->subDays(3);
        $eval->saveQuietly();
        Analisis::create([
            'pengajuan_id' => $p1->id,
            'ringkasan_kasus' => 'Ringkasan',
            'rekomendasi' => 'Rekomendasi',
            'bentuk_bantuan' => 'litigasi',
            'dibuat_oleh' => $this->adminPengurus->id,
        ]);
        Penugasan::create([
            'pengajuan_id' => $p1->id,
            'advokat_id' => $advokat->id,
            'tanggal_mulai' => now()->subDays(4)->toDateString(),
        ]);

        // 2. Ditolak
        Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-2026-0002',
            'jenis_layanan' => 'konsultasi',
            'kategori' => 'Perdata',
            'kronologi' => 'Kronologi kasus perdata',
            'status' => 'ditolak',
            'created_at' => now()->subDays(2),
        ]);

        // 3. Dibatalkan
        Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-2026-0003',
            'jenis_layanan' => 'pengaduan',
            'kategori' => 'Perdata',
            'kronologi' => 'Kasus perdata lain',
            'status' => 'dibatalkan',
            'created_at' => now()->subDay(),
        ]);

        // 4. Berjalan (status diajukan)
        Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-2026-0004',
            'jenis_layanan' => 'bantuan_hukum',
            'kategori' => 'Ketenagakerjaan',
            'kronologi' => 'Kasus ketenagakerjaan',
            'status' => 'diajukan',
            'created_at' => now(),
        ]);

        $res = $this->actingAs($this->adminPengurus)->getJson('/api/laporan/ringkasan');
        $res->assertOk()
            ->assertJsonStructure([
                'periode' => ['dari', 'sampai'],
                'total',
                'selesai',
                'ditolak',
                'dibatalkan',
                'berjalan',
                'rata_rata_hari_selesai',
                'per_kategori',
                'per_bentuk_bantuan' => ['litigasi', 'non_litigasi'],
                'per_advokat',
            ]);

        $data = $res->json();
        $this->assertEquals(4, $data['total']);
        $this->assertEquals(1, $data['selesai']);
        $this->assertEquals(1, $data['ditolak']);
        $this->assertEquals(1, $data['dibatalkan']);
        $this->assertEquals(1, $data['berjalan']);
        $this->assertEquals(2.0, $data['rata_rata_hari_selesai']);
        $this->assertEquals(2, $data['per_kategori']['Perdata']);
        $this->assertEquals(1, $data['per_kategori']['Pidana']);
        $this->assertEquals(1, $data['per_bentuk_bantuan']['litigasi']);
        $this->assertEquals(0, $data['per_bentuk_bantuan']['non_litigasi']);
        $this->assertCount(1, $data['per_advokat']);
        $this->assertEquals($advokat->id, $data['per_advokat'][0]['advokat_id']);
        $this->assertEquals(1, $data['per_advokat'][0]['jumlah']);
    }

    public function test_laporan_csv_streaming_download(): void
    {
        // Buat data dengan karakter CSV injection pada no_tiket atau nama
        Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => '=cmd|calc!A0',
            'jenis_layanan' => 'konsultasi',
            'kategori' => '+KategoriFormula',
            'kronologi' => 'Keterangan kronologi rahasia',
            'status' => 'diajukan',
            'sumber' => 'online',
        ]);

        $res = $this->actingAs($this->superAdmin)->get('/api/laporan/pengajuan.csv');

        $res->assertOk();
        $res->assertHeader('Content-Type', 'text/csv; charset=UTF-8');
        $this->assertStringContainsString('laporan-pengajuan-', $res->headers->get('Content-Disposition'));

        $content = $res->streamedContent();

        // Cek UTF-8 BOM
        $this->assertStringStartsWith("\xEF\xBB\xBF", $content);

        // Cek header kolom
        $this->assertStringContainsString('No Tiket', $content);
        $this->assertStringContainsString('Tanggal Pengajuan', $content);
        $this->assertStringContainsString('Nama Pelapor', $content);
        $this->assertStringContainsString('Bentuk Bantuan', $content);
        $this->assertStringContainsString('Lama Penyelesaian (hari)', $content);

        // Cek pencegahan CSV injection (diawali kutip tunggal)
        $this->assertStringContainsString("'=cmd|calc!A0", $content);
        $this->assertStringContainsString("'+KategoriFormula", $content);

        // Pastikan kronologi TIDAK disertakan
        $this->assertStringNotContainsString('Keterangan kronologi rahasia', $content);
    }
}

