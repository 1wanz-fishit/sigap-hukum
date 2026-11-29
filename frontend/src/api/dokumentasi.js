import apiClient from './client';

/**
 * Mengambil daftar dokumentasi perkara
 * API: GET /dokumentasi
 * @returns {Promise<Array>}
 */
export async function getDaftarDokumentasi() {
  const response = await apiClient.get('/dokumentasi');
  const data = response.data;
  return Array.isArray(data) ? data : (data?.data || []);
}

/**
 * Mengambil rincian satu dokumen perkara
 * API: GET /dokumentasi/{id}
 * @param {string|number} id
 */
export async function getDetailDokumentasi(id) {
  const response = await apiClient.get(`/dokumentasi/${id}`);
  const data = response.data;
  return data?.data !== undefined ? data.data : data;
}

/**
 * Menambahkan dokumentasi baru (FormData: judul, no_tiket, kategori, deskripsi, foto)
 * API: POST /admin/dokumentasi
 * @param {FormData} formData
 */
export async function createDokumentasi(formData) {
  const response = await apiClient.post('/admin/dokumentasi', formData);
  const data = response.data;
  return data?.data !== undefined ? data.data : data;
}

/**
 * Memperbarui data dokumentasi (FormData: judul, no_tiket, kategori, deskripsi, foto opsional)
 * API: POST /admin/dokumentasi/{id}
 * @param {string|number} id
 * @param {FormData} formData
 */
export async function updateDokumentasi(id, formData) {
  const response = await apiClient.post(`/admin/dokumentasi/${id}`, formData);
  const data = response.data;
  return data?.data !== undefined ? data.data : data;
}

/**
 * Menghapus dokumentasi
 * API: DELETE /admin/dokumentasi/{id}
 * @param {string|number} id
 */
export async function deleteDokumentasi(id) {
  const response = await apiClient.delete(`/admin/dokumentasi/${id}`);
  return response.data;
}

