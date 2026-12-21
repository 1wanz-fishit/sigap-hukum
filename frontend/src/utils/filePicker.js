import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Alert, Platform } from 'react-native';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

/**
 * Format ukuran berkas (bytes) menjadi teks yang ramah pengguna
 */
export function formatFileSize(bytes) {
  if (!bytes || isNaN(bytes)) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Validasi ekstensi dan tipe file
 */
function isValidFileType(fileName = '', mimeType = '') {
  const lowerName = fileName.toLowerCase();
  const lowerMime = (mimeType || '').toLowerCase();

  const isImage =
    lowerName.endsWith('.jpg') ||
    lowerName.endsWith('.jpeg') ||
    lowerName.endsWith('.png') ||
    lowerMime.includes('image/jpeg') ||
    lowerMime.includes('image/png');

  const isPdf = lowerName.endsWith('.pdf') || lowerMime.includes('application/pdf');

  return isImage || isPdf;
}

/**
 * Memasukkan berkas ke FormData secara kompatibel lintas platform (Web & Mobile Native)
 */
export async function appendFileToFormData(formData, key, fileObj) {
  if (!formData || !key || !fileObj || !fileObj.uri) return;

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    if (fileObj.file instanceof File || fileObj.file instanceof Blob) {
      formData.append(key, fileObj.file, fileObj.name || 'file');
      return;
    }
    try {
      const res = await fetch(fileObj.uri);
      const blob = await res.blob();
      const fileName = fileObj.name || (fileObj.type?.includes('pdf') ? 'dokumen.pdf' : 'foto.jpg');
      if (typeof File !== 'undefined') {
        const fileInstance = new File([blob], fileName, {
          type: fileObj.type || blob.type || 'application/octet-stream',
        });
        formData.append(key, fileInstance, fileName);
      } else {
        formData.append(key, blob, fileName);
      }
      return;
    } catch (e) {
      console.warn('Gagal mengubah uri ke blob di web:', e);
    }
  }

  // React Native Mobile (Android & iOS)
  formData.append(key, {
    uri: fileObj.uri,
    name: fileObj.name || 'file.jpg',
    type: fileObj.type || 'image/jpeg',
  });
}

/**
 * Ambil foto menggunakan Kamera
 */
export async function pickFromCamera() {
  try {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Izin Ditolak',
        'Aplikasi membutuhkan izin kamera untuk mengambil foto berkas.'
      );
      return null;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      allowsEditing: false,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return null;
    }

    const asset = result.assets[0];
    if (asset.fileSize && asset.fileSize > MAX_FILE_SIZE) {
      Alert.alert('Ukuran Terlalu Besar', 'Ukuran foto melebihi batas maksimal 5 MB.');
      return null;
    }

    const fileName = asset.fileName || `kamera_${Date.now()}.jpg`;
    return {
      uri: asset.uri,
      name: fileName,
      type: asset.mimeType || 'image/jpeg',
      size: asset.fileSize || 0,
      file: asset.file || null,
    };
  } catch (err) {
    Alert.alert('Gagal Mengambil Foto', 'Terjadi kesalahan saat membuka kamera.');
    return null;
  }
}

/**
 * Pilih foto dari Galeri
 */
export async function pickFromGallery() {
  try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        'Izin Ditolak',
        'Aplikasi membutuhkan izin galeri untuk memilih foto berkas.'
      );
      return null;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      allowsEditing: false,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return null;
    }

    const asset = result.assets[0];
    if (asset.fileSize && asset.fileSize > MAX_FILE_SIZE) {
      Alert.alert('Ukuran Terlalu Besar', 'Ukuran foto melebihi batas maksimal 5 MB.');
      return null;
    }

    const mimeType = asset.mimeType || 'image/jpeg';
    const ext = mimeType.includes('png') ? 'png' : 'jpg';
    const rawName = asset.fileName || '';
    const isDataOrBlob =
      typeof asset.uri === 'string' &&
      (asset.uri.startsWith('data:') || asset.uri.startsWith('blob:'));
    const uriParts = !isDataOrBlob && typeof asset.uri === 'string' ? asset.uri.split('/') : [];
    const uriTail = uriParts.length > 0 ? uriParts[uriParts.length - 1].split('?')[0] : '';
    const safeTail = uriTail && uriTail.length <= 120 && /\.(jpg|jpeg|png)$/i.test(uriTail) ? uriTail : '';
    const fileName = rawName || safeTail || `foto_${Date.now()}.${ext}`;

    return {
      uri: asset.uri,
      name: fileName,
      type: mimeType,
      size: asset.fileSize || 0,
      file: asset.file || null,
    };
  } catch (err) {
    Alert.alert('Gagal Memilih Foto', 'Terjadi kesalahan saat membuka galeri foto.');
    return null;
  }
}

/**
 * Pilih dokumen PDF lewat DocumentPicker
 */
export async function pickPdfDocument() {
  try {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf'],
      copyToCacheDirectory: true,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return null;
    }

    const asset = result.assets[0];
    if (asset.size && asset.size > MAX_FILE_SIZE) {
      Alert.alert('Ukuran Terlalu Besar', 'Ukuran dokumen PDF melebihi batas maksimal 5 MB.');
      return null;
    }

    if (!isValidFileType(asset.name, asset.mimeType)) {
      Alert.alert('Format Tidak Didukung', 'Hanya dokumen berformat PDF yang diizinkan.');
      return null;
    }

    return {
      uri: asset.uri,
      name: asset.name,
      type: asset.mimeType || 'application/pdf',
      size: asset.size || 0,
      file: asset.file || null,
    };
  } catch (err) {
    Alert.alert('Gagal Memilih Dokumen', 'Terjadi kesalahan saat membuka pemilih dokumen.');
    return null;
  }
}

