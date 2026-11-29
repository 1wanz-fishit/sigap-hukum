import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  Alert,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getProfilPkbh, updateProfilPkbh } from '../../api/pkbh';
import { DEFAULT_PROFIL_PKBH } from '../../data/defaultPkbhData';
import { pickImage, appendFileToFormData } from '../../utils/imagePicker';
import Input from '../../components/Input';
import Button from '../../components/Button';
import Card from '../../components/Card';
import Skeleton from '../../components/Skeleton';
import ErrorState from '../../components/ErrorState';
import { colors, radius, spacing, typography, iconSizes } from '../../theme';

export default function AdminKelolaProfilScreen({ navigation }) {
  const insets = useSafeAreaInsets();

  const [initialData, setInitialData] = useState(null);
  const [loadingFetch, setLoadingFetch] = useState(true);
  const [fetchError, setFetchError] = useState(null);

  // Form Fields
  const [namaKetua, setNamaKetua] = useState('');
  const [jabatanKetua, setJabatanKetua] = useState('');
  const [sambutan, setSambutan] = useState('');
  const [tentang, setTentang] = useState('');
  const [visi, setVisi] = useState('');
  const [misi, setMisi] = useState('');
  const [alamat, setAlamat] = useState('');
  const [kontak, setKontak] = useState('');

  // Foto Ketua States
  const [fotoKetuaCurrent, setFotoKetuaCurrent] = useState(null);
  const [fotoKetuaFile, setFotoKetuaFile] = useState(null);
  const [hapusFotoKetua, setHapusFotoKetua] = useState(false);

  // Gambar Struktur States
  const [gambarStrukturCurrent, setGambarStrukturCurrent] = useState(null);
  const [gambarStrukturFile, setGambarStrukturFile] = useState(null);
  const [hapusGambarStruktur, setHapusGambarStruktur] = useState(false);

  // Status
  const [saving, setSaving] = useState(false);
  const [successMessage, setSuccessMessage] = useState(null);

  // Ambil data profil dari server
  const loadProfil = useCallback(async () => {
    try {
      setLoadingFetch(true);
      setFetchError(null);
      const data = await getProfilPkbh();
      const current = data && data.nama_ketua ? data : DEFAULT_PROFIL_PKBH;

      const resolved = {
        nama_ketua: current.nama_ketua || DEFAULT_PROFIL_PKBH.nama_ketua || '',
        jabatan_ketua: current.jabatan_ketua || DEFAULT_PROFIL_PKBH.jabatan_ketua || '',
        sambutan: current.sambutan || DEFAULT_PROFIL_PKBH.sambutan || '',
        tentang: current.tentang || DEFAULT_PROFIL_PKBH.tentang || '',
        visi: current.visi || DEFAULT_PROFIL_PKBH.visi || '',
        misi: current.misi || DEFAULT_PROFIL_PKBH.misi || '',
        alamat: current.alamat || DEFAULT_PROFIL_PKBH.alamat || '',
        kontak: current.kontak || DEFAULT_PROFIL_PKBH.kontak || '',
        foto_ketua_url: current.foto_ketua_url || null,
        gambar_struktur_url: current.gambar_struktur_url || null,
      };

      setInitialData(resolved);
      setNamaKetua(resolved.nama_ketua);
      setJabatanKetua(resolved.jabatan_ketua);
      setSambutan(resolved.sambutan);
      setTentang(resolved.tentang);
      setVisi(resolved.visi);
      setMisi(resolved.misi);
      setAlamat(resolved.alamat);
      setKontak(resolved.kontak);

      setFotoKetuaCurrent(resolved.foto_ketua_url);
      setFotoKetuaFile(null);
      setHapusFotoKetua(false);

      setGambarStrukturCurrent(resolved.gambar_struktur_url);
      setGambarStrukturFile(null);
      setHapusGambarStruktur(false);
    } catch (err) {
      setFetchError(err.friendlyMessage || 'Gagal memuat profil PKBH.');
    } finally {
      setLoadingFetch(false);
    }
  }, []);

  useEffect(() => {
    loadProfil();
  }, [loadProfil]);

  // Cek apakah ada perubahan belum disimpan
  const hasUnsavedChanges = useMemo(() => {
    if (!initialData) return false;
    return (
      namaKetua !== (initialData.nama_ketua || '') ||
      jabatanKetua !== (initialData.jabatan_ketua || '') ||
      sambutan !== (initialData.sambutan || '') ||
      tentang !== (initialData.tentang || '') ||
      visi !== (initialData.visi || '') ||
      misi !== (initialData.misi || '') ||
      alamat !== (initialData.alamat || '') ||
      kontak !== (initialData.kontak || '') ||
      fotoKetuaFile !== null ||
      hapusFotoKetua ||
      gambarStrukturFile !== null ||
      hapusGambarStruktur
    );
  }, [
    initialData,
    namaKetua,
    jabatanKetua,
    sambutan,
    tentang,
    visi,
    misi,
    alamat,
    kontak,
    fotoKetuaFile,
    hapusFotoKetua,
    gambarStrukturFile,
    hapusGambarStruktur,
  ]);

  // Peringatan saat keluar layar bila ada perubahan belum disimpan
  useEffect(() => {
    const unsubscribe = navigation.addListener('beforeRemove', (e) => {
      if (!hasUnsavedChanges) {
        return;
      }
      e.preventDefault();

      const pesan = 'Ada perubahan yang belum disimpan. Apakah Anda yakin ingin keluar dari layar ini?';
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        const leave = window.confirm(`Perubahan Belum Disimpan\n\n${pesan}`);
        if (leave) {
          navigation.dispatch(e.data.action);
        }
      } else {
        Alert.alert(
          'Perubahan Belum Disimpan',
          pesan,
          [
            { text: 'Tetap di Sini', style: 'cancel' },
            {
              text: 'Tinggalkan',
              style: 'destructive',
              onPress: () => navigation.dispatch(e.data.action),
            },
          ]
        );
      }
    });

    return unsubscribe;
  }, [navigation, hasUnsavedChanges]);

  // Handler tombol panah kembali di header
  const handleKembali = () => {
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.navigate('AdminRoot');
    }
  };

  // Handler Pilih Foto Ketua
  const handlePilihFotoKetua = async () => {
    const file = await pickImage();
    if (file) {
      setFotoKetuaFile(file);
      setHapusFotoKetua(false);
      setSuccessMessage(null);
    }
  };

  const handleHapusFotoKetua = () => {
    setFotoKetuaFile(null);
    setHapusFotoKetua(true);
    setSuccessMessage(null);
  };

  // Handler Pilih Gambar Struktur
  const handlePilihGambarStruktur = async () => {
    const file = await pickImage();
    if (file) {
      setGambarStrukturFile(file);
      setHapusGambarStruktur(false);
      setSuccessMessage(null);
    }
  };

  const handleHapusGambarStruktur = () => {
    setGambarStrukturFile(null);
    setHapusGambarStruktur(true);
    setSuccessMessage(null);
  };

  // Handler Simpan
  const handleSimpan = async () => {
    try {
      setSaving(true);
      setSuccessMessage(null);

      const formData = new FormData();
      formData.append('nama_ketua', namaKetua);
      formData.append('jabatan_ketua', jabatanKetua);
      formData.append('sambutan', sambutan);
      formData.append('tentang', tentang);
      formData.append('visi', visi);
      formData.append('misi', misi);
      formData.append('alamat', alamat);
      formData.append('kontak', kontak);

      if (fotoKetuaFile) {
        await appendFileToFormData(formData, 'foto_ketua', fotoKetuaFile);
      }
      if (hapusFotoKetua) {
        formData.append('hapus_foto_ketua', '1');
      }

      if (gambarStrukturFile) {
        await appendFileToFormData(formData, 'gambar_struktur', gambarStrukturFile);
      }
      if (hapusGambarStruktur) {
        formData.append('hapus_gambar_struktur', '1');
      }

      await updateProfilPkbh(formData);

      setSuccessMessage('Perubahan disimpan');
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.alert('Berhasil: Perubahan profil PKBH disimpan.');
      } else {
        Alert.alert('Berhasil', 'Perubahan disimpan');
      }

      // Refresh data tersimpan
      await loadProfil();
    } catch (err) {
      const errMsg = err.friendlyMessage || err.message || 'Terjadi kesalahan saat menyimpan profil PKBH.';
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.alert(`Gagal Menyimpan: ${errMsg}`);
      } else {
        Alert.alert('Gagal Menyimpan', errMsg);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.keyboardAvoid}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {/* Header Bar */}
        <View style={styles.headerBar}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={handleKembali}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={iconSizes.md} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Kelola Profil PKBH</Text>
          <View style={styles.headerRightSpacer} />
        </View>

        {loadingFetch ? (
          <View style={styles.loadingWrapper}>
            <Skeleton width="100%" height={24} style={{ marginBottom: spacing.sm }} />
            <Skeleton width="100%" height={48} style={{ marginBottom: spacing.md }} />
            <Skeleton width="100%" height={120} style={{ marginBottom: spacing.md }} />
            <Skeleton width="100%" height={48} />
          </View>
        ) : fetchError ? (
          <View style={styles.errorWrapper}>
            <ErrorState message={fetchError} onRetry={loadProfil} />
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {successMessage ? (
              <View style={styles.successBanner}>
                <Ionicons name="checkmark-circle" size={iconSizes.sm} color={colors.primary} />
                <Text style={styles.successText}>{successMessage}</Text>
              </View>
            ) : null}

            {/* SEKSI 1: KETUA & SAMBUTAN */}
            <Card>
              <Text style={styles.sectionHeader}>Ketua & Sambutan</Text>

              <Input
                label="Nama Ketua"
                placeholder="Contoh: Dr. H. Ahmad Syukri, M.H."
                value={namaKetua}
                onChangeText={(text) => {
                  setNamaKetua(text);
                  setSuccessMessage(null);
                }}
              />

              <Input
                label="Jabatan Ketua"
                placeholder="Contoh: Ketua PKBH UINSSC"
                value={jabatanKetua}
                onChangeText={(text) => {
                  setJabatanKetua(text);
                  setSuccessMessage(null);
                }}
              />

              {/* Pratinjau Foto Ketua */}
              <Text style={styles.fieldLabel}>Foto Ketua (Rasio Sekitar 4:5)</Text>
              <View style={styles.imagePreviewContainer}>
                {fotoKetuaFile ? (
                  <Image source={{ uri: fotoKetuaFile.uri }} style={styles.imagePreviewPortrait} resizeMode="cover" />
                ) : fotoKetuaCurrent && !hapusFotoKetua ? (
                  <Image source={{ uri: fotoKetuaCurrent }} style={styles.imagePreviewPortrait} resizeMode="cover" />
                ) : (
                  <View style={styles.imagePlaceholderPortrait}>
                    <Ionicons name="person-outline" size={iconSizes.hero} color={colors.muted} />
                    <Text style={styles.imagePlaceholderText}>Belum ada foto</Text>
                  </View>
                )}
              </View>

              <View style={styles.imageActionRow}>
                <Button
                  title={fotoKetuaFile || (fotoKetuaCurrent && !hapusFotoKetua) ? 'Ganti foto' : 'Pilih foto'}
                  variant="secondary"
                  size="sm"
                  onPress={handlePilihFotoKetua}
                  style={styles.imageBtn}
                />
                {(fotoKetuaFile || (fotoKetuaCurrent && !hapusFotoKetua)) ? (
                  <Button
                    title="Hapus foto"
                    variant="outline-danger"
                    size="sm"
                    onPress={handleHapusFotoKetua}
                    style={styles.imageBtn}
                  />
                ) : null}
              </View>

              <Input
                label="Teks Sambutan"
                placeholder="Tuliskan sambutan ketua PKBH..."
                value={sambutan}
                onChangeText={(text) => {
                  setSambutan(text);
                  setSuccessMessage(null);
                }}
                multiline
                numberOfLines={5}
                style={{ marginTop: spacing.md }}
              />
            </Card>

            {/* SEKSI 2: GAMBAR STRUKTUR ORGANISASI */}
            <Card>
              <Text style={styles.sectionHeader}>Bagan Struktur Organisasi</Text>
              <Text style={styles.fieldLabel}>Gambar Bagan Struktur</Text>

              <View style={styles.imagePreviewContainer}>
                {gambarStrukturFile ? (
                  <Image source={{ uri: gambarStrukturFile.uri }} style={styles.imagePreviewBanner} resizeMode="contain" />
                ) : gambarStrukturCurrent && !hapusGambarStruktur ? (
                  <Image source={{ uri: gambarStrukturCurrent }} style={styles.imagePreviewBanner} resizeMode="contain" />
                ) : (
                  <View style={styles.imagePlaceholderBanner}>
                    <Ionicons name="git-network-outline" size={iconSizes.hero} color={colors.muted} />
                    <Text style={styles.imagePlaceholderText}>Belum ada bagan struktur</Text>
                  </View>
                )}
              </View>

              <View style={styles.imageActionRow}>
                <Button
                  title={gambarStrukturFile || (gambarStrukturCurrent && !hapusGambarStruktur) ? 'Ganti gambar' : 'Pilih gambar'}
                  variant="secondary"
                  size="sm"
                  onPress={handlePilihGambarStruktur}
                  style={styles.imageBtn}
                />
                {(gambarStrukturFile || (gambarStrukturCurrent && !hapusGambarStruktur)) ? (
                  <Button
                    title="Hapus gambar"
                    variant="outline-danger"
                    size="sm"
                    onPress={handleHapusGambarStruktur}
                    style={styles.imageBtn}
                  />
                ) : null}
              </View>
            </Card>

            {/* SEKSI 3: TENTANG, VISI & MISI */}
            <Card>
              <Text style={styles.sectionHeader}>Profil, Visi & Misi</Text>

              <Input
                label="Tentang PKBH"
                placeholder="Uraian profil singkat lembaga PKBH..."
                value={tentang}
                onChangeText={(text) => {
                  setTentang(text);
                  setSuccessMessage(null);
                }}
                multiline
                numberOfLines={4}
              />

              <Input
                label="Visi"
                placeholder="Tuliskan visi PKBH..."
                value={visi}
                onChangeText={(text) => {
                  setVisi(text);
                  setSuccessMessage(null);
                }}
                multiline
                numberOfLines={3}
              />

              <Input
                label="Misi"
                placeholder="Tuliskan misi PKBH..."
                value={misi}
                onChangeText={(text) => {
                  setMisi(text);
                  setSuccessMessage(null);
                }}
                multiline
                numberOfLines={4}
              />
            </Card>

            {/* SEKSI 4: ALAMAT & KONTAK */}
            <Card>
              <Text style={styles.sectionHeader}>Kontak & Alamat</Text>

              <Input
                label="Alamat Kantor"
                placeholder="Alamat lengkap sekretariat PKBH..."
                value={alamat}
                onChangeText={(text) => {
                  setAlamat(text);
                  setSuccessMessage(null);
                }}
                multiline
                numberOfLines={3}
              />

              <Input
                label="Kontak / Layanan"
                placeholder="Contoh: Telp: (021) 123456 | Email: pkbh@uinssc.ac.id"
                value={kontak}
                onChangeText={(text) => {
                  setKontak(text);
                  setSuccessMessage(null);
                }}
              />
            </Card>

            {/* Tombol Simpan */}
            <Button
              title="Simpan Perubahan"
              variant="primary"
              size="lg"
              loading={saving}
              onPress={handleSimpan}
              style={styles.saveButton}
            />
          </ScrollView>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardAvoid: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    backgroundColor: colors.background,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  headerTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  headerRightSpacer: {
    width: 40,
  },
  loadingWrapper: {
    padding: spacing.base,
  },
  errorWrapper: {
    padding: spacing.base,
  },
  scrollContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxxl,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.badgeSuccessBg,
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.base,
    gap: spacing.xs,
  },
  successText: {
    fontSize: typography.size.sm,
    color: colors.badgeSuccessText,
    fontWeight: typography.weight.semibold,
  },
  sectionHeader: {
    fontSize: typography.size.base,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    marginBottom: spacing.md,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
    paddingLeft: spacing.xs,
  },
  fieldLabel: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.medium,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  imagePreviewContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    overflow: 'hidden',
    marginBottom: spacing.sm,
  },
  imagePreviewPortrait: {
    width: 160,
    height: 200,
    borderRadius: radius.md,
  },
  imagePlaceholderPortrait: {
    width: 160,
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imagePreviewBanner: {
    width: '100%',
    height: 180,
  },
  imagePlaceholderBanner: {
    width: '100%',
    height: 140,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imagePlaceholderText: {
    fontSize: typography.size.xs,
    color: colors.muted,
    marginTop: spacing.xs,
  },
  imageActionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  imageBtn: {
    flex: 1,
  },
  saveButton: {
    marginVertical: spacing.base,
  },
});

