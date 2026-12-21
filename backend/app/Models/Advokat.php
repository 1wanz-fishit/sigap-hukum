<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Advokat extends Model
{
    protected $fillable = [
        'nama',
        'foto',
        'foto_path',
        'spesialisasi',
        'bio',
        'kontak',
        'telepon',
        'email',
        'status_aktif',
    ];

    protected $casts = [
        'status_aktif' => 'boolean',
    ];

    protected $appends = [
        'foto_url',
        'foto_path',
        'url',
    ];

    public function getFotoPathAttribute()
    {
        return $this->attributes['foto_path'] ?? $this->attributes['foto'] ?? null;
    }

    public function setFotoPathAttribute($value)
    {
        $this->attributes['foto_path'] = $value;
        $this->attributes['foto'] = $value;
    }

    public function getFotoUrlAttribute()
    {
        $foto = $this->foto_path ?? $this->foto;
        if (! $foto) {
            return null;
        }
        if (str_starts_with($foto, 'http://') || str_starts_with($foto, 'https://')) {
            return $foto;
        }
        return asset('storage/' . ltrim($foto, '/'));
    }

    public function getUrlAttribute()
    {
        return $this->getFotoUrlAttribute();
    }

    public function penugasans(): HasMany
    {
        return $this->hasMany(Penugasan::class);
    }
}
