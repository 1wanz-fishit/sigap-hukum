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
use Illuminate\Validation\ValidationException;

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
            'jenis_bantuan' => ['nullable', 'in:litigasi,non_litigasi'],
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
                    'telepon' => ['string', 'min:9', 'max:20', 'regex:/^(08|\+62)[0-9\-\s]{7,18}$/'],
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
        $request->validate(
            $rules,
            $this->validationMessages(),
            $this->buildValidationAttributes($activeFields)
        );

        $storedPaths = [];

        try {
            return DB::transaction(function () use ($request, $pelapor, $sumber, $admin, $activeFields, &$storedPaths) {
                $noTiket = $this->generateNoTiket(now()->year);
                $jenisLayanan = $request->input('jenis_layanan');
                $jenisBantuan = $jenisLayanan === 'bantuan_hukum'
                    ? ($request->input('jenis_bantuan') ?: null)
                    : null;

                $pengajuan = Pengajuan::create([
                    'user_id' => $pelapor->id,
                    'no_tiket' => $noTiket,
                    'jenis_layanan' => $jenisLayanan,
                    'jenis_bantuan' => $jenisBantuan,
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

    /**
     * Buat nomor tiket unik SH-TAHUN-URUTAN meskipun ada baris yang pernah dihapus
     */
    public function generateNoTiket(?int $tahun = null): string
    {
        $tahun = $tahun ?? now()->year;
        $prefix = "SH-{$tahun}-";

        $existingTickets = Pengajuan::where('no_tiket', 'like', $prefix . '%')
            ->lockForUpdate()
            ->pluck('no_tiket');

        $maxUrut = 0;
        foreach ($existingTickets as $tiket) {
            $suffix = substr($tiket, strlen($prefix));
            if (ctype_digit($suffix)) {
                $num = (int) $suffix;
                if ($num > $maxUrut) {
                    $maxUrut = $num;
                }
            }
        }

        $urut = $maxUrut + 1;
        $noTiket = sprintf('%s%04d', $prefix, $urut);

        while (Pengajuan::where('no_tiket', $noTiket)->exists()) {
            $urut++;
            $noTiket = sprintf('%s%04d', $prefix, $urut);
        }

        return $noTiket;
    }

    /**
     * Lengkapi data & berkas pada pengajuan berstatus perlu_dilengkapi.
     */
    public function lengkapi(Request $request, Pengajuan $pengajuan): Pengajuan
    {
        if ($pengajuan->status !== 'perlu_dilengkapi') {
            throw ValidationException::withMessages([
                'status' => ['Pengajuan ini tidak sedang diminta dilengkapi.'],
            ]);
        }

        $activeFields = $this->getActiveFields();
        $this->normalizeFiles($request, $activeFields);

        $existingByKey = $pengajuan->jawaban()->get()->groupBy('kunci');
        $submittedJawaban = $request->input('jawaban', []);
        if (! is_array($submittedJawaban)) {
            $submittedJawaban = [];
        }

        $rules = [];
        foreach ($activeFields as $field) {
            $kunci = $field->kunci;
            $oldItems = $existingByKey->get($kunci, collect());

            if ($field->tipe === 'berkas') {
                $hasOldFile = $oldItems->contains(fn ($row) => ! empty($row->berkas_path));
                $mustRequireFile = $field->wajib && ! $hasOldFile;

                if ($field->banyak) {
                    $rules['berkas.' . $kunci] = $mustRequireFile
                        ? ['required', 'array', 'min:1', 'max:5']
                        : ['nullable', 'array', 'max:5'];
                    $rules['berkas.' . $kunci . '.*'] = ['file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'];
                } else {
                    $rules['berkas.' . $kunci] = $mustRequireFile
                        ? ['required', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120']
                        : ['nullable', 'file', 'mimes:jpg,jpeg,png,pdf', 'max:5120'];
                }
            } else {
                $keySent = array_key_exists($kunci, $submittedJawaban);
                $oldVal = optional($oldItems->first())->nilai;
                $hasOldText = $oldVal !== null && trim((string) $oldVal) !== '';

                $fieldRules = match ($field->tipe) {
                    'teks' => ['string', 'max:255'],
                    'teks_panjang' => ['string', 'max:5000'],
                    'angka' => ['integer', 'min:0'],
                    'email' => ['email'],
                    'telepon' => ['string', 'min:9', 'max:20', 'regex:/^(08|\+62)[0-9\-\s]{7,18}$/'],
                    'pilihan' => [Rule::in($field->pilihan ?? [])],
                    'tanggal' => ['date'],
                    default => ['string'],
                };

                $prefix = ($field->wajib && ($keySent || ! $hasOldText)) ? 'required' : 'nullable';
                $rules['jawaban.' . $kunci] = array_merge([$prefix], $fieldRules);
            }
        }

        $request->validate(
            $rules,
            $this->validationMessages(),
            $this->buildValidationAttributes($activeFields)
        );

        $newStoredPaths = [];
        $oldPathsToDelete = [];

        try {
            $updated = DB::transaction(function () use (
                $request,
                $pengajuan,
                $activeFields,
                $existingByKey,
                $submittedJawaban,
                &$newStoredPaths,
                &$oldPathsToDelete
            ) {
                foreach ($activeFields as $field) {
                    $kunci = $field->kunci;
                    $oldItems = $existingByKey->get($kunci, collect());

                    if ($field->tipe === 'berkas') {
                        if (! $request->hasFile('berkas.' . $kunci)) {
                            continue;
                        }

                        foreach ($oldItems as $oldRow) {
                            if ($oldRow->berkas_path) {
                                $oldPathsToDelete[] = $oldRow->berkas_path;
                            }
                        }
                        PengajuanJawaban::where('pengajuan_id', $pengajuan->id)
                            ->where('kunci', $kunci)
                            ->delete();

                        if ($field->banyak) {
                            $files = $request->file('berkas.' . $kunci);
                            if ($files && is_array($files)) {
                                foreach ($files as $file) {
                                    if ($file && $file->isValid()) {
                                        $ext = $file->getClientOriginalExtension() ?: $file->extension();
                                        $randomFilename = Str::uuid()->toString() . '.' . $ext;
                                        $path = $file->storeAs('jawaban', $randomFilename, 'local');
                                        $newStoredPaths[] = $path;
                                        PengajuanJawaban::create([
                                            'pengajuan_id' => $pengajuan->id,
                                            'form_field_id' => $field->id,
                                            'kunci' => $kunci,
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
                            $file = $request->file('berkas.' . $kunci);
                            if ($file && $file->isValid()) {
                                $ext = $file->getClientOriginalExtension() ?: $file->extension();
                                $randomFilename = Str::uuid()->toString() . '.' . $ext;
                                $path = $file->storeAs('jawaban', $randomFilename, 'local');
                                $newStoredPaths[] = $path;
                                PengajuanJawaban::create([
                                    'pengajuan_id' => $pengajuan->id,
                                    'form_field_id' => $field->id,
                                    'kunci' => $kunci,
                                    'label' => $field->label,
                                    'tipe' => $field->tipe,
                                    'nilai' => null,
                                    'berkas_path' => $path,
                                    'nama_berkas' => $file->getClientOriginalName(),
                                    'ukuran' => $file->getSize(),
                                ]);
                            }
                        }
                    } elseif (array_key_exists($kunci, $submittedJawaban)) {
                        $val = $submittedJawaban[$kunci];
                        if ($val !== null && trim((string) $val) !== '') {
                            PengajuanJawaban::updateOrCreate(
                                [
                                    'pengajuan_id' => $pengajuan->id,
                                    'kunci' => $kunci,
                                ],
                                [
                                    'form_field_id' => $field->id,
                                    'label' => $field->label,
                                    'tipe' => $field->tipe,
                                    'nilai' => (string) $val,
                                    'berkas_path' => null,
                                    'nama_berkas' => null,
                                    'ukuran' => null,
                                ]
                            );
                        } else {
                            PengajuanJawaban::where('pengajuan_id', $pengajuan->id)
                                ->where('kunci', $kunci)
                                ->delete();
                        }
                    }
                }

                $updateFields = [
                    'status' => 'diajukan',
                    'catatan_revisi' => null,
                    'kolom_revisi' => null,
                ];
                if (array_key_exists('kategori', $submittedJawaban) && trim((string) $submittedJawaban['kategori']) !== '') {
                    $updateFields['kategori'] = trim((string) $submittedJawaban['kategori']);
                }
                if (array_key_exists('kronologi', $submittedJawaban) && trim((string) $submittedJawaban['kronologi']) !== '') {
                    $updateFields['kronologi'] = (string) $submittedJawaban['kronologi'];
                }

                $pengajuan->update($updateFields);

                StatusLog::create([
                    'pengajuan_id' => $pengajuan->id,
                    'status' => 'diajukan',
                    'keterangan' => 'Pelapor melengkapi data.',
                    'diupdate_oleh' => $pengajuan->user_id,
                ]);

                return $pengajuan->fresh([
                    'user:id,nama,email,tipe_pelapor,nim_nip',
                    'diinputOleh:id,nama,role',
                    'statusLogs' => fn ($q) => $q->latest(),
                    'jawaban',
                ]);
            });
        } catch (\Throwable $e) {
            foreach ($newStoredPaths as $p) {
                Storage::disk('local')->delete($p);
            }
            throw $e;
        }

        foreach ($oldPathsToDelete as $oldPath) {
            Storage::disk('local')->delete($oldPath);
        }

        return $updated;
    }

    private function validationMessages(): array
    {
        return [
            'required' => ':attribute wajib diisi / diunggah.',
            'file' => ':attribute harus berupa berkas yang sah (gambar/PDF).',
            'mimes' => ':attribute harus berformat :values.',
            'max' => ':attribute tidak boleh lebih dari :max KB.',
            'regex' => ':attribute harus berformat Indonesia (diawali 08 atau +62).',
        ];
    }

    private function buildValidationAttributes(Collection $activeFields): array
    {
        $attributes = [
            'jenis_layanan' => 'Jenis Layanan',
        ];
        foreach ($activeFields as $field) {
            $attributes['berkas.' . $field->kunci] = $field->label;
            $attributes['berkas.' . $field->kunci . '.*'] = $field->label;
            $attributes['jawaban.' . $field->kunci] = $field->label;
        }

        return $attributes;
    }
}

