<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class SecurityAntiBotTest extends TestCase
{
    use RefreshDatabase;

    protected User $pelapor;

    protected function setUp(): void
    {
        parent::setUp();

        \Illuminate\Support\Facades\Cache::flush();

        $this->pelapor = User::create([
            'nama' => 'Pelapor Aman',
            'email' => 'pelapor.aman@test.com',
            'password' => bcrypt('password'),
            'role' => 'pelapor',
            'tipe_pelapor' => 'masyarakat',
        ]);
    }

    // ========================================================
    // 1. HONEYPOT ANTI-BOT PROTECTION TESTS
    // ========================================================

    public function test_register_blocked_when_hp_field_is_filled(): void
    {
        $payload = [
            'nama' => 'Spam Bot',
            'email' => 'bot@spammer.org',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'tipe_pelapor' => 'masyarakat',
            'hp_field' => 'bot-filled-content',
        ];

        $response = $this->postJson('/api/v1/register', $payload);

        $response->assertStatus(422)
            ->assertJson([
                'success' => false,
                'message' => 'Spam bot terdeteksi.',
            ]);

        $this->assertDatabaseMissing('users', ['email' => 'bot@spammer.org']);
    }

    public function test_register_blocked_when_secondary_contact_is_filled(): void
    {
        $payload = [
            'nama' => 'Spam Bot 2',
            'email' => 'bot2@spammer.org',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'tipe_pelapor' => 'masyarakat',
            'secondary_contact' => '+628999999999',
        ];

        $response = $this->postJson('/api/v1/register', $payload);

        $response->assertStatus(422)
            ->assertJson([
                'success' => false,
                'message' => 'Spam bot terdeteksi.',
            ]);

        $this->assertDatabaseMissing('users', ['email' => 'bot2@spammer.org']);
    }

    public function test_register_succeeds_when_honeypot_is_empty(): void
    {
        $payload = [
            'nama' => 'User Manusia',
            'email' => 'manusia@test.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'tipe_pelapor' => 'masyarakat',
            'hp_field' => '',
            'secondary_contact' => null,
        ];

        $response = $this->postJson('/api/v1/register', $payload);

        $response->assertStatus(201);
        $this->assertDatabaseHas('users', ['email' => 'manusia@test.com']);
    }

    public function test_pengajuan_blocked_when_honeypot_field_is_filled(): void
    {
        Storage::fake('local');

        $payload = [
            'jenis_layanan' => 'konsultasi',
            'kategori' => 'Perdata',
            'kronologi' => 'Kronologi kasus sengketa tanah keluarga.',
            'hp_field' => 'bot-value',
        ];

        $response = $this->actingAs($this->pelapor)
            ->postJson('/api/v1/pelapor/pengajuan', $payload);

        $response->assertStatus(422)
            ->assertJson([
                'success' => false,
                'message' => 'Spam bot terdeteksi.',
            ]);

        $this->assertDatabaseMissing('pengajuans', [
            'user_id' => $this->pelapor->id,
            'kategori' => 'Perdata',
        ]);
    }

    public function test_pengajuan_blocked_when_nested_honeypot_is_filled(): void
    {
        Storage::fake('local');

        $payload = [
            'jenis_layanan' => 'konsultasi',
            'jawaban' => [
                'kategori' => 'Pidana',
                'kronologi' => 'Kronologi kasus pidana penipuan.',
                'hp_field' => 'bot-spammer-trap',
            ],
        ];

        $response = $this->actingAs($this->pelapor)
            ->postJson('/api/v1/pelapor/pengajuan', $payload);

        $response->assertStatus(422)
            ->assertJson([
                'success' => false,
                'message' => 'Spam bot terdeteksi.',
            ]);
    }

    public function test_pengajuan_succeeds_when_honeypot_is_empty(): void
    {
        Storage::fake('local');

        $payload = [
            'jenis_layanan' => 'konsultasi',
            'kategori' => 'Perdata',
            'kronologi' => 'Kronologi kasus perdata waris sah.',
            'hp_field' => '',
            'secondary_contact' => '',
        ];

        $response = $this->actingAs($this->pelapor)
            ->postJson('/api/v1/pelapor/pengajuan', $payload);

        $response->assertStatus(201);
        $this->assertDatabaseHas('pengajuans', [
            'user_id' => $this->pelapor->id,
            'kategori' => 'Perdata',
        ]);
    }

    // ========================================================
    // 2. RATE LIMITING (BRUTE FORCE PROTECTION) TESTS
    // ========================================================

    public function test_rate_limiting_login_endpoint(): void
    {
        // Maksimal 5 request per menit
        for ($i = 1; $i <= 5; $i++) {
            $res = $this->postJson('/api/v1/login', [
                'email' => 'salah@email.com',
                'password' => 'wrongpass',
            ]);
            $this->assertNotEquals(429, $res->status(), "Request ke-{$i} tidak boleh diblokir.");
        }

        // Request ke-6 harus 429 Too Many Requests
        $resBlocked = $this->postJson('/api/v1/login', [
            'email' => 'salah@email.com',
            'password' => 'wrongpass',
        ]);

        $resBlocked->assertStatus(429);
    }

    public function test_rate_limiting_register_endpoint(): void
    {
        // Maksimal 3 request per menit
        for ($i = 1; $i <= 3; $i++) {
            $res = $this->postJson('/api/v1/register', [
                'nama' => "User {$i}",
                'email' => "user{$i}@test.com",
                'password' => 'password123',
                'password_confirmation' => 'password123',
                'tipe_pelapor' => 'masyarakat',
            ]);
            $this->assertNotEquals(429, $res->status(), "Request ke-{$i} tidak boleh diblokir.");
        }

        // Request ke-4 harus 429
        $resBlocked = $this->postJson('/api/v1/register', [
            'nama' => 'User 4',
            'email' => 'user4@test.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
            'tipe_pelapor' => 'masyarakat',
        ]);

        $resBlocked->assertStatus(429);
    }

    public function test_rate_limiting_pelapor_pengajuan_endpoint(): void
    {
        Storage::fake('local');

        // Maksimal 5 request per 10 menit
        for ($i = 1; $i <= 5; $i++) {
            $res = $this->actingAs($this->pelapor)
                ->postJson('/api/v1/pelapor/pengajuan', [
                    'jenis_layanan' => 'konsultasi',
                    'kategori' => 'Perdata',
                    'kronologi' => "Kronologi kasus nomor urut {$i}.",
                ]);
            $this->assertNotEquals(429, $res->status(), "Request pengajuan ke-{$i} tidak boleh diblokir.");
        }

        // Request ke-6 harus 429
        $resBlocked = $this->actingAs($this->pelapor)
            ->postJson('/api/v1/pelapor/pengajuan', [
                'jenis_layanan' => 'konsultasi',
                'kategori' => 'Perdata',
                'kronologi' => 'Kronologi kasus nomor urut 6 yang berlebihan.',
            ]);

        $resBlocked->assertStatus(429);
    }

    // ========================================================
    // 3. FILE UPLOAD HARDENING TESTS
    // ========================================================

    public function test_file_upload_rejects_disallowed_mime_types(): void
    {
        Storage::fake('local');

        // File executable/script .sh atau .txt
        $fakeFile = UploadedFile::fake()->create('script.sh', 100, 'text/x-shellscript');

        $response = $this->actingAs($this->pelapor)
            ->postJson('/api/v1/pelapor/pengajuan', [
                'jenis_layanan' => 'konsultasi',
                'kategori' => 'Perdata',
                'kronologi' => 'Kronologi kasus dengan file tidak sah.',
                'dokumen_bukti' => $fakeFile,
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['dokumen_bukti']);
    }

    public function test_file_upload_rejects_files_exceeding_5mb(): void
    {
        Storage::fake('local');

        // File berukuran 6000 KB (> 5120 KB)
        $oversizedFile = UploadedFile::fake()->create('besar.pdf', 6000, 'application/pdf');

        $response = $this->actingAs($this->pelapor)
            ->postJson('/api/v1/pelapor/pengajuan', [
                'jenis_layanan' => 'konsultasi',
                'kategori' => 'Perdata',
                'kronologi' => 'Kronologi kasus dengan file terlalu besar.',
                'dokumen_bukti' => $oversizedFile,
            ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['dokumen_bukti']);
    }

    public function test_file_upload_stores_with_random_uuid_filename(): void
    {
        Storage::fake('local');

        $validFile = UploadedFile::fake()->create('ktp_asli_pelapor.pdf', 500, 'application/pdf');

        $response = $this->actingAs($this->pelapor)
            ->postJson('/api/v1/pelapor/pengajuan', [
                'jenis_layanan' => 'konsultasi',
                'kategori' => 'Perdata',
                'kronologi' => 'Kronologi kasus dengan lampiran PDF sah.',
                'dokumen_bukti' => $validFile,
            ]);

        $response->assertStatus(201);

        $pengajuanId = $response->json('id');
        $pengajuan = \App\Models\Pengajuan::findOrFail($pengajuanId);

        // Jalur file harus tersimpan di folder 'bukti/'
        $this->assertNotNull($pengajuan->dokumen_bukti);
        $this->assertStringStartsWith('bukti/', $pengajuan->dokumen_bukti);

        // Nama file tidak boleh mengandung nama asli 'ktp_asli_pelapor.pdf'
        $filename = basename($pengajuan->dokumen_bukti);
        $this->assertStringNotContainsString('ktp_asli_pelapor', $filename);

        // Nama file harus berformat UUID: 8-4-4-4-12.pdf
        $basenameWithoutExt = pathinfo($filename, PATHINFO_FILENAME);
        $this->assertTrue(Str::isUuid($basenameWithoutExt), "Nama file [{$basenameWithoutExt}] harus berupa UUID valid.");

        // File benar-benar ada di storage 'local'
        Storage::disk('local')->assertExists($pengajuan->dokumen_bukti);
    }
}
