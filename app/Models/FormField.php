<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class FormField extends Model
{
    protected $table = 'form_fields';

    protected $fillable = [
        'kunci',
        'label',
        'tipe',
        'petunjuk',
        'pilihan',
        'wajib',
        'banyak',
        'aktif',
        'inti',
        'urutan',
    ];

    protected $casts = [
        'pilihan' => 'array',
        'wajib' => 'boolean',
        'banyak' => 'boolean',
        'aktif' => 'boolean',
        'inti' => 'boolean',
        'urutan' => 'integer',
    ];

    public function jawaban(): HasMany
    {
        return $this->hasMany(PengajuanJawaban::class, 'form_field_id');
    }
}

