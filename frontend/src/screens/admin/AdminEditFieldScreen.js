import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { createFieldAdmin, updateFieldAdmin, deleteFieldAdmin } from '../../api/pengajuan';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Input from '../../components/Input';
import { colors, radius, spacing, typography, iconSizes } from '../../theme';

const TIPE_OPTIONS = [
  { key: 'teks', label: 'Teks', desc: 'Isian singkat satu baris', icon: 'text-outline' },
  { key: 'teks_panjang', label: 'Teks Panjang', desc: 'Isian uraian/kronologi bertingkat', icon: 'document-text-outline' },
  { key: 'angka', label: 'Angka', desc: 'Hanya angka numerik (misal umur)', icon: 'calculator-outline' },
  { key: 'email', label: 'Email', desc: 'Alamat surel berformat email', icon: 'mail-outline' },
  { key: 'telepon', label: 'Telepon', desc: 'Nomor telepon / kontak WhatsApp', icon: 'call-outline' },
  { key: 'pilihan', label: 'Pilihan', desc: 'Daftar pilihan chip atau pemilih modal', icon: 'list-outline' },
  { key: 'tanggal', label: 'Tanggal', desc: 'Kolom tanggal format YYYY-MM-DD', icon: 'calendar-outline' },
  { key: 'berkas', label: 'Berkas', desc: 'Unggah file PDF atau foto dokumen', icon: 'attach-outline' },
];

export default function AdminEditFieldScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const { field, isEdit } = route.params || {};

  const isInti = Boolean(field?.inti);

  // Form State
  const [label, setLabel] = useState(field?.label || '');
  const [tipe, setTipe] = useState(field?.tipe || 'teks');
  const [petunjuk, setPetunjuk] = useState(field?.petunjuk || '');
  const [pilihanList, setPilihanList] = useState(
    Array.isArray(field?.pilihan) && field.pilihan.length > 0
      ? [...field.pilihan]
      : ['Pilihan 1', 'Pilihan 2']
  );
  const [wajib, setWajib] = useState(field?.wajib !== undefined ? Boolean(field.wajib) : true);
  const [banyak, setBanyak] = useState(Boolean(field?.banyak));
  const [aktif, setAktif] = useState(field?.aktif !== undefined ? Boolean(field.aktif) : true);

  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Handler Pilihan List
  const handleAddPilihan = () => {
    if (pilihanList.length >= 20) {
      Alert.alert('Batas Maksimal', 'Maksimal 20 pilihan yang diperbolehkan.');
      return;
    }
    setPilihanList([...pilihanList, `Pilihan ${pilihanList.length + 1}`]);
  };

  const handleChangePilihan = (text, index) => {
    const updated = [...pilihanList];
    updated[index] = text;
    setPilihanList(updated);
  };

  const handleRemovePilihan = (index) => {
    if (pilihanList.length <= 1) {
      Alert.alert('Batas Minimal', 'Tipe Pilihan harus memiliki minimal 1 pilihan.');
      return;
    }
    const updated = pilihanList.filter((_, i) => i !== index);
    setPilihanList(updated);
  };

  const handleMovePilihanUp = (index) => {
    if (index <= 0) return;
    const updated = [...pilihanList];
    const temp = updated[index - 1];
    updated[index - 1] = updated[index];
    updated[index] = temp;
    setPilihanList(updated);
  };

  const handleMovePilihanDown = (index) => {
    if (index >= pilihanList.length - 1) return;
    const updated = [...pilihanList];
    const temp = updated[index + 1];
    updated[index + 1] = updated[index];
    updated[index] = temp;
    setPilihanList(updated);
  };

  // Validasi lokal
  const validate = () => {
    const newErrors = {};
    if (!label.trim()) {
      newErrors.label = 'Label pertanyaan wajib diisi.';
    }

    if (tipe === 'pilihan') {
      if (!pilihanList || pilihanList.length < 1) {
        newErrors.pilihan = 'Minimal 1 pilihan harus disediakan.';
      } else if (pilihanList.length > 20) {
        newErrors.pilihan = 'Maksimal 20 pilihan yang diperbolehkan.';
      } else if (pilihanList.some((p) => !p.trim())) {
        newErrors.pilihan = 'Semua opsi pilihan tidak boleh dibiarkan kosong.';
      }
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  // Simpan Kolom
  const handleSave = async () => {
    if (!validate()) {
      const msg = 'Mohon lengkapi seluruh kolom wajib yang ditandai merah.';
      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.alert) {
        window.alert(msg);
      } else {
        Alert.alert('Periksa Formulir', msg);
      }
      return;
    }

    const payload = {
      label: label.trim(),
      petunjuk: petunjuk.trim(),
      wajib: isInti ? true : wajib,
      aktif: isInti ? true : aktif,
      banyak: tipe === 'berkas' ? banyak : false,
      pilihan: tipe === 'pilihan' ? pilihanList.map((p) => p.trim()) : null,
    };

    if (!isEdit) {
      payload.tipe = tipe;
    }

    try {
      setSaving(true);
      if (isEdit) {
        await updateFieldAdmin(field.id, payload);
      } else {
        await createFieldAdmin(payload);
      }

      if (Platform.OS === 'web' && typeof window !== 'undefined' && window.alert) {
        window.alert('Perubahan kolom formulir berhasil disimpan.');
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
      if (err.response?.status === 422 && err.response?.data?.errors) {
        const backendErrors = {};
        Object.entries(err.response.data.errors).forEach(([k, v]) => {
          backendErrors[k] = Array.isArray(v) ? v[0] : v;
        });
        setErrors(backendErrors);
        const msg = err.response?.data?.message || 'Data yang dikirim tidak valid.';
        if (Platform.OS === 'web' && typeof window !== 'undefined' && window.alert) {
          window.alert(`Validasi Gagal: ${msg}`);
        } else {
          Alert.alert('Validasi Gagal', msg);
        }
      } else {
        const msg = err.friendlyMessage || err.message || 'Terjadi gangguan saat menyimpan kolom.';
        if (Platform.OS === 'web' && typeof window !== 'undefined' && window.alert) {
          window.alert(`Gagal Menyimpan: ${msg}`);
        } else {
          Alert.alert('Gagal Menyimpan', msg);
        }
      }
    } finally {
      setSaving(false);
    }
  };

  // Hapus Kolom
  const handleDelete = () => {
    if (isInti) {
      Alert.alert('Ditolak', 'Kolom inti sistem tidak dapat dihapus.');
      return;
    }

    const runDelete = async () => {
      try {
        setDeleting(true);
        await deleteFieldAdmin(field.id);
        if (Platform.OS === 'web' && typeof window !== 'undefined' && window.alert) {
          window.alert('Kolom formulir berhasil dihapus.');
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
          err.response?.data?.message ||
          (err.response?.status === 422 ? 'Kolom inti sistem tidak dapat dihapus.' : null) ||
          err.message ||
          'Gagal menghapus kolom.';
        if (Platform.OS === 'web' && typeof window !== 'undefined' && window.alert) {
          window.alert(`Gagal Menghapus: ${msg}`);
        } else {
          Alert.alert('Gagal Menghapus', msg);
        }
      } finally {
        setDeleting(false);
      }
    };

    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.confirm) {
      if (window.confirm('Apakah Anda yakin ingin menghapus kolom ini? Jawaban yang sudah masuk tetap tersimpan.')) {
        runDelete();
      }
      return;
    }

    Alert.alert(
      'Hapus Kolom',
      'Apakah Anda yakin ingin menghapus kolom ini? Jawaban yang sudah masuk tetap tersimpan.',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: runDelete,
        },
      ]
    );
  };

  const selectedTipeObj = TIPE_OPTIONS.find((t) => t.key === tipe) || TIPE_OPTIONS[0];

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
          <Text style={styles.headerTitle}>
            {isEdit ? 'Ubah Kolom Formulir' : 'Tambah Kolom Baru'}
          </Text>
          <View style={styles.headerRightSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Info Kolom Inti bila ada */}
          {isInti && (
            <View style={styles.intiAlert}>
              <Ionicons name="shield-checkmark" size={iconSizes.sm} color={colors.primaryDark} />
              <View style={styles.intiAlertTextContainer}>
                <Text style={styles.intiAlertTitle}>Kolom Inti Sistem</Text>
                <Text style={styles.intiAlertSubtitle}>
                  Kolom ini merupakan data identifikasi utama yang wajib diisi oleh pelapor dan tidak dapat dihapus atau dinonaktifkan.
                </Text>
              </View>
            </View>
          )}

          {/* Kartu Informasi Utama Kolom */}
          <Card>
            <Text style={styles.sectionHeader}>Informasi Kolom</Text>

            {/* Label Kolom */}
            <Input
              label="Label Pertanyaan *"
              placeholder="Contoh: Nomor Induk Kependudukan (NIK)"
              value={label}
              onChangeText={(t) => {
                setLabel(t);
                if (errors.label) setErrors((prev) => ({ ...prev, label: null }));
              }}
              error={errors.label}
              helperText="Teks pertanyaan atau nama kolom yang tampil kepada pelapor"
            />

            {/* Tipe Data Kolom */}
            <View style={styles.fieldSection}>
              <Text style={styles.fieldLabel}>Tipe Kolom *</Text>

              {isEdit ? (
                // Mode Edit: Terkunci
                <View style={styles.lockedTypeCard}>
                  <View style={styles.lockedTypeHeader}>
                    <Ionicons name={selectedTipeObj.icon} size={iconSizes.sm} color={colors.primary} />
                    <Text style={styles.lockedTypeTitle}>{selectedTipeObj.label}</Text>
                  </View>
                  <Text style={styles.lockedTypeDesc}>
                    Tipe tidak bisa diubah. Hapus dan buat kolom baru bila perlu.
                  </Text>
                </View>
              ) : (
                // Mode Tambah: Pemilih Tipe
                <View style={styles.typeGrid}>
                  {TIPE_OPTIONS.map((item) => {
                    const isSelected = tipe === item.key;
                    return (
                      <TouchableOpacity
                        key={item.key}
                        style={[
                          styles.typeOptionCard,
                          isSelected ? styles.typeOptionSelected : null,
                        ]}
                        onPress={() => setTipe(item.key)}
                        activeOpacity={0.8}
                      >
                        <Ionicons
                          name={item.icon}
                          size={iconSizes.sm}
                          color={isSelected ? colors.primary : colors.muted}
                        />
                        <Text
                          style={[
                            styles.typeOptionLabel,
                            isSelected ? styles.typeOptionLabelSelected : null,
                          ]}
                        >
                          {item.label}
                        </Text>
                        <Text style={styles.typeOptionDesc} numberOfLines={2}>
                          {item.desc}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>

            {/* Petunjuk Pengisian */}
            <Input
              label="Petunjuk Pengisian (Opsional)"
              placeholder="Contoh: Lampirkan KTP asli dalam format JPG atau PDF"
              value={petunjuk}
              onChangeText={setPetunjuk}
              helperText="Teks panduan tambahan yang muncul di bawah kolom pertanyaan"
              style={{ marginTop: spacing.md }}
            />
          </Card>

          {/* Editor Pilihan (Hanya jika tipe === 'pilihan') */}
          {tipe === 'pilihan' && (
            <Card>
              <View style={styles.pilihanHeaderRow}>
                <View>
                  <Text style={styles.sectionHeader}>Daftar Opsi Pilihan *</Text>
                  <Text style={styles.pilihanSubtitle}>
                    Minimal 1, maksimal 20 pilihan (tersedia: {pilihanList.length})
                  </Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.addPilihanBtn,
                    pilihanList.length >= 20 ? styles.addPilihanBtnDisabled : null,
                  ]}
                  onPress={handleAddPilihan}
                  disabled={pilihanList.length >= 20}
                  activeOpacity={0.7}
                >
                  <Ionicons name="add" size={iconSizes.xs} color={colors.white} />
                  <Text style={styles.addPilihanBtnText}>Tambah Opsi</Text>
                </TouchableOpacity>
              </View>

              {errors.pilihan ? (
                <Text style={styles.errorTextInline}>{errors.pilihan}</Text>
              ) : null}

              <View style={styles.pilihanListContainer}>
                {pilihanList.map((opt, idx) => {
                  const isFirst = idx === 0;
                  const isLast = idx === pilihanList.length - 1;

                  return (
                    <View key={idx} style={styles.pilihanRow}>
                      <Text style={styles.pilihanIndexBadge}>#{idx + 1}</Text>
                      <TextInput
                        style={styles.pilihanInput}
                        value={opt}
                        onChangeText={(t) => handleChangePilihan(t, idx)}
                        placeholder={`Nama Pilihan ${idx + 1}`}
                        placeholderTextColor={colors.muted}
                      />
                      {/* Tombol Reorder Pilihan */}
                      <TouchableOpacity
                        style={[styles.pilihanIconBtn, isFirst ? styles.pilihanIconBtnDisabled : null]}
                        onPress={() => handleMovePilihanUp(idx)}
                        disabled={isFirst}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      >
                        <Ionicons
                          name="chevron-up"
                          size={iconSizes.xs}
                          color={isFirst ? colors.border : colors.textSecondary}
                        />
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[styles.pilihanIconBtn, isLast ? styles.pilihanIconBtnDisabled : null]}
                        onPress={() => handleMovePilihanDown(idx)}
                        disabled={isLast}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      >
                        <Ionicons
                          name="chevron-down"
                          size={iconSizes.xs}
                          color={isLast ? colors.border : colors.textSecondary}
                        />
                      </TouchableOpacity>
                      {/* Tombol Hapus Opsi */}
                      <TouchableOpacity
                        style={[
                          styles.pilihanDeleteBtn,
                          pilihanList.length <= 1 ? styles.pilihanIconBtnDisabled : null,
                        ]}
                        onPress={() => handleRemovePilihan(idx)}
                        disabled={pilihanList.length <= 1}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={iconSizes.xs}
                          color={pilihanList.length <= 1 ? colors.border : colors.danger}
                        />
                      </TouchableOpacity>
                    </View>
                  );
                })}
              </View>
            </Card>
          )}

          {/* Kartu Pengaturan Berkas (Jika tipe === 'berkas') */}
          {tipe === 'berkas' && (
            <Card>
              <Text style={styles.sectionHeader}>Pengaturan Berkas</Text>

              <View style={styles.switchRow}>
                <View style={styles.switchInfo}>
                  <Text style={styles.switchTitle}>Boleh Beberapa File</Text>
                  <Text style={styles.switchSubtitle}>
                    Izinkan pelapor mengunggah hingga maksimal 5 berkas sekaligus
                  </Text>
                </View>
                <Switch
                  value={banyak}
                  onValueChange={setBanyak}
                  trackColor={{ false: colors.border, true: colors.primaryLight }}
                  thumbColor={banyak ? colors.primary : colors.muted}
                />
              </View>
            </Card>
          )}

          {/* Kartu Status & Validasi */}
          <Card>
            <Text style={styles.sectionHeader}>Ketentuan Kolom</Text>

            {/* Saklar Wajib Diisi */}
            <View style={styles.switchRow}>
              <View style={styles.switchInfo}>
                <Text style={styles.switchTitle}>Wajib Diisi (Mandatory)</Text>
                <Text style={styles.switchSubtitle}>
                  Pelapor tidak dapat mengirim formulir jika kolom ini belum terisi
                </Text>
              </View>
              <Switch
                value={wajib}
                onValueChange={setWajib}
                disabled={isInti}
                trackColor={{ false: colors.border, true: colors.primaryLight }}
                thumbColor={wajib ? colors.primary : colors.muted}
              />
            </View>

            <View style={styles.cardDivider} />

            {/* Saklar Aktif */}
            <View style={styles.switchRow}>
              <View style={styles.switchInfo}>
                <Text style={styles.switchTitle}>Kolom Aktif</Text>
                <Text style={styles.switchSubtitle}>
                  Tampilkan kolom ini pada formulir pengajuan pelapor
                </Text>
              </View>
              <Switch
                value={aktif}
                onValueChange={setAktif}
                disabled={isInti}
                trackColor={{ false: colors.border, true: colors.primaryLight }}
                thumbColor={aktif ? colors.primary : colors.muted}
              />
            </View>
          </Card>

          {/* Tombol Simpan */}
          <Button
            title="Simpan Kolom"
            variant="primary"
            size="lg"
            loading={saving}
            onPress={handleSave}
            style={styles.saveBtn}
          />

          {/* Tombol Hapus (Khusus Edit & Bukan Kolom Inti) */}
          {isEdit && !isInti && (
            <Button
              title="Hapus Kolom Ini"
              variant="outline"
              size="lg"
              loading={deleting}
              onPress={handleDelete}
              style={styles.deleteBtn}
              textStyle={{ color: colors.danger }}
            />
          )}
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
  intiAlert: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.badgeProcessBg,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.sm,
  },
  intiAlertTextContainer: {
    flex: 1,
  },
  intiAlertTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.badgeProcessText,
    marginBottom: 2,
  },
  intiAlertSubtitle: {
    fontSize: typography.size.xs,
    color: colors.badgeProcessText,
    lineHeight: typography.lineHeight.tight,
  },
  sectionHeader: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    marginBottom: spacing.sm,
  },
  fieldSection: {
    marginTop: spacing.md,
  },
  fieldLabel: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  lockedTypeCard: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  lockedTypeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xxs,
  },
  lockedTypeTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  lockedTypeDesc: {
    fontSize: typography.size.xs,
    color: colors.muted,
  },
  typeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  typeOptionCard: {
    width: '48.5%',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  typeOptionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.surfaceAlt,
  },
  typeOptionLabel: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.text,
    marginTop: 4,
    marginBottom: 2,
  },
  typeOptionLabelSelected: {
    color: colors.primary,
  },
  typeOptionDesc: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    lineHeight: 14,
  },
  pilihanHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  pilihanSubtitle: {
    fontSize: typography.size.xxs,
    color: colors.muted,
  },
  addPilihanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 6,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    gap: 2,
  },
  addPilihanBtnDisabled: {
    opacity: 0.4,
  },
  addPilihanBtnText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  errorTextInline: {
    fontSize: typography.size.xs,
    color: colors.danger,
    marginBottom: spacing.xs,
  },
  pilihanListContainer: {
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  pilihanRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: radius.md,
    paddingHorizontal: spacing.xs,
    paddingVertical: 4,
    gap: spacing.xxs,
  },
  pilihanIndexBadge: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.muted,
    paddingHorizontal: 4,
  },
  pilihanInput: {
    flex: 1,
    fontSize: typography.size.xs,
    color: colors.text,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  pilihanIconBtn: {
    width: 28,
    height: 28,
    borderRadius: radius.xs,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  pilihanIconBtnDisabled: {
    opacity: 0.35,
  },
  pilihanDeleteBtn: {
    width: 28,
    height: 28,
    borderRadius: radius.xs,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.badgeRejectBg,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  switchInfo: {
    flex: 1,
    marginRight: spacing.md,
  },
  switchTitle: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.text,
    marginBottom: 2,
  },
  switchSubtitle: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    lineHeight: 14,
  },
  cardDivider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginVertical: spacing.sm,
  },
  saveBtn: {
    marginTop: spacing.md,
  },
  deleteBtn: {
    marginTop: spacing.sm,
    borderColor: colors.danger,
  },
});

