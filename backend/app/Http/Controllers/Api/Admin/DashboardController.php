<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Analisis;
use App\Models\Pengajuan;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    /**
     * Statistik dashboard untuk Admin & Super Admin.
     */
    public function stats(Request $request)
    {
        $query = Pengajuan::query();

        $totalPengajuan = (clone $query)->count();
        $perluVerifikasi = (clone $query)->whereIn('status', ['diajukan', 'perlu_dilengkapi'])->count();
        $sedangDiproses = (clone $query)->whereIn('status', ['terverifikasi', 'diverifikasi', 'dianalisis', 'penanganan', 'ditangani'])->count();
        $selesai = (clone $query)->where('status', 'selesai')->count();
        $ditolak = (clone $query)->where('status', 'ditolak')->count();

        // Statistik per jenis bantuan (litigasi vs non_litigasi)
        $litigasiPengajuan = (clone $query)->where('jenis_bantuan', 'litigasi')->count();
        $nonLitigasiPengajuan = (clone $query)->where('jenis_bantuan', 'non_litigasi')->count();

        $litigasiAnalisis = Analisis::where('bentuk_bantuan', 'litigasi')->count();
        $nonLitigasiAnalisis = Analisis::where('bentuk_bantuan', 'non_litigasi')->count();

        $litigasiTotal = max($litigasiPengajuan, $litigasiAnalisis);
        $nonLitigasiTotal = max($nonLitigasiPengajuan, $nonLitigasiAnalisis);

        // Statistik per kategori pengaduan
        $kategoriStats = (clone $query)
            ->whereNotNull('kategori')
            ->select('kategori', DB::raw('count(*) as jumlah'))
            ->groupBy('kategori')
            ->pluck('jumlah', 'kategori');

        // 5 pengajuan terbaru yang membutuhkan tindakan verifikasi
        $terbaruPerluVerifikasi = Pengajuan::with('user:id,nama,email,tipe_pelapor')
            ->whereIn('status', ['diajukan', 'perlu_dilengkapi'])
            ->latest()
            ->limit(5)
            ->get();

        return response()->json([
            'rekapitulasi' => [
                'total_pengajuan' => $totalPengajuan,
                'perlu_verifikasi' => $perluVerifikasi,
                'sedang_diproses' => $sedangDiproses,
                'selesai' => $selesai,
                'ditolak' => $ditolak,
            ],
            'total_pengajuan' => $totalPengajuan,
            'perlu_verifikasi' => $perluVerifikasi,
            'sedang_diproses' => $sedangDiproses,
            'selesai' => $selesai,
            'ditolak' => $ditolak,
            'statistik_jenis_bantuan' => [
                'litigasi' => $litigasiTotal,
                'non_litigasi' => $nonLitigasiTotal,
            ],
            'per_jenis_bantuan' => [
                'litigasi' => $litigasiTotal,
                'non_litigasi' => $nonLitigasiTotal,
            ],
            'statistik_kategori' => $kategoriStats,
            'per_kategori' => $kategoriStats,
            'kategori' => $kategoriStats,
            'pengajuan_perlu_verifikasi' => $terbaruPerluVerifikasi,
            'terbaru_perlu_verifikasi' => $terbaruPerluVerifikasi,
        ]);
    }
}

