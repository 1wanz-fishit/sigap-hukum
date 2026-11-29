<?php

namespace Tests\Feature;

use App\Models\Advokat;
use App\Models\AuditLog;
use App\Models\Dokumentasi;
use App\Models\Pengajuan;
use App\Models\Penugasan;
use App\Models\User;
use App\Support\Audit;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class FiturLengkapTest extends TestCase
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
            'email' => 'superadmin@sigap.test',
            'password' => bcrypt('password'),
            'role' => 'super_admin',
        ]);

        $this->adminPengurus = User::create([
            'nama' => 'Admin Pengurus',
            'email' => 'pengurus@sigap.test',
            'password' => bcrypt('password'),
            'role' => 'admin_pengurus',
        ]);

        $this->adminRelawan = User::create([
            'nama' => 'Admin Relawan',
            'email' => 'relawan@sigap.test',
            'password' => bcrypt('password'),
            'role' => 'admin_relawan',
        ]);

        $this->pelapor = User::create([
            'nama' => 'Budi Pelapor',
            'email' => 'budi@sigap.test',
            'password' => bcrypt('password'),
            'role' => 'pelapor',
            'tipe_pelapor' => 'masyarakat',
        ]);
    }

    // ==========================================
    // 1. DASHBOARD STATISTIK ADMIN TESTS
    // ==========================================

    public function test_unauthenticated_cannot_access_dashboard_stats(): void
    {
        $response = $this->getJson('/api/v1/admin/dashboard-stats');
        $response->assertStatus(401);
    }

    public function test_pelapor_forbidden_from_dashboard_stats(): void
    {
        $response = $this->actingAs($this->pelapor)
            ->getJson('/api/v1/admin/dashboard-stats');
        $response->assertStatus(403);
    }

    public function test_admin_and_superadmin_can_access_dashboard_stats(): void
    {
        // Siapkan beberapa data pengajuan
        Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-2026-0001',
            'jenis_layanan' => 'bantuan_hukum',
            'jenis_bantuan' => 'litigasi',
            'kategori' => 'Perdata',
            'kronologi' => 'Kronologi kasus 1',
            'status' => 'diajukan',
        ]);

        Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-2026-0002',
            'jenis_layanan' => 'konsultasi',
            'jenis_bantuan' => 'non_litigasi',
            'kategori' => 'Pidana',
            'kronologi' => 'Kronologi kasus 2',
            'status' => 'diverifikasi',
        ]);

        Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-2026-0003',
            'jenis_layanan' => 'pengaduan',
            'kategori' => 'Perdata',
            'kronologi' => 'Kronologi kasus 3',
            'status' => 'selesai',
        ]);

        Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-2026-0004',
            'jenis_layanan' => 'konsultasi',
            'kategori' => 'Perdata',
            'kronologi' => 'Kronologi kasus 4',
            'status' => 'ditolak',
        ]);

        $response = $this->actingAs($this->adminPengurus)
            ->getJson('/api/v1/admin/dashboard-stats');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'total_pengajuan',
                'perlu_verifikasi',
                'sedang_diproses',
                'selesai',
                'ditolak',
                'statistik_jenis_bantuan' => ['litigasi', 'non_litigasi'],
                'statistik_kategori',
                'pengajuan_perlu_verifikasi',
            ]);

        $data = $response->json();
        $this->assertEquals(4, $data['total_pengajuan']);
        $this->assertEquals(1, $data['perlu_verifikasi']);
        $this->assertEquals(1, $data['sedang_diproses']);
        $this->assertEquals(1, $data['selesai']);
        $this->assertEquals(1, $data['ditolak']);
        $this->assertEquals(1, $data['statistik_jenis_bantuan']['litigasi']);
        $this->assertEquals(1, $data['statistik_jenis_bantuan']['non_litigasi']);
        $this->assertEquals(3, $data['statistik_kategori']['Perdata']);
        $this->assertEquals(1, $data['statistik_kategori']['Pidana']);
        $this->assertCount(1, $data['pengajuan_perlu_verifikasi']);
    }

    // ==========================================
    // 2. DOKUMENTASI PERKARA TESTS
    // ==========================================

    public function test_get_dokumentasi_and_filter(): void
    {
        $pengajuan = Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-2026-DOC1',
            'jenis_layanan' => 'konsultasi',
            'kategori' => 'Perdata',
            'kronologi' => 'Kronologi kasus doc',
            'status' => 'diajukan',
        ]);

        Dokumentasi::create([
            'pengajuan_id' => $pengajuan->id,
            'judul' => 'Foto Bukti Lapangan',
            'jenis' => 'foto',
            'file' => 'dokumentasi/foto1.jpg',
            'file_path' => 'dokumentasi/foto1.jpg',
            'diunggah_oleh' => $this->adminPengurus->id,
        ]);

        Dokumentasi::create([
            'pengajuan_id' => null,
            'judul' => 'Brosur Layanan Publik',
            'jenis' => 'berkas',
            'file' => 'dokumentasi/brosur.pdf',
            'file_path' => 'dokumentasi/brosur.pdf',
            'diunggah_oleh' => $this->adminPengurus->id,
        ]);

        // 1. Get all
        $resAll = $this->getJson('/api/v1/dokumentasi');
        $resAll->assertStatus(200);
        $this->assertCount(2, $resAll->json('data'));

        // 2. Filter pengajuan_id
        $resPengajuan = $this->getJson('/api/v1/dokumentasi?pengajuan_id=' . $pengajuan->id);
        $resPengajuan->assertStatus(200);
        $this->assertCount(1, $resPengajuan->json('data'));
        $this->assertEquals('Foto Bukti Lapangan', $resPengajuan->json('data.0.judul'));

        // 3. Filter publik
        $resPublik = $this->getJson('/api/v1/dokumentasi?publik=1');
        $resPublik->assertStatus(200);
        $this->assertCount(1, $resPublik->json('data'));
        $this->assertEquals('Brosur Layanan Publik', $resPublik->json('data.0.judul'));
    }

    public function test_admin_can_upload_and_delete_dokumentasi(): void
    {
        Storage::fake('public');

        $fileFoto = UploadedFile::fake()->create('bukti.jpg', 200, 'image/jpeg');

        // Upload foto
        $resUpload = $this->actingAs($this->adminPengurus)
            ->postJson('/api/v1/admin/dokumentasi', [
                'judul' => 'Dokumentasi Sidang',
                'jenis' => 'foto',
                'file' => $fileFoto,
            ]);

        $resUpload->assertStatus(201)
            ->assertJsonStructure([
                'id',
                'judul',
                'jenis',
                'file_path',
                'file_url',
            ]);

        $dokId = $resUpload->json('id');
        $storedPath = $resUpload->json('file_path');
        $fileUrl = $resUpload->json('file_url');

        $this->assertStringContainsString('storage/' . $storedPath, $fileUrl);
        Storage::disk('public')->assertExists($storedPath);

        // Hapus dokumentasi
        $resDelete = $this->actingAs($this->adminPengurus)
            ->deleteJson("/api/v1/admin/dokumentasi/{$dokId}");

        $resDelete->assertStatus(200)
            ->assertJson(['message' => 'Berkas dokumentasi berhasil dihapus.']);

        $this->assertDatabaseMissing('dokumentasis', ['id' => $dokId]);
        Storage::disk('public')->assertMissing($storedPath);
    }

    // ==========================================
    // 3. KELOLA ADVOKAT TESTS
    // ==========================================

    public function test_get_advokat_returns_active_only_by_default(): void
    {
        Advokat::create([
            'nama' => 'Advokat Aktif',
            'spesialisasi' => 'Hukum Pidana',
            'kontak' => '0812345678',
            'status_aktif' => true,
        ]);

        Advokat::create([
            'nama' => 'Advokat Nonaktif',
            'spesialisasi' => 'Hukum Bisnis',
            'kontak' => '0898765432',
            'status_aktif' => false,
        ]);

        $response = $this->getJson('/api/v1/advokat');
        $response->assertStatus(200);
        $this->assertCount(1, $response->json());
        $this->assertEquals('Advokat Aktif', $response->json('0.nama'));

        // Query dengan ?semua=1
        $resSemua = $this->getJson('/api/v1/advokat?semua=1');
        $this->assertCount(2, $resSemua->json());
    }

    public function test_admin_crud_advokat(): void
    {
        Storage::fake('public');

        $foto = UploadedFile::fake()->create('profil.png', 200, 'image/png');

        // 1. Create
        $resCreate = $this->actingAs($this->adminPengurus)
            ->postJson('/api/v1/admin/advokat', [
                'nama' => 'Adv. Siti Nurhaliza, S.H.',
                'spesialisasi' => 'Hukum Keluarga Islam',
                'bio' => 'Berpengalaman 10 tahun menangani kasus perdata agama.',
                'kontak' => '082111222333',
                'foto' => $foto,
            ]);

        $resCreate->assertStatus(201)
            ->assertJsonPath('nama', 'Adv. Siti Nurhaliza, S.H.')
            ->assertJsonPath('status_aktif', true);

        $advokatId = $resCreate->json('id');
        $storedFoto = $resCreate->json('foto_path');
        $fotoUrl = $resCreate->json('foto_url');
        $this->assertStringContainsString('storage/' . $storedFoto, $fotoUrl);
        Storage::disk('public')->assertExists($storedFoto);

        // 2. Update
        $resUpdate = $this->actingAs($this->adminPengurus)
            ->putJson("/api/v1/admin/advokat/{$advokatId}", [
                'nama' => 'Adv. Dr. Siti Nurhaliza, S.H., M.H.',
                'spesialisasi' => 'Hukum Keluarga & Perlindungan Anak',
            ]);

        $resUpdate->assertStatus(200)
            ->assertJsonPath('nama', 'Adv. Dr. Siti Nurhaliza, S.H., M.H.');

        // 3. Delete advokat tanpa perkara
        $resDelete = $this->actingAs($this->adminPengurus)
            ->deleteJson("/api/v1/admin/advokat/{$advokatId}");

        $resDelete->assertStatus(200);
        $this->assertDatabaseMissing('advokats', ['id' => $advokatId]);
        Storage::disk('public')->assertMissing($storedFoto);
    }

    public function test_admin_deactivates_advokat_with_case_history(): void
    {
        $advokat = Advokat::create([
            'nama' => 'Adv. Senior',
            'spesialisasi' => 'Pidana Korupsi',
            'kontak' => '08111222',
            'status_aktif' => true,
        ]);

        $pengajuan = Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-2026-CASE1',
            'jenis_layanan' => 'bantuan_hukum',
            'kategori' => 'Pidana',
            'kronologi' => 'Kronologi kasus advokat',
            'status' => 'ditangani',
        ]);

        Penugasan::create([
            'pengajuan_id' => $pengajuan->id,
            'advokat_id' => $advokat->id,
            'tanggal_mulai' => now()->toDateString(),
            'ditugaskan_oleh' => $this->adminPengurus->id,
        ]);

        // Coba delete advokat yang punya penugasan
        $resDelete = $this->actingAs($this->adminPengurus)
            ->deleteJson("/api/v1/admin/advokat/{$advokat->id}");

        $resDelete->assertStatus(200);

        // Tetap ada di database, tetapi status_aktif menjadi false
        $this->assertDatabaseHas('advokats', [
            'id' => $advokat->id,
            'status_aktif' => false,
        ]);
    }

    // ==========================================
    // 4. AUDIT LOG AKTIVITAS TESTS
    // ==========================================

    public function test_automatic_audit_log_on_status_change(): void
    {
        $pengajuan = Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-2026-LOG01',
            'jenis_layanan' => 'konsultasi',
            'kategori' => 'Perdata',
            'kronologi' => 'Kronologi untuk audit log test',
            'status' => 'diajukan',
        ]);

        // Verifikasi pengajuan oleh admin
        $this->actingAs($this->adminPengurus)
            ->postJson("/api/admin/pengajuan/{$pengajuan->id}/verifikasi", [
                'keterangan' => 'Dokumen lengkap dan valid.',
            ]);

        // Periksa apakah audit log otomatis tercatat
        $this->assertDatabaseHas('audit_logs', [
            'user_id' => $this->adminPengurus->id,
            'aksi' => 'verifikasi',
        ]);
    }

    public function test_superadmin_can_view_logs_with_pagination_and_filter(): void
    {
        Audit::catat('login', 'User berhasil login', $this->adminPengurus->id, 'admin_pengurus');
        Audit::catat('ubah_status', 'Status perkara diubah', $this->adminPengurus->id, 'admin_pengurus');
        Audit::catat('unggah_dokumentasi', 'Dokumen diunggah', $this->adminRelawan->id, 'admin_relawan');

        // Superadmin mengakses logs
        $response = $this->actingAs($this->superAdmin)
            ->getJson('/api/v1/superadmin/logs?aksi=ubah_status');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'data' => [
                    '*' => [
                        'id',
                        'aksi',
                        'deskripsi',
                        'user_id',
                        'peran',
                        'user',
                    ],
                ],
                'current_page',
                'total',
            ]);

        $this->assertEquals(1, $response->json('total'));
        $this->assertEquals('ubah_status', $response->json('data.0.aksi'));
    }

    public function test_non_superadmin_cannot_access_audit_logs(): void
    {
        $this->actingAs($this->adminPengurus)
            ->getJson('/api/v1/superadmin/logs')
            ->assertStatus(403);

        $this->actingAs($this->pelapor)
            ->getJson('/api/v1/superadmin/logs')
            ->assertStatus(403);
    }

    // ==========================================
    // 5. CORS & JSON RESPONSE FORMAT TESTS
    // ==========================================

    public function test_api_routes_support_cors_for_expo(): void
    {
        $response = $this->withHeaders([
            'Origin' => 'http://localhost:8081',
            'Access-Control-Request-Method' => 'GET',
        ])->options('/api/v1/advokat');

        $response->assertHeader('Access-Control-Allow-Origin', '*');
    }

    public function test_validation_error_returns_json_even_without_accept_header(): void
    {
        // Request biasa tanpa header Accept: application/json
        $response = $this->post('/api/login', [
            'email' => 'invalid-user@test.com',
        ]);

        $response->assertStatus(422)
            ->assertHeader('Content-Type', 'application/json');

        $this->assertArrayHasKey('errors', $response->json());
    }

    public function test_unauthenticated_api_request_returns_json_401(): void
    {
        // Request tanpa auth dan tanpa header Accept
        $response = $this->get('/api/me');

        $response->assertStatus(401)
            ->assertHeader('Content-Type', 'application/json');

        $this->assertEquals('Unauthenticated.', $response->json('message'));
    }
}
