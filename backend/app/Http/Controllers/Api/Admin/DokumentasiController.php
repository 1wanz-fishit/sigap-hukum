<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Dokumentasi;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class DokumentasiController extends Controller
{
    // Daftar dokumentasi. Bisa disaring: ?pengajuan_id=1&jenis=foto
    public function index(Request $request)
    {
        $query = Dokumentasi::with(['pengunggah:id,nama', 'pengajuan:id,no_tiket'])->latest();

        if ($request->filled('pengajuan_id')) {
            $query->where('pengajuan_id', $request->pengajuan_id);
        }
        if ($request->filled('jenis')) {
            $query->where('jenis', $request->jenis);
        }

        return $query->paginate(20);
    }

    public function show($id)
    {
        return Dokumentasi::with(['pengunggah:id,nama', 'pengajuan:id,no_tiket'])->findOrFail($id);
    }

    public function store(Request $request)
    {
        $request->validate(['jenis' => ['required', 'in:foto,berkas']]);

        // Jenis file yang boleh mengikuti jenis dokumentasinya
        $mimes = $request->input('jenis') === 'foto' ? 'jpg,jpeg,png' : 'pdf,doc,docx';

        $data = $request->validate([
            'judul' => ['required', 'string', 'max:255'],
            'jenis' => ['required', 'in:foto,berkas'],
            'pengajuan_id' => ['nullable', 'exists:pengajuans,id'],
            'file' => ['required', 'file', "mimes:$mimes", 'max:10240'],
        ]);

        $dokumentasi = Dokumentasi::create([
            'pengajuan_id' => $data['pengajuan_id'] ?? null,
            'judul' => $data['judul'],
            'jenis' => $data['jenis'],
            'file' => $request->file('file')->store('dokumentasi', 'local'), // penyimpanan privat
            'diunggah_oleh' => $request->user()->id,
        ]);

        return response()->json($dokumentasi, 201);
    }

    // Unduh file. Hanya bisa lewat endpoint ini, dan wajib login sebagai admin
    public function unduh($id)
    {
        $dokumentasi = Dokumentasi::findOrFail($id);

        abort_unless(Storage::disk('local')->exists($dokumentasi->file), 404, 'File tidak ditemukan.');

        $nama = Str::slug($dokumentasi->judul) . '.' . pathinfo($dokumentasi->file, PATHINFO_EXTENSION);

        return Storage::disk('local')->download($dokumentasi->file, $nama);
    }

    public function destroy(Request $request, $id)
    {
        $dokumentasi = Dokumentasi::findOrFail($id);
        $user = $request->user();

        if ($user->role !== 'admin_pengurus' && $dokumentasi->diunggah_oleh !== $user->id) {
            return response()->json([
                'message' => 'Hanya pengunggah atau admin pengurus yang dapat menghapus dokumentasi ini.',
            ], 403);
        }

        Storage::disk('local')->delete($dokumentasi->file);
        $dokumentasi->delete();

        return response()->json(['message' => 'Dokumentasi dihapus.']);
    }
}