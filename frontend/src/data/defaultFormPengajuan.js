/**
 * Data Bawaan / Fallback Konfigurasi Formulir Pengajuan PKBH UINSSC
 * Sesuai format API GET /form-pengajuan dan GET /admin/form-pengajuan:
 * {
 *   pengaturan: { judul, catatan },
 *   fields: [{ id, kunci, label, tipe, petunjuk, pilihan, wajib, banyak, aktif, inti, urutan }]
 * }
 * Tipe yang didukung: teks | teks_panjang | angka | email | telepon | pilihan | tanggal | berkas
 */

let formStore = {
  pengaturan: {
    judul: 'Formulir Permohonan Layanan Bantuan Hukum',
    catatan:
      'Mohon lengkapi formulir permohonan berikut dengan data yang sebenar-benarnya. Tim PKBH UINSSC akan menjaga kerahasiaan identitas dan data perkara Anda sesuai kode etik dan ketentuan perundang-undangan.',
  },
  fields: [
    {
      id: 1,
      kunci: 'nama_lengkap',
      label: 'Nama Lengkap',
      tipe: 'teks',
      petunjuk: 'Nama lengkap sesuai kartu identitas (KTP / KTM / NIP)',
      pilihan: null,
      wajib: true,
      banyak: false,
      aktif: true,
      inti: true,
      urutan: 1,
    },
    {
      id: 2,
      kunci: 'email',
      label: 'Alamat Email',
      tipe: 'email',
      petunjuk: 'Email aktif untuk pemberitahuan perkembangan perkara',
      pilihan: null,
      wajib: true,
      banyak: false,
      aktif: true,
      inti: true,
      urutan: 2,
    },
    {
      id: 3,
      kunci: 'telepon',
      label: 'Nomor Telepon / WhatsApp',
      tipe: 'telepon',
      petunjuk: 'Pastikan nomor WhatsApp aktif untuk komunikasi tim advokat',
      pilihan: null,
      wajib: true,
      banyak: false,
      aktif: true,
      inti: true,
      urutan: 3,
    },
    {
      id: 4,
      kunci: 'umur',
      label: 'Umur',
      tipe: 'angka',
      petunjuk: 'Usia dalam tahun',
      pilihan: null,
      wajib: false,
      banyak: false,
      aktif: true,
      inti: false,
      urutan: 4,
    },
    {
      id: 5,
      kunci: 'jenis_kelamin',
      label: 'Jenis Kelamin',
      tipe: 'pilihan',
      petunjuk: 'Pilih jenis kelamin',
      pilihan: ['Laki-laki', 'Perempuan'],
      wajib: true,
      banyak: false,
      aktif: true,
      inti: false,
      urutan: 5,
    },
    {
      id: 6,
      kunci: 'pekerjaan',
      label: 'Pekerjaan / Status',
      tipe: 'teks',
      petunjuk: 'Contoh: Mahasiswa, Dosen, Karyawan Swasta, Wiraswasta, Ibu Rumah Tangga',
      pilihan: null,
      wajib: false,
      banyak: false,
      aktif: true,
      inti: false,
      urutan: 6,
    },
    {
      id: 7,
      kunci: 'alamat',
      label: 'Alamat Domisili Lengkap',
      tipe: 'teks_panjang',
      petunjuk: 'Alamat tempat tinggal saat ini (RT/RW, Desa/Kelurahan, Kecamatan, Kota/Kabupaten)',
      pilihan: null,
      wajib: true,
      banyak: false,
      aktif: true,
      inti: false,
      urutan: 7,
    },
    {
      id: 8,
      kunci: 'tanggal_kejadian',
      label: 'Tanggal Mulai Kejadian / Perkara',
      tipe: 'tanggal',
      petunjuk: 'Format YYYY-MM-DD (contoh: 2026-10-15)',
      pilihan: null,
      wajib: false,
      banyak: false,
      aktif: true,
      inti: false,
      urutan: 8,
    },
    {
      id: 9,
      kunci: 'kategori',
      label: 'Kategori Kasus',
      tipe: 'pilihan',
      petunjuk: 'Pilih kategori yang paling sesuai dengan permasalahan Anda',
      pilihan: [
        'Perdata',
        'Pidana',
        'Akademik',
        'TPKS',
        'Hukum Keluarga',
        'Tata Usaha Negara',
        'Ketenagakerjaan',
        'Lainnya',
      ],
      wajib: true,
      banyak: false,
      aktif: true,
      inti: true,
      urutan: 9,
    },
    {
      id: 10,
      kunci: 'judul',
      label: 'Judul Permohonan / Kasus',
      tipe: 'teks',
      petunjuk: 'Ringkasan singkat pokok perkara (contoh: Permohonan Bantuan Hukum Sengketa Tanah Waris)',
      pilihan: null,
      wajib: true,
      banyak: false,
      aktif: true,
      inti: true,
      urutan: 10,
    },
    {
      id: 11,
      kunci: 'kronologi',
      label: 'Kronologi Kasus',
      tipe: 'teks_panjang',
      petunjuk: 'Jelaskan duduk perkara, waktu kejadian, pihak terkait, dan permasalahan yang dihadapi',
      pilihan: null,
      wajib: true,
      banyak: false,
      aktif: true,
      inti: true,
      urutan: 11,
    },
    {
      id: 12,
      kunci: 'saran_diminta',
      label: 'Saran / Harapan yang Diminta',
      tipe: 'teks_panjang',
      petunjuk: 'Apa yang diharapkan dari pendampingan PKBH UINSSC',
      pilihan: null,
      wajib: false,
      banyak: false,
      aktif: true,
      inti: false,
      urutan: 12,
    },
    {
      id: 13,
      kunci: 'ktp',
      label: 'Foto / Pindaian KTP',
      tipe: 'berkas',
      petunjuk: 'Wajib unggah identitas KTP/KTM pemohon (Format JPG, PNG, atau PDF maks 5 MB)',
      pilihan: null,
      wajib: true,
      banyak: false,
      aktif: true,
      inti: false,
      urutan: 13,
    },
    {
      id: 14,
      kunci: 'sktm',
      label: 'Surat Keterangan Tidak Mampu (SKTM)',
      tipe: 'berkas',
      petunjuk: 'Wajib dilampirkan bagi pemohon bantuan hukum cuma-cuma (pro bono)',
      pilihan: null,
      wajib: true,
      banyak: false,
      aktif: true,
      inti: false,
      urutan: 14,
    },
    {
      id: 15,
      kunci: 'dokumen_pendukung',
      label: 'Dokumen Pendukung Perkara',
      tipe: 'berkas',
      petunjuk: 'Wajib lampirkan bukti perkara (perjanjian, surat, somasi, bukti transaksi, dll)',
      pilihan: null,
      wajib: true,
      banyak: true,
      aktif: true,
      inti: false,
      urutan: 15,
    },
  ],
};

export const DEFAULT_FORM_PENGAJUAN = formStore;

// Helper Store Functions untuk Fallback / Simulasi Offline
export function getFormStoreAdmin() {
  return JSON.parse(JSON.stringify(formStore));
}

export function getFormStorePelapor() {
  const clone = JSON.parse(JSON.stringify(formStore));
  clone.fields = clone.fields
    .filter((f) => f.aktif !== false)
    .sort((a, b) => (a.urutan || 0) - (b.urutan || 0));
  return clone;
}

export function updatePengaturanFormStore(pengaturan) {
  formStore.pengaturan = {
    ...formStore.pengaturan,
    ...pengaturan,
  };
  return formStore.pengaturan;
}

export function createFieldStore(data) {
  const nextId =
    formStore.fields.length > 0
      ? Math.max(...formStore.fields.map((f) => Number(f.id) || 0)) + 1
      : 1;
  const maxUrutan =
    formStore.fields.length > 0
      ? Math.max(...formStore.fields.map((f) => Number(f.urutan) || 0))
      : 0;
  
  // Format slug kunci otomatis
  const kunci =
    data.label
      ?.toLowerCase()
      .trim()
      .replace(/[^a-z0-9_]/g, '_')
      .replace(/_+/g, '_') || `kolom_${nextId}`;

  const newField = {
    id: nextId,
    kunci,
    label: data.label,
    tipe: data.tipe || 'teks',
    petunjuk: data.petunjuk || '',
    pilihan: Array.isArray(data.pilihan) ? data.pilihan : null,
    wajib: Boolean(data.wajib),
    banyak: data.tipe === 'berkas' ? Boolean(data.banyak) : false,
    aktif: data.aktif !== undefined ? Boolean(data.aktif) : true,
    inti: false,
    urutan: maxUrutan + 1,
  };

  formStore.fields.push(newField);
  return newField;
}

export function updateFieldStore(id, data) {
  const idx = formStore.fields.findIndex((f) => String(f.id) === String(id));
  if (idx === -1) {
    throw new Error('Kolom formulir tidak ditemukan');
  }

  const current = formStore.fields[idx];
  // Kolom inti tidak boleh diubah wajib atau aktifnya menjadi false
  const wajib = current.inti ? true : data.wajib !== undefined ? Boolean(data.wajib) : current.wajib;
  const aktif = current.inti ? true : data.aktif !== undefined ? Boolean(data.aktif) : current.aktif;

  formStore.fields[idx] = {
    ...current,
    label: data.label !== undefined ? data.label : current.label,
    petunjuk: data.petunjuk !== undefined ? data.petunjuk : current.petunjuk,
    pilihan: Array.isArray(data.pilihan) ? data.pilihan : current.pilihan,
    wajib,
    banyak: current.tipe === 'berkas' && data.banyak !== undefined ? Boolean(data.banyak) : current.banyak,
    aktif,
  };

  return formStore.fields[idx];
}

export function updateUrutanFieldsStore(ids) {
  if (!Array.isArray(ids)) return formStore.fields;

  ids.forEach((id, index) => {
    const item = formStore.fields.find((f) => String(f.id) === String(id));
    if (item) {
      item.urutan = index + 1;
    }
  });

  formStore.fields.sort((a, b) => (a.urutan || 0) - (b.urutan || 0));
  return formStore.fields;
}

export function deleteFieldStore(id) {
  const idx = formStore.fields.findIndex((f) => String(f.id) === String(id));
  if (idx === -1) {
    throw new Error('Kolom tidak ditemukan');
  }
  if (formStore.fields[idx].inti) {
    const err = new Error('Kolom inti tidak dapat dihapus');
    err.response = { status: 422, data: { message: 'Kolom inti tidak dapat dihapus' } };
    throw err;
  }
  formStore.fields.splice(idx, 1);
  return true;
}
