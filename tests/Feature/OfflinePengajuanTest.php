<?php

namespace Tests\Feature;

use App\Models\Pengajuan;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class OfflinePengajuanTest extends TestCase
{
    use RefreshDatabase;

    protected User $pelapor;
    protected User $adminPengurus;
    protected User $adminRelawan;

    protected function setUp(): void
    {
        parent::setUp();

        $this->pelapor = User::create([
            'nama' => 'Ahmad Pelapor',
            'email' => 'ahmad@test.com',
            'password' => bcrypt('password'),
            'role' => 'pelapor',
            'tipe_pelapor' => 'civitas',
            'nim_nip' => '12345678',
            'akun_offline' => false,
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
    }

    public function test_admin_can_search_pelapor(): void
    {
        // Buat satu pelapor offline
        User::create([
            'nama' => 'Budi Offline',
            'email' => 'offline-test@pkbh.invalid',
            'password' => bcrypt('password'),
            'role' => 'pelapor',
            'tipe_pelapor' => 'masyarakat',
            'akun_offline' => true,
        ]);

        // Pelapor biasa dilarang (403)
        $this->actingAs($this->pelapor)
            ->getJson('/api/admin/pelapor')
            ->assertForbidden();

        // Admin relawan boleh akses
        $res = $this->actingAs($this->adminRelawan)
            ->getJson('/api/admin/pelapor?cari=Budi');

        $res->assertOk();
        $data = $res->json();
        $this->assertCount(1, $data);
        $this->assertEquals('Budi Offline', $data[0]['nama']);
        $this->assertNull($data[0]['email']); // Email null bila akun_offline
        $this->assertTrue($data[0]['akun_offline']);

        // Cari pelapor online biasa
        $resOnline = $this->actingAs($this->adminPengurus)
            ->getJson('/api/admin/pelapor?cari=Ahmad');

        $resOnline->assertOk();
        $dataOnline = $resOnline->json();
        $this->assertCount(1, $dataOnline);
        $this->assertEquals('ahmad@test.com', $dataOnline[0]['email']);
        $this->assertFalse($dataOnline[0]['akun_offline']);
    }

    public function test_admin_input_offline_pengajuan_creates_new_offline_user_when_pelapor_id_empty(): void
    {
        Storage::fake('local');

        $payload = [
            'jenis_layanan' => 'bantuan_hukum',
            'jawaban' => [
                'email' => 'warga@gmail.test',
                'nama_lengkap' => 'Warga Baru Offline',
                'umur' => 40,
                'jenis_kelamin' => 'Laki-laki',
                'pekerjaan' => 'Wiraswasta',
                'alamat' => 'Desa Sukamaju No. 5',
                'no_telepon' => '089876543210',
                'kategori' => 'Perdata',
                'kronologi' => 'Sengketa tanah warisan keluarga yang perlu dimediasi.',
                'bantuan_hukum' => 'Konsultasi',
            ],
            'berkas' => [
                'ktp' => UploadedFile::fake()->create('ktp_warga.jpg', 200, 'image/jpeg'),
            ],
        ];

        $response = $this->actingAs($this->adminPengurus)
            ->postJson('/api/admin/pengajuan', $payload);

        $response->assertStatus(201)
            ->assertJsonStructure([
                'id',
                'no_tiket',
                'sumber',
                'diinput_oleh',
                'user' => ['id', 'nama', 'email', 'akun_offline'],
                'jawaban',
            ]);

        $pengajuanId = $response->json('id');
        $this->assertEquals('offline', $response->json('sumber'));
        $this->assertEquals($this->adminPengurus->id, $response->json('diinput_oleh'));

        // Cek user yang otomatis dibuat
        $user = $response->json('user');
        $this->assertEquals('Warga Baru Offline', $user['nama']);
        $this->assertTrue($user['akun_offline']);
        $this->assertStringStartsWith('offline-', $user['email']);
        $this->assertStringEndsWith('@pkbh.invalid', $user['email']);

        // Cek StatusLog
        $this->assertDatabaseHas('status_logs', [
            'pengajuan_id' => $pengajuanId,
            'status' => 'diajukan',
            'keterangan' => 'Formulir offline diinput oleh Admin Pengurus.',
            'diupdate_oleh' => $this->adminPengurus->id,
        ]);

        // Cek bahwa sumber dan diinput_oleh muncul di index dan show
        $showRes = $this->actingAs($this->adminRelawan)
            ->getJson("/api/admin/pengajuan/{$pengajuanId}");

        $showRes->assertOk();
        $this->assertEquals('offline', $showRes->json('sumber'));
        $this->assertEquals($this->adminPengurus->id, $showRes->json('diinput_oleh.id'));
    }

    public function test_admin_input_offline_pengajuan_with_existing_pelapor_id(): void
    {
        Storage::fake('local');

        $payload = [
            'pelapor_id' => $this->pelapor->id,
            'jenis_layanan' => 'konsultasi',
            'jawaban' => [
                'email' => $this->pelapor->email,
                'nama_lengkap' => $this->pelapor->nama,
                'umur' => 22,
                'jenis_kelamin' => 'Laki-laki',
                'pekerjaan' => 'Mahasiswa',
                'alamat' => 'Kampus UIN',
                'no_telepon' => '081234567890',
                'kategori' => 'Pidana',
                'kronologi' => 'Penipuan transaksi online yang perlu konsultasi.',
                'bantuan_hukum' => 'Konsultasi',
            ],
            'berkas' => [
                'ktp' => UploadedFile::fake()->create('ktp_ahmad.jpg', 200, 'image/jpeg'),
            ],
        ];

        $response = $this->actingAs($this->adminRelawan)
            ->postJson('/api/admin/pengajuan', $payload);

        $response->assertStatus(201);
        $this->assertEquals($this->pelapor->id, $response->json('user_id'));
        $this->assertEquals('offline', $response->json('sumber'));
        $this->assertEquals($this->adminRelawan->id, $response->json('diinput_oleh'));
    }

    public function test_admin_input_offline_fails_with_invalid_pelapor_id(): void
    {
        $payload = [
            'pelapor_id' => $this->adminPengurus->id, // bukan pelapor
            'jenis_layanan' => 'konsultasi',
            'jawaban' => [
                'nama_lengkap' => 'Nama Bebas',
            ],
        ];

        $this->actingAs($this->adminRelawan)
            ->postJson('/api/admin/pengajuan', $payload)
            ->assertStatus(422)
            ->assertJsonFragment([
                'message' => 'Pelapor tidak valid.',
            ]);
    }

    public function test_admin_input_offline_fails_if_pelapor_id_empty_and_nama_lengkap_empty(): void
    {
        $payload = [
            'jenis_layanan' => 'konsultasi',
            'jawaban' => [
                'nama_lengkap' => '',
            ],
        ];

        $this->actingAs($this->adminPengurus)
            ->postJson('/api/admin/pengajuan', $payload)
            ->assertStatus(422)
            ->assertJsonFragment([
                'message' => 'Nama pemohon wajib diisi.',
            ]);
    }
}
