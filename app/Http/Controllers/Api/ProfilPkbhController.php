<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\ProfilPkbh;

class ProfilPkbhController extends Controller
{
    public function show()
    {
        return ProfilPkbh::firstOrCreate([], [
            'jabatan_ketua' => 'Ketua PKBH',
        ]);
    }

    public function index()
    {
        return $this->show();
    }
}

