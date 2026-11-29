import { Platform } from 'react-native';
import { API_URL } from '../config';
import { getActiveCustomBaseUrl } from '../api/client';

/**
 * Mengubah path gambar relatif / URL storage backend menjadi URL gambar absolut
 * yang valid dan dapat dimuat oleh komponen Image di Web Browser maupun Mobile (iOS/Android).
 * 
 * Menangani kasus:
 * 1. Path relatif seperti 'advokat/foto.png' atau 'storage/advokat/foto.png'
 * 2. URL storage absolut seperti 'http://192.168.171.2:8000/storage/advokat/foto.png'
 * 3. Pemetaan otomatis ke 'localhost:8000' jika aplikasi dibuka via browser di localhost
 *    untuk menghindari blokir Private Network Access (PNA) dari Google Chrome.
 * 4. Data URI / blob / file URI lokal
 * 
 * @param {string|null|undefined} url
 * @returns {string|null}
 */
export function resolveImageUrl(url) {
  if (!url || typeof url !== 'string') return null;
  let trimmed = url.trim();
  if (!trimmed) return null;

  // Ambil server host dasar tanpa suffix /api atau /api/v1
  const custom = getActiveCustomBaseUrl();
  const serverBase = (custom || API_URL).replace(/\/api(\/v1)?\/?$/, '');

  // Normalisasi IP port 8000 atau domain tunnel lama agar selalu mengikuti serverBase aktif
  if (trimmed.includes(':8000') || trimmed.includes('.trycloudflare.com')) {
    trimmed = trimmed.replace(/https?:\/\/[^/]+(:8000)?/, serverBase);
  }

  // Jika sudah berupa data URI, blob URI, atau file URI lokal
  if (
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('file:')
  ) {
    return trimmed;
  }

  let fullUrl = trimmed;

  // Jika berupa path relatif (misal: 'advokat/foto.png' atau '/storage/advokat/foto.png')
  if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
    const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    const storagePath = cleanPath.startsWith('/storage') ? cleanPath : `/storage${cleanPath}`;
    fullUrl = `${serverBase}${storagePath}`;
  }

  // Jika berjalan di Web Browser pada localhost / 127.0.0.1, sesuaikan host URL agar seirama dengan browser
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
    const isLocalhost =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';

    if (isLocalhost) {
      // Ubah IP port 8000 (misal: 192.168.171.2:8000) menjadi localhost:8000
      fullUrl = fullUrl.replace(
        /https?:\/\/[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+:8000/,
        'http://localhost:8000'
      );
    }
  }

  return fullUrl;
}

