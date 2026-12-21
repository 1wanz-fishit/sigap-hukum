<?php

use App\Http\Controllers\Api\Admin\AdvokatController as AdminAdvokatController;
use App\Http\Controllers\Api\Admin\DashboardController as AdminDashboardController;
use App\Http\Controllers\Api\Admin\DokumentasiController;
use App\Http\Controllers\Api\Admin\FormPengajuanController as AdminFormPengajuanController;
use App\Http\Controllers\Api\Admin\PelaporController;
use App\Http\Controllers\Api\Admin\PengajuanController as AdminPengajuanController;
use App\Http\Controllers\Api\Admin\ProfilPkbhController as AdminProfilPkbhController;
use App\Http\Controllers\Api\Admin\StrukturPkbhController as AdminStrukturPkbhController;
use App\Http\Controllers\Api\AdvokatController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\BerkasJawabanController;
use App\Http\Controllers\Api\BuktiController;
use App\Http\Controllers\Api\FormPengajuanController;
use App\Http\Controllers\Api\LaporanController;
use App\Http\Controllers\Api\NotifikasiController;
use App\Http\Controllers\Api\PengajuanController;
use App\Http\Controllers\Api\ProfilPkbhController;
use App\Http\Controllers\Api\StrukturPkbhController;
use App\Http\Controllers\Api\SuperAdmin\DashboardController;
use App\Http\Controllers\Api\SuperAdmin\LogAktivitasController;
use App\Http\Controllers\Api\V1\AdvokatController as V1AdvokatController;
use App\Http\Controllers\Api\V1\DokumentasiController as V1DokumentasiController;
use Illuminate\Support\Facades\Route;

// Publik Luar (Tanpa Prefix v1)
Route::middleware('throttle:60,1')->group(function () {
    Route::get('/profil-pkbh', [ProfilPkbhController::class, 'show']);
    Route::get('/struktur-pkbh', [StrukturPkbhController::class, 'index']);
    Route::get('/pengajuan/{id}/jawaban/{jawabanId}/berkas', [BerkasJawabanController::class, 'unduh']);
});

// ROUTE DEFINITION FUNCTION (Mendukung /api/... dan /api/v1/...)
$registerRoutes = function () {
    // 1. Auth (Register & Login)
    Route::post('/register', [AuthController::class, 'register'])->middleware(['throttle:3,1', 'honeypot']);
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:5,1');
    Route::post('/lupa-password', [AuthController::class, 'lupaPassword']);

    // 2. Data Publik
    Route::get('/profil-pkbh', [ProfilPkbhController::class, 'show']);
    Route::get('/struktur-pkbh', [StrukturPkbhController::class, 'index']);
    Route::get('/advokat', [V1AdvokatController::class, 'index']);
    Route::get('/advokat/{id}', [V1AdvokatController::class, 'show']);
    Route::get('/dokumentasi', [V1DokumentasiController::class, 'index']);
    Route::get('/dokumentasi/{id}', [V1DokumentasiController::class, 'show']);
    Route::get('/pengajuan/{id}/jawaban/{jawabanId}/berkas', [BerkasJawabanController::class, 'unduh']);

    // 3. Route Yang Butuh Auth Token (Sanctum)
    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/logout', [AuthController::class, 'logout']);
        Route::get('/me', [AuthController::class, 'me']);
        Route::post('/akun/ubah-password', [AuthController::class, 'ubahPassword']);
        Route::post('/ubah-password', [AuthController::class, 'ubahPassword']);
        Route::post('/password', [AuthController::class, 'ubahPassword']);
        Route::get('/form-pengajuan', [FormPengajuanController::class, 'index']);
        Route::get('/pengajuan/{id}/bukti', [BuktiController::class, 'unduh']);
        Route::get('/notifikasi', [NotifikasiController::class, 'index']);
        Route::get('/notifikasi/jumlah-belum-dibaca', [NotifikasiController::class, 'jumlahBelumDibaca']);
        Route::post('/notifikasi/{id}/baca', [NotifikasiController::class, 'baca']);
        Route::post('/notifikasi/baca-semua', [NotifikasiController::class, 'bacaSemua']);
        // berkas unduh dipindahkan ke publik dengan validasi token internal di controller

        // --- ROLE: PELAPOR ---
        Route::middleware('role:pelapor')->prefix('pelapor')->group(function () {
            Route::get('/pengajuan', [PengajuanController::class, 'index']);
            Route::post('/pengajuan', [PengajuanController::class, 'store'])->middleware(['throttle:5,10', 'honeypot']);
            Route::get('/pengajuan/{id}', [PengajuanController::class, 'show']);
            Route::post('/pengajuan/{id}/lengkapi', [PengajuanController::class, 'lengkapi']);
            Route::post('/pengajuan/{id}/batal', [PengajuanController::class, 'batal']);

            Route::get('/advokat', [AdvokatController::class, 'index']);
            Route::get('/advokat/{id}', [AdvokatController::class, 'show']);
        });

        // --- ROLE: ADMIN PENGURUS & RELAWAN & SUPER ADMIN ---
        Route::middleware('role:admin_pengurus,admin_relawan,super_admin')->prefix('admin')->group(function () {
            Route::get('/dashboard-stats', [AdminDashboardController::class, 'stats']);
            Route::get('/pelapor', [PelaporController::class, 'index']);
            Route::post('/pelapor/{id}/reset-password', [PelaporController::class, 'resetPassword']);
            Route::get('/pengajuan', [AdminPengajuanController::class, 'index']);
            Route::post('/pengajuan', [AdminPengajuanController::class, 'store']);
            Route::get('/pengajuan/{id}', [AdminPengajuanController::class, 'show']);
            Route::match(['post', 'put', 'patch'], '/pengajuan/{id}/status', [AdminPengajuanController::class, 'updateStatus']);
            Route::post('/pengajuan/{id}/verifikasi', [AdminPengajuanController::class, 'verifikasi']);
            Route::post('/pengajuan/{id}/minta-dilengkapi', [AdminPengajuanController::class, 'mintaDilengkapi']);
            Route::post('/pengajuan/{id}/analisis', [AdminPengajuanController::class, 'analisis']);
            Route::post('/pengajuan/{id}/penugasan', [AdminPengajuanController::class, 'penugasan']);
            Route::post('/pengajuan/{id}/progres', [AdminPengajuanController::class, 'progres']);
            Route::post('/pengajuan/{id}/evaluasi', [AdminPengajuanController::class, 'evaluasi']);
            Route::post('/pengajuan/{id}/tolak', [AdminPengajuanController::class, 'tolak']);

            // Advokat (Admin)
            Route::get('/advokat', [AdminAdvokatController::class, 'index']);
            Route::get('/advokat/{id}', [AdminAdvokatController::class, 'show']);
            Route::post('/advokat', [V1AdvokatController::class, 'store']);
            Route::match(['put', 'patch', 'post'], '/advokat/{id}', [V1AdvokatController::class, 'update']);
            Route::delete('/advokat/{id}', [V1AdvokatController::class, 'destroy']);

            // Dokumentasi (Admin)
            Route::get('/dokumentasi', [DokumentasiController::class, 'index']);
            Route::post('/dokumentasi', [V1DokumentasiController::class, 'store']);
            Route::get('/dokumentasi/{id}', [DokumentasiController::class, 'show']);
            Route::get('/dokumentasi/{id}/unduh', [DokumentasiController::class, 'unduh']);
            Route::delete('/dokumentasi/{id}', [V1DokumentasiController::class, 'destroy']);

            // Kelola Formulir Pengajuan (Semua Admin & Super Admin)
            Route::get('/form-pengajuan', [AdminFormPengajuanController::class, 'index']);
            Route::post('/form-pengajuan/pengaturan', [AdminFormPengajuanController::class, 'updatePengaturan']);
            Route::post('/form-pengajuan/fields', [AdminFormPengajuanController::class, 'storeField']);
            Route::post('/form-pengajuan/fields/{id}', [AdminFormPengajuanController::class, 'updateField']);
            Route::post('/form-pengajuan/urutan', [AdminFormPengajuanController::class, 'updateUrutan']);
            Route::delete('/form-pengajuan/fields/{id}', [AdminFormPengajuanController::class, 'destroyField']);
        });

        // --- ROLE: ADMIN PENGURUS & SUPER ADMIN ---
        Route::middleware('role:admin_pengurus,super_admin')->prefix('admin')->group(function () {
            Route::match(['post', 'put', 'patch'], '/profil-pkbh', [AdminProfilPkbhController::class, 'update']);
            Route::post('/struktur-pkbh', [AdminStrukturPkbhController::class, 'store']);
            Route::match(['post', 'put', 'patch'], '/struktur-pkbh/{id}', [AdminStrukturPkbhController::class, 'update']);
            Route::delete('/struktur-pkbh/{id}', [AdminStrukturPkbhController::class, 'destroy']);
        });

        // --- ROLE: SUPER ADMIN ---
        Route::middleware('role:super_admin')->prefix('superadmin')->group(function () {
            Route::get('/dashboard', [DashboardController::class, 'index']);
            Route::get('/log-status', [DashboardController::class, 'logStatus']);
            Route::get('/pengajuan', [AdminPengajuanController::class, 'index']);
            Route::get('/pengajuan/{id}', [AdminPengajuanController::class, 'show']);
            Route::get('/logs', [LogAktivitasController::class, 'index']);
        });
        Route::middleware('role:super_admin')->prefix('super-admin')->group(function () {
            Route::get('/logs', [LogAktivitasController::class, 'index']);
        });

        // --- LAPORAN & EKSPOR ---
        Route::middleware('role:super_admin,admin_pengurus')->prefix('laporan')->group(function () {
            Route::get('/ringkasan', [LaporanController::class, 'ringkasan']);
            Route::get('/pengajuan.csv', [LaporanController::class, 'eksporCsv']);
        });
    });
};

// Daftarkan route untuk endpoint standar (/api/...) dan prefix v1 (/api/v1/...)
$registerRoutes();
Route::prefix('v1')->group($registerRoutes);

