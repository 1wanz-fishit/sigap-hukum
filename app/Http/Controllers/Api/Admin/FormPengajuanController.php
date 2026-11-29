<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\FormField;
use App\Models\FormPengaturan;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class FormPengajuanController extends Controller
{
    public function index()
    {
        $pengaturan = FormPengaturan::firstOrCreate([], [
            'judul' => 'Formulir Permohonan Bantuan Hukum',
            'catatan' => 'Siapkan KTP, SKTM, dan dokumen pendukung terkait perkara sebelum mengisi formulir.',
        ]);

        $fields = FormField::orderBy('urutan', 'asc')->orderBy('id', 'asc')->get();

        return response()->json([
            'pengaturan' => [
                'id' => $pengaturan->id,
                'judul' => $pengaturan->judul,
                'catatan' => $pengaturan->catatan,
            ],
            'fields' => $fields,
        ]);
    }

    public function updatePengaturan(Request $request)
    {
        $data = $request->validate([
            'judul' => ['sometimes', 'nullable', 'string', 'max:255'],
            'catatan' => ['sometimes', 'nullable', 'string', 'max:5000'],
        ]);

        $pengaturan = FormPengaturan::firstOrCreate([], [
            'judul' => 'Formulir Permohonan Bantuan Hukum',
            'catatan' => 'Siapkan KTP, SKTM, dan dokumen pendukung terkait perkara sebelum mengisi formulir.',
        ]);

        $pengaturan->update($data);

        return response()->json($pengaturan->fresh());
    }

    public function storeField(Request $request)
    {
        $data = $request->validate([
            'label' => ['required', 'string', 'max:100'],
            'tipe' => ['required', 'string', Rule::in(['teks', 'teks_panjang', 'angka', 'email', 'telepon', 'pilihan', 'tanggal', 'berkas'])],
            'petunjuk' => ['nullable', 'string', 'max:255'],
            'pilihan' => ['required_if:tipe,pilihan', 'nullable', 'array', 'min:1', 'max:20'],
            'pilihan.*' => ['required_with:pilihan', 'string', 'max:100'],
            'wajib' => ['nullable', 'boolean'],
            'aktif' => ['nullable', 'boolean'],
            'banyak' => ['nullable', 'boolean'],
        ]);

        // Buat kunci otomatis dari label
        $baseKunci = Str::slug($data['label'], '_') ?: 'field';
        $kunci = $baseKunci;
        $counter = 2;
        while (FormField::where('kunci', $kunci)->exists()) {
            $kunci = "{$baseKunci}_{$counter}";
            $counter++;
        }

        $urutan = (FormField::max('urutan') ?? 0) + 1;

        $field = FormField::create([
            'kunci' => $kunci,
            'label' => $data['label'],
            'tipe' => $data['tipe'],
            'petunjuk' => $data['petunjuk'] ?? null,
            'pilihan' => $data['tipe'] === 'pilihan' ? ($data['pilihan'] ?? null) : null,
            'wajib' => $request->boolean('wajib', false),
            'banyak' => $data['tipe'] === 'berkas' ? $request->boolean('banyak', false) : false,
            'aktif' => $request->has('aktif') ? $request->boolean('aktif') : true,
            'inti' => false,
            'urutan' => $urutan,
        ]);

        return response()->json($field, 201);
    }

    public function updateField(Request $request, $id)
    {
        $field = FormField::findOrFail($id);

        $rules = [
            'label' => ['sometimes', 'required', 'string', 'max:100'],
            'petunjuk' => ['sometimes', 'nullable', 'string', 'max:255'],
            'wajib' => ['sometimes', 'boolean'],
            'aktif' => ['sometimes', 'boolean'],
            'banyak' => ['sometimes', 'boolean'],
            'urutan' => ['sometimes', 'integer', 'min:0'],
        ];

        if ($field->tipe === 'pilihan') {
            $rules['pilihan'] = ['sometimes', 'required', 'array', 'min:1', 'max:20'];
            $rules['pilihan.*'] = ['required_with:pilihan', 'string', 'max:100'];
        }

        $data = $request->validate($rules);

        // Kunci dan tipe tidak boleh diubah
        unset($data['kunci'], $data['tipe']);

        // Field inti: wajib dan aktif dipaksa true
        if ($field->inti) {
            $data['wajib'] = true;
            $data['aktif'] = true;
        }

        // banyak hanya berlaku untuk tipe berkas
        if ($field->tipe !== 'berkas') {
            $data['banyak'] = false;
        }

        $field->update($data);

        return response()->json($field->fresh());
    }

    public function updateUrutan(Request $request)
    {
        $data = $request->validate([
            'ids' => ['required', 'array'],
            'ids.*' => ['integer', 'exists:form_fields,id'],
        ]);

        foreach ($data['ids'] as $index => $id) {
            FormField::where('id', $id)->update(['urutan' => $index + 1]);
        }

        return response()->json([
            'message' => 'Urutan formulir berhasil diperbarui.',
        ]);
    }

    public function destroyField($id)
    {
        $field = FormField::findOrFail($id);

        if ($field->inti) {
            return response()->json([
                'message' => 'Kolom inti tidak dapat dihapus.',
            ], 422);
        }

        $field->delete();

        return response()->json([
            'message' => 'Kolom formulir berhasil dihapus.',
        ]);
    }
}

