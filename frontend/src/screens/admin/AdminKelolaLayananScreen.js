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
import { getDaftarLayanan, saveDaftarLayanan, DEFAULT_LAYANAN_LIST } from '../../data/kontenLayananStore';
import Card from '../../components/Card';
import Button from '../../components/Button';
import { colors, radius, spacing, typography, iconSizes } from '../../theme';

export default function AdminKelolaLayananScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [layananList, setLayananList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Edit Modal State
  const [selectedItem, setSelectedItem] = useState(null);
  const [editJudul, setEditJudul] = useState('');
  const [editDeskripsi, setEditDeskripsi] = useState('');
  const [editIcon, setEditIcon] = useState('chatbubbles');
  const [modalVisible, setModalVisible] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    const data = await getDaftarLayanan();
    setLayananList(data || DEFAULT_LAYANAN_LIST);
    setLoading(false);
  };

  const handleOpenEdit = (item) => {
    setSelectedItem(item);
    setEditJudul(item.judul || '');
    setEditDeskripsi(item.deskripsi || '');
    setEditIcon(item.icon || 'chatbubbles');
    setModalVisible(true);
  };

  const handleSimpanEdit = async () => {
    if (!editJudul.trim() || !editDeskripsi.trim()) {
      Alert.alert('Perhatian', 'Judul dan deskripsi layanan tidak boleh kosong.');
      return;
    }

    setSaving(true);
    const updated = layananList.map((item) => {
      if (item.id === selectedItem.id || item.kode === selectedItem.kode) {
        return {
          ...item,
          judul: editJudul.trim(),
          deskripsi: editDeskripsi.trim(),
          icon: editIcon,
        };
      }
      return item;
    });

    const success = await saveDaftarLayanan(updated);
    setSaving(false);

    if (success) {
      setLayananList(updated);
      setModalVisible(false);
      Alert.alert('Sukses', 'Deskripsi layanan berhasil diperbarui dan diterapkan ke beranda aplikasi.');
    } else {
      Alert.alert('Gagal', 'Terjadi kesalahan saat menyimpan pembaruan.');
    }
  };

  const handleResetDefault = () => {
    Alert.alert(
      'Kembalikan ke Bawaan',
      'Apakah Anda yakin ingin mengembalikan seluruh deskripsi layanan ke teks bawaan resmi?',
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Ya, Kembalikan',
          style: 'destructive',
          onPress: async () => {
            await saveDaftarLayanan(DEFAULT_LAYANAN_LIST);
            setLayananList(DEFAULT_LAYANAN_LIST);
            Alert.alert('Selesai', 'Layanan berhasil dikembalikan ke standar bawaan.');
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
          <Text style={styles.headerTitle}>Kelola Fitur Layanan</Text>
          <Text style={styles.headerSubtitle}>Atur deskripsi layanan hukum di beranda</Text>
        </View>
        <TouchableOpacity style={styles.resetHeaderBtn} onPress={handleResetDefault}>
          <Ionicons name="refresh-outline" size={18} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Memuat daftar layanan...</Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.infoBanner}>
            <Ionicons name="information-circle" size={20} color={colors.primary} style={{ marginRight: 8 }} />
            <Text style={styles.infoBannerText}>
              Setiap perubahan judul atau deskripsi layanan di bawah ini akan langsung tampil secara real-time pada Beranda Pelapor & Publik.
            </Text>
          </View>

          {layananList.map((item, idx) => (
            <Card key={item.id || item.kode || idx} style={styles.layananCard}>
              <View style={styles.cardHeaderRow}>
                <View style={styles.iconCircle}>
                  <Ionicons name={item.icon || 'chatbubbles'} size={22} color={colors.primary} />
                </View>
                <View style={{ flex: 1, marginLeft: spacing.sm }}>
                  <Text style={styles.cardTitle}>{item.judul}</Text>
                  <Text style={styles.cardKode}>Kode: {item.kode || item.id}</Text>
                </View>
                <TouchableOpacity
                  style={styles.editBtn}
                  onPress={() => handleOpenEdit(item)}
                  activeOpacity={0.7}
                >
                  <Ionicons name="pencil" size={15} color={colors.primary} />
                  <Text style={styles.editBtnText}>Edit</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.divider} />

              <Text style={styles.descLabel}>Deskripsi Saat Ini:</Text>
              <Text style={styles.descText}>{item.deskripsi}</Text>
            </Card>
          ))}
        </ScrollView>
      )}

      {/* Edit Modal */}
      <Modal visible={modalVisible} transparent animationType="slide" onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Ubah Deskripsi Layanan</Text>
              <TouchableOpacity onPress={() => setModalVisible(false)}>
                <Ionicons name="close" size={22} color={colors.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
              <Text style={styles.inputLabel}>Judul Layanan:</Text>
              <TextInput
                style={styles.inputField}
                value={editJudul}
                onChangeText={setEditJudul}
                placeholder="Judul Layanan"
                placeholderTextColor={colors.muted}
              />

              <Text style={[styles.inputLabel, { marginTop: spacing.md }]}>Deskripsi Layanan:</Text>
              <TextInput
                style={[styles.inputField, styles.textArea]}
                value={editDeskripsi}
                onChangeText={setEditDeskripsi}
                placeholder="Tuliskan uraian deskripsi layanan..."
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
                  title={saving ? 'Menyimpan...' : 'Simpan Pembaruan'}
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
  layananCard: {
    marginBottom: spacing.base,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  cardKode: {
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
    textTransform: uppercaseLabel(),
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

function uppercaseLabel() {
  return 'uppercase';
}

