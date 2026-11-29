<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Dokumentasi;
use App\Support\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class DokumentasiController extends Controller
{
    /**
     * Mengambil daftar dokumentasi (dapat difilter per pengajuan_id atau publik).
     */
    public function index(Request $request)
    {
        $query = Dokumentasi::with([
            'pengunggah:id,nama',
            'pengajuan:id,no_tiket,kategori',
        ])->latest();

        if ($request->filled('pengajuan_id')) {
            $query->where('pengajuan_id', $request->pengajuan_id);
        }

        if ($request->boolean('publik') || $request->input('publik') === 'true' || $request->input('publik') === '1') {
            $query->whereNull('pengajuan_id');
        }

        if ($request->filled('jenis')) {
            $query->where('jenis', $request->jenis);
        }

        $perPage = min(100, max(1, (int) $request->input('per_page', 20)));

        return response()->json($query->paginate($perPage));
    }

    /**
     * Detail satu dokumentasi.
     */
    public function show($id)
    {
        $dokumentasi = Dokumentasi::with([
            'pengunggah:id,nama',
            'pengajuan:id,no_tiket',
        ])->findOrFail($id);

        return response()->json($dokumentasi);
    }

    /**
     * Upload file dokumentasi perkara oleh Admin/Super Admin.
     */
    public function store(Request $request)
    {
        $request->validate([
            'jenis' => ['required', 'in:foto,berkas'],
        ]);

        $mimes = $request->input('jenis') === 'foto' ? 'jpg,jpeg,png,webp' : 'pdf,doc,docx,xls,xlsx,txt';

        $data = $request->validate([
            'judul' => ['required', 'string', 'max:255'],
            'jenis' => ['required', 'in:foto,berkas'],
            'pengajuan_id' => ['nullable', 'exists:pengajuans,id'],
            'file' => ['required_without_all:berkas,dokumen', 'file', "mimes:{$mimes}", 'max:10240'],
            'berkas' => ['nullable', 'file', "mimes:{$mimes}", 'max:10240'],
            'dokumen' => ['nullable', 'file', "mimes:{$mimes}", 'max:10240'],
        ]);

        $uploadedFile = $request->file('file') ?? $request->file('berkas') ?? $request->file('dokumen');
        $storedPath = $uploadedFile->store('dokumentasi', 'public');

        $dokumentasi = Dokumentasi::create([
            'pengajuan_id' => $data['pengajuan_id'] ?? null,
            'judul' => $data['judul'],
            'jenis' => $data['jenis'],
            'file' => $storedPath,
            'file_path' => $storedPath,
            'diunggah_oleh' => $request->user()->id,
        ]);

        Audit::catat(
            'unggah_dokumentasi',
            "Dokumentasi '{$dokumentasi->judul}' ({$dokumentasi->jenis}) diunggah oleh " . $request->user()->nama . '.',
            $request->user()->id
        );

        return response()->json($dokumentasi->load('pengunggah:id,nama'), 201);
    }

    /**
     * Hapus berkas dokumentasi oleh Admin/Super Admin.
     */
    public function destroy(Request $request, $id)
    {
        $dokumentasi = Dokumentasi::findOrFail($id);

        if ($dokumentasi->file) {
            Storage::disk('public')->delete($dokumentasi->file);
            Storage::disk('local')->delete($dokumentasi->file);
        }
        if ($dokumentasi->file_path && $dokumentasi->file_path !== $dokumentasi->file) {
            Storage::disk('public')->delete($dokumentasi->file_path);
            Storage::disk('local')->delete($dokumentasi->file_path);
        }

        Audit::catat(
            'hapus_dokumentasi',
            "Dokumentasi '{$dokumentasi->judul}' dihapus oleh " . $request->user()->nama . '.',
            $request->user()->id
        );

        $dokumentasi->delete();

        return response()->json([
            'message' => 'Berkas dokumentasi berhasil dihapus.',
        ]);
    }
}

