<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\StrukturAnggota;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class StrukturPkbhController extends Controller
{
    public function store(Request $request)
    {
        $data = $request->validate([
            'nama' => ['required', 'string', 'max:255'],
            'jabatan' => ['required', 'string', 'max:255'],
            'kelompok' => ['nullable', 'string', 'max:255'],
            'urutan' => ['nullable', 'integer', 'min:0'],
            'foto' => ['nullable', 'image', 'mimes:jpg,jpeg,png', 'max:3072'],
        ]);

        if ($request->hasFile('foto')) {
            $data['foto'] = $request->file('foto')->store('pkbh', 'public');
        }

        $anggota = StrukturAnggota::create($data);

        return response()->json($anggota, 201);
    }

    public function update(Request $request, $id)
    {
        $anggota = StrukturAnggota::find($id);

        $data = $request->validate([
            'nama' => ['sometimes', 'required', 'string', 'max:255'],
            'jabatan' => ['sometimes', 'required', 'string', 'max:255'],
            'kelompok' => ['sometimes', 'nullable', 'string', 'max:255'],
            'urutan' => ['sometimes', 'nullable', 'integer', 'min:0'],
            'foto' => ['sometimes', 'nullable', 'image', 'mimes:jpg,jpeg,png', 'max:3072'],
            'hapus_foto' => ['sometimes', 'nullable'],
        ]);

        if (! $anggota) {
            if ($request->hasFile('foto')) {
                $data['foto'] = $request->file('foto')->store('pkbh', 'public');
            }
            unset($data['hapus_foto']);
            $anggota = StrukturAnggota::create($data);
            return response()->json($anggota, 200);
        }

        if ($request->hasFile('foto')) {
            if ($anggota->foto) {
                Storage::disk('public')->delete($anggota->foto);
            }
            $data['foto'] = $request->file('foto')->store('pkbh', 'public');
        } elseif ($request->boolean('hapus_foto')) {
            if ($anggota->foto) {
                Storage::disk('public')->delete($anggota->foto);
            }
            $data['foto'] = null;
        }

        unset($data['hapus_foto']);

        $anggota->update($data);

        return response()->json($anggota->fresh(), 200);
    }

    public function destroy($id)
    {
        $anggota = StrukturAnggota::find($id);

        if ($anggota) {
            if ($anggota->foto) {
                Storage::disk('public')->delete($anggota->foto);
            }
            $anggota->delete();
        }

        return response()->json(['message' => 'Anggota struktur PKBH dihapus.']);
    }
}

