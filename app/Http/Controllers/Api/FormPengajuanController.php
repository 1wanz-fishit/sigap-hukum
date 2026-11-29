<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\FormField;
use App\Models\FormPengaturan;

class FormPengajuanController extends Controller
{
    public function index()
    {
        $pengaturan = FormPengaturan::firstOrCreate([], [
            'judul' => 'Formulir Permohonan Bantuan Hukum',
            'catatan' => 'Siapkan KTP, SKTM, dan dokumen pendukung terkait perkara sebelum mengisi formulir.',
        ]);

        $fields = FormField::where('aktif', true)
            ->orderBy('urutan', 'asc')
            ->orderBy('id', 'asc')
            ->get([
                'id',
                'kunci',
                'label',
                'tipe',
                'petunjuk',
                'pilihan',
                'wajib',
                'banyak',
                'inti',
                'urutan',
            ]);

        return response()->json([
            'pengaturan' => [
                'judul' => $pengaturan->judul,
                'catatan' => $pengaturan->catatan,
            ],
            'fields' => $fields,
        ]);
    }
}

