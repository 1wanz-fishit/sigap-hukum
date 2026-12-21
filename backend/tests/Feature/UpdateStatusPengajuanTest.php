<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Pengajuan;
use App\Models\StatusLog;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class UpdateStatusPengajuanTest extends TestCase
{
    use RefreshDatabase;

    protected User $adminPengurus;
    protected User $adminRelawan;
    protected User $superAdmin;
    protected User $pelapor;

    protected function setUp(): void
    {
        parent::setUp();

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

        $this->superAdmin = User::create([
            'nama' => 'Super Admin',
            'email' => 'superadmin@test.com',
            'password' => bcrypt('password'),
            'role' => 'super_admin',
        ]);

        $this->pelapor = User::create([
            'nama' => 'Pelapor Test',
            'email' => 'pelapor@test.com',
            'password' => bcrypt('password'),
            'role' => 'pelapor',
            'tipe_pelapor' => 'masyarakat',
        ]);
    }

    public function test_admin_can_update_status_using_database_id(): void
    {
        $pengajuan = Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-2026-0001',
            'jenis_layanan' => 'bantuan_hukum',
            'kategori' => 'Perdata',
            'kronologi' => 'Kronologi pengaduan pertama.',
            'status' => 'diajukan',
        ]);

        $payload = [
            'status' => 'terverifikasi',
            'catatan_admin' => 'ditunggu di kantor PKBH',
            'advokat_pendamping' => 'Budi Sudarsono, S.H.',
        ];

        $response = $this->actingAs($this->adminPengurus)
            ->postJson("/api/v1/admin/pengajuan/{$pengajuan->id}/status", $payload);

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'message' => 'Status perkara berhasil diperbarui.',
                'data' => [
                    'id' => $pengajuan->id,
                    'status' => 'terverifikasi',
                    'catatan_admin' => 'ditunggu di kantor PKBH',
                    'advokat_pendamping' => 'Budi Sudarsono, S.H.',
                ],
            ]);

        $this->assertDatabaseHas('pengajuans', [
            'id' => $pengajuan->id,
            'status' => 'terverifikasi',
            'catatan_admin' => 'ditunggu di kantor PKBH',
            'advokat_pendamping' => 'Budi Sudarsono, S.H.',
        ]);

        $this->assertDatabaseHas('status_logs', [
            'pengajuan_id' => $pengajuan->id,
            'status' => 'terverifikasi',
            'keterangan' => 'ditunggu di kantor PKBH',
            'diupdate_oleh' => $this->adminPengurus->id,
        ]);
    }

    public function test_admin_can_update_status_using_ticket_number_string(): void
    {
        $pengajuan = Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-2026-0007',
            'jenis_layanan' => 'konsultasi',
            'kategori' => 'Pidana',
            'kronologi' => 'Kronologi pengaduan kedua.',
            'status' => 'diajukan',
        ]);

        $payload = [
            'status' => 'terverifikasi',
            'catatan_admin' => 'ditunggu',
            'advokat_pendamping' => '',
        ];

        // Memanggil route v1 dengan no_tiket string pada parameter {id}
        $response = $this->actingAs($this->adminRelawan)
            ->postJson('/api/v1/admin/pengajuan/SH-2026-0007/status', $payload);

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'message' => 'Status perkara berhasil diperbarui.',
                'data' => [
                    'id' => $pengajuan->id,
                    'no_tiket' => 'SH-2026-0007',
                    'status' => 'terverifikasi',
                    'catatan_admin' => 'ditunggu',
                ],
            ]);

        $this->assertDatabaseHas('pengajuans', [
            'id' => $pengajuan->id,
            'status' => 'terverifikasi',
            'catatan_admin' => 'ditunggu',
            'advokat_pendamping' => null,
        ]);
    }

    public function test_update_status_returns_404_when_pengajuan_not_found(): void
    {
        $payload = [
            'status' => 'terverifikasi',
            'catatan_admin' => 'ditunggu',
            'advokat_pendamping' => '',
        ];

        // ID angka tidak ditemukan
        $resAngka = $this->actingAs($this->adminPengurus)
            ->postJson('/api/v1/admin/pengajuan/999999/status', $payload);

        $resAngka->assertStatus(404)
            ->assertJson([
                'success' => false,
                'message' => 'Data pengajuan tidak ditemukan.',
            ]);

        // String nomor tiket tidak ditemukan
        $resTiket = $this->actingAs($this->adminPengurus)
            ->postJson('/api/v1/admin/pengajuan/SH-9999-9999/status', $payload);

        $resTiket->assertStatus(404)
            ->assertJson([
                'success' => false,
                'message' => 'Data pengajuan tidak ditemukan.',
            ]);
    }

    public function test_update_status_validates_allowed_enum_values(): void
    {
        $pengajuan = Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-2026-0010',
            'jenis_layanan' => 'bantuan_hukum',
            'kategori' => 'Perdata',
            'kronologi' => 'Kronologi pengaduan ketiga.',
            'status' => 'diajukan',
        ]);

        // Status ngawur / tidak valid
        $resInvalid = $this->actingAs($this->adminPengurus)
            ->postJson("/api/v1/admin/pengajuan/{$pengajuan->id}/status", [
                'status' => 'status_tidak_dikenal',
            ]);

        $resInvalid->assertStatus(422)
            ->assertJsonValidationErrors(['status']);

        // Uji semua enum yang valid
        $allowedStatuses = [
            'diajukan',
            'terverifikasi',
            'diverifikasi',
            'dianalisis',
            'penanganan',
            'ditangani',
            'selesai',
            'ditolak',
            'perlu_dilengkapi',
        ];

        foreach ($allowedStatuses as $st) {
            $res = $this->actingAs($this->adminPengurus)
                ->postJson("/api/v1/admin/pengajuan/{$pengajuan->id}/status", [
                    'status' => $st,
                ]);

            $res->assertStatus(200);
            $this->assertEquals($st, $res->json('data.status'));
        }
    }

    public function test_pelapor_and_unauthenticated_cannot_update_status(): void
    {
        $pengajuan = Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-2026-0015',
            'jenis_layanan' => 'konsultasi',
            'kategori' => 'Perdata',
            'kronologi' => 'Kronologi pengaduan.',
            'status' => 'diajukan',
        ]);

        // Tanpa token
        $this->postJson("/api/v1/admin/pengajuan/{$pengajuan->id}/status", [
            'status' => 'terverifikasi',
        ])->assertStatus(401);

        // Pelapor biasa (403)
        $this->actingAs($this->pelapor)
            ->postJson("/api/v1/admin/pengajuan/{$pengajuan->id}/status", [
                'status' => 'terverifikasi',
            ])->assertStatus(403);
    }

    public function test_admin_show_pengajuan_flexible_lookup(): void
    {
        $pengajuan = Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-2026-0020',
            'jenis_layanan' => 'konsultasi',
            'kategori' => 'Perdata',
            'kronologi' => 'Kronologi pengaduan.',
            'status' => 'diajukan',
        ]);

        // Cari via ID integer
        $resId = $this->actingAs($this->adminPengurus)
            ->getJson("/api/v1/admin/pengajuan/{$pengajuan->id}");
        $resId->assertStatus(200);
        $this->assertEquals('SH-2026-0020', $resId->json('no_tiket'));

        // Cari via no_tiket string
        $resTiket = $this->actingAs($this->adminPengurus)
            ->getJson('/api/v1/admin/pengajuan/SH-2026-0020');
        $resTiket->assertStatus(200);
        $this->assertEquals($pengajuan->id, $resTiket->json('id'));

        // Tidak ditemukan
        $resNotFound = $this->actingAs($this->adminPengurus)
            ->getJson('/api/v1/admin/pengajuan/SH-TIDAK-ADA');
        $resNotFound->assertStatus(404)
            ->assertJson([
                'success' => false,
                'message' => 'Data pengajuan tidak ditemukan.',
            ]);
    }

    public function test_update_status_with_advokat_id_autofills_phone_and_exposes_to_pelapor(): void
    {
        $advokat = \App\Models\Advokat::create([
            'nama' => 'Zaidan, S.H., M.H.',
            'spesialisasi' => 'Hukum Perdata',
            'telepon' => '081298765432',
            'kontak' => '081298765432',
            'status_aktif' => true,
        ]);

        $pengajuan = Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-2026-0099',
            'jenis_layanan' => 'bantuan_hukum',
            'kategori' => 'Perdata',
            'kronologi' => 'Kronologi perkara untuk test advokat.',
            'status' => 'diajukan',
        ]);

        $res = $this->actingAs($this->adminPengurus)
            ->postJson("/api/v1/admin/pengajuan/{$pengajuan->id}/status", [
                'status' => 'penanganan',
                'catatan_admin' => 'Silahkan hubungi advokat zaidan',
                'advokat_id' => $advokat->id,
            ]);

        $res->assertStatus(200)
            ->assertJsonPath('data.advokat_id', $advokat->id)
            ->assertJsonPath('data.advokat_pendamping', 'Zaidan, S.H., M.H.')
            ->assertJsonPath('data.advokat_telepon', '081298765432');

        $pelaporDetail = $this->actingAs($this->pelapor)
            ->getJson("/api/v1/pelapor/pengajuan/{$pengajuan->id}");

        $pelaporDetail->assertStatus(200)
            ->assertJsonPath('advokat_telepon', '081298765432')
            ->assertJsonPath('advokat.telepon', '081298765432');
    }
}
