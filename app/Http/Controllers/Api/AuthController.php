<?php

namespace App\Http\Controllers\Api;

use App\Exceptions\KampusTidakTersediaException;
use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\KampusAuthService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    // Daftar akun untuk masyarakat umum
    public function register(Request $request)
    {
        $data = $request->validate([
            'nama' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user = User::create([
            'nama' => $data['nama'],
            'email' => $data['email'],
            'password' => $data['password'], // otomatis di-hash oleh model User
            'role' => 'pelapor',
            'tipe_pelapor' => 'masyarakat',
        ]);

        $token = $user->createToken('mobile')->plainTextToken;

        return response()->json(['token' => $token, 'user' => $user], 201);
    }

    public function login(Request $request, KampusAuthService $kampusAuthService)
    {
        $data = $request->validate([
            'email' => ['required_without_all:username,nim_nip', 'string'],
            'username' => ['required_without_all:email,nim_nip', 'string'],
            'nim_nip' => ['required_without_all:email,username', 'string'],
            'password' => ['required', 'string'],
        ]);

        $identifier = (string) ($data['email'] ?? $data['username'] ?? $data['nim_nip']);
        $password = (string) $data['password'];

        $kampusEnabled = (bool) config('kampus.enabled');
        $kampusLocalFallback = (bool) config('kampus.local_fallback', true);
        $hasAtSign = str_contains($identifier, '@');

        // Cari user lokal berdasarkan email (jika ada @) atau nim_nip
        $localUser = $hasAtSign
            ? User::where('email', $identifier)->first()
            : User::where('nim_nip', $identifier)->first();

        // Urutan keputusan:
        // a. Bila KAMPUS_LOGIN_ENABLED true, identifier TIDAK mengandung '@', dan
        //    (tidak ada user lokal dengan nim_nip itu ATAU user itu berperan pelapor): coba KampusAuthService.
        $shouldAttemptKampus = $kampusEnabled && ! $hasAtSign && (! $localUser || $localUser->role === 'pelapor');

        if ($shouldAttemptKampus) {
            try {
                $kampusData = $kampusAuthService->login($identifier, $password);
            } catch (KampusTidakTersediaException $e) {
                // KampusTidakTersediaException: balas 503. JANGAN fallback ke password lokal untuk user yang punya sso_id.
                return response()->json([
                    'message' => 'Layanan login kampus sedang tidak tersedia. Coba lagi nanti.',
                ], 503);
            }

            if ($kampusData !== null) {
                // Berhasil: cari user dengan sso_id = id kampus, lalu nim_nip.
                $user = User::where('sso_id', $kampusData['id'])->first();
                if (! $user) {
                    $user = User::where('nim_nip', $kampusData['nim_nip'])->first();
                    if ($user) {
                        $user->sso_id = $kampusData['id'];
                    }
                }

                if (! $user) {
                    // Bila tidak ada, buat:
                    $email = $kampusData['email'] ?? null;
                    if (empty($email) || User::where('email', $email)->exists()) {
                        $email = $kampusData['nim_nip'] . '@kampus.invalid';
                    }

                    $user = User::create([
                        'nama' => $kampusData['nama'] ?? $kampusData['nim_nip'],
                        'email' => $email,
                        'password' => Str::random(40),
                        'role' => 'pelapor',
                        'tipe_pelapor' => 'civitas',
                        'nim_nip' => $kampusData['nim_nip'],
                        'sso_id' => $kampusData['id'],
                    ]);
                } else {
                    // Bila ada, perbarui nama saja (JANGAN mengubah role).
                    if (! empty($kampusData['nama'])) {
                        $user->nama = $kampusData['nama'];
                    }
                    $user->save();
                }

                // Bila aktif = false balas 422 "Akun dinonaktifkan. Hubungi pengurus PKBH."
                if (isset($user->aktif) && ! $user->aktif) {
                    return response()->json([
                        'message' => 'Akun dinonaktifkan. Hubungi pengurus PKBH.',
                    ], 422);
                }

                $token = $user->createToken('mobile')->plainTextToken;

                return response()->json(['token' => $token, 'user' => $user]);
            }

            // Kredensial salah: bila ada user lokal tanpa sso_id dan KAMPUS_LOCAL_FALLBACK true, lanjut cek password lokal (untuk akun uji).
            if ($localUser && is_null($localUser->sso_id) && $kampusLocalFallback) {
                if (Hash::check($password, $localUser->password)) {
                    if (isset($localUser->aktif) && ! $localUser->aktif) {
                        return response()->json([
                            'message' => 'Akun dinonaktifkan. Hubungi pengurus PKBH.',
                        ], 422);
                    }

                    $token = $localUser->createToken('mobile')->plainTextToken;

                    return response()->json(['token' => $token, 'user' => $localUser]);
                }
            }

            // Selain itu balas 422 "NIM/NIP/email atau password salah."
            throw ValidationException::withMessages([
                'email' => ['NIM/NIP/email atau password salah.'],
            ]);
        }

        // b. Selain itu: alur login lokal yang sudah ada. Akun admin dan super admin SELALU lokal dan tidak pernah lewat kampus.
        $user = $localUser ?: ($hasAtSign ? User::where('email', $identifier)->first() : User::where('nim_nip', $identifier)->orWhere('email', $identifier)->first());

        if (! $user || ! Hash::check($password, $user->password)) {
            throw ValidationException::withMessages([
                'email' => [$hasAtSign ? 'Email atau password salah.' : 'NIM/NIP/email atau password salah.'],
            ]);
        }

        if (isset($user->aktif) && ! $user->aktif) {
            return response()->json([
                'message' => 'Akun dinonaktifkan. Hubungi pengurus PKBH.',
            ], 422);
        }

        $token = $user->createToken('mobile')->plainTextToken;

        return response()->json(['token' => $token, 'user' => $user]);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Berhasil keluar.']);
    }

    public function me(Request $request)
    {
        return response()->json($request->user());
    }

    public function ubahPassword(Request $request)
    {
        $user = $request->user();

        if ($user->sso_id !== null) {
            return response()->json([
                'message' => 'Password akun kampus diubah melalui portal kampus.',
            ], 422);
        }

        $request->validate([
            'password_lama' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed', 'different:password_lama'],
        ]);

        if (! Hash::check($request->password_lama, $user->password)) {
            throw ValidationException::withMessages([
                'password_lama' => ['Password lama tidak sesuai.'],
            ]);
        }

        $user->password = $request->password;
        $user->save();

        // Hapus token lain jika ada kecuali token yang sedang dipakai
        $currentTokenId = $user->currentAccessToken()?->id;
        if ($currentTokenId) {
            $user->tokens()->where('id', '!=', $currentTokenId)->delete();
        }

        return response()->json([
            'message' => 'Password berhasil diubah.',
        ]);
    }

    public function lupaPassword(Request $request)
    {
        $request->validate([
            'email' => ['required', 'string'],
        ]);

        $identifier = trim((string) $request->input('email'));
        $hasAtSign = str_contains($identifier, '@');

        $user = $hasAtSign
            ? User::where('email', $identifier)->first()
            : User::where('nim_nip', $identifier)->first();

        if (! $user) {
            return response()->json([
                'success' => true,
                'message' => 'Jika akun dengan data tersebut terdaftar di sistem, instruksi pemulihan telah diproses.',
            ]);
        }

        if ($user->sso_id !== null || ! $hasAtSign) {
            return response()->json([
                'success' => false,
                'is_kampus' => true,
                'message' => 'Akun Mahasiswa/Dosen terhubung ke SSO Kampus UINSSC. Pemulihan kata sandi dilakukan secara resmi melalui portal kampus atau Helpdesk Pustipanda UINSSC.',
            ], 422);
        }

        $passwordSementara = Str::lower(Str::random(8));
        $user->password = $passwordSementara;
        $user->save();
        $user->tokens()->delete();

        return response()->json([
            'success' => true,
            'message' => 'Kata sandi sementara baru Anda berhasil dibuat. Silakan gunakan untuk masuk dan segera ubah kata sandi di menu profil.',
            'password_sementara' => $passwordSementara,
        ]);
    }
}
