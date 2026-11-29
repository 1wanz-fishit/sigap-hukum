<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

class NotifikasiController extends Controller
{
    /**
     * Mengambil daftar notifikasi terpaginasi milik pengguna yang sedang login.
     */
    public function index(Request $request)
    {
        $user = $request->user();
        $perPage = max(1, min(50, (int) $request->query('per_page', 10)));
        
        $paginator = $user->notifications()->latest()->paginate($perPage);

        $items = collect($paginator->items())->map(function ($n) {
            $data = is_array($n->data) ? $n->data : json_decode($n->data, true);
            return [
                'id' => $n->id,
                'judul' => $data['judul'] ?? 'Pemberitahuan',
                'pesan' => $data['pesan'] ?? '',
                'pengajuan_id' => $data['pengajuan_id'] ?? null,
                'no_tiket' => $data['no_tiket'] ?? null,
                'dibaca' => ! is_null($n->read_at),
                'created_at' => $n->created_at ? $n->created_at->format('Y-m-d H:i:s') : now()->format('Y-m-d H:i:s'),
            ];
        });

        return response()->json([
            'data' => $items,
            'current_page' => $paginator->currentPage(),
            'last_page' => $paginator->lastPage(),
            'total' => $paginator->total(),
        ]);
    }

    /**
     * Menghitung jumlah notifikasi yang belum dibaca untuk pengguna saat ini.
     */
    public function jumlahBelumDibaca(Request $request)
    {
        $jumlah = $request->user()->unreadNotifications()->count();
        return response()->json([
            'jumlah' => $jumlah,
        ]);
    }

    /**
     * Menandai satu notifikasi telah dibaca milik pengguna saat ini.
     */
    public function baca(Request $request, string $id)
    {
        $notif = $request->user()->notifications()->where('id', $id)->first();
        if ($notif) {
            $notif->markAsRead();
        }

        return response()->json([
            'success' => true,
            'message' => 'Notifikasi ditandai telah dibaca.',
        ]);
    }

    /**
     * Menandai seluruh notifikasi belum dibaca milik pengguna saat ini.
     */
    public function bacaSemua(Request $request)
    {
        $request->user()->unreadNotifications->markAsRead();

        return response()->json([
            'success' => true,
            'message' => 'Semua notifikasi ditandai telah dibaca.',
        ]);
    }
}

