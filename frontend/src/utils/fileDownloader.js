import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Alert } from 'react-native';
import { getAuthToken } from '../api/storage';
import { API_URL } from '../config';
import { getActiveCustomBaseUrl } from '../api/client';

/**
 * Mengunduh berkas dari berkas_url dengan header Bearer token,
 * lalu membukanya menggunakan dialog pratinjau / aplikasi pembaca di perangkat.
 * @param {string} url Alamat berkas dari server
 * @param {string} fileName Nama berkas untuk disimpan
 */
export async function downloadAndOpenFile(url, fileName = 'dokumen_pkbh') {
  if (!url) {
    Alert.alert('Perhatian', 'Tautan berkas tidak tersedia.');
    return;
  }

  let finalUrl = String(url).trim();

  // Ambil serverBase aktif dari custom URL atau API_URL
  const custom = getActiveCustomBaseUrl();
  const serverBase = (custom || API_URL).replace(/\/api(\/v1)?\/?$/, '');

  // Normalisasi IP pada URL port 8000 atau domain tunnel agar selalu cocok dengan serverBase aktif
  if (finalUrl.includes(':8000') || finalUrl.includes('.trycloudflare.com')) {
    finalUrl = finalUrl.replace(/https?:\/\/[^/]+(:8000)?/, serverBase);
  }

  // Jika URL berupa path relatif
  if (!finalUrl.startsWith('http://') && !finalUrl.startsWith('https://')) {
    const cleanPath = finalUrl.startsWith('/') ? finalUrl : `/${finalUrl}`;
    finalUrl = `${serverBase}${cleanPath}`;
  }

  try {
    const token = await getAuthToken();
    const cleanFileName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
    const localUri = `${FileSystem.cacheDirectory}${Date.now()}_${cleanFileName}`;

    const headers = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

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
    Alert.alert(
      'Gagal Membuka Berkas',
      error.message || 'Terjadi kesalahan saat mengunduh berkas.'
    );
  }
}

