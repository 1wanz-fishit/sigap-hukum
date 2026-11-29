<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class StrukturAnggota extends Model
{
    protected $table = 'struktur_anggota';

    protected $fillable = [
        'nama',
        'jabatan',
        'kelompok',
        'foto',
        'urutan',
    ];

    protected $casts = [
        'urutan' => 'integer',
    ];

    protected $appends = [
        'foto_url',
    ];

    public function getFotoUrlAttribute(): ?string
    {
        return $this->foto ? asset('storage/' . $this->foto) : null;
    }
}

