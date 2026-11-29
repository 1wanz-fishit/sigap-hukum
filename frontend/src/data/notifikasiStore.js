import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/**
 * Store Notifikasi Lokal Sigap Hukum PKBH UINSSC
 * Masing-masing pengguna memiliki data dan status tanda baca terisolasi (per user ID).
 * Tidak ada data dummy antar-pengguna yang tercampur atau sinkron secara keliru.
 */

// Helper penentuan identitas pengguna yang sedang aktif
function getUserSuffix() {
  let userSuffix = 'guest';
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const userStr =
        window.localStorage.getItem('sigap_hukum_auth_user') ||
        window.localStorage.getItem('user');
      if (userStr) {
        const u = JSON.parse(userStr);
        if (u?.id) userSuffix = `user_${u.id}`;
        else if (u?.email) userSuffix = `user_${u.email.replace(/[^a-zA-Z0-9]/g, '_')}`;
      }
    } catch (_) {}
  }
  return userSuffix;
}

function getReadStorageKey() {
  return `sigap_hukum_notif_read_${getUserSuffix()}`;
}

function getListStorageKey() {
  return `sigap_hukum_notif_list_${getUserSuffix()}`;
}

// In-memory cache per user session
let lastLoadedSuffix = null;
let inMemoryReadIds = new Set();
let inMemoryCustomList = [];

// Muat data dari localStorage secara sinkron (Web)
function loadFromStorageSync() {
  const currentSuffix = getUserSuffix();
  if (currentSuffix !== lastLoadedSuffix) {
    inMemoryReadIds = new Set();
    inMemoryCustomList = [];
    lastLoadedSuffix = currentSuffix;
  }

  if (currentSuffix === 'guest') {
    return;
  }

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const readKey = getReadStorageKey();
      const rawRead = window.localStorage.getItem(readKey);
      if (rawRead) {
        const parsed = JSON.parse(rawRead);
        if (Array.isArray(parsed)) {
          inMemoryReadIds = new Set(parsed.map(String));
        }
      }

      const listKey = getListStorageKey();
      const customRaw = window.localStorage.getItem(listKey);
      if (customRaw) {
        const parsedCustom = JSON.parse(customRaw);
        if (Array.isArray(parsedCustom)) {
          inMemoryCustomList = parsedCustom;
        }
      }
    } catch (_) {}
  }
}

// Jalankan pembacaan sinkron
loadFromStorageSync();

// Sinkronisasi asinkron untuk Mobile (SecureStore)
export async function syncNotifikasiStorage() {
  try {
    loadFromStorageSync();
    const currentSuffix = getUserSuffix();
    if (currentSuffix === 'guest') return;

    if (Platform.OS !== 'web' && SecureStore && SecureStore.getItemAsync) {
      const readKey = getReadStorageKey();
      const raw = await SecureStore.getItemAsync(readKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          inMemoryReadIds = new Set(parsed.map(String));
        }
      }

      const listKey = getListStorageKey();
      const customRaw = await SecureStore.getItemAsync(listKey);
      if (customRaw) {
        const parsedCustom = JSON.parse(customRaw);
        if (Array.isArray(parsedCustom)) {
          inMemoryCustomList = parsedCustom;
        }
      }
    }
  } catch (_) {}
}

// Simpan status dibaca ke media penyimpanan
function persistReadIds() {
  const currentSuffix = getUserSuffix();
  if (currentSuffix === 'guest') return;

  const readKey = getReadStorageKey();
  const arr = Array.from(inMemoryReadIds);
  const jsonStr = JSON.stringify(arr);

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(readKey, jsonStr);
    } catch (_) {}
  }

  if (Platform.OS !== 'web' && SecureStore && SecureStore.setItemAsync) {
    SecureStore.setItemAsync(readKey, jsonStr).catch(() => {});
  }
}

// Ambil notifikasi milik pengguna aktif
function getMergedNotifikasi() {
  loadFromStorageSync();
  const currentSuffix = getUserSuffix();
  if (currentSuffix === 'guest') {
    return [];
  }

  return inMemoryCustomList.map((n) => ({
    ...n,
    dibaca: inMemoryReadIds.has(String(n.id)) || Boolean(n.dibaca),
  }));
}

/**
 * Mengambil daftar notifikasi terpaginasi untuk pengguna aktif
 */
export function getNotifikasiStore(page = 1, perPage = 10) {
  const merged = getMergedNotifikasi();
  const sorted = [...merged].sort((a, b) => {
    const timeA = new Date(a.created_at || 0).getTime();
    const timeB = new Date(b.created_at || 0).getTime();
    return timeB - timeA;
  });

  const start = (page - 1) * perPage;
  const end = start + perPage;
  const paginated = sorted.slice(start, end);
  const total = sorted.length;
  const last_page = Math.ceil(total / perPage) || 1;

  return {
    data: paginated,
    current_page: page,
    last_page,
    total,
  };
}

/**
 * Mengambil jumlah notifikasi yang belum dibaca
 */
export function getJumlahBelumDibacaStore() {
  const merged = getMergedNotifikasi();
  const jumlah = merged.filter((n) => !n.dibaca).length;
  return { jumlah };
}

/**
 * Menandai satu notifikasi telah dibaca
 */
export function bacaNotifikasiStore(id) {
  loadFromStorageSync();
  inMemoryReadIds.add(String(id));
  persistReadIds();
  return { success: true };
}

/**
 * Menandai seluruh notifikasi telah dibaca
 */
export function bacaSemuaNotifikasiStore() {
  loadFromStorageSync();
  inMemoryCustomList.forEach((n) => {
    inMemoryReadIds.add(String(n.id));
  });
  persistReadIds();
  return { success: true };
}

/**
 * Menambahkan notifikasi baru ke store lokal milik pengguna aktif
 */
export function tambahNotifikasiStore(item) {
  loadFromStorageSync();
  const currentSuffix = getUserSuffix();
  if (currentSuffix === 'guest') return null;

  const newNotif = {
    id: `local_${Date.now()}`,
    judul: item.judul || 'Pemberitahuan Baru',
    pesan: item.pesan || '',
    pengajuan_id: item.pengajuan_id || null,
    no_tiket: item.no_tiket || null,
    dibaca: false,
    created_at: new Date().toISOString().replace('T', ' ').substring(0, 19),
  };
  inMemoryCustomList.unshift(newNotif);

  const listKey = getListStorageKey();
  const jsonStr = JSON.stringify(inMemoryCustomList);

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(listKey, jsonStr);
    } catch (_) {}
  }
  if (Platform.OS !== 'web' && SecureStore && SecureStore.setItemAsync) {
    SecureStore.setItemAsync(listKey, jsonStr).catch(() => {});
  }
  return newNotif;
}
