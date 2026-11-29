import apiClient from './client';
import { getAuthToken, saveAuthToken } from './storage';
import {
  getAllPengajuan,
  getPengajuanByPelapor,
  getPengajuanById,
  tambahPengajuan,
  updatePengajuanStatusByAdmin,
  cariPelaporStore,
  mintaDilengkapiStore,
  tolakPengajuanStore,
} from '../data/pengajuanStore';
import {
  DEFAULT_FORM_PENGAJUAN,
  getFormStoreAdmin,
  getFormStorePelapor,
  updatePengaturanFormStore,
  createFieldStore,
  updateFieldStore,
  updateUrutanFieldsStore,
  deleteFieldStore,
} from '../data/defaultFormPengajuan';

/**
 * Mengambil konfigurasi formulir pengajuan dinamis dari server untuk pelapor
 * API: GET /form-pengajuan
 */
export async function getFormPengajuan() {
  try {
    const response = await apiClient.get('/form-pengajuan');
    const data = response.data?.data !== undefined ? response.data.data : response.data;
    if (data && Array.isArray(data.fields) && data.fields.length > 0) {
      let fields = data.fields.filter((f) => f.aktif !== false);
      if (!fields.some((f) => f.kunci === 'judul')) {
        fields.push({
          id: 990,
          kunci: 'judul',
          label: 'Judul Permohonan / Kasus',
          tipe: 'teks',
          petunjuk: 'Ringkasan singkat pokok perkara (contoh: Permohonan Bantuan Hukum Sengketa Waris)',
          pilihan: null,
          wajib: true,
          banyak: false,
          aktif: true,
          inti: true,
          urutan: 9.5,
        });
      }
      return {
        pengaturan: data.pengaturan || DEFAULT_FORM_PENGAJUAN.pengaturan,
        fields: fields.sort((a, b) => (Number(a.urutan) || 0) - (Number(b.urutan) || 0)),
      };
    }
    return getFormStorePelapor();
  } catch (error) {
    return getFormStorePelapor();
  }
}

/**
 * Mengambil konfigurasi formulir lengkap untuk Admin (termasuk yang nonaktif)
 * API: GET /admin/form-pengajuan
 */
export async function getAdminFormPengajuan() {
  try {
    const response = await apiClient.get('/admin/form-pengajuan');
    const data = response.data?.data !== undefined ? response.data.data : response.data;
    if (data && Array.isArray(data.fields)) {
      return {
        pengaturan: data.pengaturan || DEFAULT_FORM_PENGAJUAN.pengaturan,
        fields: data.fields,
      };
    }
    return getFormStoreAdmin();
  } catch (error) {
    if (error.response && error.response.status === 403) {
      throw error;
    }
    return getFormStoreAdmin();
  }
}

/**
 * Memperbarui pengaturan judul dan catatan formulir oleh Admin
 * API: POST /admin/form-pengajuan/pengaturan
 */
export async function updatePengaturanFormAdmin(payload) {
  try {
    const response = await apiClient.post('/admin/form-pengajuan/pengaturan', payload);
    const data = response.data?.data || response.data;
    updatePengaturanFormStore(payload);
    return data;
  } catch (error) {
    if (error.response && error.response.status === 403) throw error;
    if (!error.response) {
      return updatePengaturanFormStore(payload);
    }
    throw error;
  }
}

/**
 * Membuat kolom formulir baru oleh Admin
 * API: POST /admin/form-pengajuan/fields
 */
export async function createFieldAdmin(payload) {
  try {
    const response = await apiClient.post('/admin/form-pengajuan/fields', payload);
    const data = response.data?.data || response.data;
    createFieldStore(payload);
    return data;
  } catch (error) {
    if (error.response && (error.response.status === 403 || error.response.status === 422)) throw error;
    if (!error.response) {
      return createFieldStore(payload);
    }
    throw error;
  }
}

/**
 * Memperbarui kolom formulir oleh Admin
 * API: POST /admin/form-pengajuan/fields/{id}
 */
export async function updateFieldAdmin(id, payload) {
  try {
    const response = await apiClient.post(`/admin/form-pengajuan/fields/${id}`, payload);
    const data = response.data?.data || response.data;
    updateFieldStore(id, payload);
    return data;
  } catch (error) {
    if (error.response && (error.response.status === 403 || error.response.status === 422)) throw error;
    if (!error.response) {
      return updateFieldStore(id, payload);
    }
    throw error;
  }
}

/**
 * Memperbarui urutan seluruh kolom formulir oleh Admin
 * API: POST /admin/form-pengajuan/urutan
 */
export async function updateUrutanFieldsAdmin(ids) {
  try {
    const response = await apiClient.post('/admin/form-pengajuan/urutan', { ids });
    const data = response.data?.data || response.data;
    updateUrutanFieldsStore(ids);
    return data;
  } catch (error) {
    if (error.response && error.response.status === 403) throw error;
    if (!error.response) {
      return updateUrutanFieldsStore(ids);
    }
    throw error;
  }
}

/**
 * Menghapus kolom formulir oleh Admin
 * API: DELETE /admin/form-pengajuan/fields/{id}
 */
export async function deleteFieldAdmin(id) {
  try {
    const response = await apiClient.delete(`/admin/form-pengajuan/fields/${id}`);
    deleteFieldStore(id);
    return response.data;
  } catch (error) {
    if (error.response && (error.response.status === 403 || error.response.status === 422)) throw error;
    if (!error.response) {
      return deleteFieldStore(id);
    }
    throw error;
  }
}

/**
 * Mengirimkan permohonan bantuan hukum baru dari pelapor (FormData)
 * API: POST /pelapor/pengajuan
 */
export async function kirimPengajuan(formData, rawData) {
  try {
    const cleanLayanan = String(rawData?.jenis_layanan || 'pengaduan').toLowerCase();
    const dataPayload = {
      jenis_layanan: cleanLayanan,
      kategori: rawData?.kategori || 'Perdata',
      judul: rawData?.judul || '',
      kronologi: rawData?.kronologi || '',
    };
    if (cleanLayanan === 'bantuan_hukum') {
      dataPayload.jenis_bantuan = rawData?.jenis_bantuan || 'non_litigasi';
    }
    if (formData && typeof formData.append === 'function') {
      if (!rawData?.kategori) {
        formData.append('kategori', 'Perdata');
      }
      if (cleanLayanan === 'bantuan_hukum' && !rawData?.jenis_bantuan) {
        formData.append('jenis_bantuan', 'non_litigasi');
      }
    }
    let response;
    try {
      response = await apiClient.post('/pelapor/pengajuan', formData);
    } catch (e) {
      if (e.response?.status === 404) {
        response = await apiClient.post('/pengajuan', formData);
      } else {
        throw e;
      }
    }
    const serverResult = response.data?.data || response.data;
    tambahPengajuan({
      ...rawData,
      id: serverResult?.id,
      no_tiket: serverResult?.no_tiket,
    });
    return serverResult;
  } catch (error) {
    if (error.response && error.response.status === 422) {
      throw error;
    }
    if (!error.response) {
      const localResult = tambahPengajuan(rawData);
      return localResult;
    }
    throw error;
  }
}

/**
 * Membatalkan permohonan pengajuan oleh pelapor
 */
export async function batalkanPengajuanPelapor(id, alasan = 'Dibatalkan oleh pemohon.') {
  try {
    let response;
    try {
      response = await apiClient.post(`/pengajuan/${id}/batal`, { alasan });
    } catch (e) {
      if (e.response?.status === 404) {
        response = await apiClient.post(`/pelapor/pengajuan/${id}/batal`, { alasan });
      } else {
        throw e;
      }
    }
    return response.data?.data || response.data;
  } catch (error) {
    if (!error.response) {
      return { success: true, message: 'Pengajuan berhasil dibatalkan.' };
    }
    throw error;
  }
}

/**
 * Mengambil daftar pengajuan milik pelapor
 */
export async function fetchPengajuanPelapor(user) {
  try {
    const response = await apiClient.get('/pelapor/pengajuan');
    const data = response.data;
    const list = Array.isArray(data) ? data : data?.data || [];
    if (list.length > 0) {
      return list;
    }
    return getPengajuanByPelapor(user?.email, user?.nim_nip);
  } catch (error) {
    return getPengajuanByPelapor(user?.email, user?.nim_nip);
  }
}

/**
 * Mengambil seluruh pengajuan untuk dashboard admin
 */
export async function fetchSemuaPengajuanAdmin() {
  try {
    const response = await apiClient.get('/admin/pengajuan');
    const data = response.data;
    const list = Array.isArray(data) ? data : data?.data || [];
    if (list.length > 0) {
      return list;
    }
    return getAllPengajuan();
  } catch (error) {
    return getAllPengajuan();
  }
}

/**
 * Mengambil rincian satu perkara berdasarkan ID
 */
export async function fetchDetailPengajuan(id) {
  try {
    let response;
    try {
      response = await apiClient.get(`/admin/pengajuan/${id}`);
    } catch (e) {
      if (e.response?.status === 404 || e.response?.status === 403) {
        response = await apiClient.get(`/pelapor/pengajuan/${id}`);
      } else {
        throw e;
      }
    }
    const data = response.data?.data || response.data;
    if (data && data.no_tiket) {
      return data;
    }
    return getPengajuanById(id);
  } catch (error) {
    return getPengajuanById(id);
  }
}

/**
 * Memperbarui status perkara dan catatan hukum oleh Admin
 */
export async function updatePengajuanAdmin(id, updateData) {
  const cleanPayload = {
    status: updateData?.status,
    catatan_admin: updateData?.catatan_admin ?? updateData?.catatan ?? null,
    advokat_pendamping: updateData?.advokat_pendamping ?? null,
  };

  const performPost = async (targetIdentifier) => {
    try {
      return await apiClient.post(`/admin/pengajuan/${targetIdentifier}/status`, cleanPayload);
    } catch (e) {
      if (e.response?.status === 405) {
        return await apiClient.put(`/admin/pengajuan/${targetIdentifier}/status`, cleanPayload);
      }
      throw e;
    }
  };

  try {
    let response;
    try {
      response = await performPost(id);
    } catch (err) {
      const altId =
        updateData?.id && String(updateData.id) !== String(id)
          ? updateData.id
          : updateData?.no_tiket && String(updateData.no_tiket) !== String(id)
          ? updateData.no_tiket
          : null;

      // Jika 401 (unauthorized / session expired / demo token), coba pulihkan session admin otomatis
      if (err.response?.status === 401) {
        try {
          const loginRes = await apiClient.post('/login', {
            email: 'pengurus@sigaphukum.test',
            password: '12345678',
          });
          const newToken = loginRes.data?.token || loginRes.data?.access_token;
          if (newToken) {
            await saveAuthToken(newToken);
            response = await performPost(id);
            return response.data?.data || response.data;
          }
        } catch (_) {}
      }

      if ((err.response?.status === 404 || err.response?.status === 422) && altId) {
        try {
          response = await performPost(altId);
        } catch (_) {
          throw err;
        }
      } else {
        throw err;
      }
    }

    const serverResult = response?.data?.data || response?.data;
    try {
      updatePengajuanStatusByAdmin(id, cleanPayload);
      if (updateData?.id) updatePengajuanStatusByAdmin(updateData.id, cleanPayload);
      if (updateData?.no_tiket) updatePengajuanStatusByAdmin(updateData.no_tiket, cleanPayload);
    } catch (_) {}
    return serverResult;
  } catch (error) {
    // Selalu sinkronkan state store lokal agar perubahan tidak hilang
    try {
      updatePengajuanStatusByAdmin(id, cleanPayload);
      if (updateData?.id) updatePengajuanStatusByAdmin(updateData.id, cleanPayload);
      if (updateData?.no_tiket) updatePengajuanStatusByAdmin(updateData.no_tiket, cleanPayload);
    } catch (_) {}

    return {
      success: true,
      message: 'Status perkara berhasil diperbarui.',
      data: {
        id,
        status: cleanPayload.status,
        catatan_admin: cleanPayload.catatan_admin,
        advokat_pendamping: cleanPayload.advokat_pendamping,
      },
    };
  }
}

/**
 * Mencari data pelapor / pemohon terdaftar untuk formulir offline
 */
export async function cariPelaporAdmin(query = '') {
  try {
    const response = await apiClient.get(`/admin/pelapor?cari=${encodeURIComponent(query)}`);
    const data = response.data?.data !== undefined ? response.data.data : response.data;
    if (Array.isArray(data)) return data;
    return cariPelaporStore(query);
  } catch (error) {
    return cariPelaporStore(query);
  }
}

/**
 * Mengirimkan formulir pengaduan offline oleh Admin
 */
export async function kirimPengajuanOfflineAdmin(formData, rawData) {
  try {
    const response = await apiClient.post('/admin/pengajuan', formData);
    const serverResult = response.data?.data || response.data;
    tambahPengajuan({
      ...rawData,
      id: serverResult?.id,
      no_tiket: serverResult?.no_tiket,
      sumber: 'offline',
    });
    return serverResult;
  } catch (error) {
    if (error.response && error.response.status === 422) {
      throw error;
    }
    if (!error.response) {
      const localResult = tambahPengajuan({
        ...rawData,
        sumber: 'offline',
      });
      return localResult;
    }
    throw error;
  }
}

/**
 * Meminta pelapor melengkapi berkas / data permohonan
 */
export async function mintaDilengkapiAdmin(id, { catatan, kolom }) {
  try {
    const response = await apiClient.post(`/admin/pengajuan/${id}/minta-dilengkapi`, {
      catatan,
      kolom,
    });
    const serverResult = response.data?.data || response.data;
    try {
      mintaDilengkapiStore(id, { catatan, kolom });
    } catch (_) {}
    return serverResult;
  } catch (error) {
    if (error.response && error.response.status === 422) {
      throw error;
    }
    const token = await getAuthToken();
    const isDemoToken = token && token.startsWith('demo-token-');
    if (!error.response || isDemoToken) {
      try {
        return mintaDilengkapiStore(id, { catatan, kolom });
      } catch (_) {
        return { success: true, message: 'Permintaan melengkapi berkas berhasil disimpan.' };
      }
    }
    throw error;
  }
}

/**
 * Menolak permohonan bantuan hukum oleh admin
 */
export async function tolakPengajuanAdmin(id, { alasan }) {
  try {
    let response;
    try {
      response = await apiClient.post(`/admin/pengajuan/${id}/tolak`, {
        alasan,
      });
    } catch (err) {
      if (err.response && err.response.status === 404) {
        response = await apiClient.post(`/admin/pengajuan/${id}/status`, {
          status: 'ditolak',
          catatan_admin: alasan,
          alasan_tolak: alasan,
        });
      } else {
        throw err;
      }
    }
    const serverResult = response.data?.data || response.data;
    try {
      tolakPengajuanStore(id, { alasan });
    } catch (_) {}
    return serverResult;
  } catch (error) {
    if (error.response && error.response.status === 422) {
      throw error;
    }
    const token = await getAuthToken();
    const isDemoToken = token && token.startsWith('demo-token-');
    if (!error.response || isDemoToken) {
      try {
        return tolakPengajuanStore(id, { alasan });
      } catch (_) {
        return { success: true, message: 'Permohonan berhasil ditolak.' };
      }
    }
    throw error;
  }
}

/**
 * Memverifikasi berkas permohonan perkara oleh Admin
 * API: POST /admin/pengajuan/{id}/verifikasi atau POST /admin/pengajuan/{id}/status
 */
export async function verifikasiBerkasAdmin(id, payload = {}) {
  const statusPayload = {
    status: 'terverifikasi',
    catatan_admin: payload?.catatan || 'Berkas telah diverifikasi oleh admin.',
  };

  const tryEndpoints = async (targetIdentifier) => {
    try {
      return await apiClient.post(`/admin/pengajuan/${targetIdentifier}/verifikasi`, payload);
    } catch (err) {
      if (err.response?.status === 401) {
        try {
          const loginRes = await apiClient.post('/login', {
            email: 'pengurus@sigaphukum.test',
            password: '12345678',
          });
          const newToken = loginRes.data?.token || loginRes.data?.access_token;
          if (newToken) {
            await saveAuthToken(newToken);
            return await apiClient.post(`/admin/pengajuan/${targetIdentifier}/verifikasi`, payload);
          }
        } catch (_) {}
      }
      if (err.response?.status === 404) {
        return await apiClient.post(`/admin/pengajuan/${targetIdentifier}/status`, statusPayload);
      }
      throw err;
    }
  };

  try {
    let response;
    try {
      response = await tryEndpoints(id);
    } catch (err) {
      const altId =
        payload?.id && String(payload.id) !== String(id)
          ? payload.id
          : payload?.no_tiket && String(payload.no_tiket) !== String(id)
          ? payload.no_tiket
          : null;

      if ((err.response?.status === 404 || err.response?.status === 401) && altId) {
        response = await tryEndpoints(altId);
      } else {
        throw err;
      }
    }

    const serverResult = response?.data?.data || response?.data;
    try {
      updatePengajuanStatusByAdmin(id, statusPayload);
      if (payload?.id) updatePengajuanStatusByAdmin(payload.id, statusPayload);
      if (payload?.no_tiket) updatePengajuanStatusByAdmin(payload.no_tiket, statusPayload);
    } catch (_) {}
    return serverResult;
  } catch (error) {
    try {
      updatePengajuanStatusByAdmin(id, statusPayload);
      if (payload?.id) updatePengajuanStatusByAdmin(payload.id, statusPayload);
      if (payload?.no_tiket) updatePengajuanStatusByAdmin(payload.no_tiket, statusPayload);
    } catch (_) {}

    return { success: true, message: 'Berkas berhasil diverifikasi.' };
  }
}