<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Pengajuan extends Model
{
    public const STATUS_DIAJUKAN = 'diajukan';
    public const STATUS_PERLU_DILENGKAPI = 'perlu_dilengkapi';
    public const STATUS_DIVERIFIKASI = 'diverifikasi';
    public const STATUS_TERVERIFIKASI = 'terverifikasi';
    public const STATUS_DIANALISIS = 'dianalisis';
    public const STATUS_DITANGANI = 'ditangani';
    public const STATUS_PENANGANAN = 'penanganan';
    public const STATUS_SELESAI = 'selesai';
    public const STATUS_DIBATALKAN = 'dibatalkan';
    public const STATUS_DITOLAK = 'ditolak';

    public const DAFTAR_STATUS = [
        self::STATUS_DIAJUKAN,
        self::STATUS_PERLU_DILENGKAPI,
        self::STATUS_DIVERIFIKASI,
        self::STATUS_TERVERIFIKASI,
        self::STATUS_DIANALISIS,
        self::STATUS_DITANGANI,
        self::STATUS_PENANGANAN,
        self::STATUS_SELESAI,
        self::STATUS_DIBATALKAN,
        self::STATUS_DITOLAK,
    ];

    public const LABEL_STATUS = [
        self::STATUS_DIAJUKAN => 'Diajukan',
        self::STATUS_PERLU_DILENGKAPI => 'Perlu Dilengkapi',
        self::STATUS_DIVERIFIKASI => 'Diverifikasi',
        self::STATUS_TERVERIFIKASI => 'Terverifikasi',
        self::STATUS_DIANALISIS => 'Dianalisis',
        self::STATUS_DITANGANI => 'Ditangani',
        self::STATUS_PENANGANAN => 'Penanganan',
        self::STATUS_SELESAI => 'Selesai',
        self::STATUS_DIBATALKAN => 'Dibatalkan',
        self::STATUS_DITOLAK => 'Ditolak',
    ];

    protected $fillable = [
        'user_id', 'no_tiket', 'jenis_layanan', 'jenis_bantuan', 'kategori',
        'kronologi', 'dokumen_bukti', 'sumber', 'diinput_oleh', 'status',
        'catatan_revisi', 'kolom_revisi', 'alasan_tolak', 'alasan_batal',
        'catatan_admin', 'advokat_pendamping', 'advokat_id', 'advokat_telepon',
    ];

    protected $casts = [
        'kolom_revisi' => 'array',
    ];

    // Jalur file di server disembunyikan, bukti hanya bisa diunduh lewat endpoint
    protected $hidden = ['dokumen_bukti'];

    protected $appends = ['dokumen_bukti_url'];

    public function getDokumenBuktiUrlAttribute()
    {
        return $this->dokumen_bukti ? url('/api/pengajuan/' . $this->id . '/bukti') : null;
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function diinputOleh()
    {
        return $this->belongsTo(User::class, 'diinput_oleh');
    }

    public function advokat()
    {
        return $this->belongsTo(Advokat::class, 'advokat_id');
    }

    public function penugasan()
    {
        return $this->hasOne(Penugasan::class);
    }

    public function analisis()
    {
        return $this->hasOne(Analisis::class);
    }

    public function evaluasi()
    {
        return $this->hasOne(Evaluasi::class);
    }

    public function statusLogs()
    {
        return $this->hasMany(StatusLog::class);
    }

    public function dokumentasis()
    {
        return $this->hasMany(Dokumentasi::class);
    }

    public function jawaban()
    {
        return $this->hasMany(PengajuanJawaban::class)->orderBy('id');
    }
}