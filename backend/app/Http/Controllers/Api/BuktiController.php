<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Pengajuan;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class BuktiController extends Controller
{
    public function unduh(Request $request, $id)
    {
        $pengajuan = Pengajuan::findOrFail($id);
        $user = $request->user();

        // Pelapor hanya boleh membuka bukti miliknya sendiri (milik orang lain pura-pura tidak ada)
        if ($user->role === 'pelapor' && $pengajuan->user_id !== $user->id) {
            abort(404);
        }

        abort_unless(
            $pengajuan->dokumen_bukti && Storage::disk('local')->exists($pengajuan->dokumen_bukti),
            404,
            'Bukti tidak ditemukan.'
        );

        $nama = $pengajuan->no_tiket . '-bukti.' . pathinfo($pengajuan->dokumen_bukti, PATHINFO_EXTENSION);

        return Storage::disk('local')->download($pengajuan->dokumen_bukti, $nama);
    }
}