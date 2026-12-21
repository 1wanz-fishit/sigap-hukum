<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Controllers\Controller;
use App\Models\Advokat;
use App\Support\Audit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class AdvokatController extends Controller
{
    /**
     * Mengambil daftar advokat/konsultan PKBH yang aktif.
     */
    public function index(Request $request)
    {
        $query = Advokat::query()->orderBy('nama');

        // Secara default hanya menampilkan advokat yang berstatus aktif
        if (! $request->boolean('semua')) {
            $query->where(function ($q) {
                $q->where('status_aktif', true)
                  ->orWhereNull('status_aktif');
            });
        }

        if ($request->filled('spesialisasi')) {
            $query->where('spesialisasi', 'like', "%{$request->spesialisasi}%");
        }

        return response()->json($query->get());
    }

    /**
     * Detail satu advokat.
     */
    public function show($id)
    {
        $advokat = Advokat::findOrFail($id);

        return response()->json($advokat);
    }

    /**
     * Admin menambah data advokat baru (lengkap dengan upload foto).
     */
    public function store(Request $request)
    {
        $data = $request->validate([
            'nama' => ['required', 'string', 'max:255'],
            'spesialisasi' => ['required', 'string', 'max:255'],
            'bio' => ['nullable', 'string'],
            'kontak' => ['nullable', 'string', 'max:255'],
            'telepon' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:255'],
            'status_aktif' => ['nullable', 'boolean'],
            'foto' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'foto_path' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);

        if (empty($data['kontak']) && ! empty($data['telepon'])) {
            $data['kontak'] = $data['telepon'];
        } elseif (empty($data['telepon']) && ! empty($data['kontak']) && ! str_contains($data['kontak'], '@')) {
            $data['telepon'] = $data['kontak'];
        }

        $photoFile = $request->file('foto') ?? $request->file('foto_path');
        if ($photoFile) {
            $storedPath = $photoFile->store('advokat', 'public');
            $data['foto'] = $storedPath;
            $data['foto_path'] = $storedPath;
        }

        $data['status_aktif'] = $request->has('status_aktif') ? $request->boolean('status_aktif') : true;

        $advokat = Advokat::create($data);

        Audit::catat(
            'tambah_advokat',
            "Advokat baru '{$advokat->nama}' ditambahkan oleh " . $request->user()->nama . '.',
            $request->user()->id
        );

        return response()->json($advokat, 201);
    }

    /**
     * Admin memperbarui data profil advokat.
     */
    public function update(Request $request, $id)
    {
        $advokat = Advokat::findOrFail($id);

        $data = $request->validate([
            'nama' => ['sometimes', 'required', 'string', 'max:255'],
            'spesialisasi' => ['sometimes', 'required', 'string', 'max:255'],
            'bio' => ['nullable', 'string'],
            'kontak' => ['nullable', 'string', 'max:255'],
            'telepon' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:255'],
            'status_aktif' => ['nullable', 'boolean'],
            'foto' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
            'foto_path' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);

        if (array_key_exists('telepon', $data) && ! empty($data['telepon']) && empty($data['kontak'])) {
            $data['kontak'] = $data['telepon'];
        } elseif (! empty($data['kontak']) && ! str_contains($data['kontak'], '@') && empty($data['telepon'])) {
            $data['telepon'] = $data['kontak'];
        }

        $photoFile = $request->file('foto') ?? $request->file('foto_path');
        if ($photoFile) {
            if ($advokat->foto) {
                Storage::disk('public')->delete($advokat->foto);
            }
            if ($advokat->foto_path && $advokat->foto_path !== $advokat->foto) {
                Storage::disk('public')->delete($advokat->foto_path);
            }

            $storedPath = $photoFile->store('advokat', 'public');
            $data['foto'] = $storedPath;
            $data['foto_path'] = $storedPath;
        }

        if ($request->has('status_aktif')) {
            $data['status_aktif'] = $request->boolean('status_aktif');
        }

        $advokat->update($data);

        Audit::catat(
            'update_advokat',
            "Data profil advokat '{$advokat->nama}' diperbarui oleh " . $request->user()->nama . '.',
            $request->user()->id
        );

        return response()->json($advokat->fresh());
    }

    /**
     * Admin menghapus/menonaktifkan advokat.
     */
    public function destroy(Request $request, $id)
    {
        $advokat = Advokat::findOrFail($id);

        // Jika pernah menangani penugasan kasus, nonaktifkan statusnya agar riwayat penanganan aman
        if ($advokat->penugasans()->exists()) {
            $advokat->update(['status_aktif' => false]);

            Audit::catat(
                'nonaktifkan_advokat',
                "Advokat '{$advokat->nama}' dinonaktifkan karena memiliki riwayat perkara.",
                $request->user()->id
            );

            return response()->json([
                'message' => 'Advokat memiliki riwayat penanganan perkara sehingga statusnya dinonaktifkan.',
                'status_aktif' => false,
            ]);
        }

        if ($advokat->foto) {
            Storage::disk('public')->delete($advokat->foto);
        }
        if ($advokat->foto_path && $advokat->foto_path !== $advokat->foto) {
            Storage::disk('public')->delete($advokat->foto_path);
        }

        $nama = $advokat->nama;
        $advokat->delete();

        Audit::catat(
            'hapus_advokat',
            "Advokat '{$nama}' berhasil dihapus dari sistem oleh " . $request->user()->nama . '.',
            $request->user()->id
        );

        return response()->json([
            'message' => 'Advokat berhasil dihapus.',
        ]);
    }
}

