import { getAllPengajuan } from './pengajuanStore';

/**
 * Fallback penghitungan ringkasan laporan ketika backend sedang offline
 * Format balikan:
 * {
 *   total,
 *   selesai,
 *   ditolak,
 *   dibatalkan,
 *   berjalan,
 *   rata_rata_hari_selesai (number|null),
 *   per_kategori: {},
 *   per_bentuk_bantuan: {},
 *   per_advokat: [{ nama, jumlah }]
 * }
 */
export function getMockRingkasanLaporan({ dari = '', sampai = '' } = {}) {
  const all = getAllPengajuan();

  let filtered = all;
  if (dari) {
    filtered = filtered.filter((p) => {
      const tgl = p.created_at || '';
      return tgl >= dari;
    });
  }
  if (sampai) {
    filtered = filtered.filter((p) => {
      const tgl = p.created_at || '';
      return tgl <= sampai;
    });
  }

  const total = filtered.length;
  const selesai = filtered.filter(
    (p) => String(p.status || '').toLowerCase() === 'selesai'
  ).length;

  const ditolak = filtered.filter((p) =>
    String(p.status || '').toLowerCase().includes('tolak')
  ).length;

  const dibatalkan = filtered.filter((p) =>
    String(p.status || '').toLowerCase().includes('batal')
  ).length;

  const berjalan = Math.max(0, total - selesai - ditolak - dibatalkan);

  // Rata-rata hari selesai (jika ada perkara selesai)
  const rata_rata_hari_selesai = selesai > 0 ? 14 : null;

  // Distribusi per kategori kasus
  const per_kategori = {};
  filtered.forEach((p) => {
    let kat = p.kategori;
    if (!kat && Array.isArray(p.jawaban)) {
      const found = p.jawaban.find((j) => j.kunci === 'kategori');
      if (found && found.nilai) kat = found.nilai;
    }
    const label = kat || 'Umum / Lainnya';
    per_kategori[label] = (per_kategori[label] || 0) + 1;
  });

  // Distribusi per bentuk bantuan
  const per_bentuk_bantuan = {};
  filtered.forEach((p) => {
    const raw = String(p.jenis_layanan || p.jenis_bantuan || '').toLowerCase();
    let label = 'Lainnya';
    if (raw === 'konsultasi') label = 'Konsultasi Hukum';
    else if (raw === 'pengaduan') label = 'Pengaduan Hukum';
    else if (raw === 'bantuan_hukum') label = 'Bantuan Hukum';
    per_bentuk_bantuan[label] = (per_bentuk_bantuan[label] || 0) + 1;
  });

  // Distribusi per advokat pendamping
  const advokatMap = {};
  filtered.forEach((p) => {
    const nama = p.advokat_pendamping || 'Belum Ditugaskan';
    advokatMap[nama] = (advokatMap[nama] || 0) + 1;
  });

  const per_advokat = Object.keys(advokatMap)
    .map((nama) => ({
      nama,
      jumlah: advokatMap[nama],
    }))
    .sort((a, b) => b.jumlah - a.jumlah);

  return {
    total,
    selesai,
    ditolak,
    dibatalkan,
    berjalan,
    rata_rata_hari_selesai,
    per_kategori,
    per_bentuk_bantuan,
    per_advokat,
  };
}

/**
 * Menghasilkan konten string CSV dari daftar pengajuan
 */
export function generateCsvFallback(pengajuanList = []) {
  const headers = [
    'No Tiket',
    'Nama Lengkap',
    'Jenis Layanan',
    'Kategori',
    'Status',
    'Advokat Pendamping',
    'Tanggal Pengajuan',
  ];

  const rows = pengajuanList.map((p) => {
    let kat = p.kategori;
    if (!kat && Array.isArray(p.jawaban)) {
      const found = p.jawaban.find((j) => j.kunci === 'kategori');
      if (found && found.nilai) kat = found.nilai;
    }

    const noTiket = `"${p.no_tiket || ''}"`;
    const nama = `"${(p.nama_lengkap || p.user?.name || '').replace(/"/g, '""')}"`;
    const layanan = `"${p.jenis_layanan || p.jenis_bantuan || ''}"`;
    const kategori = `"${(kat || '').replace(/"/g, '""')}"`;
    const status = `"${p.status || ''}"`;
    const advokat = `"${(p.advokat_pendamping || '-').replace(/"/g, '""')}"`;
    const tanggal = `"${p.created_at || ''}"`;

    return [noTiket, nama, layanan, kategori, status, advokat, tanggal].join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}

