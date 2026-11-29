<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\ProfilPkbh;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ProfilPkbhController extends Controller
{
    public function update(Request $request)
    {
        $request->validate([
            'nama_ketua' => ['sometimes', 'nullable', 'string', 'max:255'],
            'jabatan_ketua' => ['sometimes', 'nullable', 'string', 'max:255'],
            'sambutan' => ['sometimes', 'nullable', 'string', 'max:10000'],
            'tentang' => ['sometimes', 'nullable', 'string', 'max:10000'],
            'visi' => ['sometimes', 'nullable', 'string', 'max:10000'],
            'misi' => ['sometimes', 'nullable', 'string', 'max:10000'],
            'alamat' => ['sometimes', 'nullable', 'string', 'max:255'],
            'kontak' => ['sometimes', 'nullable', 'string', 'max:255'],
            'foto_ketua' => ['sometimes', 'nullable', 'image', 'mimes:jpg,jpeg,png', 'max:3072'],
            'gambar_struktur' => ['sometimes', 'nullable', 'image', 'mimes:jpg,jpeg,png', 'max:3072'],
            'hapus_foto_ketua' => ['sometimes', 'nullable'],
            'hapus_gambar_struktur' => ['sometimes', 'nullable'],
        ]);

        $profil = ProfilPkbh::firstOrCreate([], [
            'jabatan_ketua' => 'Ketua PKBH',
        ]);

        $fields = [
            'nama_ketua',
            'jabatan_ketua',
            'sambutan',
            'tentang',
            'visi',
            'misi',
            'alamat',
            'kontak',
        ];

        foreach ($fields as $field) {
            if ($request->has($field)) {
                $profil->{$field} = $request->input($field);
            }
        }

        if ($request->hasFile('foto_ketua')) {
            if ($profil->foto_ketua) {
                Storage::disk('public')->delete($profil->foto_ketua);
            }
            $profil->foto_ketua = $request->file('foto_ketua')->store('pkbh', 'public');
        } elseif ($request->boolean('hapus_foto_ketua')) {
            if ($profil->foto_ketua) {
                Storage::disk('public')->delete($profil->foto_ketua);
            }
            $profil->foto_ketua = null;
        }

        if ($request->hasFile('gambar_struktur')) {
            if ($profil->gambar_struktur) {
                Storage::disk('public')->delete($profil->gambar_struktur);
            }
            $profil->gambar_struktur = $request->file('gambar_struktur')->store('pkbh', 'public');
        } elseif ($request->boolean('hapus_gambar_struktur')) {
            if ($profil->gambar_struktur) {
                Storage::disk('public')->delete($profil->gambar_struktur);
            }
            $profil->gambar_struktur = null;
        }

        $profil->save();

        return $profil->fresh();
    }

    public function store(Request $request)
    {
        return $this->update($request);
    }
}

