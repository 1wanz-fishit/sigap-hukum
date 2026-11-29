import apiClient from './client';
import { resolveImageUrl } from '../utils/imageUrl';

/**
 * Mengambil profil publik PKBH
 * @returns {Promise<Object>}
 */
export async function getProfilPkbh() {
  let response;
  try {
    response = await apiClient.get('/profil-pkbh');
  } catch (err) {
    if (err.response?.status === 404) {
      const altBase = (apiClient.defaults.baseURL || '').replace(/\/v1\/?$/, '');
      response = await apiClient.get('/profil-pkbh', { baseURL: altBase });
    } else {
      throw err;
    }
  }

  const rawData = response.data;
  const data = rawData?.data !== undefined ? rawData.data : rawData;

  if (data && typeof data === 'object') {
    return {
      ...data,
      foto_ketua_url: resolveImageUrl(data.foto_ketua_url || data.foto_ketua),
      gambar_struktur_url: resolveImageUrl(data.gambar_struktur_url || data.gambar_struktur),
    };
  }

  return data;
}

/**
 * Mengambil struktur pengurus PKBH
 * @returns {Promise<Array>}
 */
export async function getStrukturPkbh() {
  let response;
  try {
    response = await apiClient.get('/struktur-pkbh');
  } catch (err) {
    if (err.response?.status === 404) {
      const altBase = (apiClient.defaults.baseURL || '').replace(/\/v1\/?$/, '');
      response = await apiClient.get('/struktur-pkbh', { baseURL: altBase });
    } else {
      throw err;
    }
  }

  const rawData = response.data;
  const list = Array.isArray(rawData) ? rawData : (rawData?.data || []);

  return list.map((item) => ({
    ...item,
    foto_url: resolveImageUrl(item.foto_url || item.foto),
  }));
}

/**
 * Mengambil daftar pengajuan pelapor
 * @returns {Promise<Array>}
 */
export async function getPengajuanPelapor() {
  const response = await apiClient.get('/pelapor/pengajuan');
  const data = response.data;
  return Array.isArray(data) ? data : (data?.data || []);
}

/**
 * Memperbarui profil PKBH (khusus admin_pengurus)
 * @param {FormData} formData
 * @returns {Promise<Object>}
 */
export async function updateProfilPkbh(formData) {
  let response;
  try {
    response = await apiClient.post('/admin/profil-pkbh', formData);
  } catch (err) {
    if (err.response?.status === 405) {
      response = await apiClient.put('/admin/profil-pkbh', formData);
    } else {
      throw err;
    }
  }
  return response.data;
}

/**
 * Menambahkan anggota baru ke struktur pengurus PKBH (khusus admin_pengurus)
 * @param {FormData} formData
 * @returns {Promise<Object>}
 */
export async function createStrukturPkbh(formData) {
  const response = await apiClient.post('/admin/struktur-pkbh', formData);
  return response.data;
}

/**
 * Mengubah data anggota struktur pengurus PKBH (khusus admin_pengurus)
 * @param {string|number} id
 * @param {FormData} formData
 * @returns {Promise<Object>}
 */
export async function updateStrukturPkbh(id, formData) {
  const response = await apiClient.post(`/admin/struktur-pkbh/${id}`, formData);
  return response.data;
}

/**
 * Menghapus anggota struktur pengurus PKBH (khusus admin_pengurus)
 * @param {string|number} id
 * @returns {Promise<Object>}
 */
export async function deleteStrukturPkbh(id) {
  const response = await apiClient.delete(`/admin/struktur-pkbh/${id}`);
  return response.data;
}

