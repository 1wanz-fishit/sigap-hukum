import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { updatePengaturanFormAdmin } from '../../api/pengajuan';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Input from '../../components/Input';
import { colors, radius, spacing, typography, iconSizes } from '../../theme';

export default function AdminPengaturanFormScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const { pengaturan } = route.params || {};

  const [judul, setJudul] = useState(
    pengaturan?.judul || 'Formulir Permohonan Layanan Bantuan Hukum'
  );
  const [catatan, setCatatan] = useState(
    pengaturan?.catatan ||
      'Mohon lengkapi formulir permohonan berikut dengan data yang sebenar-benarnya. Tim PKBH UINSSC akan menjaga kerahasiaan identitas dan data perkara Anda sesuai kode etik dan ketentuan perundang-undangan.'
  );

  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const validate = () => {
    const newErrors = {};
    if (!judul.trim()) {
      newErrors.judul = 'Judul formulir wajib diisi.';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = async () => {
    if (!validate()) {
      Alert.alert('Periksa Isian', 'Judul formulir tidak boleh kosong.');
      return;
    }

    try {
      setSaving(true);
      await updatePengaturanFormAdmin({
        judul: judul.trim(),
        catatan: catatan.trim(),
      });

      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.alert) {
        window.alert('Pengaturan formulir berhasil disimpan.');
        navigation.goBack();
      } else {
        Alert.alert('Sukses', 'Perubahan disimpan', [
          {
            text: 'OK',
            onPress: () => navigation.goBack(),
          },
        ]);
      }
    } catch (err) {
      const msg =
        err.friendlyMessage || err.message || 'Terjadi gangguan saat menyimpan pengaturan formulir.';
      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.alert) {
        window.alert(`Gagal Menyimpan: ${msg}`);
      } else {
        Alert.alert('Gagal Menyimpan', msg);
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
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={iconSizes.md} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Pengaturan Formulir</Text>
          <View style={styles.headerRightSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Card>
            <Text style={styles.sectionHeader}>Header & Petunjuk Formulir</Text>
            <Text style={styles.sectionSubtitle}>
              Informasi judul dan catatan peringatan/kerahasiaan ini akan langsung tampil di bagian teratas formulir pengajuan pelapor.
            </Text>

            {/* Judul Formulir */}
            <Input
              label="Judul Formulir *"
              placeholder="Contoh: Formulir Permohonan Layanan Bantuan Hukum"
              value={judul}
              onChangeText={(t) => {
                setJudul(t);
                if (errors.judul) setErrors((prev) => ({ ...prev, judul: null }));
              }}
              error={errors.judul}
              helperText="Judul utama formulir pengaduan & bantuan hukum"
            />

            {/* Catatan / Persyaratan */}
            <Input
              label="Catatan Persyaratan & Kerahasiaan"
              placeholder="Tuliskan catatan panduan, kepatuhan kode etik, atau disclaimer kerahasiaan..."
              value={catatan}
              onChangeText={setCatatan}
              multiline
              numberOfLines={5}
              helperText="Teks ini akan dibungkus dalam kartu peringatan di atas kolom formulir"
              style={{ marginTop: spacing.md }}
            />
          </Card>

          {/* Tombol Simpan */}
          <Button
            title="Simpan Pengaturan"
            variant="primary"
            size="lg"
            loading={saving}
            onPress={handleSave}
            style={styles.saveBtn}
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
    flex: 1,
    textAlign: 'center',
    marginHorizontal: spacing.xs,
  },
  headerRightSpacer: {
    width: 40,
  },
  scrollContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxl,
  },
  sectionHeader: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    marginBottom: 4,
  },
  sectionSubtitle: {
    fontSize: typography.size.xs,
    color: colors.muted,
    lineHeight: typography.lineHeight.normal,
    marginBottom: spacing.md,
  },
  saveBtn: {
    marginTop: spacing.md,
  },
});

