<?php

namespace App\Services;

use App\Exceptions\KampusTidakTersediaException;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use RuntimeException;
use Throwable;

class KampusAuthService
{
    /**
     * Autentikasi pengguna ke Bridge API v2 kampus.
     *
     * @return array{id: string, nama: ?string, email: ?string, nim_nip: string}|null
     * @throws KampusTidakTersediaException
     * @throws RuntimeException
     */
    public function login(string $username, string $password): ?array
    {
        $raw = $this->fetchRawProfile($username, $password);

        if ($raw === null) {
            return null;
        }

        $profilJson = $raw['profil_json'];

        $id = $this->extractFromMapping($profilJson, config('kampus.mapping.id', ['data.id', 'id', 'data.username', 'username']));
        $nama = $this->extractFromMapping($profilJson, config('kampus.mapping.nama', ['data.nama', 'nama', 'data.nama_lengkap', 'data.name', 'name']));
        $email = $this->extractFromMapping($profilJson, config('kampus.mapping.email', ['data.email', 'email']));
        $nimNip = $this->extractFromMapping($profilJson, config('kampus.mapping.nim_nip', ['data.username', 'username', 'data.nim', 'nim', 'data.nip', 'nip']));

        if (empty($id)) {
            $id = $nimNip ?: $username;
        }
        if (empty($nimNip)) {
            $nimNip = $username;
        }

        $peran = $this->extractFromMapping($profilJson, ['data.peran', 'peran', 'data.role', 'data.tipe', 'data.status']);

        return [
            'id' => (string) $id,
            'nama' => $nama !== null ? (string) $nama : (string) $nimNip,
            'email' => $email !== null ? (string) $email : null,
            'nim_nip' => (string) $nimNip,
            'peran' => $peran !== null ? (string) $peran : null,
        ];
    }

    /**
     * Memanggil alur login, ambil profil raw, dan logout terbaik.
     *
     * @return array{login_json: array, token: string, profil_json: array}|null
     * @throws KampusTidakTersediaException
     * @throws RuntimeException
     */
    public function fetchRawProfile(string $username, string $password): ?array
    {
        $baseUrl = rtrim((string) config('kampus.url'), '/');
        if (empty($baseUrl)) {
            throw new KampusTidakTersediaException();
        }

        $timeout = (int) config('kampus.timeout', 10);
        $pathLogin = config('kampus.path_login', '/api/v2/portal/login');

        try {
            $response = Http::withoutVerifying()->asForm()
                ->acceptJson()
                ->timeout($timeout)
                ->post($baseUrl . $pathLogin, [
                    'username' => $username,
                    'password' => $password,
                ]);
        } catch (ConnectionException $e) {
            throw new KampusTidakTersediaException('Gagal terhubung ke API kampus.', 0, $e);
        } catch (Throwable $e) {
            throw new KampusTidakTersediaException('Kesalahan koneksi API kampus.', 0, $e);
        }

        $status = $response->status();

        // 401, 403, 404, 422: kredensial salah atau tidak ditemukan -> return null
        if (in_array($status, [401, 403, 404, 422], true)) {
            return null;
        }

        if ($response->json('status') === false && empty($response->json('data.token')) && empty($response->json('token'))) {
            return null;
        }

        // 5xx atau kegagalan server
        if ($status >= 500 || $response->serverError()) {
            throw new KampusTidakTersediaException();
        }

        if (! $response->successful()) {
            throw new KampusTidakTersediaException();
        }

        $loginJson = $response->json();
        if (! is_array($loginJson)) {
            throw new RuntimeException('format respons tidak dikenali');
        }

        // Ambil token dari pemetaan
        $token = $this->extractFromMapping($loginJson, config('kampus.mapping.token', ['data.token', 'token']));

        if (empty($token) || ! is_string($token)) {
            throw new RuntimeException('format respons tidak dikenali');
        }

        // GET profil dengan Bearer token
        $pathProfil = config('kampus.path_profil', '/api/v2/profil');
        try {
            $profilResponse = Http::withoutVerifying()->withToken($token)
                ->acceptJson()
                ->timeout($timeout)
                ->get($baseUrl . $pathProfil);
        } catch (ConnectionException $e) {
            throw new KampusTidakTersediaException('Gagal terhubung ke profil API kampus.', 0, $e);
        } catch (Throwable $e) {
            throw new KampusTidakTersediaException('Kesalahan koneksi profil API kampus.', 0, $e);
        }

        // POST logout (upaya terbaik, abaikan kegagalannya)
        $pathLogout = config('kampus.path_logout', '/api/v2/logout');
        try {
            Http::withoutVerifying()->withToken($token)
                ->acceptJson()
                ->timeout($timeout)
                ->post($baseUrl . $pathLogout);
        } catch (Throwable) {
            // Abaikan kegagalan logout
        }

        if ($profilResponse->status() >= 500 || $profilResponse->serverError()) {
            throw new KampusTidakTersediaException();
        }

        if (! $profilResponse->successful()) {
            throw new RuntimeException('format respons tidak dikenali');
        }

        $profilJson = $profilResponse->json();
        if (! is_array($profilJson)) {
            throw new RuntimeException('format respons tidak dikenali');
        }

        return [
            'login_json' => $loginJson,
            'token' => $token,
            'profil_json' => $profilJson,
        ];
    }

    /**
     * Ambil nilai pertama yang tidak kosong dari daftar kandidat path notasi titik.
     */
    public function extractFromMapping(array $data, array $candidates): mixed
    {
        foreach ($candidates as $candidate) {
            $val = data_get($data, $candidate);
            if ($val !== null && $val !== '') {
                return $val;
            }
        }

        return null;
    }
}

