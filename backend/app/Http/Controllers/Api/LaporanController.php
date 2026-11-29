<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Analisis;
use App\Models\Pengajuan;
use App\Models\Penugasan;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\StreamedResponse;

class LaporanController extends Controller
{
    /**
     * Ringkasan statistik pengajuan untuk laporan
     */
    public function ringkasan(Request $request)
    {
        $request->validate([
            'dari' => ['nullable', 'date'],
            'sampai' => ['nullable', 'date', 'after_or_equal:dari'],
        ]);

        $baseQuery = Pengajuan::query();

        if ($request->filled('dari')) {
            $baseQuery->whereDate('pengajuans.created_at', '>=', $request->dari);
        }
        if ($request->filled('sampai')) {
            $baseQuery->whereDate('pengajuans.created_at', '<=', $request->sampai);
        }

        $total = (clone $baseQuery)->count();
        $selesai = (clone $baseQuery)->where('status', 'selesai')->count();
        $ditolak = (clone $baseQuery)->where('status', 'ditolak')->count();
        $dibatalkan = (clone $baseQuery)->where('status', 'dibatalkan')->count();
        $berjalan = max(0, $total - $selesai - $ditolak - $dibatalkan);

        // Rata-rata hari selesai dari created_at pengajuan ke created_at evaluasi
        $pengajuanSelesai = (clone $baseQuery)
            ->where('status', 'selesai')
            ->with('evaluasi:id,pengajuan_id,created_at')
            ->get(['id', 'status', 'created_at']);

        $rataRataHariSelesai = null;
        if ($pengajuanSelesai->isNotEmpty()) {
            $totalHari = 0;
            $countEvaluasi = 0;

            foreach ($pengajuanSelesai as $p) {
                if ($p->evaluasi && $p->evaluasi->created_at && $p->created_at) {
                    $totalHari += $p->created_at->diffInDays($p->evaluasi->created_at);
                    $countEvaluasi++;
                }
            }

            if ($countEvaluasi > 0) {
                $rataRataHariSelesai = round($totalHari / $countEvaluasi, 1);
            }
        }

        // Distribusi per kategori
        $perKategori = (clone $baseQuery)
            ->whereNotNull('kategori')
            ->groupBy('kategori')
            ->select('kategori', DB::raw('count(*) as jumlah'))
            ->pluck('jumlah', 'kategori');

        // Distribusi per bentuk bantuan (tabel analisis)
        $pengajuanIds = (clone $baseQuery)->pluck('id');
        $bentukCounts = Analisis::whereIn('pengajuan_id', $pengajuanIds)
            ->whereNotNull('bentuk_bantuan')
            ->groupBy('bentuk_bantuan')
            ->select('bentuk_bantuan', DB::raw('count(*) as jumlah'))
            ->pluck('jumlah', 'bentuk_bantuan')
            ->toArray();

        $perBentukBantuan = [
            'litigasi' => (int) ($bentukCounts['litigasi'] ?? 0),
            'non_litigasi' => (int) ($bentukCounts['non_litigasi'] ?? 0),
        ];

        // Distribusi per advokat (dari penugasan, urut jumlah terbanyak)
        $perAdvokat = Penugasan::whereIn('penugasans.pengajuan_id', $pengajuanIds)
            ->join('advokats', 'advokats.id', '=', 'penugasans.advokat_id')
            ->groupBy('penugasans.advokat_id', 'advokats.nama')
            ->select('penugasans.advokat_id', 'advokats.nama', DB::raw('count(*) as jumlah'))
            ->orderByDesc('jumlah')
            ->orderBy('advokats.nama')
            ->get()
            ->map(function ($row) {
                return [
                    'advokat_id' => (int) $row->advokat_id,
                    'nama' => (string) $row->nama,
                    'jumlah' => (int) $row->jumlah,
                ];
            })
            ->values()
            ->toArray();

        return response()->json([
            'periode' => [
                'dari' => $request->dari ?? null,
                'sampai' => $request->sampai ?? null,
            ],
            'total' => $total,
            'selesai' => $selesai,
            'ditolak' => $ditolak,
            'dibatalkan' => $dibatalkan,
            'berjalan' => $berjalan,
            'rata_rata_hari_selesai' => $rataRataHariSelesai,
            'per_kategori' => $perKategori,
            'per_bentuk_bantuan' => $perBentukBantuan,
            'per_advokat' => $perAdvokat,
        ]);
    }

    /**
     * Unduhan CSV streaming laporan pengajuan
     */
    public function eksporCsv(Request $request): StreamedResponse
    {
        $request->validate([
            'dari' => ['nullable', 'date'],
            'sampai' => ['nullable', 'date', 'after_or_equal:dari'],
            'status' => ['nullable', 'string'],
            'jenis_layanan' => ['nullable', 'string'],
        ]);

        if (class_exists(\App\Support\Audit::class)) {
            try {
                \App\Support\Audit::catat('unduh_laporan_csv');
            } catch (\Throwable $e) {
                report($e);
            }
        }

        $query = Pengajuan::query()
            ->with([
                'user:id,nama,tipe_pelapor',
                'analisis:id,pengajuan_id,bentuk_bantuan',
                'penugasan.advokat:id,nama',
                'evaluasi:id,pengajuan_id,created_at',
            ]);

        if ($request->filled('dari')) {
            $query->whereDate('pengajuans.created_at', '>=', $request->dari);
        }
        if ($request->filled('sampai')) {
            $query->whereDate('pengajuans.created_at', '<=', $request->sampai);
        }
        if ($request->filled('status')) {
            $query->where('pengajuans.status', $request->status);
        }
        if ($request->filled('jenis_layanan')) {
            $query->where('pengajuans.jenis_layanan', $request->jenis_layanan);
        }

        $filename = 'laporan-pengajuan-' . now()->format('Ymd') . '.csv';

        $sanitize = function ($val): string {
            if ($val === null) {
                return '';
            }
            $str = (string) $val;
            if ($str !== '' && in_array($str[0], ['=', '+', '-', '@'], true)) {
                return "'" . $str;
            }
            return $str;
        };

        $headers = [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
            'Cache-Control' => 'no-cache, no-store, must-revalidate',
            'Pragma' => 'no-cache',
            'Expires' => '0',
        ];

        return response()->streamDownload(function () use ($query, $sanitize) {
            $handle = fopen('php://output', 'w');

            // UTF-8 BOM
            fwrite($handle, "\xEF\xBB\xBF");

            // Header kolom
            fputcsv($handle, [
                'No Tiket',
                'Tanggal Pengajuan',
                'Layanan',
                'Kategori',
                'Status',
                'Sumber',
                'Nama Pelapor',
                'Tipe Pelapor',
                'Bentuk Bantuan',
                'Advokat',
                'Tanggal Selesai',
                'Lama Penyelesaian (hari)',
            ], ',');

            // ChunkById 200
            $query->chunkById(200, function ($pengajuans) use ($handle, $sanitize) {
                foreach ($pengajuans as $p) {
                    $tanggalPengajuan = $p->created_at
                        ? $p->created_at->setTimezone('Asia/Jakarta')->format('Y-m-d H:i')
                        : '';

                    $tanggalSelesai = ($p->status === 'selesai' && $p->evaluasi && $p->evaluasi->created_at)
                        ? $p->evaluasi->created_at->setTimezone('Asia/Jakarta')->format('Y-m-d H:i')
                        : '';

                    $lamaHari = ($p->status === 'selesai' && $p->evaluasi && $p->evaluasi->created_at && $p->created_at)
                        ? (int) $p->created_at->diffInDays($p->evaluasi->created_at)
                        : '';

                    $row = [
                        $sanitize($p->no_tiket),
                        $sanitize($tanggalPengajuan),
                        $sanitize($p->jenis_layanan),
                        $sanitize($p->kategori),
                        $sanitize($p->status),
                        $sanitize($p->sumber),
                        $sanitize(optional($p->user)->nama),
                        $sanitize(optional($p->user)->tipe_pelapor),
                        $sanitize(optional($p->analisis)->bentuk_bantuan),
                        $sanitize(optional(optional($p->penugasan)->advokat)->nama),
                        $sanitize($tanggalSelesai),
                        $sanitize($lamaHari !== '' ? (string) $lamaHari : ''),
                    ];

                    fputcsv($handle, $row, ',');
                }
            });

            fclose($handle);
        }, $filename, $headers);
    }
}

