import axios from 'axios';
import { Platform } from 'react-native';
import { API_URL, getAutoDetectedHost, CLOUDFLARE_TUNNEL_URL } from '../config';
import { getAuthToken, deleteAuthToken, getCustomServerUrl } from './storage';

let onUnauthorizedCallback = null;
let onWajibGantiPasswordCallback = null;
let rememberedHost = null;
let activeCustomBaseUrl = null;

export const setActiveCustomBaseUrl = (url) => {
  if (!url) {
    activeCustomBaseUrl = null;
    return;
  }
  let clean = url.trim().replace(/\/+$/, '');
  if (!clean.endsWith('/api/v1') && !clean.endsWith('/api')) {
    clean = `${clean}/api/v1`;
  }
  activeCustomBaseUrl = clean;
};

export const getActiveCustomBaseUrl = () => activeCustomBaseUrl;

// Inisialisasi custom URL dari storage saat pertama kali diimpor
getCustomServerUrl().then((saved) => {
  if (saved) {
    setActiveCustomBaseUrl(saved);
  }
}).catch(() => {});

const CANDIDATE_HOSTS = ['10.162.10.167', '10.84.2.127', '192.168.171.2', '10.84.0.79', '10.64.1.143'];

export const testServerConnection = async (targetUrl) => {
  try {
    let clean = (targetUrl || '').trim().replace(/\/+$/, '');
    if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
      clean = `http://${clean}:8000`;
    }
    const pingUrl = (clean.endsWith('/api/v1') || clean.endsWith('/api'))
      ? `${clean}/profil-pkbh`
      : `${clean}/api/v1/profil-pkbh`;

    const res = await axios.get(pingUrl, { timeout: 8000 });
    return {
      success: res.status >= 200 && res.status < 300,
      data: res.data,
      url: pingUrl,
    };
  } catch (err) {
    return {
      success: false,
      error: err.response?.data?.message || err.message || 'Tidak dapat terhubung',
    };
  }
};

export const setUnauthorizedHandler = (callback) => {
  onUnauthorizedCallback = callback;
};

export const setWajibGantiPasswordHandler = (callback) => {
  onWajibGantiPasswordCallback = callback;
};

const apiClient = axios.create({
  baseURL: API_URL,
  timeout: 30000,
  headers: {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Tempelkan token otomatis dari storage
apiClient.interceptors.request.use(
  async (config) => {
    // 1. Cek apakah ada Custom Server URL (misal Cloudflare Tunnel / IP khusus)
    const custom = activeCustomBaseUrl || await getCustomServerUrl();
    if (custom) {
      activeCustomBaseUrl = custom;
      let cleanCustom = custom.trim().replace(/\/+$/, '');
      if (!cleanCustom.endsWith('/api/v1') && !cleanCustom.endsWith('/api')) {
        cleanCustom = `${cleanCustom}/api/v1`;
      }
      config.baseURL = cleanCustom;
      if (config.url && typeof config.url === 'string' && (config.url.startsWith('http://') || config.url.startsWith('https://'))) {
        config.url = config.url.replace(/^https?:\/\/[^/]+(\/api(\/v1)?)?/, cleanCustom);
      }
    } else {
      // 2. Sinkronkan host secara dinamis sesuai lingkungan eksekusi (Web atau HP Expo Go)
      let activeHost = rememberedHost || getAutoDetectedHost();
      if (activeHost) {
        if (config.baseURL && config.baseURL.includes(':8000')) {
          config.baseURL = config.baseURL.replace(/https?:\/\/[^/:]+:8000/, `http://${activeHost}:8000`);
        }
        if (config.url && typeof config.url === 'string' && config.url.includes(':8000')) {
          config.url = config.url.replace(/https?:\/\/[^/:]+:8000/, `http://${activeHost}:8000`);
        }
      }
    }

    let token = await getAuthToken();

    // Fallback baca token dari localStorage (jika berjalan di Web Browser)
    if (!token && typeof window !== 'undefined' && window.localStorage) {
      token = window.localStorage.getItem('sigap_hukum_auth_token') || window.localStorage.getItem('token');
    }

    if (token) {
      config.headers = config.headers || {};
      config.headers.Authorization = `Bearer ${token}`;
    }

    // Jika mengirim FormData, hapus Content-Type JSON bawaan agar multipart/form-data + boundary bekerja
    if (config.data instanceof FormData) {
      if (typeof config.headers?.delete === 'function') {
        config.headers.delete('Content-Type');
      } else if (config.headers) {
        delete config.headers['Content-Type'];
        delete config.headers['content-type'];
      }
      if (Platform.OS !== 'web') {
        if (typeof config.headers?.set === 'function') {
          config.headers.set('Content-Type', 'multipart/form-data');
        } else {
          config.headers['Content-Type'] = 'multipart/form-data';
        }
      }
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response Interceptor: Tangani error & format pesan ramah
apiClient.interceptors.response.use(
  (response) => {
    // Catat host yang berhasil bekerja
    if (response.config) {
      const currentUrl = response.config.baseURL || response.config.url || '';
      for (const h of CANDIDATE_HOSTS) {
        if (currentUrl.includes(h)) {
          rememberedHost = h;
          break;
        }
      }
    }
    return response;
  },
  async (error) => {
    // Failover otomatis: coba kandidat IP yang lain jika yang pertama gagal terhubung
    if (!error.response && error.config && !error.config._hasRetriedFailover && Platform.OS !== 'web') {
      error.config._hasRetriedFailover = true;
      const currentUrl = error.config.baseURL || error.config.url || '';
      for (const candidate of CANDIDATE_HOSTS) {
        if (!currentUrl.includes(candidate)) {
          if (error.config.baseURL && error.config.baseURL.includes(':8000')) {
            error.config.baseURL = error.config.baseURL.replace(/https?:\/\/[^/:]+:8000/, `http://${candidate}:8000`);
          }
          if (error.config.url && typeof error.config.url === 'string' && error.config.url.includes(':8000')) {
            error.config.url = error.config.url.replace(/https?:\/\/[^/:]+:8000/, `http://${candidate}:8000`);
          }

          try {
            const retryRes = await axios(error.config);
            rememberedHost = candidate;
            return retryRes;
          } catch (_) {
            // coba kandidat berikutnya jika masih ada
          }
        }
      }
    }

    let friendlyMessage = 'Terjadi kesalahan. Silakan coba lagi.';

    if (!error.response) {
      if (error.code === 'ECONNABORTED' || (typeof error.message === 'string' && error.message.includes('timeout'))) {
        friendlyMessage = 'Koneksi ke portal kampus memakan waktu terlalu lama (timeout). Silakan periksa jaringan dan coba lagi.';
      } else {
        friendlyMessage = 'Tidak dapat terhubung ke server. Pastikan server backend berjalan di port 8000 dan terhubung ke jaringan yang sama.';
      }
    } else {
      const status = error.response.status;
      const data = error.response.data;

      if (status === 401) {
        const isLoginRequest = error.config && error.config.url && error.config.url.includes('/login');

        // JANGAN langsung trigger logout paksa jika baru saja berpindah halaman
        if (!isLoginRequest) {
          console.warn('Unauthorized access detected on:', error.config?.url);
          // Hanya panggil callback logout jika memang benar-benar tidak ada token
          const tokenCheck = await getAuthToken();
          if (!tokenCheck) {
            await deleteAuthToken();
            if (onUnauthorizedCallback) {
              onUnauthorizedCallback();
            }
          }
          friendlyMessage = 'Sesi Anda telah berakhir. Silakan masuk kembali.';
        } else {
          friendlyMessage = data?.message || 'Email atau kata sandi yang Anda masukkan salah.';
        }
      } else if (status === 422) {
        if (data?.errors && typeof data.errors === 'object') {
          const firstKey = Object.keys(data.errors)[0];
          if (firstKey && Array.isArray(data.errors[firstKey]) && data.errors[firstKey].length > 0) {
            friendlyMessage = data.errors[firstKey][0];
          } else if (typeof data.errors[firstKey] === 'string') {
            friendlyMessage = data.errors[firstKey];
          } else if (data.message) {
            friendlyMessage = data.message;
          }
        } else if (data?.message) {
          friendlyMessage = data.message;
        } else {
          friendlyMessage = 'Data yang dimasukkan tidak valid.';
        }
      } else if (status === 403) {
        if (
          data?.code === 'wajib_ganti_password' ||
          data?.error === 'wajib_ganti_password' ||
          (typeof data?.message === 'string' && data.message.toLowerCase().includes('wajib_ganti_password'))
        ) {
          if (onWajibGantiPasswordCallback) {
            onWajibGantiPasswordCallback();
          }
          friendlyMessage = 'Anda wajib memperbarui kata sandi sebelum melanjutkan.';
        } else {
          friendlyMessage = data?.message || 'Anda tidak memiliki hak akses untuk tindakan ini.';
        }
      } else if (status === 404) {
        friendlyMessage = data?.message || 'Layanan atau data yang dicari tidak ditemukan.';
      } else if (status === 429) {
        friendlyMessage = 'Terlalu banyak percobaan pengiriman dalam waktu singkat. Silakan tunggu beberapa menit lalu coba lagi.';
      } else if (status >= 500) {
        friendlyMessage = data?.message || 'Terjadi gangguan di server. Coba lagi nanti.';
      } else if (data?.message) {
        friendlyMessage = data.message;
      }
    }

    error.friendlyMessage = friendlyMessage;
    error.message = friendlyMessage;

    return Promise.reject(error);
  }
);

export default apiClient;