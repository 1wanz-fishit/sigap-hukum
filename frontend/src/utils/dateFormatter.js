/**
 * Format tanggal dalam Bahasa Indonesia
 * Contoh: 2026-11-05T17:43:18 -> 05 Nov 2026, 17:43 WIB
 */
export const NAMA_BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const NAMA_HARI = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
];

export function formatTanggal(dateStr) {
  if (!dateStr) return '-';
  try {
    const raw = dateStr instanceof Date ? dateStr : new Date(dateStr);
    const d = isNaN(raw.getTime())
      ? new Date(String(dateStr).trim().replace(' ', 'T'))
      : raw;

    if (isNaN(d.getTime())) {
      return String(dateStr);
    }

    const bulanSingkat = [
      'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
      'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
    ];

    const tgl = String(d.getDate()).padStart(2, '0');
    const bln = bulanSingkat[d.getMonth()];
    const thn = d.getFullYear();
    const jam = String(d.getHours()).padStart(2, '0');
    const mnt = String(d.getMinutes()).padStart(2, '0');

    return `${tgl} ${bln} ${thn}, ${jam}:${mnt} WIB`;
  } catch (e) {
    return String(dateStr);
  }
}

/**
 * Format string tanggal YYYY-MM-DD ke teks formal Indonesia (e.g. 25 Oktober 2026)
 */
export function formatTanggalIndo(dateStr) {
  if (!dateStr) return '';
  try {
    const parts = String(dateStr).split('-');
    if (parts.length === 3) {
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const d = parseInt(parts[2], 10);
      if (!isNaN(y) && !isNaN(m) && !isNaN(d) && m >= 0 && m < 12) {
        return `${d} ${NAMA_BULAN[m]} ${y}`;
      }
    }
  } catch (e) {}
  return String(dateStr);
}
