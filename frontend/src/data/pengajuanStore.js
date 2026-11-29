/**
 * Store Pengajuan Hukum PKBH UINSSC
 * Mengelola data permohonan bantuan hukum, alur tahapan perkara (5 tahap),
 * dan data jawaban formulir dinamis.
 */

export const ALUR_TAHAPAN = [
  {
    step: 1,
    code: 'diajukan',
    label: 'Pengisian Formulir',
    statusBadge: 'Menunggu Verifikasi',
    title: '01 Pengisian Formulir Pengaduan',
    desc: 'Formulir pengaduan telah diterima oleh sistem PKBH UINSSC dan menunggu verifikasi berkas.',
    icon: 'document-text-outline',
  },
  {
    step: 2,
    code: 'terverifikasi',
    label: 'Verifikasi Berkas',
    statusBadge: 'Terverifikasi',
    title: '02 Verifikasi oleh Tim PKBH',
    desc: 'Tim PKBH telah memeriksa keabsahan identitas (KTP), SKTM, dan dokumen pendukung perkara.',
    icon: 'checkmark-circle-outline',
  },
  {
    step: 3,
    code: 'dianalisis',
    label: 'Analisis Kasus',
    statusBadge: 'Analisis Kasus',
    title: '03 Analisis Kasus & Rekomendasi Penanganan',
    desc: 'Konselor dan advokat PKBH mengkaji konstruksi hukum perkara serta menyusun rekomendasi langkah hukum (litigasi / non-litigasi).',
    icon: 'search-outline',
  },
  {
    step: 4,
    code: 'penanganan',
    label: 'Bantuan Hukum',
    statusBadge: 'Dalam Penanganan',
    title: '04 Pemberian Bantuan Hukum (Litigasi / Non-Litigasi)',
    desc: 'Pelaksanaan pendampingan hukum di pengadilan (litigasi) atau negosiasi/mediasi (non-litigasi).',
    icon: 'scale-outline',
  },
  {
    step: 5,
    code: 'selesai',
    label: 'Evaluasi & Selesai',
    statusBadge: 'Selesai',
    title: '05 Evaluasi & Tindak Lanjut',
    desc: 'Penanganan perkara telah selesai dan laporan evaluasi bantuan hukum telah diserahkan.',
    icon: 'ribbon-outline',
  },
];

export const LAYANAN_OPTIONS = [
  {
    kode: 'konsultasi',
    judul: 'Konsultasi Hukum',
    deskripsi: 'Konsultasi hukum tatap muka atau daring terkait permasalahan hak dan aturan hukum.',
    icon: 'chatbubbles',
  },
  {
    kode: 'pengaduan',
    judul: 'Pengaduan Hukum',
    deskripsi: 'Laporan dugaan pelanggaran hukum dan ketidakadilan untuk ditindaklanjuti secara resmi.',
    icon: 'shield-checkmark',
  },
  {
    kode: 'bantuan_hukum',
    judul: 'Bantuan Hukum',
    deskripsi: 'Permohonan bantuan hukum pro bono bagi masyarakat yang membutuhkan pembelaan hak.',
    icon: 'scale',
  },
];

export const MOCK_PELAPOR_LIST = [
  {
    id: 1,
    nama: 'Fauzan Hidayat',
    email: 'fauzan.mhs@uinssc.ac.id',
    nim_nip: '2108101088',
    tipe_pelapor: 'Mahasiswa',
    akun_offline: false,
  },
  {
    id: 2,
    nama: 'Siti Maryam',
    email: 'siti.maryam@gmail.com',
    nim_nip: null,
    tipe_pelapor: 'Masyarakat',
    akun_offline: false,
  },
  {
    id: 3,
    nama: 'Dr. Ahmad Subagyo, M.Hum',
    email: 'ahmad.subagyo@uinssc.ac.id',
    nim_nip: '197508122003121002',
    tipe_pelapor: 'Dosen',
    akun_offline: false,
  },
  {
    id: 4,
    nama: 'Rudi Hermawan (Offline)',
    email: 'rudi.offline@pkbh.local',
    nim_nip: null,
    tipe_pelapor: 'Masyarakat',
    akun_offline: true,
  },
];

export function cariPelaporStore(query = '') {
  if (!query || !query.trim()) return MOCK_PELAPOR_LIST;
  const q = query.toLowerCase().trim();
  return MOCK_PELAPOR_LIST.filter(
    (p) =>
      p.nama.toLowerCase().includes(q) ||
      (p.email && p.email.toLowerCase().includes(q)) ||
      (p.nim_nip && p.nim_nip.toLowerCase().includes(q))
  );
}

export function resetPasswordPelaporStore(id) {
  const pelapor = MOCK_PELAPOR_LIST.find((p) => String(p.id) === String(id));
  if (!pelapor) {
    throw new Error('Data pelapor tidak ditemukan.');
  }
  if (pelapor.akun_offline) {
    throw new Error('Akun offline tidak memiliki akses login atau password.');
  }

  // Buat password sementara acak 8 karakter
  const randomNum = Math.floor(1000 + Math.random() * 9000);
  const password_sementara = `Pkbh${randomNum}`;
  pelapor.wajib_ganti_password = true;

  return {
    password_sementara,
  };
}

// Data awal realistis untuk simulasi & uji coba
let daftarPengajuan = [
  {
    id: 1,
    no_tiket: 'PKBH-202610-001',
    created_at: '2026-10-25 09:30:00',
    nama_lengkap: 'Fauzan Hidayat',
    email: 'fauzan.mhs@uinssc.ac.id',
    nim_nip: '2108101088',
    jenis_layanan: 'konsultasi',
    status: 'penanganan', // Tahap 4
    catatan_admin:
      'Perkara telah dipelajari oleh tim advokat PKBH. Disposisi pendampingan mediasi bersama pihak keluarga dijadwalkan pada hari Kamis mendatang.',
    advokat_pendamping: 'Ahmad Dzuizzin, MH & Tim Litigasi',
    jawaban: [
      { id: 101, kunci: 'nama_lengkap', label: 'Nama Lengkap', tipe: 'teks', nilai: 'Fauzan Hidayat' },
      { id: 102, kunci: 'email', label: 'Alamat Email', tipe: 'email', nilai: 'fauzan.mhs@uinssc.ac.id' },
      { id: 103, kunci: 'telepon', label: 'Nomor Telepon / WhatsApp', tipe: 'telepon', nilai: '081234567890' },
      { id: 104, kunci: 'umur', label: 'Umur', tipe: 'angka', nilai: '22' },
      { id: 105, kunci: 'jenis_kelamin', label: 'Jenis Kelamin', tipe: 'pilihan', nilai: 'Laki-laki' },
      { id: 106, kunci: 'pekerjaan', label: 'Pekerjaan / Status', tipe: 'teks', nilai: 'Mahasiswa' },
      { id: 107, kunci: 'alamat', label: 'Alamat Domisili Lengkap', tipe: 'teks_panjang', nilai: 'Jl. Perjuangan No. 45, Kesambi, Kota Cirebon' },
      { id: 108, kunci: 'kategori', label: 'Kategori Kasus', tipe: 'pilihan', nilai: 'Perdata / Sengketa Hak' },
      {
        id: 109,
        kunci: 'kronologi',
        label: 'Kronologi Kasus',
        tipe: 'teks_panjang',
        nilai: 'Terjadi perselisihan batas lahan warisan keluarga di wilayah Sumber, Cirebon. Pihak keluarga memerlukan konsultasi mengenai kepemilikan sertifikat dan akta waris yang sah.',
      },
      {
        id: 110,
        kunci: 'saran_diminta',
        label: 'Saran / Harapan yang Diminta',
        tipe: 'teks_panjang',
        nilai: 'Mohon advis hukum terkait langkah pembagian waris secara damai dan validitas sertifikat.',
      },
      {
        id: 111,
        kunci: 'ktp',
        label: 'Foto / Pindaian KTP',
        tipe: 'berkas',
        nilai: null,
        nama_berkas: 'KTP_Fauzan.jpg',
        ukuran: 1024 * 350,
        berkas_url: 'http://192.168.1.5:8000/api/berkas/ktp_001.jpg',
      },
      {
        id: 112,
        kunci: 'dokumen_pendukung',
        label: 'Dokumen Pendukung Perkara',
        tipe: 'berkas',
        nilai: null,
        nama_berkas: 'Salinan_Sertifikat_Tanah.pdf',
        ukuran: 1024 * 1250,
        berkas_url: 'http://192.168.1.5:8000/api/berkas/sertifikat_001.pdf',
      },
    ],
  },
  {
    id: 2,
    no_tiket: 'PKBH-202610-002',
    created_at: '2026-10-27 14:15:00',
    nama_lengkap: 'Siti Maryam',
    email: 'siti.maryam@gmail.com',
    nim_nip: null,
    jenis_layanan: 'bantuan_hukum',
    status: 'dianalisis', // Tahap 3
    catatan_admin:
      'Berkas identitas dan SKTM valid. Saat ini sedang dilakukan telaah hukum gugatan hak asuh dan nafkah anak.',
    advokat_pendamping: 'Novi Fitriani, MH',
    jawaban: [
      { id: 201, kunci: 'nama_lengkap', label: 'Nama Lengkap', tipe: 'teks', nilai: 'Siti Maryam' },
      { id: 202, kunci: 'email', label: 'Alamat Email', tipe: 'email', nilai: 'siti.maryam@gmail.com' },
      { id: 203, kunci: 'telepon', label: 'Nomor Telepon / WhatsApp', tipe: 'telepon', nilai: '085712345678' },
      { id: 204, kunci: 'umur', label: 'Umur', tipe: 'angka', nilai: '34' },
      { id: 205, kunci: 'jenis_kelamin', label: 'Jenis Kelamin', tipe: 'pilihan', nilai: 'Perempuan' },
      { id: 206, kunci: 'pekerjaan', label: 'Pekerjaan / Status', tipe: 'teks', nilai: 'Ibu Rumah Tangga' },
      { id: 207, kunci: 'alamat', label: 'Alamat Domisili Lengkap', tipe: 'teks_panjang', nilai: 'Ds. Karyamulya RT 02 / RW 04, Kesambi, Cirebon' },
      { id: 208, kunci: 'kategori', label: 'Kategori Kasus', tipe: 'pilihan', nilai: 'Hukum Keluarga / Waris / Perceraian' },
      {
        id: 209,
        kunci: 'kronologi',
        label: 'Kronologi Kasus',
        tipe: 'teks_panjang',
        nilai: 'Mengalami penelantaran hak nafkah keluarga selama lebih dari 1 tahun dan membutuhkan pendampingan gugatan ke Pengadilan Agama Sumber.',
      },
      {
        id: 210,
        kunci: 'saran_diminta',
        label: 'Saran / Harapan yang Diminta',
        tipe: 'teks_panjang',
        nilai: 'Memohon pendampingan advokat pro bono dari PKBH UINSSC dalam persidangan.',
      },
      {
        id: 211,
        kunci: 'ktp',
        label: 'Foto / Pindaian KTP',
        tipe: 'berkas',
        nilai: null,
        nama_berkas: 'KTP_SitiMaryam.jpg',
        ukuran: 1024 * 420,
        berkas_url: 'http://192.168.1.5:8000/api/berkas/ktp_002.jpg',
      },
      {
        id: 212,
        kunci: 'sktm',
        label: 'Surat Keterangan Tidak Mampu (SKTM)',
        tipe: 'berkas',
        nilai: null,
        nama_berkas: 'SKTM_Kelurahan_2026.pdf',
        ukuran: 1024 * 680,
        berkas_url: 'http://192.168.1.5:8000/api/berkas/sktm_002.pdf',
      },
    ],
  },
  {
    id: 3,
    no_tiket: 'PKBH-202610-003',
    created_at: '2026-10-29 10:00:00',
    nama_lengkap: 'Budi Santoso',
    email: 'budi.santoso@gmail.com',
    nim_nip: null,
    jenis_layanan: 'pengaduan',
    sumber: 'offline',
    status: 'diajukan', // Tahap 1
    catatan_admin: 'Formulir baru diterima. Menunggu antrean verifikasi staf admin PKBH.',
    advokat_pendamping: null,
    jawaban: [
      { id: 301, kunci: 'nama_lengkap', label: 'Nama Lengkap', tipe: 'teks', nilai: 'Budi Santoso' },
      { id: 302, kunci: 'email', label: 'Alamat Email', tipe: 'email', nilai: 'budi.santoso@gmail.com' },
      { id: 303, kunci: 'telepon', label: 'Nomor Telepon / WhatsApp', tipe: 'telepon', nilai: '087890123456' },
      { id: 304, kunci: 'umur', label: 'Umur', tipe: 'angka', nilai: '41' },
      { id: 305, kunci: 'jenis_kelamin', label: 'Jenis Kelamin', tipe: 'pilihan', nilai: 'Laki-laki' },
      { id: 306, kunci: 'pekerjaan', label: 'Pekerjaan / Status', tipe: 'teks', nilai: 'Wiraswasta / Pedagang' },
      { id: 307, kunci: 'alamat', label: 'Alamat Domisili Lengkap', tipe: 'teks_panjang', nilai: 'Jl. Kandang Perahu No. 12, Cirebon' },
      { id: 308, kunci: 'kategori', label: 'Kategori Kasus', tipe: 'pilihan', nilai: 'Ketenagakerjaan / Hubungan Industrial' },
      {
        id: 309,
        kunci: 'kronologi',
        label: 'Kronologi Kasus',
        tipe: 'teks_panjang',
        nilai: 'Pemutusan hubungan kerja secara sepihak tanpa pesangon oleh perusahaan rekanan.',
      },
      {
        id: 310,
        kunci: 'saran_diminta',
        label: 'Saran / Harapan yang Diminta',
        tipe: 'teks_panjang',
        nilai: 'Bagaimana langkah mediasi bipartit dan tripartit sesuai UU Ketenagakerjaan.',
      },
      {
        id: 311,
        kunci: 'ktp',
        label: 'Foto / Pindaian KTP',
        tipe: 'berkas',
        nilai: null,
        nama_berkas: 'KTP_Budi.jpg',
        ukuran: 1024 * 380,
        berkas_url: 'http://192.168.1.5:8000/api/berkas/ktp_003.jpg',
      },
    ],
  },
];

let nextId = 4;

/**
 * Mengambil semua daftar pengajuan (untuk admin)
 */
export function getAllPengajuan() {
  return [...daftarPengajuan].sort((a, b) => b.id - a.id);
}

/**
 * Mengambil daftar pengajuan milik pelapor tertentu
 */
export function getPengajuanByPelapor(email, nimNip) {
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanNim = String(nimNip || '').trim().toLowerCase();

  return daftarPengajuan
    .filter((item) => {
      const matchEmail = cleanEmail && item.email && item.email.toLowerCase() === cleanEmail;
      const matchNim = cleanNim && item.nim_nip && item.nim_nip.toLowerCase() === cleanNim;
      return matchEmail || matchNim;
    })
    .sort((a, b) => b.id - a.id);
}

/**
 * Mengambil satu pengajuan berdasarkan ID
 */
export function getPengajuanById(id) {
  return daftarPengajuan.find((item) => String(item.id) === String(id)) || null;
}

/**
 * Menambahkan permohonan pengajuan baru oleh pelapor
 */
export function tambahPengajuan(data) {
  const date = new Date();
  const yearMonth = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}`;
  const randomSuffix = String(Math.floor(100 + Math.random() * 900));
  const noTiket = `PKBH-${yearMonth}-${String(nextId).padStart(3, '0')}${randomSuffix.slice(0, 1)}`;

  const nowFormatted = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(
    date.getDate()
  ).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(
    2,
    '0'
  )}:00`;

  // Bentuk array jawaban dari input form
  const rawJawaban = data.jawaban || {};
  const rawBerkas = data.berkas || {};
  const fields = data.fields || [];

  const listJawaban = [];
  fields.forEach((f, idx) => {
    if (f.tipe === 'berkas') {
      const b = rawBerkas[f.kunci];
      if (Array.isArray(b)) {
        b.forEach((fileItem, fileIdx) => {
          listJawaban.push({
            id: Date.now() + idx * 10 + fileIdx,
            kunci: f.kunci,
            label: `${f.label} #${fileIdx + 1}`,
            tipe: 'berkas',
            nilai: null,
            nama_berkas: fileItem.name,
            ukuran: fileItem.size || 0,
            berkas_url: fileItem.uri,
          });
        });
      } else if (b && b.name) {
        listJawaban.push({
          id: Date.now() + idx * 10,
          kunci: f.kunci,
          label: f.label,
          tipe: 'berkas',
          nilai: null,
          nama_berkas: b.name,
          ukuran: b.size || 0,
          berkas_url: b.uri,
        });
      }
    } else {
      const val = rawJawaban[f.kunci];
      listJawaban.push({
        id: Date.now() + idx * 10,
        kunci: f.kunci,
        label: f.label,
        tipe: f.tipe,
        nilai: val !== undefined ? String(val) : '',
        nama_berkas: null,
        ukuran: null,
        berkas_url: null,
      });
    }
  });

  const newPengajuan = {
    id: data.id || nextId++,
    no_tiket: data.no_tiket || noTiket,
    created_at: nowFormatted,
    nama_lengkap: rawJawaban['nama_lengkap'] || data.nama_lengkap || 'Pemohon',
    email: rawJawaban['email'] || data.email || '',
    nim_nip: data.nim_nip || null,
    jenis_layanan: data.jenis_layanan || 'konsultasi',
    sumber: data.sumber || 'online',
    pelapor_id: data.pelapor_id || null,
    status: data.status || 'diajukan',
    catatan_admin: data.catatan_admin || 'Formulir pengajuan telah diterima. Sedang dalam antrean verifikasi tim PKBH.',
    advokat_pendamping: data.advokat_pendamping || null,
    jawaban: listJawaban.length > 0 ? listJawaban : (data.jawabanList || []),
  };

  daftarPengajuan.unshift(newPengajuan);
  return newPengajuan;
}

/**
 * Mengubah status dan catatan tindak lanjut oleh Admin
 */
export function updatePengajuanStatusByAdmin(id, { status, catatan_admin, advokat_pendamping }) {
  const index = daftarPengajuan.findIndex(
    (item) => String(item.id) === String(id) || String(item.no_tiket) === String(id)
  );
  if (index === -1) {
    return null;
  }

  const existing = daftarPengajuan[index];
  const updated = {
    ...existing,
    status: status || existing.status,
    catatan_admin: catatan_admin !== undefined ? catatan_admin : existing.catatan_admin,
    advokat_pendamping:
      advokat_pendamping !== undefined ? advokat_pendamping : existing.advokat_pendamping,
    updated_at: new Date().toISOString(),
  };

  daftarPengajuan[index] = updated;
  return updated;
}

/**
 * Meminta pelapor melengkapi data permohonan
 */
export function mintaDilengkapiStore(id, { catatan, kolom }) {
  const index = daftarPengajuan.findIndex(
    (item) => String(item.id) === String(id) || String(item.no_tiket) === String(id)
  );
  if (index === -1) {
    return null;
  }

  const existing = daftarPengajuan[index];
  const updated = {
    ...existing,
    status: 'perlu_dilengkapi',
    catatan_revisi: catatan,
    kolom_revisi: Array.isArray(kolom) ? kolom : [],
    updated_at: new Date().toISOString(),
  };

  daftarPengajuan[index] = updated;
  return updated;
}

/**
 * Menolak permohonan bantuan hukum
 */
export function tolakPengajuanStore(id, { alasan }) {
  const index = daftarPengajuan.findIndex(
    (item) => String(item.id) === String(id) || String(item.no_tiket) === String(id)
  );
  if (index === -1) {
    return null;
  }

  const existing = daftarPengajuan[index];
  const updated = {
    ...existing,
    status: 'ditolak',
    alasan_tolak: alasan,
    updated_at: new Date().toISOString(),
  };

  daftarPengajuan[index] = updated;
  return updated;
}
