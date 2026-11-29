import * as ImagePicker from 'expo-image-picker';
import { Alert, Platform } from 'react-native';

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

/**
 * Membuka galeri foto dengan batasan:
 * - Hanya foto (mediaTypes: ['images'])
 * - Kualitas kompresi 0.8
 * - Maksimal ukuran berkas 5 MB
 * @returns {Promise<{uri: string, name: string, type: string, file?: File}|null>}
 */
export async function pickImage() {
  try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.alert('Izin Akses Ditolak: Aplikasi memerlukan izin galeri untuk memilih foto.');
      } else {
        Alert.alert('Izin Akses Ditolak', 'Aplikasi memerlukan izin galeri untuk memilih foto.');
      }
      return null;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.8,
    });

    if (result.canceled || !result.assets || result.assets.length === 0) {
      return null;
    }

    const asset = result.assets[0];

    // Cek batas ukuran berkas jika fileSize tersedia
    if (asset.fileSize && asset.fileSize > MAX_FILE_SIZE) {
      const msg = 'Ukuran file foto melebihi batas maksimal 5 MB. Silakan pilih foto lain.';
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.alert(msg);
      } else {
        Alert.alert('Ukuran Berkas Terlalu Besar', msg);
      }
      return null;
    }

    const uri = asset.uri;
    const uriParts = uri.split('/');
    const rawFileName = asset.fileName || uriParts[uriParts.length - 1] || `photo_${Date.now()}.jpg`;
    const cleanFileName = rawFileName.split('?')[0];

    let mimeType = asset.mimeType;
    if (!mimeType) {
      const lower = cleanFileName.toLowerCase();
      if (lower.endsWith('.png')) {
        mimeType = 'image/png';
      } else if (lower.endsWith('.webp')) {
        mimeType = 'image/webp';
      } else {
        mimeType = 'image/jpeg';
      }
    }

    return {
      uri,
      name: cleanFileName.includes('.') ? cleanFileName : `${cleanFileName}.jpg`,
      type: mimeType,
      file: asset.file || null,
    };
  } catch (error) {
    const msg = 'Terjadi kesalahan saat membuka galeri foto.';
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.alert(msg);
    } else {
      Alert.alert('Gagal Memilih Foto', msg);
    }
    return null;
  }
}

/**
 * Memasukkan berkas gambar ke FormData secara kompatibel lintas platform (Web & Native)
 */
export async function appendFileToFormData(formData, fieldName, fileObj) {
  if (!fileObj || !fileObj.uri) return;

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    if (fileObj.file instanceof File || fileObj.file instanceof Blob) {
      formData.append(fieldName, fileObj.file, fileObj.name || 'photo.jpg');
      return;
    }
    try {
      const res = await fetch(fileObj.uri);
      const blob = await res.blob();
      formData.append(fieldName, blob, fileObj.name || 'photo.jpg');
      return;
    } catch (_) {}
  }

  formData.append(fieldName, {
    uri: fileObj.uri,
    name: fileObj.name || 'photo.jpg',
    type: fileObj.type || 'image/jpeg',
  });
}
