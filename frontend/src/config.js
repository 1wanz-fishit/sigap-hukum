import { Platform, NativeModules } from 'react-native';

/**
 * Konfigurasi Utama Aplikasi Sigap Hukum
 * 
 * Host & IP Server:
 * - 10.162.10.167: Adapter Wi-Fi laptop aktif saat ini (Jaringan Kampus)
 * - 192.168.171.2: Adapter Ethernet 5 (USB Tethering)
 * - Cloudflare Tunnel: Akses publik aman dari jaringan manapun (Wi-Fi Kampus, 4G, Kuota HP)
 */

export const CLOUDFLARE_TUNNEL_URL = 'https://debut-voted-thought-jokes.trycloudflare.com';
export const IP_WIFI = '10.255.107.167';
export const IP_TETHER = '192.168.171.2';
export const IP_SERVER = IP_WIFI;

export const getAutoDetectedHost = () => {
  // 1. Jika di Web Browser laptop
  if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location) {
    const hostname = window.location.hostname;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'localhost';
    }
    return hostname || IP_SERVER;
  }

  // 2. Jika di Mobile (Android/iOS via Expo Go / Standalone)
  try {
    const scriptURL = NativeModules?.SourceCode?.scriptURL;
    if (scriptURL && typeof scriptURL === 'string') {
      const match = scriptURL.match(/^https?:\/\/([^:/]+)/);
      if (match && match[1] && match[1] !== 'localhost' && match[1] !== '127.0.0.1') {
        return match[1];
      }
    }
  } catch (_) {}

  try {
    const serverHost = Platform.constants?.ServerHost || NativeModules?.PlatformConstants?.ServerHost;
    if (serverHost && typeof serverHost === 'string') {
      const hostOnly = serverHost.split(':')[0];
      if (hostOnly && hostOnly !== 'localhost' && hostOnly !== '127.0.0.1') {
        return hostOnly;
      }
    }
  } catch (_) {}

  // 3. Fallback utama ke IP Wi-Fi laptop aktif
  return IP_SERVER;
};

export const getApiUrl = () => {
  const host = getAutoDetectedHost();
  return `http://${host}:8000/api/v1`;
};

export const API_URL = getApiUrl();

/**
 * Sumber logo resmi PKBH & UINSSC
 */
export const LOGO_SOURCE = require('../assets/logo.png');
export const LOGO_UINSSC = require('../assets/logo_uinssc.png');

/**
 * Sumber aset bawaan resmi PKBH UINSSC
 */
export const DEFAULT_FOTO_KETUA = require('../assets/foto_ketua.jpg');
export const DEFAULT_STRUKTUR_ORGANISASI = require('../assets/struktur_organisasi.png');
export const BANNER_ALUR_PENGADUAN = require('../assets/alur_pengaduan.png');
