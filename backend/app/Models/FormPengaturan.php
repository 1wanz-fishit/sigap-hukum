<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class FormPengaturan extends Model
{
    protected $table = 'form_pengaturan';

    protected $fillable = [
        'judul',
        'catatan',
    ];
}

