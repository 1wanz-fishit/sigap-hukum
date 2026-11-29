import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const KONTEN_LAYANAN_KEY = 'sigap_hukum_konten_layanan';
const KONTEN_TAHAPAN_KEY = 'sigap_hukum_konten_tahapan';

const isWeb = Platform.OS === 'web' || (typeof window !== 'undefined' && Boolean(window.localStorage));

// Data Default Fitur Layanan Kami
export const DEFAULT_LAYANAN_LIST = [
  {
    id: 'konsultasi',
    kode: 'konsultasi',
    judul: 'Konsultasi Hukum',
    deskripsi: 'Konsultasikan permasalahan hukum Anda secara langsung dengan tim advokat & konselor PKBH UINSSC.',
    icon: 'chatbubbles',
    aktif: true,
  },
  {
    id: 'pengaduan',
    kode: 'pengaduan',
    judul: 'Pengaduan Hukum',
    deskripsi: 'Sampaikan laporan atau pengaduan pelanggaran hak hukum untuk ditindaklanjuti secara resmi oleh tim PKBH.',
    icon: 'shield-checkmark',
    aktif: true,
  },
  {
    id: 'bantuan_hukum',
    kode: 'bantuan_hukum',
    judul: 'Bantuan Hukum Litigasi & Non-Litigasi',
    deskripsi: 'Pendampingan pro bono di persidangan pengadilan maupun mediasi/negosiasi non-pengadilan bagi sivitas dan masyarakat.',
    icon: 'scale',
    aktif: true,
  },
];

// Data Default 5 Tahap Perkembangan Perkara
export const DEFAULT_ALUR_TAHAPAN = [
  {
    step: 1,
    code: 'diajukan',
    label: 'Pengisian Formulir',
    statusBadge: 'Menunggu Verifikasi',
    title: '01 Pengisian Formulir Pengaduan',
    desc: 'Formulir pengaduan telah diterima oleh sistem PKBH UINSSC dan menunggu verifikasi berkas.',
    icon: 'document-text-outline',
  },
  {
    step: 2,
    code: 'terverifikasi',
    label: 'Verifikasi Berkas',
    statusBadge: 'Terverifikasi',
    title: '02 Verifikasi oleh Tim PKBH',
    desc: 'Tim PKBH telah memeriksa keabsahan identitas (KTP), SKTM, dan dokumen pendukung perkara.',
    icon: 'checkmark-circle-outline',
  },
  {
    step: 3,
    code: 'dianalisis',
    label: 'Analisis Kasus',
    statusBadge: 'Analisis Kasus',
    title: '03 Analisis Kasus & Rekomendasi Penanganan',
    desc: 'Konselor dan advokat PKBH mengkaji konstruksi hukum perkara serta menyusun rekomendasi langkah hukum (litigasi / non-litigasi).',
    icon: 'search-outline',
  },
  {
    step: 4,
    code: 'penanganan',
    label: 'Pemberian Bantuan Hukum',
    statusBadge: 'Dalam Penanganan',
    title: '04 Pemberian Bantuan Hukum (Litigasi / Non-Litigasi)',
    desc: 'Pelaksanaan pendampingan hukum di pengadilan (litigasi) atau negosiasi/mediasi (non-litigasi). Pelapor dapat langsung menghubungi advokat pendamping.',
    icon: 'scale-outline',
  },
  {
    step: 5,
    code: 'selesai',
    label: 'Evaluasi & Selesai',
    statusBadge: 'Selesai',
    title: '05 Evaluasi & Tindak Lanjut',
    desc: 'Penanganan perkara telah selesai dan laporan evaluasi bantuan hukum telah diserahkan beserta dokumentasi akhir.',
    icon: 'ribbon-outline',
  },
];

// In-Memory Cache
let cachedLayanan = null;
let cachedTahapan = null;

/**
 * Mengambil daftar layanan aktif
 */
export async function getDaftarLayanan() {
  if (cachedLayanan) return cachedLayanan;
  try {
    let str = null;
    if (isWeb) {
      str = window.localStorage.getItem(KONTEN_LAYANAN_KEY);
    } else {
      str = await SecureStore.getItemAsync(KONTEN_LAYANAN_KEY);
    }
    if (str) {
      cachedLayanan = JSON.parse(str);
      return cachedLayanan;
    }
  } catch (_) {}
  cachedLayanan = DEFAULT_LAYANAN_LIST;
  return DEFAULT_LAYANAN_LIST;
}

/**
 * Menyimpan pembaruan daftar layanan oleh admin
 */
export async function saveDaftarLayanan(layananList) {
  try {
    cachedLayanan = layananList;
    const jsonStr = JSON.stringify(layananList);
    if (isWeb) {
      window.localStorage.setItem(KONTEN_LAYANAN_KEY, jsonStr);
    } else {
      await SecureStore.setItemAsync(KONTEN_LAYANAN_KEY, jsonStr);
    }
    return true;
  } catch (_) {
    return false;
  }
}

/**
 * Mengambil alur 5 tahap perkembangan perkara
 */
export async function getAlurTahapanPerkara() {
  if (cachedTahapan) return cachedTahapan;
  try {
    let str = null;
    if (isWeb) {
      str = window.localStorage.getItem(KONTEN_TAHAPAN_KEY);
    } else {
      str = await SecureStore.getItemAsync(KONTEN_TAHAPAN_KEY);
    }
    if (str) {
      cachedTahapan = JSON.parse(str);
      return cachedTahapan;
    }
  } catch (_) {}
  cachedTahapan = DEFAULT_ALUR_TAHAPAN;
  return DEFAULT_ALUR_TAHAPAN;
}

/**
 * Menyimpan pembaruan alur 5 tahap oleh admin
 */
export async function saveAlurTahapanPerkara(tahapanList) {
  try {
    cachedTahapan = tahapanList;
    const jsonStr = JSON.stringify(tahapanList);
    if (isWeb) {
      window.localStorage.setItem(KONTEN_TAHAPAN_KEY, jsonStr);
    } else {
      await SecureStore.setItemAsync(KONTEN_TAHAPAN_KEY, jsonStr);
    }
    return true;
  } catch (_) {
    return false;
  }
}

