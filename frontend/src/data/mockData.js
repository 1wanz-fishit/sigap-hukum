/**
 * Mock Data Interaktif Sigap Hukum (PKBH UINSSC)
 * Menyediakan data lokal untuk fitur Beranda Admin, Dokumentasi Perkara,
 * Katalog Advokat, dan Log Aktivitas Super Admin.
 */

// 1. DATA STATISTIK BERANDA ADMIN
export let MOCK_STATISTIK_ADMIN = {
  totalPengajuan: 28,
  perluVerifikasi: 5,
  diproses: 14,
  selesai: 9,
};

// 2. DATA PENGAJUAN PERLU ACTION SEGERA (Diajukan / Perlu Verifikasi)
export let MOCK_PENGAJUAN_ACTION_SEGERA = [
  {
    id: 'act-101',
    no_tiket: 'PKBH-202611-008',
    nama_lengkap: 'Dewi Anjani',
    tipe_pelapor: 'Masyarakat Umum',
    jenis_layanan: 'konsultasi',
    kategori: 'Hukum Keluarga',
    created_at: '04 Nov 2026, 14:20 WIB',
    status: 'diajukan',
    ringkasan: 'Permohonan konsultasi sengketa hak asuh anak dan nafkah keluarga pasca perceraian.',
    berkas_lengkap: true,
  },
  {
    id: 'act-102',
    no_tiket: 'PKBH-202611-009',
    nama_lengkap: 'Rian Pratama',
    tipe_pelapor: 'Mahasiswa (NIM: 2208103011)',
    jenis_layanan: 'bantuan_hukum',
    kategori: 'Sengketa Konsumen / Pinjol',
    created_at: '04 Nov 2026, 11:05 WIB',
    status: 'diajukan',
    ringkasan: 'Dugaan penyalahgunaan data KTP mahasiswa oleh platform pinjaman online ilegal.',
    berkas_lengkap: true,
  },
  {
    id: 'act-103',
    no_tiket: 'PKBH-202611-010',
    nama_lengkap: 'H. Suherman',
    tipe_pelapor: 'Masyarakat Umum',
    jenis_layanan: 'pengaduan',
    kategori: 'Perdata & Pertanahan',
    created_at: '03 Nov 2026, 16:45 WIB',
    status: 'diajukan',
    ringkasan: 'Klaim sepihak batas tanah warisan keluarga di wilayah Cirebon Timur.',
    berkas_lengkap: false,
  },
  {
    id: 'act-104',
    no_tiket: 'PKBH-202611-011',
    nama_lengkap: 'Siti Nurhaliza',
    tipe_pelapor: 'Masyarakat Umum',
    jenis_layanan: 'konsultasi',
    kategori: 'Ketenagakerjaan',
    created_at: '03 Nov 2026, 09:15 WIB',
    status: 'diajukan',
    ringkasan: 'PHK sepihak tanpa pesangon oleh perusahaan rekanan swasta.',
    berkas_lengkap: true,
  },
  {
    id: 'act-105',
    no_tiket: 'PKBH-202611-012',
    nama_lengkap: 'Fajar Nugraha',
    tipe_pelapor: 'Mahasiswa (NIM: 2108102045)',
    jenis_layanan: 'bantuan_hukum',
    kategori: 'Hukum Pidana & ITE',
    created_at: '02 Nov 2026, 13:30 WIB',
    status: 'diajukan',
    ringkasan: 'Pencemaran nama baik dan ancaman teror digital melalui media sosial.',
    berkas_lengkap: true,
  },
];

// Helper Verifikasi Pengajuan
export function verifikasiPengajuanSegera(id) {
  const item = MOCK_PENGAJUAN_ACTION_SEGERA.find((p) => p.id === id);
  if (item) {
    item.status = 'terverifikasi';
    MOCK_PENGAJUAN_ACTION_SEGERA = MOCK_PENGAJUAN_ACTION_SEGERA.filter((p) => p.id !== id);
    MOCK_STATISTIK_ADMIN.perluVerifikasi = Math.max(0, MOCK_STATISTIK_ADMIN.perluVerifikasi - 1);
    MOCK_STATISTIK_ADMIN.diproses += 1;
    return true;
  }
  return false;
}

// 3. DATA DOKUMENTASI PERKARA
export let MOCK_DOKUMENTASI = [
  {
    id: 'dok-001',
    no_tiket: 'PKBH-202610-001',
    judul: 'Pendampingan Mediasi Damai Sengketa Ahli Waris',
    kategori: 'Keluarga',
    tanggal: '01 Nov 2026',
    advokat: 'Ahmad Dzuizzin, S.H., M.H.',
    tipe: 'foto',
    gambar: 'https://images.unsplash.com/photo-1589829545856-d10d557cf95f?auto=format&fit=crop&w=800&q=80',
    deskripsi: 'Pelaksanaan mediasi non-litigasi di Ruang Mediasi Utama PKBH UINSSC antara pihak pemohon dan termohon. Kesepakatan perdamaian tercapai dengan penandatanganan akta perdamaian.',
  },
  {
    id: 'dok-002',
    no_tiket: 'PKBH-202610-003',
    judul: 'Sidang Pertama Gugatan Sengketa Batas Tanah',
    kategori: 'Perdata',
    tanggal: '28 Okt 2026',
    advokat: 'Novi Fitriani, S.H., M.H.',
    tipe: 'foto',
    gambar: 'https://images.unsplash.com/photo-1453733197781-79df9346cb39?auto=format&fit=crop&w=800&q=80',
    deskripsi: 'Pendampingan persidangan di Pengadilan Negeri Cirebon dengan agenda pembacaan surat gugatan dan penyerahan bukti awal alas hak tanah.',
  },
  {
    id: 'dok-003',
    no_tiket: 'PKBH-202610-004',
    judul: 'Konsultasi Hukum Terpadu Korban Penipuan Investasi',
    kategori: 'Pidana',
    tanggal: '25 Okt 2026',
    advokat: 'Dr. Faisal Rahman, S.H., M.Hum.',
    tipe: 'foto',
    gambar: 'https://images.unsplash.com/photo-1521791136064-7986c2920216?auto=format&fit=crop&w=800&q=80',
    deskripsi: 'Pemberian konsultasi mendalam dan analisis konstruksi hukum pidana dugaan tindak pidana penipuan dan penggelapan dana modal usaha bersama.',
  },
  {
    id: 'dok-004',
    no_tiket: 'PKBH-202610-007',
    judul: 'Penyuluhan Hukum Hak-Hak Pekerja di Lingkungan Kampus',
    kategori: 'Tata Usaha Negara',
    tanggal: '20 Okt 2026',
    advokat: 'Ahmad Dzuizzin, S.H., M.H.',
    tipe: 'foto',
    gambar: 'https://images.unsplash.com/photo-1577495508048-b635879837f1?auto=format&fit=crop&w=800&q=80',
    deskripsi: 'Edukasi dan penyuluhan regulasi ketenagakerjaan bagi tenaga penunjang akademik terkait perlindungan hak upah dan jaminan sosial ketenagakerjaan.',
  },
  {
    id: 'dok-005',
    no_tiket: 'PKBH-202609-015',
    judul: 'Pendampingan Berita Acara Pemeriksaan (BAP) Saksi',
    kategori: 'Pidana',
    tanggal: '15 Okt 2026',
    advokat: 'Novi Fitriani, S.H., M.H.',
    tipe: 'foto',
    gambar: 'https://images.unsplash.com/photo-1505664194779-8beaceb93744?auto=format&fit=crop&w=800&q=80',
    deskripsi: 'Advokat PKBH mendampingi saksi pemohon dalam pemeriksaan kepolisian guna memastikan hak-hak hukum saksi terlindungi sesuai KUHAP.',
  },
  {
    id: 'dok-006',
    no_tiket: 'PKBH-202609-020',
    judul: 'Penyerahan Salinan Putusan Pengadilan Agama',
    kategori: 'Keluarga',
    tanggal: '10 Okt 2026',
    advokat: 'Dr. Faisal Rahman, S.H., M.Hum.',
    tipe: 'foto',
    gambar: 'https://images.unsplash.com/photo-1589391886645-d51941baf7fb?auto=format&fit=crop&w=800&q=80',
    deskripsi: 'Penyerahan salinan putusan perkara perdata agama yang telah berkekuatan hukum tetap (inkracht) kepada pemohon bantuan hukum cuma-cuma.',
  },
];

export function tambahDokumentasiBaru(data) {
  const item = {
    id: `dok-${Date.now()}`,
    tanggal: new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }),
    ...data,
  };
  MOCK_DOKUMENTASI = [item, ...MOCK_DOKUMENTASI];
  return item;
}

// 4. DATA KATALOG & PROFIL ADVOKAT
export let MOCK_ADVOKAT = [
  {
    id: 'adv-001',
    nama: 'Ahmad Dzuizzin, S.H., M.H.',
    spesialisasi: 'Hukum Pidana & HAM',
    spesialisasi_list: ['Hukum Pidana', 'Hak Asasi Manusia', 'Hukum Acara Pidana'],
    bio: 'Advokat senior dan akademisi hukum di UINSSC dengan pengalaman lebih dari 12 tahun dalam advokasi hukum publik dan pembelaan hak masyarakat rentan.',
    pengalaman: '12 Tahun Praktik',
    telepon: '081234567891',
    email: 'dzuizzin.adv@uinssc.ac.id',
    foto: 'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=400&q=80',
    status: 'Tersedia',
    total_kasus: 45,
  },
  {
    id: 'adv-002',
    nama: 'Novi Fitriani, S.H., M.H.',
    spesialisasi: 'Hukum Keluarga Islam & Perdata',
    spesialisasi_list: ['Perdata Agama', 'Hukum Waris', 'Perlindungan Perempuan & Anak'],
    bio: 'Konselor hukum keluarga dan mediator bersertifikat. Berfokus pada penyelesaian sengketa keluarga secara adil, damai, dan mengedepankan maslahat.',
    pengalaman: '9 Tahun Praktik',
    telepon: '081234567892',
    email: 'novi.fitriani@uinssc.ac.id',
    foto: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=400&q=80',
    status: 'Tersedia',
    total_kasus: 38,
  },
  {
    id: 'adv-003',
    nama: 'Dr. Faisal Rahman, S.H., M.Hum.',
    spesialisasi: 'Hukum Bisnis, Agraria & Sengketa Lahan',
    spesialisasi_list: ['Hukum Agraria', 'Sengketa Pertanahan', 'Hukum Bisnis Syariah'],
    bio: 'Pakar hukum agraria dan perdata bisnis. Berpengalaman menangani sengketa pertanahan adat, sertifikasi ganda, serta advokasi perlindungan konsumen.',
    pengalaman: '15 Tahun Praktik',
    telepon: '081234567893',
    email: 'faisal.rahman@uinssc.ac.id',
    foto: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=400&q=80',
    status: 'Tersedia',
    total_kasus: 52,
  },
  {
    id: 'adv-004',
    nama: 'Zahrani Kalsum, S.H., M.Kn.',
    spesialisasi: 'Hukum Perjanjian & Kenotariatan',
    spesialisasi_list: ['Drafting Kontrak', 'Hukum Perikatan', 'Mediasi Non-Litigasi'],
    bio: 'Konsultan hukum perikatan dan legal drafter. Membantu penyusunan akta perdamaian, perjanjian kerja, dan mitigasi risiko hukum para pencari keadilan.',
    pengalaman: '7 Tahun Praktik',
    telepon: '081234567894',
    email: 'zahrani.kalsum@uinssc.ac.id',
    foto: 'https://images.unsplash.com/photo-1580894732444-8ecded7900cd?auto=format&fit=crop&w=400&q=80',
    status: 'Sibuk / Sidang',
    total_kasus: 29,
  },
];

export function tambahAdvokat(data) {
  const item = {
    id: `adv-${Date.now()}`,
    status: 'Tersedia',
    total_kasus: 0,
    foto: 'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=400&q=80',
    ...data,
  };
  MOCK_ADVOKAT = [item, ...MOCK_ADVOKAT];
  return item;
}

export function updateAdvokat(id, data) {
  const idx = MOCK_ADVOKAT.findIndex((a) => a.id === id);
  if (idx !== -1) {
    MOCK_ADVOKAT[idx] = { ...MOCK_ADVOKAT[idx], ...data };
    return MOCK_ADVOKAT[idx];
  }
  return null;
}

export function hapusAdvokat(id) {
  MOCK_ADVOKAT = MOCK_ADVOKAT.filter((a) => a.id !== id);
  return true;
}

// 5. DATA LOG AKTIVITAS AUDIT SUPER ADMIN
export let MOCK_LOG_AKTIVITAS = [
  {
    id: 'log-101',
    timestamp: '04 Nov 2026, 15:42:10 WIB',
    user: 'Admin Pengurus PKBH',
    role: 'Admin Pengurus',
    aksi: 'Verifikasi Berkas Perkara',
    detail: 'Memverifikasi berkas perkara tiket #PKBH-202611-008 (Dewi Anjani) ke tahap 02 Terverifikasi.',
    ip_address: '192.168.1.15',
    kategori_aksi: 'Verifikasi',
  },
  {
    id: 'log-102',
    timestamp: '04 Nov 2026, 14:15:22 WIB',
    user: 'Super Admin PKBH',
    role: 'Super Admin',
    aksi: 'Reset Password Akun',
    detail: 'Membuat kata sandi sementara untuk akun pelapor Fauzan Hidayat (NIM: 2108101088).',
    ip_address: '192.168.1.2',
    kategori_aksi: 'Keamanan Akun',
  },
  {
    id: 'log-103',
    timestamp: '04 Nov 2026, 11:30:05 WIB',
    user: 'Admin Pengurus PKBH',
    role: 'Admin Pengurus',
    aksi: 'Upload Dokumentasi Perkara',
    detail: 'Menambahkan foto dokumentasi mediasi perkara #PKBH-202610-001 (Sengketa Ahli Waris).',
    ip_address: '192.168.1.15',
    kategori_aksi: 'Dokumentasi',
  },
  {
    id: 'log-104',
    timestamp: '04 Nov 2026, 09:12:44 WIB',
    user: 'Muhammad Rizky',
    role: 'Admin Relawan',
    aksi: 'Input Pengajuan Offline',
    detail: 'Menginput formulir pendaftaran offline pemohon Rudi Hermawan (#PKBH-202611-007).',
    ip_address: '192.168.1.28',
    kategori_aksi: 'Pengajuan',
  },
  {
    id: 'log-105',
    timestamp: '03 Nov 2026, 17:05:18 WIB',
    user: 'Super Admin PKBH',
    role: 'Super Admin',
    aksi: 'Ekspor Data Laporan (CSV)',
    detail: 'Mengunduh rekapitulasi data pengaduan perkara periode Oktober - November 2026.',
    ip_address: '192.168.1.2',
    kategori_aksi: 'Laporan',
  },
  {
    id: 'log-106',
    timestamp: '03 Nov 2026, 14:22:30 WIB',
    user: 'Admin Pengurus PKBH',
    role: 'Admin Pengurus',
    aksi: 'Disposisi Advokat Pendamping',
    detail: 'Menugaskan Novi Fitriani, S.H., M.H. sebagai advokat pendamping perkara #PKBH-202610-003.',
    ip_address: '192.168.1.15',
    kategori_aksi: 'Penanganan Kasus',
  },
  {
    id: 'log-107',
    timestamp: '03 Nov 2026, 10:45:00 WIB',
    user: 'Super Admin PKBH',
    role: 'Super Admin',
    aksi: 'Pembaruan Konfigurasi Formulir',
    detail: 'Mengubah urutan dan menambah kolom opsional dokumen tambahan pada formulir dinamis.',
    ip_address: '192.168.1.2',
    kategori_aksi: 'Pengaturan Sistem',
  },
  {
    id: 'log-108',
    timestamp: '02 Nov 2026, 08:30:12 WIB',
    user: 'Muhammad Rizky',
    role: 'Admin Relawan',
    aksi: 'Login ke Sistem',
    detail: 'Otentikasi berhasil melalui perangkat seluler (Android SDK 34).',
    ip_address: '192.168.1.28',
    kategori_aksi: 'Otentikasi',
  },
];

export function tambahLogAktivitas(aksi, detail, user = 'Admin Pengurus PKBH', role = 'Admin Pengurus') {
  const newLog = {
    id: `log-${Date.now()}`,
    timestamp: new Date().toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }) + ' WIB',
    user,
    role,
    aksi,
    detail,
    ip_address: '192.168.1.15',
    kategori_aksi: 'Aktivitas Admin',
  };
  MOCK_LOG_AKTIVITAS = [newLog, ...MOCK_LOG_AKTIVITAS];
  return newLog;
}

