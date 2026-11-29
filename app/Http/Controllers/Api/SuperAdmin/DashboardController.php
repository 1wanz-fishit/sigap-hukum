<?php

namespace App\Http\Controllers\Api\SuperAdmin;

use App\Http\Controllers\Controller;
use App\Models\Pengajuan;
use App\Models\StatusLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DashboardController extends Controller
{
    // Rekap pengajuan. Bisa disaring periode: ?dari=2026-10-01&sampai=2026-10-31
    public function index(Request $request)
    {
        $request->validate([
            'dari' => ['nullable', 'date'],
            'sampai' => ['nullable', 'date', 'after_or_equal:dari'],
        ]);

        $query = Pengajuan::query();
        if ($request->filled('dari')) {
            $query->whereDate('created_at', '>=', $request->dari);
        }
        if ($request->filled('sampai')) {
            $query->whereDate('created_at', '<=', $request->sampai);
        }

        // Hitung jumlah pengajuan untuk tiap nilai pada satu kolom
        $hitung = function (string $kolom) use ($query) {
            return (clone $query)
                ->whereNotNull($kolom)
                ->select($kolom, DB::raw('count(*) as jumlah'))
                ->groupBy($kolom)
                ->pluck('jumlah', $kolom);
        };

        return [
            'total' => (clone $query)->count(),
            'per_status' => $hitung('status'),
            'per_layanan' => $hitung('jenis_layanan'),
            'per_jenis_bantuan' => $hitung('jenis_bantuan'),
            'per_sumber' => $hitung('sumber'),
            'per_bulan' => (clone $query)
                ->select(DB::raw("DATE_FORMAT(created_at, '%Y-%m') as bulan"), DB::raw('count(*) as jumlah'))
                ->groupBy('bulan')
                ->orderBy('bulan')
                ->orderBy('bulan')
                ->toBase()
                ->get(),
        ];
    }

    // Log riwayat status dari semua pengajuan. Bisa disaring: ?pengajuan_id=1&diupdate_oleh=2
    public function logStatus(Request $request)
    {
        $query = StatusLog::with(['pengupdate:id,nama,role', 'pengajuan:id,no_tiket'])
            ->orderByDesc('id');

        if ($request->filled('pengajuan_id')) {
            $query->where('pengajuan_id', $request->pengajuan_id);
        }
        if ($request->filled('diupdate_oleh')) {
            $query->where('diupdate_oleh', $request->diupdate_oleh);
        }

        return $query->paginate(20);
    }
}