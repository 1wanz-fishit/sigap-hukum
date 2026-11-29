import apiClient from './client';
import {
  getNotifikasiStore,
  getJumlahBelumDibacaStore,
  bacaNotifikasiStore,
  bacaSemuaNotifikasiStore,
  syncNotifikasiStorage,
} from '../data/notifikasiStore';

/**
 * Mengambil daftar notifikasi pengguna dengan paginasi
 * API: GET /notifikasi?page=
 * @param {number} page Nomor halaman
 */
export async function fetchNotifikasi(page = 1) {
  try {
    const response = await apiClient.get(`/notifikasi?page=${page}`);
    const data = response.data?.data !== undefined ? response.data : response.data;
    if (data && (Array.isArray(data.data) || Array.isArray(data))) {
      return {
        data: Array.isArray(data.data) ? data.data : data,
        current_page: data.current_page || page,
        last_page: data.last_page || 1,
        total: data.total || (Array.isArray(data.data) ? data.data.length : data.length),
      };
    }
    await syncNotifikasiStorage();
    return getNotifikasiStore(page);
  } catch (error) {
    await syncNotifikasiStorage();
    return getNotifikasiStore(page);
  }
}

/**
 * Mengambil jumlah notifikasi yang belum dibaca
 * API: GET /notifikasi/jumlah-belum-dibaca -> { jumlah }
 */
export async function fetchJumlahBelumDibaca() {
  try {
    const response = await apiClient.get('/notifikasi/jumlah-belum-dibaca');
    const data = response.data?.data !== undefined ? response.data.data : response.data;
    if (data && typeof data.jumlah === 'number') {
      return data.jumlah;
    }
    await syncNotifikasiStorage();
    return getJumlahBelumDibacaStore().jumlah;
  } catch (error) {
    await syncNotifikasiStorage();
    return getJumlahBelumDibacaStore().jumlah;
  }
}

/**
 * Menandai satu notifikasi telah dibaca
 * API: POST /notifikasi/{id}/baca
 * @param {string|number} id ID notifikasi
 */
export async function tandaiNotifikasiDibaca(id) {
  try {
    const response = await apiClient.post(`/notifikasi/${id}/baca`);
    bacaNotifikasiStore(id);
    return response.data;
  } catch (error) {
    bacaNotifikasiStore(id);
    return { success: true };
  }
}

/**
 * Menandai semua notifikasi pengguna telah dibaca
 * API: POST /notifikasi/baca-semua
 */
export async function tandaiSemuaNotifikasiDibaca() {
  try {
    const response = await apiClient.post('/notifikasi/baca-semua');
    bacaSemuaNotifikasiStore();
    return response.data;
  } catch (error) {
    bacaSemuaNotifikasiStore();
    return { success: true };
  }
}

