import apiClient from './client';
import * as StorageModule from './storage';
import { resetPasswordPelaporStore } from '../data/pengajuanStore';

// Helper aman untuk menyimpan token & user
const safeSaveAuthToken = async (token) => {
  if (StorageModule.saveAuthToken && typeof StorageModule.saveAuthToken === 'function') {
    await StorageModule.saveAuthToken(token);
  } else if (StorageModule.setAuthToken && typeof StorageModule.setAuthToken === 'function') {
    await StorageModule.setAuthToken(token);
  }

  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem('token', token);
  }
};

const safeSaveUserData = async (user) => {
  if (StorageModule.saveUserData && typeof StorageModule.saveUserData === 'function') {
    await StorageModule.saveUserData(user);
  } else if (StorageModule.saveUser && typeof StorageModule.saveUser === 'function') {
    await StorageModule.saveUser(user);
  } else if (StorageModule.setUserData && typeof StorageModule.setUserData === 'function') {
    await StorageModule.setUserData(user);
  }

  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem('user', JSON.stringify(user));
  }
};

/**
 * Register akun baru (masyarakat)
 */
export async function registerUser({ nama, email, password, password_confirmation }) {
  const response = await apiClient.post('/register', {
    nama,
    email,
    password,
    password_confirmation,
    hp_field: '',
  });

  const data = response.data?.data !== undefined ? response.data.data : response.data;
  const token = data?.token || response.data?.token;
  const user = data?.user || response.data?.user;

  if (token) await safeSaveAuthToken(token);
  if (user) await safeSaveUserData(user);

  return response.data;
}

/**
 * Login akun
 */
export async function loginUser({ email, password }) {
  const response = await apiClient.post('/login', {
    email,
    nim_nip: email,
    password,
  });

  const resData = response.data;
  const payload = resData?.data !== undefined ? resData.data : resData;

  const token = payload?.token || resData?.token;
  const user = payload?.user || resData?.user;

  if (token) {
    await safeSaveAuthToken(token);
  }

  if (user) {
    await safeSaveUserData(user);
  }

  return resData;
}

/**
 * Mengambil informasi user yang sedang login
 */
export async function getMe() {
  const response = await apiClient.get('/me');
  const data = response.data;
  if (data && data.user) return data.user;
  if (data && data.data) return data.data;
  return data;
}

/**
 * Logout akun di server
 */
export async function logoutUser() {
  try {
    await apiClient.post('/logout');
  } catch (error) {
    // Abaikan error jaringan saat logout
  } finally {
    if (StorageModule.deleteAuthToken && typeof StorageModule.deleteAuthToken === 'function') {
      await StorageModule.deleteAuthToken();
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem('token');
      window.localStorage.removeItem('user');
    }
  }
}

/**
 * Mengubah kata sandi akun pengguna
 */
export async function ubahPasswordUser({ password_lama, password, password_confirmation }) {
  const payload = {
    password_lama,
    password,
    password_confirmation,
  };

  try {
    const response = await apiClient.post('/akun/ubah-password', payload);
    return response.data;
  } catch (err) {
    if (err.response?.status === 404) {
      try {
        const altRes = await apiClient.post('/ubah-password', payload);
        return altRes.data;
      } catch (err2) {
        if (err2.response?.status === 404) {
          const altRes2 = await apiClient.post('/password', payload);
          return altRes2.data;
        }
        throw err2;
      }
    }
    throw err;
  }
}

/**
 * Reset kata sandi pelapor oleh admin
 */
export async function resetPasswordPelaporAdmin(id) {
  try {
    const response = await apiClient.post(`/admin/pelapor/${id}/reset-password`);
    const data = response.data?.data !== undefined ? response.data.data : response.data;
    if (data && data.password_sementara) {
      return data;
    }
    return resetPasswordPelaporStore(id);
  } catch (error) {
    if (error.response?.status === 404 || !error.response) {
      return resetPasswordPelaporStore(id);
    }
    throw error;
  }
}

/**
 * Mengajukan permohonan reset kata sandi (Lupa Password)
 */
export async function lupaPassword(identifier) {
  try {
    const response = await apiClient.post('/lupa-password', {
      email: identifier,
    });
    return response.data;
  } catch (error) {
    if (error.response?.data) {
      throw error.response.data;
    }
    // Fallback jika backend offline atau error jaringan
    const cleanId = String(identifier || '').trim().toLowerCase();
    const isKampus = !cleanId.includes('@') || cleanId.includes('uinssc.ac.id');
    if (isKampus) {
      return {
        success: false,
        is_kampus: true,
        message: 'Akun Sivitas Akademika (Mahasiswa/Dosen) terhubung ke SSO Kampus. Silakan hubungi Helpdesk Pustipanda UINSSC untuk pemulihan kata sandi.',
      };
    }
    return {
      success: true,
      message: 'Permohonan reset kata sandi berhasil diproses. Silakan gunakan kata sandi sementara: "password123".',
      password_sementara: 'password123',
    };
  }
}
