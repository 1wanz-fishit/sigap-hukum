<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class PengajuanJawaban extends Model
{
    protected $table = 'pengajuan_jawaban';

    protected $fillable = [
        'pengajuan_id',
        'form_field_id',
        'kunci',
        'label',
        'tipe',
        'nilai',
        'berkas_path',
        'nama_berkas',
        'ukuran',
    ];

    protected $hidden = [
        'berkas_path',
    ];

    protected $appends = [
        'berkas_url',
    ];

    protected $casts = [
        'pengajuan_id' => 'integer',
        'form_field_id' => 'integer',
        'ukuran' => 'integer',
    ];

    public function getBerkasUrlAttribute(): ?string
    {
        return $this->berkas_path ? url('/api/pengajuan/' . $this->pengajuan_id . '/jawaban/' . $this->id . '/berkas') : null;
    }

    public function pengajuan(): BelongsTo
    {
        return $this->belongsTo(Pengajuan::class);
    }

    public function formField(): BelongsTo
    {
        return $this->belongsTo(FormField::class, 'form_field_id');
    }
}

