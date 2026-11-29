<?php

namespace Tests\Feature;

use App\Models\FormField;
use App\Models\FormPengaturan;
use App\Models\Pengajuan;
use App\Models\PengajuanJawaban;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class FormPengajuanTest extends TestCase
{
    use RefreshDatabase;

    protected User $pelapor;
    protected User $pelaporLain;
    protected User $adminPengurus;
    protected User $adminRelawan;

    protected function setUp(): void
    {
        parent::setUp();

        $this->pelapor = User::create([
            'nama' => 'Pelapor Test',
            'email' => 'pelapor@test.com',
            'password' => bcrypt('password'),
            'role' => 'pelapor',
        ]);
        $this->pelaporLain = User::create([
            'nama' => 'Pelapor Lain',
            'email' => 'pelaporlain@test.com',
            'password' => bcrypt('password'),
            'role' => 'pelapor',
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

    public function test_get_form_pengajuan_returns_active_fields(): void
    {
        $response = $this->actingAs($this->pelapor)
            ->getJson('/api/form-pengajuan');

        $response->assertOk()
            ->assertJsonStructure([
                'pengaturan' => ['judul', 'catatan'],
                'fields' => [
                    '*' => ['id', 'kunci', 'label', 'tipe', 'petunjuk', 'pilihan', 'wajib', 'banyak', 'inti', 'urutan'],
                ],
            ]);

        $fields = $response->json('fields');
        $this->assertCount(14, $fields);
    }

    public function test_submit_new_format_pengajuan_with_files(): void
    {
        Storage::fake('local');

        $payload = [
            'jenis_layanan' => 'bantuan_hukum',
            'jawaban' => [
                'email' => 'test@example.com',
                'nama_lengkap' => 'Ahmad Pelapor',
                'umur' => 25,
                'jenis_kelamin' => 'Laki-laki',
                'pekerjaan' => 'Karyawan swasta',
                'alamat' => 'Jl. Kebangsaan No. 10',
                'no_telepon' => '081234567890',
                'kategori' => 'Perdata',
                'kronologi' => 'Ini kronologi sengketa perdata yang sangat panjang.',
                'saran_diminta' => 'Mohon bantuan mediasi',
                'bantuan_hukum' => 'Konsultasi',
            ],
            'berkas' => [
                'ktp' => UploadedFile::fake()->create('ktp.jpg', 200, 'image/jpeg'),
                'sktm' => UploadedFile::fake()->create('sktm.pdf', 300, 'application/pdf'),
                'dokumen_pendukung' => [
                    UploadedFile::fake()->create('doc1.pdf', 100, 'application/pdf'),
                    UploadedFile::fake()->create('doc2.jpg', 150, 'image/jpeg'),
                ],
            ],
        ];

        $response = $this->actingAs($this->pelapor)
            ->postJson('/api/pelapor/pengajuan', $payload);

        $response->assertStatus(201)
            ->assertJsonStructure([
                'id',
                'no_tiket',
                'kategori',
                'kronologi',
                'jawaban' => [
                    '*' => ['id', 'kunci', 'label', 'tipe', 'nilai', 'nama_berkas', 'ukuran', 'berkas_url'],
                ],
            ]);

        $this->assertDatabaseHas('pengajuans', [
            'id' => $response->json('id'),
            'user_id' => $this->pelapor->id,
            'kategori' => 'Perdata',
            'sumber' => 'online',
            'status' => 'diajukan',
        ]);

        $this->assertDatabaseHas('status_logs', [
            'pengajuan_id' => $response->json('id'),
            'status' => 'diajukan',
        ]);
    }

    public function test_validation_fails_without_required_fields_in_new_format(): void
    {
        $response = $this->actingAs($this->pelapor)
            ->postJson('/api/pelapor/pengajuan', [
                'jenis_layanan' => 'bantuan_hukum',
                'jawaban' => [],
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors([
                'jawaban.email',
                'jawaban.nama_lengkap',
                'jawaban.umur',
                'jawaban.jenis_kelamin',
                'jawaban.pekerjaan',
                'jawaban.alamat',
                'jawaban.no_telepon',
                'jawaban.kategori',
                'jawaban.kronologi',
                'jawaban.bantuan_hukum',
                'berkas.ktp',
            ]);
    }

    public function test_submit_old_format_pengajuan_still_works(): void
    {
        Storage::fake('local');

        $response = $this->actingAs($this->pelapor)
            ->postJson('/api/pelapor/pengajuan', [
                'jenis_layanan' => 'konsultasi',
                'kategori' => 'Perdata',
                'kronologi' => 'Kronologi versi lama lebih dari 10 karakter.',
                'dokumen_bukti' => UploadedFile::fake()->create('bukti.pdf', 100, 'application/pdf'),
            ]);

        $response->assertStatus(201)
            ->assertJsonFragment([
                'kategori' => 'Perdata',
                'jenis_layanan' => 'konsultasi',
            ]);
    }

    public function test_download_berkas_access_control(): void
    {
        Storage::fake('local');
        $path = UploadedFile::fake()->create('ktp.pdf', 200, 'application/pdf')->store('jawaban', 'local');

        $pengajuan = Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-2026-9999',
            'jenis_layanan' => 'konsultasi',
            'kategori' => 'Perdata',
            'kronologi' => 'Kasus perdata contoh',
            'sumber' => 'online',
            'status' => 'diajukan',
        ]);

        $jawaban = PengajuanJawaban::create([
            'pengajuan_id' => $pengajuan->id,
            'kunci' => 'ktp',
            'label' => 'Upload KTP',
            'tipe' => 'berkas',
            'berkas_path' => $path,
            'nama_berkas' => 'ktp.pdf',
            'ukuran' => 200,
        ]);

        // Pemilik boleh unduh (200)
        $this->actingAs($this->pelapor)
            ->get("/api/pengajuan/{$pengajuan->id}/jawaban/{$jawaban->id}/berkas")
            ->assertOk();

        // Pelapor lain ditolak 404
        $this->actingAs($this->pelaporLain)
            ->get("/api/pengajuan/{$pengajuan->id}/jawaban/{$jawaban->id}/berkas")
            ->assertNotFound();

        // Admin pengurus boleh unduh (200)
        $this->actingAs($this->adminPengurus)
            ->get("/api/pengajuan/{$pengajuan->id}/jawaban/{$jawaban->id}/berkas")
            ->assertOk();
    }

    public function test_admin_pengurus_can_manage_fields_while_relawan_forbidden(): void
    {
        // Relawan ditolak 403
        $this->actingAs($this->adminRelawan)
            ->getJson('/api/admin/form-pengajuan')
            ->assertForbidden();

        // Pengurus diizinkan
        $this->actingAs($this->adminPengurus)
            ->getJson('/api/admin/form-pengajuan')
            ->assertOk();

        // Tambah kolom baru
        $createRes = $this->actingAs($this->adminPengurus)
            ->postJson('/api/admin/form-pengajuan/fields', [
                'label' => 'Nomor WhatsApp Alternatif',
                'tipe' => 'telepon',
                'petunjuk' => 'Opsional',
                'wajib' => false,
            ]);

        $createRes->assertStatus(201)
            ->assertJsonFragment([
                'kunci' => 'nomor_whatsapp_alternatif',
                'tipe' => 'telepon',
            ]);

        $newFieldId = $createRes->json('id');

        // Ubah urutan
        $this->actingAs($this->adminPengurus)
            ->postJson('/api/admin/form-pengajuan/urutan', [
                'ids' => [$newFieldId, 1, 2, 3],
            ])
            ->assertOk();

        // Hapus kolom non-inti
        $this->actingAs($this->adminPengurus)
            ->deleteJson("/api/admin/form-pengajuan/fields/{$newFieldId}")
            ->assertOk();

        // Hapus kolom inti ditolak 422
        $intiField = FormField::where('kunci', 'kategori')->first();
        $this->actingAs($this->adminPengurus)
            ->deleteJson("/api/admin/form-pengajuan/fields/{$intiField->id}")
            ->assertStatus(422)
            ->assertJsonFragment([
                'message' => 'Kolom inti tidak dapat dihapus.',
            ]);
    }
}
