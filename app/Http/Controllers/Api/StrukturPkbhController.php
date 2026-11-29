<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\StrukturAnggota;

class StrukturPkbhController extends Controller
{
    public function index()
    {
        return StrukturAnggota::orderBy('urutan', 'asc')->orderBy('id', 'asc')->get();
    }
}

