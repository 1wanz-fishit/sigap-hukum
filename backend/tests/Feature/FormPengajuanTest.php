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

    public function test_admin_can_manage_fields_while_pelapor_forbidden(): void
    {
        // Pelapor ditolak 403
        $this->actingAs($this->pelapor)
            ->getJson('/api/admin/form-pengajuan')
            ->assertForbidden();

        // Admin pengurus & admin relawan diizinkan
        $this->actingAs($this->adminPengurus)
            ->getJson('/api/admin/form-pengajuan')
            ->assertOk();

        $this->actingAs($this->adminRelawan)
            ->getJson('/api/admin/form-pengajuan')
            ->assertOk();

        // Tambah kolom baru (oleh relawan)
        $createRes = $this->actingAs($this->adminRelawan)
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
                'wajib' => false,
            ]);

        $newFieldId = $createRes->json('id');

        // Ubah menjadi wajib diisi & label baru
        $this->actingAs($this->adminRelawan)
            ->postJson("/api/admin/form-pengajuan/fields/{$newFieldId}", [
                'label' => 'Nomor WhatsApp Darurat',
                'wajib' => true,
            ])
            ->assertOk()
            ->assertJsonFragment([
                'label' => 'Nomor WhatsApp Darurat',
                'wajib' => true,
            ]);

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

    public function test_pembuatan_no_tiket_aman_dari_duplikat_dan_jenis_bantuan_tersimpan(): void
    {
        $tahun = date('Y');
        Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => "SH-{$tahun}-0007",
            'jenis_layanan' => 'konsultasi',
            'kategori' => 'Perdata',
            'kronologi' => 'Data lama setelah penghapusan nomor tiket sebelumnya.',
            'status' => 'diajukan',
        ]);

        FormField::query()->update(['wajib' => false]);
        FormField::whereIn('kunci', ['kategori', 'kronologi'])->update(['wajib' => true]);

        $res = $this->actingAs($this->pelapor)
            ->post('/api/v1/pelapor/pengajuan', [
                'jenis_layanan' => 'bantuan_hukum',
                'jenis_bantuan' => 'litigasi',
                'jawaban' => [
                    'kategori' => 'Perdata',
                    'kronologi' => 'Uraian perkara perdata lengkap minimal sepuluh karakter.',
                ],
            ]);

        $res->assertStatus(201)
            ->assertJsonFragment([
                'no_tiket' => "SH-{$tahun}-0008",
                'jenis_layanan' => 'bantuan_hukum',
                'jenis_bantuan' => 'litigasi',
            ]);
    }

    public function test_pelapor_dapat_membatalkan_pengajuan_dan_dashboard_stats_menghitung_status_dengan_benar(): void
    {
        $pengajuanBatal = Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-' . date('Y') . '-0010',
            'jenis_layanan' => 'pengaduan',
            'kategori' => 'Pidana',
            'kronologi' => 'Kronologi pembatalan perkara oleh pelapor.',
            'status' => 'perlu_dilengkapi',
        ]);

        $this->actingAs($this->pelapor)
            ->postJson("/api/v1/pelapor/pengajuan/{$pengajuanBatal->id}/batal", [
                'alasan' => 'Sudah diselesaikan secara kekeluargaan.',
            ])
            ->assertOk()
            ->assertJsonPath('status', 'dibatalkan');

        Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-' . date('Y') . '-0011',
            'jenis_layanan' => 'konsultasi',
            'kategori' => 'Keluarga',
            'kronologi' => 'Perkara dalam tahap terverifikasi.',
            'status' => 'terverifikasi',
        ]);

        Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-' . date('Y') . '-0012',
            'jenis_layanan' => 'bantuan_hukum',
            'kategori' => 'Perdata',
            'kronologi' => 'Perkara dalam tahap penanganan.',
            'status' => 'penanganan',
        ]);

        $this->actingAs($this->adminPengurus)
            ->getJson('/api/v1/admin/dashboard-stats')
            ->assertOk()
            ->assertJsonPath('rekapitulasi.sedang_diproses', 2);
    }

    public function test_unduh_berkas_mendukung_header_bearer_token(): void
    {
        Storage::fake('local');
        Storage::disk('local')->put('berkas/ktp-test.jpg', 'fake-jpg-content');

        $pengajuan = Pengajuan::create([
            'user_id' => $this->pelapor->id,
            'no_tiket' => 'SH-' . date('Y') . '-0020',
            'jenis_layanan' => 'pengaduan',
            'kategori' => 'Perdata',
            'kronologi' => 'Uji akses berkas via Bearer token.',
            'status' => 'diajukan',
        ]);

        $jawaban = PengajuanJawaban::create([
            'pengajuan_id' => $pengajuan->id,
            'kunci' => 'ktp',
            'label' => 'Upload KTP',
            'tipe' => 'berkas',
            'berkas_path' => 'berkas/ktp-test.jpg',
            'nama_berkas' => 'ktp-test.jpg',
            'ukuran' => 16,
        ]);

        $token = $this->pelapor->createToken('test-token')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer ' . $token)
            ->get("/api/pengajuan/{$pengajuan->id}/jawaban/{$jawaban->id}/berkas")
            ->assertOk();

        $tokenLain = $this->pelaporLain->createToken('other-token')->plainTextToken;

        $this->withHeader('Authorization', 'Bearer ' . $tokenLain)
            ->get("/api/pengajuan/{$pengajuan->id}/jawaban/{$jawaban->id}/berkas")
            ->assertNotFound();
    }

    public function test_validasi_telepon_indonesia_dan_akses_super_admin_kelola_formulir(): void
    {
        FormField::query()->update(['wajib' => false]);
        FormField::whereIn('kunci', ['no_telepon', 'kategori', 'kronologi'])->update(['wajib' => true]);

        // Nomor telepon bukan format 08 atau +62 ditolak 422
        $this->actingAs($this->pelapor)
            ->postJson('/api/v1/pelapor/pengajuan', [
                'jenis_layanan' => 'konsultasi',
                'jawaban' => [
                    'no_telepon' => '1234567890',
                    'kategori' => 'Perdata',
                    'kronologi' => 'Uraian kronologi lengkap minimal sepuluh karakter.',
                ],
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['jawaban.no_telepon']);

        // Format +62 diterima (201)
        $this->actingAs($this->pelapor)
            ->postJson('/api/v1/pelapor/pengajuan', [
                'jenis_layanan' => 'konsultasi',
                'jawaban' => [
                    'no_telepon' => '+6281234567890',
                    'kategori' => 'Perdata',
                    'kronologi' => 'Uraian kronologi lengkap minimal sepuluh karakter.',
                ],
            ])
            ->assertStatus(201);

        // Super admin & relawan diizinkan mengelola formulir (200), pelapor ditolak 403
        $superAdmin = User::create([
            'nama' => 'Super Admin Form',
            'email' => 'superadmin-form@test.com',
            'password' => bcrypt('password'),
            'role' => 'super_admin',
        ]);

        $this->actingAs($superAdmin)
            ->getJson('/api/v1/admin/form-pengajuan')
            ->assertOk();

        $this->actingAs($this->adminRelawan)
            ->getJson('/api/v1/admin/form-pengajuan')
            ->assertOk();

        $this->actingAs($this->pelapor)
            ->getJson('/api/v1/admin/form-pengajuan')
            ->assertForbidden();
    }

    public function test_admin_minta_dilengkapi_dan_pelapor_lengkapi_pengajuan(): void
    {
        Storage::fake('local');

        $submitRes = $this->actingAs($this->pelapor)
            ->post('/api/v1/pelapor/pengajuan', [
                'jenis_layanan' => 'bantuan_hukum',
                'jawaban' => [
                    'email' => 'revisi@test.com',
                    'nama_lengkap' => 'Budi Revisi',
                    'umur' => 27,
                    'jenis_kelamin' => 'Laki-laki',
                    'pekerjaan' => 'Mahasiswa',
                    'alamat' => 'Jl. Merdeka No. 9',
                    'no_telepon' => '081234567890',
                    'kategori' => 'Perdata',
                    'kronologi' => 'Kronologi awal perkara sengketa yang perlu dilengkapi.',
                    'saran_diminta' => 'Saran awal',
                    'bantuan_hukum' => 'Konsultasi',
                ],
                'berkas' => [
                    'ktp' => UploadedFile::fake()->create('ktp_lama.jpg', 100, 'image/jpeg'),
                ],
            ]);

        $submitRes->assertStatus(201);
        $pengajuanId = $submitRes->json('id');
        $oldKtpPath = PengajuanJawaban::where('pengajuan_id', $pengajuanId)
            ->where('kunci', 'ktp')
            ->value('berkas_path');
        $this->assertTrue(Storage::disk('local')->exists($oldKtpPath));

        // 1. Admin meminta pelapor melengkapi berkas
        $mintaRes = $this->actingAs($this->adminPengurus)
            ->postJson("/api/v1/admin/pengajuan/{$pengajuanId}/minta-dilengkapi", [
                'catatan' => 'Silakan unggah ulang foto KTP yang lebih jelas dan perbarui saran.',
                'kolom' => ['ktp', 'saran_diminta'],
            ]);

        $mintaRes->assertOk()
            ->assertJsonPath('data.status', 'perlu_dilengkapi')
            ->assertJsonPath('data.catatan_revisi', 'Silakan unggah ulang foto KTP yang lebih jelas dan perbarui saran.')
            ->assertJsonPath('data.kolom_revisi', ['ktp', 'saran_diminta']);

        // Minta dilengkapi lagi pada status bukan diajukan harus ditolak 422
        $this->actingAs($this->adminPengurus)
            ->postJson("/api/v1/admin/pengajuan/{$pengajuanId}/minta-dilengkapi", [
                'catatan' => 'Catatan ulang tidak valid.',
            ])
            ->assertStatus(422);

        // 2. Pelapor lain ditolak 404 saat mencoba melengkapi
        $this->actingAs($this->pelaporLain)
            ->postJson("/api/v1/pelapor/pengajuan/{$pengajuanId}/lengkapi", [
                'jawaban' => ['saran_diminta' => 'Coba ubah'],
            ])
            ->assertNotFound();

        // 3. Mengosongkan kolom wajib saat melengkapi harus ditolak 422
        $this->actingAs($this->pelapor)
            ->postJson("/api/v1/pelapor/pengajuan/{$pengajuanId}/lengkapi", [
                'jawaban' => ['email' => ''],
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['jawaban.email']);

        // 4. Pemilik pengajuan melengkapi kolom yang diminta + unggah KTP pengganti
        $lengkapiRes = $this->actingAs($this->pelapor)
            ->post("/api/v1/pelapor/pengajuan/{$pengajuanId}/lengkapi", [
                'jawaban' => [
                    'saran_diminta' => 'Mohon pendampingan mediasi dan konsultasi lanjutan.',
                    'kategori' => 'Keluarga',
                ],
                'berkas' => [
                    'ktp' => UploadedFile::fake()->create('ktp_baru.jpg', 120, 'image/jpeg'),
                ],
            ]);

        $lengkapiRes->assertOk()
            ->assertJsonPath('status', 'diajukan')
            ->assertJsonPath('kategori', 'Keluarga')
            ->assertJsonPath('catatan_revisi', null)
            ->assertJsonPath('kolom_revisi', null);

        // Berkas KTP lama sudah terhapus dan diganti berkas baru, sedangkan jawaban lama lainnya tetap utuh
        $this->assertFalse(Storage::disk('local')->exists($oldKtpPath));
        $newKtp = PengajuanJawaban::where('pengajuan_id', $pengajuanId)->where('kunci', 'ktp')->first();
        $this->assertEquals('ktp_baru.jpg', $newKtp->nama_berkas);
        $this->assertTrue(Storage::disk('local')->exists($newKtp->berkas_path));
        $this->assertDatabaseHas('pengajuan_jawaban', [
            'pengajuan_id' => $pengajuanId,
            'kunci' => 'nama_lengkap',
            'nilai' => 'Budi Revisi',
        ]);
        $this->assertDatabaseHas('pengajuan_jawaban', [
            'pengajuan_id' => $pengajuanId,
            'kunci' => 'saran_diminta',
            'nilai' => 'Mohon pendampingan mediasi dan konsultasi lanjutan.',
        ]);
        $this->assertDatabaseHas('status_logs', [
            'pengajuan_id' => $pengajuanId,
            'status' => 'diajukan',
            'keterangan' => 'Pelapor melengkapi data.',
        ]);

        // 5. Mengirim lengkapi lagi ketika status sudah kembali diajukan ditolak 422
        $this->actingAs($this->pelapor)
            ->postJson("/api/v1/pelapor/pengajuan/{$pengajuanId}/lengkapi", [
                'jawaban' => ['saran_diminta' => 'Tambahan lagi'],
            ])
            ->assertStatus(422)
            ->assertJsonFragment([
                'message' => 'Pengajuan ini tidak sedang diminta dilengkapi.',
            ]);
    }
}
