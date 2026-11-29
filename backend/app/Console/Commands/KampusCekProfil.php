<?php

namespace App\Console\Commands;

use App\Exceptions\KampusTidakTersediaException;
use App\Services\KampusAuthService;
use Illuminate\Console\Command;
use Throwable;

class KampusCekProfil extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'kampus:cek-profil {username}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Cek respons profil Bridge API v2 kampus dan validasi pemetaan field tanpa menampilkan nilai rahasia';

    /**
     * Execute the console command.
     */
    public function handle(KampusAuthService $kampusAuthService): int
    {
        $apiUrl = config('kampus.url');
        if (empty($apiUrl)) {
            $this->warn('KAMPUS_API_URL belum diatur.');
            $this->line('Silakan tambahkan KAMPUS_API_URL di file .env terlebih dahulu, misalnya:');
            $this->line('KAMPUS_API_URL=https://api-kampus.example.ac.id');

            return self::FAILURE;
        }

        $username = (string) $this->argument('username');
        $password = (string) $this->secret('Password:');

        if (empty($password)) {
            $this->error('Password tidak boleh kosong.');

            return self::FAILURE;
        }

        try {
            $raw = $kampusAuthService->fetchRawProfile($username, $password);
        } catch (KampusTidakTersediaException $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        } catch (Throwable $e) {
            $this->error('Gagal mengambil profil dari kampus: format respons tidak dikenali atau server bermasalah.');

            return self::FAILURE;
        }

        if ($raw === null) {
            $this->error('Autentikasi gagal: username atau password salah.');

            return self::FAILURE;
        }

        $profilJson = $raw['profil_json'];
        $fields = $this->getFieldTypes($profilJson);

        $this->info('Daftar field profil:');
        foreach ($fields as $field => $type) {
            $this->line("- {$field} ({$type})");
        }

        $hasToken = ! empty($raw['token']);
        $hasId = $kampusAuthService->extractFromMapping($profilJson, config('kampus.mapping.id', [])) !== null;
        $hasNama = $kampusAuthService->extractFromMapping($profilJson, config('kampus.mapping.nama', [])) !== null;
        $hasEmail = $kampusAuthService->extractFromMapping($profilJson, config('kampus.mapping.email', [])) !== null;
        $hasNimNip = $kampusAuthService->extractFromMapping($profilJson, config('kampus.mapping.nim_nip', [])) !== null;

        $this->newLine();
        $this->table(
            ['Field', 'Terisi'],
            [
                ['token', $hasToken ? 'ya' : 'tidak'],
                ['id', $hasId ? 'ya' : 'tidak'],
                ['nama', $hasNama ? 'ya' : 'tidak'],
                ['email', $hasEmail ? 'ya' : 'tidak'],
                ['nim_nip', $hasNimNip ? 'ya' : 'tidak'],
            ]
        );

        return self::SUCCESS;
    }

    /**
     * Mengurai field menjadi path notasi titik beserta tipe datanya (tanpa nilai).
     */
    protected function getFieldTypes(array $data, string $prefix = ''): array
    {
        $fields = [];
        foreach ($data as $key => $value) {
            $currentKey = $prefix === '' ? (string) $key : "{$prefix}.{$key}";

            if (is_array($value)) {
                if (! empty($value) && ! array_is_list($value)) {
                    $fields = array_merge($fields, $this->getFieldTypes($value, $currentKey));
                } else {
                    $fields[$currentKey] = 'array';
                }
            } elseif (is_null($value)) {
                $fields[$currentKey] = 'null';
            } elseif (is_bool($value)) {
                $fields[$currentKey] = 'bool';
            } elseif (is_int($value)) {
                $fields[$currentKey] = 'int';
            } elseif (is_float($value)) {
                $fields[$currentKey] = 'float';
            } elseif (is_string($value)) {
                $fields[$currentKey] = 'string';
            } else {
                $fields[$currentKey] = gettype($value);
            }
        }

        return $fields;
    }
}

