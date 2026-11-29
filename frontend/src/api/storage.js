import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const TOKEN_KEY = 'sigap_hukum_auth_token';
const USER_KEY = 'sigap_hukum_auth_user';
const SERVER_URL_KEY = 'sigap_hukum_custom_server_url';

const isWeb = Platform.OS === 'web' || (typeof window !== 'undefined' && Boolean(window.localStorage));

/**
 * Menyimpan data pengguna ke SecureStore (Mobile) atau localStorage (Web).
 */
export async function saveAuthUser(user) {
  try {
    const userStr = user ? JSON.stringify(user) : null;
    if (isWeb) {
      if (!userStr) {
        window.localStorage.removeItem(USER_KEY);
        window.localStorage.removeItem('user');
      } else {
        window.localStorage.setItem(USER_KEY, userStr);
        window.localStorage.setItem('user', userStr);
      }
      return;
    }

    if (!userStr) {
      await SecureStore.deleteItemAsync(USER_KEY);
      return;
    }
    await SecureStore.setItemAsync(USER_KEY, userStr);
  } catch (error) {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        if (!user) {
          window.localStorage.removeItem(USER_KEY);
          window.localStorage.removeItem('user');
        } else {
          window.localStorage.setItem(USER_KEY, JSON.stringify(user));
          window.localStorage.setItem('user', JSON.stringify(user));
        }
      } catch (_) {}
    }
  }
}

/**
 * Mengambil data pengguna dari SecureStore (Mobile) atau localStorage (Web).
 */
export async function getAuthUser() {
  try {
    let raw = null;
    if (isWeb) {
      raw = window.localStorage.getItem(USER_KEY) || window.localStorage.getItem('user');
    } else {
      raw = await SecureStore.getItemAsync(USER_KEY);
    }
    return raw ? JSON.parse(raw) : null;
  } catch (error) {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(USER_KEY) || window.localStorage.getItem('user');
        return raw ? JSON.parse(raw) : null;
      } catch (_) {}
    }
    return null;
  }
}

/**
 * Menghapus data pengguna dari SecureStore (Mobile) atau localStorage (Web).
 */
export async function deleteAuthUser() {
  try {
    if (isWeb) {
      window.localStorage.removeItem(USER_KEY);
      window.localStorage.removeItem('user');
      return;
    }
    await SecureStore.deleteItemAsync(USER_KEY);
  } catch (error) {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(USER_KEY);
      window.localStorage.removeItem('user');
    }
  }
}

/**
 * Menyimpan token autentikasi ke SecureStore (Mobile) atau localStorage (Web).
 * Password tidak boleh disimpan di sini.
 */
export async function saveAuthToken(token) {
  try {
    if (isWeb) {
      if (!token) {
        window.localStorage.removeItem(TOKEN_KEY);
        window.localStorage.removeItem('token');
      } else {
        window.localStorage.setItem(TOKEN_KEY, token);
        window.localStorage.setItem('token', token);
      }
      return;
    }

    if (!token) {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
      return;
    }
    await SecureStore.setItemAsync(TOKEN_KEY, token);
  } catch (error) {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        if (!token) {
          window.localStorage.removeItem(TOKEN_KEY);
          window.localStorage.removeItem('token');
        } else {
          window.localStorage.setItem(TOKEN_KEY, token);
          window.localStorage.setItem('token', token);
        }
      } catch (_) {}
    }
  }
}

/**
 * Mengambil token autentikasi dari SecureStore (Mobile) atau localStorage (Web).
 */
export async function getAuthToken() {
  try {
    if (isWeb) {
      return window.localStorage.getItem(TOKEN_KEY) || window.localStorage.getItem('token');
    }
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch (error) {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem(TOKEN_KEY) || window.localStorage.getItem('token');
    }
    return null;
  }
}

/**
 * Menghapus token autentikasi dari SecureStore (Mobile) atau localStorage (Web).
 */
export async function deleteAuthToken() {
  await deleteAuthUser();
  try {
    if (isWeb) {
      window.localStorage.removeItem(TOKEN_KEY);
      window.localStorage.removeItem('token');
      return;
    }
    await SecureStore.deleteItemAsync(TOKEN_KEY);
  } catch (error) {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(TOKEN_KEY);
      window.localStorage.removeItem('token');
    }
  }
}

/**
 * Menyimpan kustom URL backend server ke storage perangkat.
 */
export async function saveCustomServerUrl(url) {
  try {
    const clean = url ? url.trim() : '';
    if (!clean) {
      if (isWeb) {
        window.localStorage.removeItem(SERVER_URL_KEY);
      } else {
        await SecureStore.deleteItemAsync(SERVER_URL_KEY);
      }
      return;
    }
    if (isWeb) {
      window.localStorage.setItem(SERVER_URL_KEY, clean);
    } else {
      await SecureStore.setItemAsync(SERVER_URL_KEY, clean);
    }
  } catch (_) {}
}

/**
 * Mengambil kustom URL backend server dari storage perangkat.
 */
export async function getCustomServerUrl() {
  try {
    if (isWeb) {
      return window.localStorage.getItem(SERVER_URL_KEY) || null;
    }
    return await SecureStore.getItemAsync(SERVER_URL_KEY);
  } catch (_) {
    return null;
  }
}

/**
 * Menghapus kustom URL backend server.
 */
export async function deleteCustomServerUrl() {
  await saveCustomServerUrl(null);
}
