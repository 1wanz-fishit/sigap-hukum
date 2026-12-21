import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alert, Platform } from 'react-native';
import { getAuthToken } from '../api/storage';
import { API_URL } from '../config';
import { getActiveCustomBaseUrl } from '../api/client';

/**
 * Mengubah berkas_url relatif / host lama menjadi URL aktif server.
 */
export function resolveFileUrl(url) {
  if (!url) return null;
  let finalUrl = String(url).trim();
  const custom = getActiveCustomBaseUrl();
  const serverBase = (custom || API_URL).replace(/\/api(\/v1)?\/?$/, '');

  if (
    finalUrl.includes(':8000') ||
    finalUrl.includes('.trycloudflare.com') ||
    /^https?:\/\/(localhost|127\.0\.0\.1)(:[0-9]+)?\//i.test(finalUrl)
  ) {
    finalUrl = finalUrl.replace(/https?:\/\/[^/]+/, serverBase);
  }

  if (!finalUrl.startsWith('http://') && !finalUrl.startsWith('https://') && !finalUrl.startsWith('data:') && !finalUrl.startsWith('blob:') && !finalUrl.startsWith('file:')) {
    const cleanPath = finalUrl.startsWith('/') ? finalUrl : `/${finalUrl}`;
    finalUrl = `${serverBase}${cleanPath}`;
  }

  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
    const isLocalhost =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1';
    if (isLocalhost) {
      finalUrl = finalUrl.replace(
        /https?:\/\/[0-9]+\.[0-9]+\.[0-9]+\.[0-9]+:8000/,
        'http://localhost:8000'
      );
    }
  }

  return finalUrl;
}

/**
 * Mengunduh berkas dari berkas_url dengan header Bearer token,
 * lalu membukanya menggunakan dialog pratinjau / aplikasi pembaca di perangkat.
 * Mendukung Web Browser dan Mobile Native (Android/iOS).
 * @param {string} url Alamat berkas dari server
 * @param {string} fileName Nama berkas untuk disimpan
 */
export async function downloadAndOpenFile(url, fileName = 'dokumen_pkbh') {
  if (!url) {
    Alert.alert('Perhatian', 'Tautan berkas tidak tersedia.');
    return;
  }

  const finalUrl = resolveFileUrl(url);
  const cleanFileName = String(fileName || 'dokumen_pkbh').replace(/[^a-zA-Z0-9._-]/g, '_');

  try {
    const token = await getAuthToken();
    const headers = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (finalUrl.startsWith('data:') || finalUrl.startsWith('blob:')) {
        window.open(finalUrl, '_blank');
        return;
      }

      const res = await fetch(finalUrl, { headers });
      if (!res.ok) {
        throw new Error('Berkas tidak dapat diunduh dari server. Pastikan Anda memiliki hak akses.');
      }
      const blob = await res.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const win = window.open(blobUrl, '_blank');
      if (!win) {
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = cleanFileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
      }
      setTimeout(() => window.URL.revokeObjectURL(blobUrl), 60000);
      return;
    }

    const localUri = `${FileSystem.cacheDirectory}${Date.now()}_${cleanFileName}`;
    const downloadRes = await FileSystem.downloadAsync(finalUrl, localUri, {
      headers,
    });

    if (downloadRes.status !== 200) {
      Alert.alert(
        'Gagal Mengunduh',
        'Berkas tidak dapat diunduh dari server. Pastikan Anda memiliki hak akses.'
      );
      return;
    }

    const isSharingAvailable = await Sharing.isAvailableAsync();
    if (isSharingAvailable) {
      await Sharing.shareAsync(downloadRes.uri, {
        dialogTitle: `Buka ${cleanFileName}`,
      });
    } else {
      Alert.alert(
        'Berkas Diunduh',
        `Berkas berhasil disimpan di: ${downloadRes.uri}`
      );
    }
  } catch (error) {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.alert(error.message || 'Terjadi kesalahan saat mengunduh berkas.');
    } else {
      Alert.alert(
        'Gagal Membuka Berkas',
        error.message || 'Terjadi kesalahan saat mengunduh berkas.'
      );
    }
  }
}
