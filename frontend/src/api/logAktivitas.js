import apiClient from './client';

/**
 * Mengambil log audit sistem (khusus super_admin)
 * API: GET /super-admin/audit?aksi=&page=
 * @param {Object} params { aksi, page }
 * @returns {Promise<{ data: Array, meta: Object }>}
 */
export async function getLogAudit({ aksi = '', page = 1 } = {}) {
  const params = new URLSearchParams();
  if (aksi) params.append('aksi', aksi);
  if (page > 1) params.append('page', String(page));
  const query = params.toString();
  const url = query ? `/super-admin/audit?${query}` : '/super-admin/audit';
  const response = await apiClient.get(url);
  const body = response.data;
  // Dukung format { data: [], meta: {} } atau { data: { data: [], ... } }
  if (body?.data && Array.isArray(body.data)) {
    return { data: body.data, meta: body.meta || null };
  }
  if (body?.data?.data && Array.isArray(body.data.data)) {
    return { data: body.data.data, meta: body.data.meta || null };
  }
  if (Array.isArray(body)) {
    return { data: body, meta: null };
  }
  return { data: [], meta: null };
}

/**
 * Mengambil statistik dashboard Admin
 * API: GET /admin/dashboard-stats
 * @returns {Promise<{ totalPengajuan, perluVerifikasi, diproses, selesai }>}
 */
export async function getDashboardStats() {
  const response = await apiClient.get('/admin/dashboard-stats');
  const body = response.data;
  const data = body?.data !== undefined ? body.data : body;
  return {
    totalPengajuan: data?.total_pengajuan ?? data?.totalPengajuan ?? 0,
    perluVerifikasi: data?.perlu_verifikasi ?? data?.perluVerifikasi ?? 0,
    diproses: data?.diproses ?? 0,
    selesai: data?.selesai ?? 0,
  };
}

