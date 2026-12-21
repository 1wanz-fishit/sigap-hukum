<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Advokat;
use App\Models\Analisis;
use App\Models\Evaluasi;
use App\Models\Pengajuan;
use App\Models\Penugasan;
use App\Models\StatusLog;
use App\Models\User;
use App\Services\PengajuanFormService;
use App\Support\Audit;
use App\Support\Notifikasi;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class PengajuanController extends Controller
{
    // Daftar semua pengajuan. Bisa disaring: ?status=diajukan&jenis_layanan=konsultasi
    public function index(Request $request)
    {
        $query = Pengajuan::with([
            'user:id,nama,email,tipe_pelapor',
            'diinputOleh:id,nama,role',
            'jawaban',
        ])->latest();

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }
        if ($request->filled('jenis_layanan')) {
            $query->where('jenis_layanan', $request->jenis_layanan);
        }
        if ($request->filled('cari')) {
            $cari = trim((string) $request->input('cari'));
            $query->where(function ($q) use ($cari) {
                $q->where('no_tiket', 'like', "%{$cari}%")
                  ->orWhereHas('user', fn ($u) => $u->where('nama', 'like', "%{$cari}%"))
                  ->orWhereHas('jawaban', fn ($j) => $j->where('kunci', 'nama_lengkap')->where('nilai', 'like', "%{$cari}%"));
            });
        }

        return $query->paginate(20);
    }

    // Detail lengkap satu pengajuan
    public function show($id)
    {
        $pengajuan = is_numeric($id)
            ? Pengajuan::where('id', $id)->orWhere('no_tiket', $id)->first()
            : Pengajuan::where('no_tiket', $id)->first();

        if (! $pengajuan) {
            return response()->json([
                'success' => false,
                'message' => 'Data pengajuan tidak ditemukan.',
            ], 404);
        }

        return $pengajuan->load([
            'user:id,nama,email,tipe_pelapor,nim_nip',
            'diinputOleh:id,nama,role',
            'statusLogs' => fn ($q) => $q->latest(),
            'statusLogs.pengupdate:id,nama,role',
            'analisis',
            'advokat',
            'penugasan.advokat',
            'evaluasi',
            'dokumentasis',
            'jawaban',
        ]);
    }

    // Update status pengajuan secara fleksibel (via id database atau no_tiket)
    public function updateStatus(Request $request, $id)
    {
        $pengajuan = is_numeric($id)
            ? Pengajuan::where('id', $id)->orWhere('no_tiket', $id)->first()
            : Pengajuan::where('no_tiket', $id)->first();

        if (! $pengajuan) {
            return response()->json([
                'success' => false,
                'message' => 'Data pengajuan tidak ditemukan.',
            ], 404);
        }

        $data = $request->validate([
            'status' => [
                'required',
                'string',
                'in:diajukan,terverifikasi,diverifikasi,dianalisis,penanganan,ditangani,selesai,ditolak,perlu_dilengkapi,dibatalkan',
            ],
            'catatan_admin' => ['nullable', 'string'],
            'advokat_id' => ['nullable', 'integer', 'exists:advokats,id'],
            'advokat_pendamping' => ['nullable', 'string', 'max:255'],
            'advokat_telepon' => ['nullable', 'string', 'max:30'],
        ]);

        $pengajuan->status = $data['status'];
        if ($request->has('catatan_admin')) {
            $pengajuan->catatan_admin = $data['catatan_admin'];
            if ($data['status'] === 'ditolak' && empty($pengajuan->alasan_tolak)) {
                $pengajuan->alasan_tolak = $data['catatan_admin'];
            }
            if ($data['status'] === 'perlu_dilengkapi' && empty($pengajuan->catatan_revisi)) {
                $pengajuan->catatan_revisi = $data['catatan_admin'];
            }
        }

        $advokatModel = null;
        if (! empty($data['advokat_id'])) {
            $advokatModel = Advokat::find($data['advokat_id']);
        } elseif (! empty($data['advokat_pendamping'])) {
            $advokatModel = Advokat::where('nama', trim($data['advokat_pendamping']))->first();
        }

        if ($request->has('advokat_id')) {
            $pengajuan->advokat_id = $data['advokat_id'];
        } elseif ($advokatModel && empty($pengajuan->advokat_id)) {
            $pengajuan->advokat_id = $advokatModel->id;
        }

        if ($request->has('advokat_pendamping')) {
            $pengajuan->advokat_pendamping = $data['advokat_pendamping'] ?: ($advokatModel?->nama ?? null);
        } elseif ($advokatModel) {
            $pengajuan->advokat_pendamping = $advokatModel->nama;
        }

        if ($request->has('advokat_telepon')) {
            $telInput = trim((string) ($data['advokat_telepon'] ?? ''));
            if ($telInput !== '') {
                $pengajuan->advokat_telepon = $telInput;
            } elseif ($advokatModel) {
                $pengajuan->advokat_telepon = $this->resolveAdvokatPhone($advokatModel);
            } else {
                $pengajuan->advokat_telepon = null;
            }
        } elseif ($advokatModel) {
            $resolvedTel = $this->resolveAdvokatPhone($advokatModel);
            if ($resolvedTel) {
                $pengajuan->advokat_telepon = $resolvedTel;
            }
        }

        $pengajuan->save();

        try {
            StatusLog::create([
                'pengajuan_id' => $pengajuan->id,
                'status' => $pengajuan->status,
                'keterangan' => (!empty($data['catatan_admin'])) ? $data['catatan_admin'] : "Status perkara diubah menjadi {$pengajuan->status}.",
                'diupdate_oleh' => $request->user()?->id,
            ]);
        } catch (\Throwable $e) {
            report($e);
        }

        try {
            Audit::catat(
                'update_status',
                "Status pengajuan {$pengajuan->no_tiket} diubah menjadi '{$pengajuan->status}'.",
                $request->user()?->id
            );
        } catch (\Throwable $e) {
            report($e);
        }

        try {
            $labelStatus = Pengajuan::LABEL_STATUS[$pengajuan->status] ?? ucfirst($pengajuan->status);
            Notifikasi::kePelapor(
                $pengajuan,
                'Status pengajuan diperbarui',
                "{$pengajuan->no_tiket}: {$labelStatus}"
            );
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json([
            'success' => true,
            'message' => 'Status perkara berhasil diperbarui.',
            'data' => $pengajuan->fresh([
                'user:id,nama,email,tipe_pelapor,nim_nip',
                'diinputOleh:id,nama,role',
                'statusLogs' => fn ($q) => $q->latest(),
                'statusLogs.pengupdate:id,nama,role',
                'analisis',
                'advokat',
                'penugasan.advokat',
                'evaluasi',
                'dokumentasis',
                'jawaban',
            ]),
        ]);
    }

    // Input formulir offline oleh admin
    public function store(Request $request, PengajuanFormService $formService)
    {
        $admin = $request->user();

        // 1. Validasi pelapor_id jika disediakan
        if ($request->filled('pelapor_id')) {
            $pelapor = User::find($request->input('pelapor_id'));
            if (! $pelapor || $pelapor->role !== 'pelapor') {
                return response()->json([
                    'message' => 'Pelapor tidak valid.',
                ], 422);
            }
        } else {
            $namaPemohon = $request->input('jawaban.nama_lengkap');
            if (empty($namaPemohon) || trim((string) $namaPemohon) === '') {
                return response()->json([
                    'message' => 'Nama pemohon wajib diisi.',
                ], 422);
            }
        }

        // 2. Normalisasi berkas dan validasi field formulir
        $activeFields = $formService->getActiveFields();
        $formService->normalizeFiles($request, $activeFields);
        $rules = $formService->buildValidationRules($activeFields, [
            'pelapor_id' => ['nullable', 'integer'],
        ]);
        $request->validate($rules);

        // 3. Buat akun pelapor baru jika pelapor_id kosong
        if (! isset($pelapor)) {
            $pelapor = User::create([
                'nama' => trim($request->input('jawaban.nama_lengkap')),
                'email' => 'offline-' . Str::uuid()->toString() . '@pkbh.invalid',
                'password' => Hash::make(Str::random(40)),
                'role' => 'pelapor',
                'tipe_pelapor' => 'masyarakat',
                'akun_offline' => true,
            ]);
        }

        // 4. Simpan pengajuan dengan sumber offline
        $pengajuan = $formService->simpan(
            $request,
            $pelapor,
            'offline',
            $admin
        );

        Audit::catat(
            'input_offline',
            "Admin menginput pengajuan offline baru dengan nomor tiket {$pengajuan->no_tiket}.",
            $admin->id
        );

        return response()->json($pengajuan->load(['jawaban', 'user']), 201);
    }

    // Tahap 2 PKBH: verifikasi
    public function verifikasi(Request $request, $id)
    {
        $data = $request->validate([
            'keterangan' => ['nullable', 'string', 'max:500'],
            'catatan' => ['nullable', 'string', 'max:500'],
        ]);

        $pengajuan = $this->findPengajuanOrFail($id);

        if ($pengajuan->status !== 'diajukan') {
            return response()->json([
                'message' => 'Verifikasi hanya bisa dilakukan pada pengajuan berstatus diajukan.',
            ], 422);
        }

        $ket = $data['keterangan'] ?? $data['catatan'] ?? 'Data lengkap dan layak, pengajuan diverifikasi.';

        DB::transaction(function () use ($pengajuan, $ket, $request) {
            $pengajuan->update([
                'catatan_revisi' => null,
                'kolom_revisi' => null,
                'catatan_admin' => $ket,
            ]);
            $this->ubahStatus(
                $pengajuan, 'diverifikasi',
                $ket,
                $request->user()->id
            );
        });

        return $pengajuan->fresh();
    }

    // Minta pelapor melengkapi data / berkas yang kurang
    public function mintaDilengkapi(Request $request, $id)
    {
        $pengajuan = $this->findPengajuanOrFail($id);

        if ($pengajuan->status !== 'diajukan') {
            return response()->json([
                'message' => 'Permintaan melengkapi data hanya valid pada pengajuan berstatus diajukan.',
            ], 422);
        }

        $data = $request->validate([
            'catatan' => ['required', 'string', 'min:5', 'max:1000'],
            'kolom' => ['nullable', 'array'],
            'kolom.*' => ['string', Rule::exists('form_fields', 'kunci')],
        ], [
            'catatan.required' => 'Catatan revisi wajib diisi.',
            'catatan.min' => 'Catatan revisi minimal 5 karakter.',
            'kolom.*.exists' => 'Salah satu kolom yang dipilih tidak ditemukan pada formulir.',
        ]);

        $catatan = trim($data['catatan']);
        $kolom = array_values(array_unique(array_filter(array_map('strval', $data['kolom'] ?? []))));

        DB::transaction(function () use ($pengajuan, $catatan, $kolom, $request) {
            $pengajuan->update([
                'status' => 'perlu_dilengkapi',
                'catatan_revisi' => $catatan,
                'kolom_revisi' => $kolom,
                'catatan_admin' => $catatan,
            ]);

            StatusLog::create([
                'pengajuan_id' => $pengajuan->id,
                'status' => 'perlu_dilengkapi',
                'keterangan' => $catatan,
                'diupdate_oleh' => $request->user()->id,
            ]);
        });

        try {
            Audit::catat(
                'minta_dilengkapi',
                "Admin meminta pelapor melengkapi pengajuan {$pengajuan->no_tiket}.",
                $request->user()?->id
            );
        } catch (\Throwable $e) {
            report($e);
        }

        try {
            Notifikasi::kePelapor(
                $pengajuan,
                'Pengajuan perlu dilengkapi',
                "{$pengajuan->no_tiket}: {$catatan}"
            );
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json([
            'success' => true,
            'message' => 'Permintaan melengkapi berkas telah dikirim ke pelapor.',
            'data' => $pengajuan->fresh([
                'user:id,nama,email,tipe_pelapor,nim_nip',
                'diinputOleh:id,nama,role',
                'statusLogs' => fn ($q) => $q->latest(),
                'statusLogs.pengupdate:id,nama,role',
                'jawaban',
            ]),
        ]);
    }

    // Tahap 3 PKBH: analisis kasus & rekomendasi penanganan
    public function analisis(Request $request, $id)
    {
        $data = $request->validate([
            'ringkasan_kasus' => ['required', 'string', 'min:10'],
            'rekomendasi' => ['required', 'string', 'min:10'],
            'bentuk_bantuan' => ['required', 'in:litigasi,non_litigasi'],
        ]);

        $pengajuan = $this->findPengajuanOrFail($id);

        if (! in_array($pengajuan->status, ['diverifikasi', 'terverifikasi'])) {
            return response()->json([
                'message' => 'Analisis hanya bisa dibuat pada pengajuan berstatus diverifikasi.',
            ], 422);
        }

        DB::transaction(function () use ($pengajuan, $data, $request) {
            Analisis::create($data + [
                'pengajuan_id' => $pengajuan->id,
                'dibuat_oleh' => $request->user()->id,
            ]);

            $this->ubahStatus(
                $pengajuan, 'dianalisis',
                'Analisis kasus dan rekomendasi penanganan selesai disusun.',
                $request->user()->id
            );
        });

        return $pengajuan->fresh()->load('analisis');
    }
    // Tahap 4 PKBH: pemberian bantuan hukum, kasus diserahkan ke advokat
    public function penugasan(Request $request, $id)
    {
        $data = $request->validate([
            'advokat_id' => ['required', 'exists:advokats,id'],
            'tanggal_mulai' => ['nullable', 'date'],
            'catatan' => ['nullable', 'string', 'max:500'],
        ]);

        $pengajuan = $this->findPengajuanOrFail($id);

        if ($pengajuan->status !== 'dianalisis') {
            return response()->json([
                'message' => 'Penugasan advokat hanya bisa dilakukan pada pengajuan berstatus dianalisis.',
            ], 422);
        }

        DB::transaction(function () use ($pengajuan, $data, $request) {
            $advokatModel = Advokat::find($data['advokat_id']);
            if ($advokatModel) {
                $pengajuan->update([
                    'advokat_id' => $advokatModel->id,
                    'advokat_pendamping' => $advokatModel->nama,
                    'advokat_telepon' => $this->resolveAdvokatPhone($advokatModel),
                ]);
            }

            Penugasan::create([
                'pengajuan_id' => $pengajuan->id,
                'advokat_id' => $data['advokat_id'],
                'tanggal_mulai' => $data['tanggal_mulai'] ?? now()->toDateString(),
                'catatan' => $data['catatan'] ?? null,
            ]);

            $this->ubahStatus(
                $pengajuan, 'ditangani',
                'Kasus diserahkan kepada advokat untuk ditangani.',
                $request->user()->id
            );
        });

        return $pengajuan->fresh()->load('penugasan.advokat');
    }

    // Catat perkembangan penanganan (status tetap 'ditangani')
    public function progres(Request $request, $id)
    {
        $data = $request->validate([
            'keterangan' => ['required', 'string', 'min:5', 'max:1000'],
        ]);

        $pengajuan = $this->findPengajuanOrFail($id);

        if (! in_array($pengajuan->status, ['ditangani', 'penanganan'])) {
            return response()->json([
                'message' => 'Progres hanya bisa dicatat pada pengajuan berstatus ditangani.',
            ], 422);
        }

        StatusLog::create([
            'pengajuan_id' => $pengajuan->id,
            'status' => $pengajuan->status,
            'keterangan' => $data['keterangan'],
            'diupdate_oleh' => $request->user()->id,
        ]);

        return $pengajuan->load(['statusLogs' => fn ($q) => $q->latest()]);
    }

    // Tahap 5 PKBH: evaluasi & tindak lanjut, kasus ditutup
    public function evaluasi(Request $request, $id)
    {
        $data = $request->validate([
            'hasil_evaluasi' => ['required', 'string', 'min:10'],
            'tindak_lanjut' => ['nullable', 'string'],
        ]);

        $pengajuan = $this->findPengajuanOrFail($id);

        if (! in_array($pengajuan->status, ['ditangani', 'penanganan'])) {
            return response()->json([
                'message' => 'Evaluasi hanya bisa dibuat pada pengajuan berstatus ditangani.',
            ], 422);
        }

        DB::transaction(function () use ($pengajuan, $data, $request) {
            Evaluasi::create($data + [
                'pengajuan_id' => $pengajuan->id,
                'dibuat_oleh' => $request->user()->id,
            ]);

            $this->ubahStatus(
                $pengajuan, 'selesai',
                'Evaluasi selesai disusun, kasus ditutup.',
                $request->user()->id
            );
        });

        return $pengajuan->fresh()->load('evaluasi');
    }

    private function resolveAdvokatPhone(?Advokat $advokat): ?string
    {
        if (! $advokat) {
            return null;
        }
        $telepon = trim((string) ($advokat->telepon ?? ''));
        if ($telepon !== '') {
            return $telepon;
        }
        $kontak = trim((string) ($advokat->kontak ?? ''));
        if ($kontak !== '' && ! str_contains($kontak, '@')) {
            return $kontak;
        }
        return null;
    }

    private function findPengajuanOrFail($id): Pengajuan
    {
        return is_numeric($id)
            ? Pengajuan::where('id', $id)->orWhere('no_tiket', $id)->firstOrFail()
            : Pengajuan::where('no_tiket', $id)->firstOrFail();
    }
    // Tolak permohonan bantuan hukum oleh admin
    public function tolak(Request $request, $id)
    {
        $data = $request->validate([
            'alasan' => ['required', 'string', 'min:3', 'max:1000'],
        ]);

        $pengajuan = is_numeric($id)
            ? Pengajuan::where('id', $id)->orWhere('no_tiket', $id)->firstOrFail()
            : Pengajuan::where('no_tiket', $id)->firstOrFail();

        $alasan = $data['alasan'];
        $pengajuan->status = 'ditolak';
        $pengajuan->alasan_tolak = $alasan;
        $pengajuan->catatan_revisi = null;
        $pengajuan->kolom_revisi = null;
        $pengajuan->catatan_admin = $alasan;
        $pengajuan->save();

        try {
            StatusLog::create([
                'pengajuan_id' => $pengajuan->id,
                'status' => 'ditolak',
                'keterangan' => 'Permohonan ditolak. Alasan: ' . $alasan,
                'diupdate_oleh' => $request->user()?->id,
            ]);
        } catch (\Throwable $e) {
            report($e);
        }

        try {
            Audit::catat(
                'tolak_pengajuan',
                "Admin menolak pengajuan {$pengajuan->no_tiket}. Alasan: {$alasan}",
                $request->user()?->id
            );
        } catch (\Throwable $e) {
            report($e);
        }

        try {
            Notifikasi::kePelapor(
                $pengajuan,
                "Permohonan Ditolak (#{$pengajuan->no_tiket})",
                "Permohonan Anda ditolak oleh admin PKBH. Alasan: " . $alasan
            );
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json([
            'success' => true,
            'message' => 'Permohonan berhasil ditolak.',
            'data' => $pengajuan->fresh([
                'user:id,nama,email,tipe_pelapor,nim_nip',
                'statusLogs' => fn ($q) => $q->latest(),
            ]),
        ]);
    }

    // Ubah status sekaligus catat ke log riwayat
    private function ubahStatus(Pengajuan $pengajuan, string $status, string $keterangan, int $adminId): void
    {
        $pengajuan->update(['status' => $status]);

        StatusLog::create([
            'pengajuan_id' => $pengajuan->id,
            'status' => $status,
            'keterangan' => $keterangan,
            'diupdate_oleh' => $adminId,
        ]);

        Audit::catat(
            $status === 'diverifikasi' ? 'verifikasi' : 'ubah_status',
            "Status pengajuan {$pengajuan->no_tiket} diubah menjadi '{$status}'. Keterangan: {$keterangan}",
            $adminId
        );

        try {
            Notifikasi::kePelapor(
                $pengajuan,
                "Pembaruan Perkara #{$pengajuan->no_tiket}",
                $keterangan
            );
        } catch (\Throwable $e) {
            report($e);
        }
    }
}