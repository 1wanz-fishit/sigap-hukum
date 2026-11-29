<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class KampusAuthTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Config::set('kampus.url', 'https://api-kampus.example.ac.id');
        Config::set('kampus.enabled', true);
        Config::set('kampus.local_fallback', true);
        Config::set('kampus.timeout', 5);
    }

    public function test_login_sukses_membuat_user_baru(): void
    {
        Http::fake([
            'https://api-kampus.example.ac.id/api/v2/portal/login' => Http::response([
                'data' => [
                    'token' => 'sample-campus-jwt-token',
                ],
            ], 200),
            'https://api-kampus.example.ac.id/api/v2/profil' => Http::response([
                'data' => [
                    'id' => 'sso-user-100',
                    'nama' => 'Ahmad Mahasiswa',
                    'email' => 'ahmad@uinssc.ac.id',
                    'username' => '2388010099',
                ],
            ], 200),
            'https://api-kampus.example.ac.id/api/v2/logout' => Http::response([
                'message' => 'Logout success',
            ], 200),
        ]);

        $response = $this->postJson('/api/login', [
            'email' => '2388010099',
            'password' => 'password123',
        ]);

        $response->assertStatus(200)
            ->assertJsonStructure([
                'token',
                'user' => [
                    'id',
                    'nama',
                    'email',
                    'role',
                    'tipe_pelapor',
                    'nim_nip',
                    'akun_kampus',
                ],
            ]);

        // Pastikan akun_kampus bernilai true
        $this->assertTrue($response->json('user.akun_kampus'));

        // Pastikan sso_id tidak ditampilkan ke response
        $this->assertArrayNotHasKey('sso_id', $response->json('user'));

        // Pastikan tersimpan di database
        $this->assertDatabaseHas('users', [
            'sso_id' => 'sso-user-100',
            'nim_nip' => '2388010099',
            'nama' => 'Ahmad Mahasiswa',
            'email' => 'ahmad@uinssc.ac.id',
            'role' => 'pelapor',
            'tipe_pelapor' => 'civitas',
        ]);
    }

    public function test_login_sukses_memperbarui_nama_dan_tidak_mengubah_role(): void
    {
        $existing = User::create([
            'nama' => 'Nama Lama',
            'email' => 'existing@uinssc.ac.id',
            'password' => bcrypt('randompass'),
            'role' => 'pelapor',
            'tipe_pelapor' => 'civitas',
            'nim_nip' => '2388010050',
            'sso_id' => 'sso-user-50',
        ]);

        Http::fake([
            'https://api-kampus.example.ac.id/api/v2/portal/login' => Http::response([
                'data' => ['token' => 'token-50'],
            ], 200),
            'https://api-kampus.example.ac.id/api/v2/profil' => Http::response([
                'data' => [
                    'id' => 'sso-user-50',
                    'nama' => 'Nama Baru Diperbarui',
                    'email' => 'existing@uinssc.ac.id',
                    'username' => '2388010050',
                ],
            ], 200),
            'https://api-kampus.example.ac.id/api/v2/logout' => Http::response([], 200),
        ]);

        $response = $this->postJson('/api/login', [
            'email' => '2388010050',
            'password' => 'secret',
        ]);

        $response->assertStatus(200);

        $existing->refresh();
        $this->assertEquals('Nama Baru Diperbarui', $existing->nama);
        $this->assertEquals('pelapor', $existing->role);
    }

    public function test_kredensial_salah_menghasilkan_422(): void
    {
        Http::fake([
            'https://api-kampus.example.ac.id/api/v2/portal/login' => Http::response([
                'message' => 'Unauthorized',
            ], 401),
        ]);

        $response = $this->postJson('/api/login', [
            'email' => '9999999999',
            'password' => 'wrongpass',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['email']);

        $this->assertStringContainsString('NIM/NIP/email atau password salah.', $response->json('message'));
    }

    public function test_timeout_atau_error_server_kampus_menghasilkan_503(): void
    {
        Http::fake([
            'https://api-kampus.example.ac.id/api/v2/portal/login' => fn () => throw new ConnectionException('Timeout connecting to campus server'),
        ]);

        $response = $this->postJson('/api/login', [
            'email' => '2388010099',
            'password' => 'password123',
        ]);

        $response->assertStatus(503)
            ->assertJson([
                'message' => 'Layanan login kampus sedang tidak tersedia. Coba lagi nanti.',
            ]);
    }

    public function test_server_kampus_500_menghasilkan_503(): void
    {
        Http::fake([
            'https://api-kampus.example.ac.id/api/v2/portal/login' => Http::response([
                'message' => 'Internal Server Error',
            ], 500),
        ]);

        $response = $this->postJson('/api/login', [
            'email' => '2388010099',
            'password' => 'password123',
        ]);

        $response->assertStatus(503)
            ->assertJson([
                'message' => 'Layanan login kampus sedang tidak tersedia. Coba lagi nanti.',
            ]);
    }

    public function test_user_admin_selalu_lokal_dan_tidak_pernah_lewat_kampus(): void
    {
        $admin = User::create([
            'nama' => 'Admin Pengurus',
            'email' => 'admin@pkbh.invalid',
            'password' => bcrypt('adminsecret'),
            'role' => 'admin_pengurus',
            'nim_nip' => '198501012010011001',
        ]);

        Http::fake([
            '*' => Http::response(['message' => 'Should not be called'], 500),
        ]);

        // Login dengan NIM admin
        $response = $this->postJson('/api/login', [
            'email' => '198501012010011001',
            'password' => 'adminsecret',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('user.id', $admin->id)
            ->assertJsonPath('user.role', 'admin_pengurus');

        // Pastikan tidak ada request HTTP yang dikirim ke API kampus
        Http::assertNothingSent();
    }

    public function test_user_super_admin_selalu_lokal(): void
    {
        $superAdmin = User::create([
            'nama' => 'Super Admin',
            'email' => 'superadmin@pkbh.invalid',
            'password' => bcrypt('supersecret'),
            'role' => 'super_admin',
            'nim_nip' => '199001012015011002',
        ]);

        Http::fake([
            '*' => Http::response(['message' => 'Should not be called'], 500),
        ]);

        $response = $this->postJson('/api/login', [
            'email' => '199001012015011002',
            'password' => 'supersecret',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('user.id', $superAdmin->id);

        Http::assertNothingSent();
    }

    public function test_user_ber_sso_id_tidak_bisa_fallback_ke_password_lokal(): void
    {
        User::create([
            'nama' => 'Mahasiswa SSO',
            'email' => 'sso@uinssc.ac.id',
            'password' => bcrypt('localpassword'),
            'role' => 'pelapor',
            'tipe_pelapor' => 'civitas',
            'nim_nip' => '2388010088',
            'sso_id' => 'sso-user-88',
        ]);

        // Kampus API mengembalikan 401
        Http::fake([
            'https://api-kampus.example.ac.id/api/v2/portal/login' => Http::response([
                'message' => 'Invalid credentials',
            ], 401),
        ]);

        $response = $this->postJson('/api/login', [
            'email' => '2388010088',
            'password' => 'localpassword',
        ]);

        // Ditolak 422, tidak boleh fallback ke password lokal
        $response->assertStatus(422);
    }

    public function test_user_ber_sso_id_saat_kampus_down_tidak_fallback_ke_password_lokal(): void
    {
        User::create([
            'nama' => 'Mahasiswa SSO Down',
            'email' => 'ssodown@uinssc.ac.id',
            'password' => bcrypt('localpassword'),
            'role' => 'pelapor',
            'tipe_pelapor' => 'civitas',
            'nim_nip' => '2388010077',
            'sso_id' => 'sso-user-77',
        ]);

        Http::fake([
            'https://api-kampus.example.ac.id/api/v2/portal/login' => Http::response([], 500),
        ]);

        $response = $this->postJson('/api/login', [
            'email' => '2388010077',
            'password' => 'localpassword',
        ]);

        // Harus 503, bukan fallback ke password lokal
        $response->assertStatus(503);
    }

    public function test_fallback_ke_password_lokal_berhasil_untuk_user_tanpa_sso_id(): void
    {
        $testUser = User::create([
            'nama' => 'Akun Uji Lokal',
            'email' => 'uji@test.com',
            'password' => bcrypt('lokalpass123'),
            'role' => 'pelapor',
            'tipe_pelapor' => 'civitas',
            'nim_nip' => '2388010001',
            'sso_id' => null,
        ]);

        Http::fake([
            'https://api-kampus.example.ac.id/api/v2/portal/login' => Http::response([
                'message' => 'Not found in campus',
            ], 401),
        ]);

        $response = $this->postJson('/api/login', [
            'email' => '2388010001',
            'password' => 'lokalpass123',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('user.id', $testUser->id);
    }

    public function test_fitur_dimatikan_login_lokal_tetap_berjalan(): void
    {
        Config::set('kampus.enabled', false);

        $testUser = User::create([
            'nama' => 'Akun Uji Lokal 2',
            'email' => 'uji2@test.com',
            'password' => bcrypt('lokalpass123'),
            'role' => 'pelapor',
            'tipe_pelapor' => 'civitas',
            'nim_nip' => '2388010002',
        ]);

        Http::fake([
            '*' => Http::response(['message' => 'Should not be called'], 500),
        ]);

        $response = $this->postJson('/api/login', [
            'email' => '2388010002',
            'password' => 'lokalpass123',
        ]);

        $response->assertStatus(200)
            ->assertJsonPath('user.id', $testUser->id);

        Http::assertNothingSent();
    }

    public function test_user_nonaktif_diberi_respons_422(): void
    {
        $inactive = User::create([
            'nama' => 'User Nonaktif',
            'email' => 'nonaktif@test.com',
            'password' => bcrypt('secret'),
            'role' => 'pelapor',
            'tipe_pelapor' => 'civitas',
            'nim_nip' => '2388010066',
            'sso_id' => 'sso-user-66',
            'aktif' => false,
        ]);

        Http::fake([
            'https://api-kampus.example.ac.id/api/v2/portal/login' => Http::response([
                'data' => ['token' => 'token-66'],
            ], 200),
            'https://api-kampus.example.ac.id/api/v2/profil' => Http::response([
                'data' => [
                    'id' => 'sso-user-66',
                    'nama' => 'User Nonaktif',
                    'username' => '2388010066',
                ],
            ], 200),
            'https://api-kampus.example.ac.id/api/v2/logout' => Http::response([], 200),
        ]);

        $response = $this->postJson('/api/login', [
            'email' => '2388010066',
            'password' => 'secret',
        ]);

        $response->assertStatus(422)
            ->assertJson([
                'message' => 'Akun dinonaktifkan. Hubungi pengurus PKBH.',
            ]);
    }

    public function test_post_akun_ubah_password_untuk_user_sso_ditolak(): void
    {
        $user = User::create([
            'nama' => 'User Kampus',
            'email' => 'kampus@uinssc.ac.id',
            'password' => bcrypt('random40chars'),
            'role' => 'pelapor',
            'tipe_pelapor' => 'civitas',
            'nim_nip' => '2388010011',
            'sso_id' => 'sso-user-11',
        ]);

        $response = $this->actingAs($user)
            ->postJson('/api/akun/ubah-password', [
                'password_lama' => 'oldpassword',
                'password' => 'newpassword123',
                'password_confirmation' => 'newpassword123',
            ]);

        $response->assertStatus(422)
            ->assertJson([
                'message' => 'Password akun kampus diubah melalui portal kampus.',
            ]);
    }

    public function test_post_admin_reset_password_pelapor_sso_ditolak(): void
    {
        $admin = User::create([
            'nama' => 'Admin Pengurus',
            'email' => 'pengurus@pkbh.invalid',
            'password' => bcrypt('password'),
            'role' => 'admin_pengurus',
        ]);

        $pelaporSso = User::create([
            'nama' => 'Pelapor Kampus',
            'email' => 'pelapor@uinssc.ac.id',
            'password' => bcrypt('random40chars'),
            'role' => 'pelapor',
            'tipe_pelapor' => 'civitas',
            'nim_nip' => '2388010022',
            'sso_id' => 'sso-user-22',
        ]);

        $response = $this->actingAs($admin)
            ->postJson("/api/admin/pelapor/{$pelaporSso->id}/reset-password");

        $response->assertStatus(422)
            ->assertJson([
                'message' => 'Password akun kampus diubah melalui portal kampus.',
            ]);
    }

    public function test_artisan_kampus_cek_profil_bila_url_kosong(): void
    {
        Config::set('kampus.url', null);

        $this->artisan('kampus:cek-profil', ['username' => '2388010001'])
            ->expectsOutputToContain('KAMPUS_API_URL belum diatur')
            ->assertExitCode(1);
    }

    public function test_artisan_kampus_cek_profil_sukses_dan_hanya_tampilkan_tipe(): void
    {
        Http::fake([
            'https://api-kampus.example.ac.id/api/v2/portal/login' => Http::response([
                'data' => [
                    'token' => 'secret-jwt-token-never-shown',
                ],
            ], 200),
            'https://api-kampus.example.ac.id/api/v2/profil' => Http::response([
                'data' => [
                    'id' => 99182,
                    'nama' => 'Secret Personal Name',
                    'email' => 'secret@uinssc.ac.id',
                    'username' => '2388010033',
                    'is_student' => true,
                    'roles' => ['student', 'active'],
                    'notes' => null,
                ],
            ], 200),
            'https://api-kampus.example.ac.id/api/v2/logout' => Http::response([], 200),
        ]);

        $this->artisan('kampus:cek-profil', ['username' => '2388010033'])
            ->expectsQuestion('Password:', 'my-secret-password')
            ->expectsOutputToContain('data.id (int)')
            ->expectsOutputToContain('data.nama (string)')
            ->expectsOutputToContain('data.email (string)')
            ->expectsOutputToContain('data.username (string)')
            ->expectsOutputToContain('data.is_student (bool)')
            ->expectsOutputToContain('data.roles (array)')
            ->expectsOutputToContain('data.notes (null)')
            ->doesntExpectOutput('Secret Personal Name')
            ->doesntExpectOutput('secret-jwt-token-never-shown')
            ->doesntExpectOutput('my-secret-password')
            ->assertExitCode(0);
    }
}

