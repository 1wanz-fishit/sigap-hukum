import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  getAlurTahapanPerkara,
  saveAlurTahapanPerkara,
  DEFAULT_ALUR_TAHAPAN,
} from '../../data/kontenLayananStore';
import Card from '../../components/Card';
import Button from '../../components/Button';
import { colors, radius, spacing, typography, iconSizes } from '../../theme';

export default function AdminKelolaTahapanScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [tahapanList, setTahapanList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Edit Modal State
  const [selectedTahap, setSelectedTahap] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editLabel, setEditLabel] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [modalVisible, setModalVisible] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    const data = await getAlurTahapanPerkara();
    setTahapanList(data || DEFAULT_ALUR_TAHAPAN);
    setLoading(false);
  };

  const handleOpenEdit = (tahap) => {
    setSelectedTahap(tahap);
    setEditTitle(tahap.title || '');
    setEditLabel(tahap.label || '');
    setEditDesc(tahap.desc || '');
    setModalVisible(true);
  };

  const handleSimpanEdit = async () => {
    if (!editTitle.trim() || !editDesc.trim()) {
      Alert.alert('Perhatian', 'Judul dan uraian deskripsi tahapan tidak boleh kosong.');
      return;
    }

    setSaving(true);
    const updated = tahapanList.map((item) => {
      if (item.step === selectedTahap.step) {
        return {
          ...item,
          title: editTitle.trim(),
          label: editLabel.trim() || item.label,
          desc: editDesc.trim(),
        };
      }
      return item;
    });

    const success = await saveAlurTahapanPerkara(updated);
    setSaving(false);

    if (success) {
      setTahapanList(updated);
      setModalVisible(false);
      Alert.alert('Sukses', 'Deskripsi tahapan alur perkara berhasil diperbarui dan diterapkan ke seluruh aplikasi.');
    } else {
      Alert.alert('Gagal', 'Terjadi kesalahan saat menyimpan pembaruan.');
    }
  };

  const handleResetDefault = () => {
    Alert.alert(
      'Kembalikan ke Bawaan',
      'Apakah Anda yakin ingin mengembalikan seluruh deskripsi 5 tahapan ke teks SOP bawaan resmi PKBH UINSSC?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Kembalikan',
          style: 'destructive',
          onPress: async () => {
            await saveAlurTahapanPerkara(DEFAULT_ALUR_TAHAPAN);
            setTahapanList(DEFAULT_ALUR_TAHAPAN);
            Alert.alert('Selesai', '5 Tahapan perkara berhasil dikembalikan ke standar bawaan.');
          },
        },
      ]
    );
  };

  return (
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
        <View style={{ flex: 1, marginLeft: spacing.sm }}>
          <Text style={styles.headerTitle}>Kelola 5 Tahap Alur Perkara</Text>
          <Text style={styles.headerSubtitle}>Atur uraian SOP tahapan perkara</Text>
        </View>
        <TouchableOpacity style={styles.resetHeaderBtn} onPress={handleResetDefault}>
          <Ionicons name="refresh-outline" size={18} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Memuat 5 tahapan alur perkara...</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.infoBanner}>
            <Ionicons name="git-network-outline" size={20} color={colors.primary} style={{ marginRight: 8 }} />
            <Text style={styles.infoBannerText}>
              Deskripsi tahapan di bawah ini akan dibaca oleh pelapor pada layar Tracking Alur Perkara dan berkas cetak PDF perkara.
            </Text>
          </View>

          {tahapanList.map((tahap) => (
            <Card key={tahap.step} style={styles.tahapCard}>
              <View style={styles.tahapHeaderRow}>
                <View style={styles.stepNumCircle}>
                  <Text style={styles.stepNumText}>0{tahap.step}</Text>
                </View>
                <View style={{ flex: 1, marginLeft: spacing.sm }}>
                  <Text style={styles.tahapTitle}>{tahap.title}</Text>
                  <Text style={styles.tahapCode}>Kode Status: {tahap.code} | Label: {tahap.label}</Text>
                </View>
                <TouchableOpacity
                  style={styles.editBtn}
                  onPress={() => handleOpenEdit(tahap)}
                  activeOpacity={0.7}
                >
                  <Ionicons name="pencil" size={15} color={colors.primary} />
                  <Text style={styles.editBtnText}>Edit</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.divider} />

              <Text style={styles.descLabel}>Uraian SOP Tahapan:</Text>
              <Text style={styles.descText}>{tahap.desc}</Text>
            </Card>
          ))}
        </ScrollView>
      )}

      {/* Edit Modal */}
      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                Ubah Tahap 0{selectedTahap?.step}
              </Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={22} color={colors.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>Judul Lengkap Tahapan:</Text>
              <TextInput
                style={styles.inputField}
                value={editTitle}
                onChangeText={setEditTitle}
                placeholder="Contoh: 01 Pengisian Formulir Pengaduan"
                placeholderTextColor={colors.muted}
              />

              <Text style={[styles.inputLabel, { marginTop: spacing.sm }]}>Label Singkat:</Text>
              <TextInput
                style={styles.inputField}
                value={editLabel}
                onChangeText={setEditLabel}
                placeholder="Label Singkat"
                placeholderTextColor={colors.muted}
              />

              <Text style={[styles.inputLabel, { marginTop: spacing.sm }]}>Uraian Deskripsi SOP:</Text>
              <TextInput
                style={[styles.inputField, styles.textArea]}
                value={editDesc}
                onChangeText={setEditDesc}
                placeholder="Tuliskan uraian detail tahapan alur perkara..."
                placeholderTextColor={colors.muted}
                multiline
                numberOfLines={4}
              />

              <View style={styles.modalActionRow}>
                <Button
                  title="Batal"
                  variant="outline"
                  size="md"
                  onPress={() => setModalVisible(false)}
                  style={{ flex: 1 }}
                />
                <Button
                  title={saving ? 'Menyimpan...' : 'Simpan Tahapan'}
                  variant="primary"
                  size="md"
                  loading={saving}
                  onPress={handleSimpanEdit}
                  style={{ flex: 1.4 }}
                />
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  headerTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  headerSubtitle: {
    fontSize: typography.size.xxs,
    color: colors.muted,
  },
  resetHeaderBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    fontSize: typography.size.sm,
    color: colors.muted,
    marginTop: spacing.sm,
  },
  scrollContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxxl,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.base,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
  },
  infoBannerText: {
    flex: 1,
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  tahapCard: {
    marginBottom: spacing.base,
  },
  tahapHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepNumCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: {
    fontSize: 14,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  tahapTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  tahapCode: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    marginTop: 1,
  },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.sm,
    gap: 4,
  },
  editBtnText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginVertical: spacing.sm,
  },
  descLabel: {
    fontSize: 11,
    fontWeight: typography.weight.semibold,
    color: colors.muted,
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  descText: {
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.white,
    borderRadius: radius.xl,
    padding: spacing.lg,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.base,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    paddingBottom: spacing.sm,
  },
  modalTitle: {
    fontSize: typography.size.base,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  inputLabel: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.text,
    marginBottom: 6,
  },
  inputField: {
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 10,
    fontSize: typography.size.sm,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  textArea: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  modalActionRow: {
    flexDirection: 'row',
    marginTop: spacing.lg,
    gap: spacing.sm,
  },
});

