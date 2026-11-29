import apiClient from './client';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { API_URL } from '../config';
import { getAuthToken } from './storage';
import { getMockRingkasanLaporan, generateCsvFallback } from '../data/laporanStore';
import { getAllPengajuan } from '../data/pengajuanStore';

/**
 * Mengambil ringkasan laporan perkara hukum
 * API: GET /laporan/ringkasan?dari=&sampai=
 * Format balikan:
 * {
 *   total, selesai, ditolak, dibatalkan, berjalan,
 *   rata_rata_hari_selesai (bisa null),
 *   per_kategori: {},
 *   per_bentuk_bantuan: {},
 *   per_advokat: [{ nama, jumlah }]
 * }
 */
export async function getRingkasanLaporan({ dari = '', sampai = '' } = {}) {
  try {
    const params = {};
    if (dari) params.dari = dari;
    if (sampai) params.sampai = sampai;

    const res = await apiClient.get('/laporan/ringkasan', { params });
    const data = res.data?.data !== undefined ? res.data.data : res.data;
    if (data && typeof data === 'object') {
      return {
        total: Number(data.total) || 0,
        selesai: Number(data.selesai) || 0,
        ditolak: Number(data.ditolak) || 0,
        dibatalkan: Number(data.dibatalkan) || 0,
        berjalan: Number(data.berjalan) || 0,
        rata_rata_hari_selesai:
          data.rata_rata_hari_selesai !== undefined && data.rata_rata_hari_selesai !== null
            ? Number(data.rata_rata_hari_selesai)
            : null,
        per_kategori: data.per_kategori || {},
        per_bentuk_bantuan: data.per_bentuk_bantuan || {},
        per_advokat: Array.isArray(data.per_advokat) ? data.per_advokat : [],
      };
    }
    return getMockRingkasanLaporan({ dari, sampai });
  } catch (err) {
    return getMockRingkasanLaporan({ dari, sampai });
  }
}

/**
 * Mengunduh laporan pengajuan dalam bentuk CSV
 * API: GET /laporan/pengajuan.csv?dari=&sampai=&status=&jenis_layanan=
 * Menggunakan header Authorization Bearer token dan membuka lembar bagikan perangkat (expo-sharing).
 */
export async function unduhLaporanCsv({
  dari = '',
  sampai = '',
  status = '',
  jenis_layanan = '',
} = {}) {
  const token = await getAuthToken();

  const queryParts = [];
  if (dari) queryParts.push(`dari=${encodeURIComponent(dari)}`);
  if (sampai) queryParts.push(`sampai=${encodeURIComponent(sampai)}`);
  if (status && status !== 'all' && status !== 'semua') {
    queryParts.push(`status=${encodeURIComponent(status)}`);
  }
  if (jenis_layanan && jenis_layanan !== 'all' && jenis_layanan !== 'semua') {
    queryParts.push(`jenis_layanan=${encodeURIComponent(jenis_layanan)}`);
  }

  const queryString = queryParts.length > 0 ? `?${queryParts.join('&')}` : '';
  const url = `${API_URL}/laporan/pengajuan.csv${queryString}`;
  const timestamp = Date.now();
  const localUri = `${FileSystem.cacheDirectory}laporan_pengajuan_${timestamp}.csv`;

  try {
    const headers = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const downloadRes = await FileSystem.downloadAsync(url, localUri, { headers });

    if (downloadRes.status === 200) {
      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        await Sharing.shareAsync(downloadRes.uri, {
          mimeType: 'text/csv',
          dialogTitle: 'Unduh / Bagikan Laporan Pengajuan (CSV)',
          UTI: 'public.comma-separated-values-text',
        });
        return { success: true, uri: downloadRes.uri };
      }
      return { success: true, uri: downloadRes.uri };
    }

    // Jika server backend offline atau menghasilkan kode non-200, buat CSV dari data lokal
    return await fallbackExportCsv(localUri, { status, jenis_layanan, dari, sampai });
  } catch (err) {
    // Tangani kemungkinan server tidak dapat diakses
    return await fallbackExportCsv(localUri, { status, jenis_layanan, dari, sampai });
  }
}

async function fallbackExportCsv(localUri, { status, jenis_layanan, dari, sampai }) {
  const all = getAllPengajuan();
  let filtered = all;

  if (dari) {
    filtered = filtered.filter((p) => (p.created_at || '') >= dari);
  }
  if (sampai) {
    filtered = filtered.filter((p) => (p.created_at || '') <= sampai);
  }
  if (status && status !== 'all' && status !== 'semua') {
    filtered = filtered.filter(
      (p) => String(p.status || '').toLowerCase() === status.toLowerCase()
    );
  }
  if (jenis_layanan && jenis_layanan !== 'all' && jenis_layanan !== 'semua') {
    filtered = filtered.filter(
      (p) => String(p.jenis_layanan || '').toLowerCase() === jenis_layanan.toLowerCase()
    );
  }

  const csvContent = generateCsvFallback(filtered);
  await FileSystem.writeAsStringAsync(localUri, csvContent, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  const isAvailable = await Sharing.isAvailableAsync();
  if (isAvailable) {
    await Sharing.shareAsync(localUri, {
      mimeType: 'text/csv',
      dialogTitle: 'Unduh / Bagikan Laporan Pengajuan (CSV)',
      UTI: 'public.comma-separated-values-text',
    });
    return { success: true, uri: localUri };
  }

  return { success: true, uri: localUri };
}

