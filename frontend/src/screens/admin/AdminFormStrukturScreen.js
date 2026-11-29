import React, { useState } from 'react';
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
import { createStrukturPkbh, updateStrukturPkbh } from '../../api/pkbh';
import { pickImage, appendFileToFormData } from '../../utils/imagePicker';
import Input from '../../components/Input';
import Button from '../../components/Button';
import Card from '../../components/Card';
import { colors, radius, spacing, typography, iconSizes } from '../../theme';

export default function AdminFormStrukturScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const member = route?.params?.member || null;
  const isEditing = Boolean(member && member.id);

  // Form states
  const [nama, setNama] = useState(member?.nama || '');
  const [jabatan, setJabatan] = useState(member?.jabatan || '');
  const [kelompok, setKelompok] = useState(member?.kelompok || '');
  const [urutan, setUrutan] = useState(member?.urutan !== undefined ? String(member.urutan) : '1');

  // Foto states
  const [fotoCurrent, setFotoCurrent] = useState(member?.foto_url || null);
  const [fotoFile, setFotoFile] = useState(null);
  const [hapusFoto, setHapusFoto] = useState(false);

  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const handlePilihFoto = async () => {
    const file = await pickImage();
    if (file) {
      setFotoFile(file);
      setHapusFoto(false);
      setErrorMessage(null);
    }
  };

  const handleHapusFoto = () => {
    setFotoFile(null);
    setHapusFoto(true);
    setErrorMessage(null);
  };

  const handleSimpan = async () => {
    setErrorMessage(null);

    const trimmedNama = nama.trim();
    const trimmedJabatan = jabatan.trim();
    const trimmedKelompok = kelompok.trim();
    const parsedUrutan = parseInt(urutan, 10);

    if (!trimmedNama) {
      setErrorMessage('Nama anggota wajib diisi.');
      return;
    }
    if (!trimmedJabatan) {
      setErrorMessage('Jabatan anggota wajib diisi.');
      return;
    }
    if (!trimmedKelompok) {
      setErrorMessage('Kelompok kepengurusan wajib diisi.');
      return;
    }
    if (isNaN(parsedUrutan) || parsedUrutan < 0) {
      setErrorMessage('Nomor urutan harus berupa angka valid (>= 0).');
      return;
    }

    try {
      setSaving(true);
      const formData = new FormData();
      formData.append('nama', trimmedNama);
      formData.append('jabatan', trimmedJabatan);
      formData.append('kelompok', trimmedKelompok);
      formData.append('urutan', String(parsedUrutan));

      if (fotoFile) {
        await appendFileToFormData(formData, 'foto', fotoFile);
      }
      if (hapusFoto) {
        formData.append('hapus_foto', '1');
      }

      if (isEditing) {
        await updateStrukturPkbh(member.id, formData);
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          window.alert('Berhasil: Data anggota berhasil diperbarui.');
        } else {
          Alert.alert('Berhasil', 'Data anggota berhasil diperbarui.');
        }
      } else {
        await createStrukturPkbh(formData);
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          window.alert('Berhasil: Anggota baru berhasil ditambahkan.');
        } else {
          Alert.alert('Berhasil', 'Anggota baru berhasil ditambahkan.');
        }
      }

      navigation.goBack();
    } catch (err) {
      setErrorMessage(err.friendlyMessage || err.message || 'Gagal menyimpan data anggota.');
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
            onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('AdminKelolaStruktur'))}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={iconSizes.md} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>
            {isEditing ? 'Ubah Anggota Pengurus' : 'Tambah Anggota Pengurus'}
          </Text>
          <View style={styles.headerRightSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {errorMessage ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={iconSizes.sm} color={colors.danger} />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <Card>
            {/* Foto Anggota */}
            <Text style={styles.fieldLabel}>Foto Anggota (Bulat/Persegi)</Text>
            <View style={styles.avatarPreviewContainer}>
              {fotoFile ? (
                <Image source={{ uri: fotoFile.uri }} style={styles.avatarImage} resizeMode="cover" />
              ) : fotoCurrent && !hapusFoto ? (
                <Image source={{ uri: fotoCurrent }} style={styles.avatarImage} resizeMode="cover" />
              ) : (
                <View style={styles.avatarFallback}>
                  <Ionicons name="person-outline" size={iconSizes.hero} color={colors.muted} />
                  <Text style={styles.avatarFallbackText}>Belum ada foto</Text>
                </View>
              )}
            </View>

            <View style={styles.imageActionRow}>
              <Button
                title={fotoFile || (fotoCurrent && !hapusFoto) ? 'Ganti foto' : 'Pilih foto'}
                variant="secondary"
                size="sm"
                onPress={handlePilihFoto}
                style={styles.imageBtn}
              />
              {(fotoFile || (fotoCurrent && !hapusFoto)) ? (
                <Button
                  title="Hapus foto"
                  variant="outline-danger"
                  size="sm"
                  onPress={handleHapusFoto}
                  style={styles.imageBtn}
                />
              ) : null}
            </View>

            <Input
              label="Nama Lengkap"
              placeholder="Contoh: Ahmad Fauzi, S.H., M.H."
              value={nama}
              onChangeText={(text) => {
                setNama(text);
                if (errorMessage) setErrorMessage(null);
              }}
              style={{ marginTop: spacing.md }}
            />

            <Input
              label="Jabatan"
              placeholder="Contoh: Sekretaris / Advokat Litigasi"
              value={jabatan}
              onChangeText={(text) => {
                setJabatan(text);
                if (errorMessage) setErrorMessage(null);
              }}
            />

            <Input
              label="Kelompok Kepengurusan"
              placeholder="Contoh: Pengurus Harian / Divisi Bantuan Hukum"
              value={kelompok}
              onChangeText={(text) => {
                setKelompok(text);
                if (errorMessage) setErrorMessage(null);
              }}
              helperText="Anggota akan dikelompokkan berdasarkan nama ini di Beranda."
            />

            <Input
              label="Nomor Urutan Tampil"
              placeholder="1"
              value={urutan}
              onChangeText={(text) => {
                setUrutan(text.replace(/[^0-9]/g, ''));
                if (errorMessage) setErrorMessage(null);
              }}
              keyboardType="number-pad"
              helperText="Angka lebih kecil tampil lebih awal."
            />
          </Card>

          <Button
            title={isEditing ? 'Simpan Perubahan' : 'Tambahkan Anggota'}
            variant="primary"
            size="lg"
            loading={saving}
            onPress={handleSimpan}
            style={styles.saveButton}
          />
        </ScrollView>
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
  scrollContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxxl,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.dangerLight,
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.base,
    gap: spacing.xs,
  },
  errorText: {
    flex: 1,
    fontSize: typography.size.xs,
    color: colors.danger,
    lineHeight: typography.lineHeight.tight,
  },
  fieldLabel: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.medium,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  avatarPreviewContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing.sm,
  },
  avatarImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
    borderWidth: 2,
    borderColor: colors.primary,
  },
  avatarFallback: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  avatarFallbackText: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    marginTop: 2,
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
    marginTop: spacing.base,
  },
});

