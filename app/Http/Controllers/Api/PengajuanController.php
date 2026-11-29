<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Pengajuan;
use App\Models\StatusLog;
use App\Services\PengajuanFormService;
use App\Support\Notifikasi;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class PengajuanController extends Controller
{
    public function __construct(
        protected PengajuanFormService $formService
    ) {}

    // Riwayat: semua pengajuan milik pelapor yang sedang login
    public function index(Request $request)
    {
        return $request->user()->pengajuans()->latest()->get();
    }

    // Ajukan layanan baru
    public function store(Request $request)
    {
        Log::info('--- PAYLOAD PENGAJUAN MOBILE ---', $request->all());

        $user = $request->user();

        // Format formulir dinamis baru (jika payload memiliki 'jawaban' atau 'berkas')
        if ($request->has('jawaban') || $request->hasFile('berkas')) {
            $pengajuan = $this->formService->simpan($request, $user, 'online');

            return response()->json($pengajuan->load('jawaban'), 201);
        }

        // Format formulir lama (kompatibilitas backward)
        $data = $request->validate([
            'jenis_layanan' => ['required', 'in:konsultasi,pengaduan,bantuan_hukum'],
            'jenis_bantuan' => ['required_if:jenis_layanan,bantuan_hukum', 'nullable', 'in:litigasi,non_litigasi'],
            'kategori'      => ['required', 'string', 'max:100'],
            'kronologi'     => ['required', 'string', 'min:10'],
            'dokumen_bukti' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:5120'],
        ]);

        $pengajuan = DB::transaction(function () use ($request, $data, $user) {
            $path = null;
            if ($request->hasFile('dokumen_bukti')) {
                $file = $request->file('dokumen_bukti');
                $ext = $file->getClientOriginalExtension() ?: $file->extension();
                $randomFilename = Str::uuid()->toString() . '.' . $ext;
                $path = $file->storeAs('bukti', $randomFilename, 'local');
            }

            // Nomor tiket: SH-TAHUN-URUTAN, contoh SH-2026-0004
            $tahun = now()->year;
            $urut = Pengajuan::whereYear('created_at', $tahun)->lockForUpdate()->count() + 1;

            $pengajuan = Pengajuan::create([
                'user_id'       => $user->id,
                'no_tiket'      => sprintf('SH-%d-%04d', $tahun, $urut),
                'jenis_layanan' => $data['jenis_layanan'],
                'jenis_bantuan' => $data['jenis_layanan'] === 'bantuan_hukum' ? ($data['jenis_bantuan'] ?? null) : null,
                'kategori'      => $data['kategori'],
                'kronologi'     => $data['kronologi'],
                'dokumen_bukti' => $path,
                'sumber'        => 'online',
                'status'        => 'diajukan',
            ]);

            StatusLog::create([
                'pengajuan_id'  => $pengajuan->id,
                'status'        => 'diajukan',
                'keterangan'    => 'Pengajuan dikirim oleh pelapor.',
                'diupdate_oleh' => $user->id,
            ]);

            return $pengajuan;
        });

        Notifikasi::kePelapor(
            $pengajuan,
            'Permohonan Berhasil Diajukan',
            'Permohonan nomor ' . $pengajuan->no_tiket . ' telah berhasil diajukan dan sedang menunggu verifikasi berkas oleh admin.'
        );
        Notifikasi::keAdmin(
            $pengajuan,
            'Permohonan Baru (' . $pengajuan->no_tiket . ')',
            'Permohonan baru dari ' . ($user->nama ?? 'Pelapor') . ' menunggu verifikasi berkas.'
        );

        return response()->json($pengajuan, 201);
    }

    // Detail + log perkembangan (Disertai relasi user untuk profil pemohon)
    public function show(Request $request, $id)
    {
        return $request->user()->pengajuans()
            ->with([
                'user:id,nama,email',
                'statusLogs' => fn ($q) => $q->latest(),
                'penugasan.advokat:id,nama,foto,spesialisasi',
                'jawaban',
            ])
            ->findOrFail($id);
    }

    // Batalkan: hanya sebelum tahap penanganan
    public function batal(Request $request, $id)
    {
        $data = $request->validate([
            'alasan_batal' => ['required', 'string', 'min:5'],
        ]);

        $pengajuan = $request->user()->pengajuans()->findOrFail($id);

        if (! in_array($pengajuan->status, ['diajukan', 'diverifikasi', 'dianalisis'])) {
            return response()->json([
                'message' => 'Pengajuan yang sudah ditangani, selesai, atau dibatalkan tidak dapat dibatalkan.',
            ], 422);
        }

        DB::transaction(function () use ($pengajuan, $data, $request) {
            $pengajuan->update([
                'status'       => 'dibatalkan',
                'alasan_batal' => $data['alasan_batal'],
            ]);

            StatusLog::create([
                'pengajuan_id'  => $pengajuan->id,
                'status'        => 'dibatalkan',
                'keterangan'    => $data['alasan_batal'],
                'diupdate_oleh' => $request->user()->id,
            ]);
        });

        return $pengajuan->fresh();
    }
}