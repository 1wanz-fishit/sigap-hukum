<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PelaporController extends Controller
{
    public function index(Request $request)
    {
        $query = User::where('role', 'pelapor');

        if ($request->filled('cari')) {
            $cari = $request->input('cari');
            $query->where(function ($q) use ($cari) {
                $q->where('nama', 'like', "%{$cari}%")
                  ->orWhere('email', 'like', "%{$cari}%")
                  ->orWhere('nim_nip', 'like', "%{$cari}%");
            });
        }

        $pelapors = $query->orderBy('nama')
            ->limit(20)
            ->get(['id', 'nama', 'email', 'nim_nip', 'tipe_pelapor', 'akun_offline', 'sso_id'])
            ->map(function ($user) {
                return [
                    'id' => $user->id,
                    'nama' => $user->nama,
                    'email' => $user->akun_offline ? null : $user->email,
                    'nim_nip' => $user->nim_nip,
                    'tipe_pelapor' => $user->tipe_pelapor,
                    'akun_offline' => (bool) $user->akun_offline,
                    'akun_kampus' => (bool) $user->akun_kampus,
                ];
            });

        return response()->json($pelapors);
    }

    public function resetPassword(Request $request, $id)
    {
        $pelapor = User::where('role', 'pelapor')->where('id', $id)->first();
        if (! $pelapor) {
            abort(404, 'Pelapor tidak ditemukan.');
        }

        if ($pelapor->sso_id !== null) {
            return response()->json([
                'message' => 'Password akun kampus diubah melalui portal kampus.',
            ], 422);
        }

        $passwordSementara = Str::random(10);
        $pelapor->password = $passwordSementara;
        $pelapor->save();

        $pelapor->tokens()->delete();

        return response()->json([
            'message' => 'Password berhasil direset.',
            'password_sementara' => $passwordSementara,
        ]);
    }
}
