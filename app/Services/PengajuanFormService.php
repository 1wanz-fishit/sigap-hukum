<?php

namespace App\Services;

use App\Models\FormField;
use App\Models\Pengajuan;
use App\Models\PengajuanJawaban;
use App\Models\StatusLog;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class PengajuanFormService
{
    /**
     * Ambil semua field formulir yang aktif
     */
    public function getActiveFields(): Collection
    {
        return FormField::where('aktif', true)
            ->orderBy('urutan', 'asc')
            ->orderBy('id', 'asc')
            ->get();
    }

    /**
     * Normalisasi file berkas banyak bila dikirim sebagai file tunggal atau di top-level
     */
    public function normalizeFiles(Request $request, Collection $activeFields): void
    {
        foreach ($activeFields as $field) {
            if ($field->tipe === 'berkas') {
                // 1. Cek jika file dikirim di top-level ($request->file('ktp')) tapi belum ada di berkas.ktp
                if (! $request->hasFile("berkas.{$field->kunci}") && $request->hasFile($field->kunci)) {
                    $request->files->set("berkas.{$field->kunci}", $request->file($field->kunci));
                }

                // 2. Normalisasi file berkas banyak bila dikirim sebagai file tunggal
                if ($field->banyak) {
                    $item = $request->file("berkas.{$field->kunci}");
                    if ($item instanceof UploadedFile) {
                        $request->files->set("berkas.{$field->kunci}", [$item]);
                    }
                }
            }
        }
    }

    /**
     * Bangun aturan validasi dinamis dari field aktif
     */
    public function buildValidationRules(Collection $activeFields, array $extraRules = []): array
    {
        $rules = array_merge([
            'jenis_layanan' => ['required', 'in:konsultasi,pengaduan,bantuan_hukum'],
        ], $extraRules);

        foreach ($activeFields as $field) {
            if ($field->tipe === 'berkas') {
                if ($field->banyak) {
                    $rules['berkas.' . $field->kunci] = $field->wajib
                        ? ['required', 'array', 'min:1', 'max:5']
                        : ['nullable', 'array', 'max:5'];
                    $rules['berkas.' . $field->kunci . '.*'] = ['file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'];
                } else {
                    $rules['berkas.' . $field->kunci] = $field->wajib
                        ? ['required', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120']
                        : ['nullable', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'];
                }
            } else {
                $fieldRules = match ($field->tipe) {
                    'teks' => ['string', 'max:255'],
                    'teks_panjang' => ['string', 'max:5000'],
                    'angka' => ['integer', 'min:0'],
                    'email' => ['email'],
                    'telepon' => ['string', 'min:8', 'max:20', 'regex:/^[\d+\-\s]+$/'],
                    'pilihan' => [Rule::in($field->pilihan ?? [])],
                    'tanggal' => ['date'],
                    default => ['string'],
                };

                $prefix = $field->wajib ? 'required' : 'nullable';
                $rules['jawaban.' . $field->kunci] = array_merge([$prefix], $fieldRules);
            }
        }

        return $rules;
    }

    /**
     * Validasi dan simpan pengajuan dinamis
     */
    public function simpan(
        Request $request,
        User $pelapor,
        string $sumber = 'online',
        ?User $admin = null,
        array $extraRules = []
    ): Pengajuan {
        $activeFields = $this->getActiveFields();
        $this->normalizeFiles($request, $activeFields);
        $rules = $this->buildValidationRules($activeFields, $extraRules);

        $messages = [
            'required' => ':attribute wajib diisi / diunggah.',
            'file' => ':attribute harus berupa berkas yang sah (gambar/PDF).',
            'mimes' => ':attribute harus berformat :values.',
            'max' => ':attribute tidak boleh lebih dari :max KB.',
        ];
        $attributes = [
            'jenis_layanan' => 'Jenis Layanan',
        ];
        foreach ($activeFields as $field) {
            $attributes['berkas.' . $field->kunci] = $field->label;
            $attributes['berkas.' . $field->kunci . '.*'] = $field->label;
            $attributes['jawaban.' . $field->kunci] = $field->label;
        }

        $request->validate($rules, $messages, $attributes);

        $storedPaths = [];

        try {
            return DB::transaction(function () use ($request, $pelapor, $sumber, $admin, $activeFields, &$storedPaths) {
                $tahun = now()->year;
                $urut = Pengajuan::whereYear('created_at', $tahun)->lockForUpdate()->count() + 1;

                $pengajuan = Pengajuan::create([
                    'user_id' => $pelapor->id,
                    'no_tiket' => sprintf('SH-%d-%04d', $tahun, $urut),
                    'jenis_layanan' => $request->input('jenis_layanan'),
                    'jenis_bantuan' => null,
                    'kategori' => $request->input('jawaban.kategori'),
                    'kronologi' => $request->input('jawaban.kronologi'),
                    'dokumen_bukti' => null,
                    'sumber' => $sumber,
                    'diinput_oleh' => $admin ? $admin->id : null,
                    'status' => 'diajukan',
                ]);

                foreach ($activeFields as $field) {
                    if ($field->tipe === 'berkas') {
                        if ($field->banyak) {
                            $files = $request->file('berkas.' . $field->kunci);
                            if ($files && is_array($files)) {
                                foreach ($files as $file) {
                                    if ($file && $file->isValid()) {
                                        $ext = $file->getClientOriginalExtension() ?: $file->extension();
                                        $randomFilename = Str::uuid()->toString() . '.' . $ext;
                                        $path = $file->storeAs('jawaban', $randomFilename, 'local');
                                        $storedPaths[] = $path;
                                        PengajuanJawaban::create([
                                            'pengajuan_id' => $pengajuan->id,
                                            'form_field_id' => $field->id,
                                            'kunci' => $field->kunci,
                                            'label' => $field->label,
                                            'tipe' => $field->tipe,
                                            'nilai' => null,
                                            'berkas_path' => $path,
                                            'nama_berkas' => $file->getClientOriginalName(),
                                            'ukuran' => $file->getSize(),
                                        ]);
                                    }
                                }
                            }
                        } else {
                            $file = $request->file('berkas.' . $field->kunci);
                            if ($file && $file->isValid()) {
                                $ext = $file->getClientOriginalExtension() ?: $file->extension();
                                $randomFilename = Str::uuid()->toString() . '.' . $ext;
                                $path = $file->storeAs('jawaban', $randomFilename, 'local');
                                $storedPaths[] = $path;
                                PengajuanJawaban::create([
                                    'pengajuan_id' => $pengajuan->id,
                                    'form_field_id' => $field->id,
                                    'kunci' => $field->kunci,
                                    'label' => $field->label,
                                    'tipe' => $field->tipe,
                                    'nilai' => null,
                                    'berkas_path' => $path,
                                    'nama_berkas' => $file->getClientOriginalName(),
                                    'ukuran' => $file->getSize(),
                                ]);
                            }
                        }
                    } else {
                        $val = $request->input('jawaban.' . $field->kunci);
                        if ($val !== null && trim((string) $val) !== '') {
                            PengajuanJawaban::create([
                                'pengajuan_id' => $pengajuan->id,
                                'form_field_id' => $field->id,
                                'kunci' => $field->kunci,
                                'label' => $field->label,
                                'tipe' => $field->tipe,
                                'nilai' => (string) $val,
                                'berkas_path' => null,
                                'nama_berkas' => null,
                                'ukuran' => null,
                            ]);
                        }
                    }
                }

                $keteranganLog = $sumber === 'offline' && $admin
                    ? 'Formulir offline diinput oleh ' . $admin->nama . '.'
                    : 'Pengajuan dikirim oleh pelapor.';

                StatusLog::create([
                    'pengajuan_id' => $pengajuan->id,
                    'status' => 'diajukan',
                    'keterangan' => $keteranganLog,
                    'diupdate_oleh' => $admin ? $admin->id : $pelapor->id,
                ]);

                return $pengajuan;
            });
        } catch (\Throwable $e) {
            foreach ($storedPaths as $p) {
                Storage::disk('local')->delete($p);
            }
            throw $e;
        }
    }
}

