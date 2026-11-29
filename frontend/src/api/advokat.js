import apiClient from './client';
import { resolveImageUrl } from '../utils/imageUrl';

/**
 * Normalisasi data profil advokat agar URL foto valid di segala platform
 */
const normalizeAdvokatItem = (item) => {
  if (!item || typeof item !== 'object') return item;
  const resolvedPhoto = resolveImageUrl(item.foto_url || item.url || item.foto_path || item.foto);
  return {
    ...item,
    foto: resolvedPhoto,
    foto_url: resolvedPhoto,
    foto_path: item.foto_path || item.foto || null,
  };
};

/**
 * Mengambil daftar advokat / pendamping hukum
 * API: GET /admin/advokat, GET /pelapor/advokat, atau GET /advokat
 * @returns {Promise<Array>}
 */
export async function getDaftarAdvokat() {
  try {
    let response;
    try {
      response = await apiClient.get('/admin/advokat');
    } catch (_) {
      try {
        response = await apiClient.get('/pelapor/advokat');
      } catch (__) {
        response = await apiClient.get('/advokat');
      }
    }
    const data = response.data;
    const list = Array.isArray(data) ? data : data?.data || [];
    return list.map(normalizeAdvokatItem);
  } catch (error) {
    return [];
  }
}

/**
 * Mengambil rincian satu advokat
 * API: GET /admin/advokat/{id}, GET /pelapor/advokat/{id}, atau GET /advokat/{id}
 * @param {string|number} id
 */
export async function getDetailAdvokat(id) {
  try {
    let response;
    try {
      response = await apiClient.get(`/admin/advokat/${id}`);
    } catch (_) {
      try {
        response = await apiClient.get(`/pelapor/advokat/${id}`);
      } catch (__) {
        response = await apiClient.get(`/advokat/${id}`);
      }
    }
    const data = response.data?.data !== undefined ? response.data.data : response.data;
    return normalizeAdvokatItem(data);
  } catch (error) {
    throw error;
  }
}

/**
 * Menambahkan advokat baru (khusus admin)
 * API: POST /admin/advokat
 * Payload: FormData atau { nama, spesialisasi, pengalaman, telepon, email, bio, kontak, status_aktif }
 * @param {Object|FormData} payload
 */
export async function createAdvokat(payload) {
  let body = payload;
  if (!(payload instanceof FormData)) {
    body = {
      ...payload,
      kontak: payload.kontak || payload.telepon || payload.email || '081234567890',
      status_aktif: payload.status_aktif !== undefined ? payload.status_aktif : true,
    };
  }
  const response = await apiClient.post('/admin/advokat', body);
  const data = response.data;
  return data?.data !== undefined ? data.data : data;
}

/**
 * Memperbarui data advokat (khusus admin)
 * API: POST /admin/advokat/{id} atau PUT /admin/advokat/{id}
 * @param {string|number} id
 * @param {Object|FormData} payload
 */
export async function updateAdvokat(id, payload) {
  let body = payload;
  if (!(payload instanceof FormData)) {
    body = {
      ...payload,
      kontak: payload.kontak || payload.telepon || payload.email || '081234567890',
    };
  }
  let response;
  try {
    response = await apiClient.post(`/admin/advokat/${id}`, body);
  } catch (err) {
    if (err.response?.status === 405) {
      response = await apiClient.put(`/admin/advokat/${id}`, body);
    } else {
      throw err;
    }
  }
  const data = response.data;
  return data?.data !== undefined ? data.data : data;
}

/**
 * Menghapus advokat (khusus admin)
 * API: DELETE /admin/advokat/{id}
 * @param {string|number} id
 */
export async function deleteAdvokat(id) {
  const response = await apiClient.delete(`/admin/advokat/${id}`);
  return response.data;
}
