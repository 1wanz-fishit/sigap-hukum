<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class ProfilPkbh extends Model
{
    protected $table = 'profil_pkbh';

    protected $fillable = [
        'nama_ketua',
        'jabatan_ketua',
        'foto_ketua',
        'sambutan',
        'tentang',
        'visi',
        'misi',
        'alamat',
        'kontak',
        'gambar_struktur',
    ];

    protected $appends = [
        'foto_ketua_url',
        'gambar_struktur_url',
    ];

    public function getFotoKetuaUrlAttribute(): ?string
    {
        return $this->foto_ketua ? asset('storage/' . $this->foto_ketua) : null;
    }

    public function getGambarStrukturUrlAttribute(): ?string
    {
        return $this->gambar_struktur ? asset('storage/' . $this->gambar_struktur) : null;
    }
}

