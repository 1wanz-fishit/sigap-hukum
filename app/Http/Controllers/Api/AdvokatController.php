<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Advokat;

class AdvokatController extends Controller
{
    // Kolom yang boleh dilihat pelapor. 'kontak' sengaja tidak disertakan
    private const KOLOM = ['id', 'nama', 'foto', 'foto_path', 'spesialisasi', 'bio', 'status_aktif'];

    public function index()
    {
        return Advokat::select(self::KOLOM)->where(function ($q) { $q->where('status_aktif', true)->orWhereNull('status_aktif'); })->orderBy('nama')->get();
    }

    public function show($id)
    {
        return Advokat::select(self::KOLOM)->findOrFail($id);
    }
}