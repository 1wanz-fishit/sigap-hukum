<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Advokat;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class AdvokatController extends Controller
{
    public function index()
    {
        return Advokat::orderBy('nama')->get();
    }

    public function show($id)
    {
        return Advokat::findOrFail($id);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'nama' => ['required', 'string', 'max:255'],
            'spesialisasi' => ['required', 'string', 'max:255'],
            'bio' => ['nullable', 'string'],
            'kontak' => ['nullable', 'string', 'max:255'],
            'telepon' => ['nullable', 'string', 'max:30'],
            'email' => ['nullable', 'email', 'max:255'],
            'foto' => ['nullable', 'image', 'mimes:jpg,jpeg,png', 'max:2048'],
        ]);

        if (empty($data['kontak']) && ! empty($data['telepon'])) {
            $data['kontak'] = $data['telepon'];
        } elseif (empty($data['telepon']) && ! empty($data['kontak']) && ! str_contains($data['kontak'], '@')) {
            $data['telepon'] = $data['kontak'];
        }

        if ($request->hasFile('foto')) {
            $data['foto'] = $request->file('foto')->store('advokat', 'public');
        }

        return response()->json(Advokat::create($data), 201);
    }

    // Diubah lewat POST (bukan PUT) supaya unggah foto dari aplikasi mobile bisa jalan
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
            'foto' => ['nullable', 'image', 'mimes:jpg,jpeg,png', 'max:2048'],
        ]);

        if (! empty($data['telepon']) && empty($data['kontak'])) {
            $data['kontak'] = $data['telepon'];
        } elseif (! empty($data['kontak']) && ! str_contains($data['kontak'], '@') && empty($data['telepon'])) {
            $data['telepon'] = $data['kontak'];
        }

        if ($request->hasFile('foto')) {
            if ($advokat->foto) {
                Storage::disk('public')->delete($advokat->foto);
            }
            $data['foto'] = $request->file('foto')->store('advokat', 'public');
        }

        $advokat->update($data);

        return $advokat->fresh();
    }

    public function destroy($id)
    {
        $advokat = Advokat::findOrFail($id);

        // Penugasan terhubung ke advokat, jangan sampai riwayat kasus ikut terhapus
        if ($advokat->penugasans()->exists()) {
            return response()->json([
                'message' => 'Advokat yang pernah menangani kasus tidak dapat dihapus.',
            ], 422);
        }

        if ($advokat->foto) {
            Storage::disk('public')->delete($advokat->foto);
        }
        $advokat->delete();

        return response()->json(['message' => 'Profil advokat dihapus.']);
    }
}