<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Pengajuan;
use App\Models\PengajuanJawaban;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\PersonalAccessToken;

class BerkasJawabanController extends Controller
{
    public function unduh(Request $request, $id, $jawabanId)
    {
        $pengajuan = Pengajuan::findOrFail($id);
        $user = $request->user();

        // Dukungan autentikasi via query string token (?token=...)
        if (! $user && $request->filled('token')) {
            $tokenObj = PersonalAccessToken::findToken($request->query('token'));
            if ($tokenObj) {
                $user = $tokenObj->tokenable;
            }
        }

        if (! $user) {
            abort(401, 'Unauthenticated.');
        }

        // Pelapor hanya boleh membuka berkas miliknya sendiri
        if ($user->role === 'pelapor' && $pengajuan->user_id !== $user->id) {
            abort(404);
        }

        $jawaban = PengajuanJawaban::where('pengajuan_id', $pengajuan->id)
            ->where('id', $jawabanId)
            ->firstOrFail();

        abort_unless(
            $jawaban->berkas_path && Storage::disk('local')->exists($jawaban->berkas_path),
            404,
            'Berkas tidak ditemukan.'
        );

        $nama = $jawaban->nama_berkas ?: ($pengajuan->no_tiket . '-' . $jawaban->kunci . '.' . pathinfo($jawaban->berkas_path, PATHINFO_EXTENSION));

        // Jika diminta download langsung
        if ($request->query('download') === '1') {
            return Storage::disk('local')->download($jawaban->berkas_path, $nama);
        }

        // Tampilkan inline untuk gambar dan dokumen agar bisa langsung dipratinjau
        $mime = Storage::disk('local')->mimeType($jawaban->berkas_path) ?: 'application/octet-stream';

        return Storage::disk('local')->response($jawaban->berkas_path, $nama, [
            'Content-Type' => $mime,
            'Content-Disposition' => 'inline; filename="' . $nama . '"',
        ]);
    }
}
