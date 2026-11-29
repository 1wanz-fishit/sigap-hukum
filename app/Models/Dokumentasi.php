<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Dokumentasi extends Model
{
    protected $fillable = [
        'pengajuan_id',
        'judul',
        'jenis',
        'file',
        'file_path',
        'diunggah_oleh',
    ];

    protected $hidden = [
        'file',
    ];

    protected $appends = [
        'file_path',
        'file_url',
        'url',
        'unduh_url',
    ];

    public function getFilePathAttribute()
    {
        return $this->attributes['file_path'] ?? $this->attributes['file'] ?? null;
    }

    public function setFilePathAttribute($value)
    {
        $this->attributes['file_path'] = $value;
        $this->attributes['file'] = $value;
    }

    public function getFileUrlAttribute()
    {
        $file = $this->file_path ?? $this->file;
        if (! $file) {
            return null;
        }
        if (str_starts_with($file, 'http://') || str_starts_with($file, 'https://')) {
            return $file;
        }
        return asset('storage/' . ltrim($file, '/'));
    }

    public function getUrlAttribute()
    {
        return $this->getFileUrlAttribute();
    }

    public function getUnduhUrlAttribute()
    {
        return url('/api/admin/dokumentasi/' . $this->id . '/unduh');
    }

    public function pengajuan()
    {
        return $this->belongsTo(Pengajuan::class);
    }

    public function pengunggah()
    {
        return $this->belongsTo(User::class, 'diunggah_oleh');
    }
}
