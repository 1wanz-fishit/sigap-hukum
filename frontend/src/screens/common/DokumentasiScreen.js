import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  Modal,
  ScrollView,
  TextInput,
  Alert,
  Dimensions,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import {
  getDaftarDokumentasi,
  createDokumentasi,
  deleteDokumentasi,
} from '../../api/dokumentasi';
import { pickImage } from '../../utils/imagePicker';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Input from '../../components/Input';
import { colors, radius, spacing, typography, iconSizes, shadows } from '../../theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_ITEM_WIDTH = (SCREEN_WIDTH - spacing.base * 2 - spacing.sm) / 2;

const KATEGORI_FILTER_OPTIONS = [
  'Semua',
  'Keluarga',
  'Perdata',
  'Pidana',
  'Tata Usaha Negara',
];

export default function DokumentasiScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin_pengurus' || user?.role === 'admin_relawan' || user?.role === 'super_admin';

  // State List Dokumentasi & View Mode
  const [daftar, setDaftar] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'list'
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedKategori, setSelectedKategori] = useState('Semua');

  // State Modal Full Screen Viewer
  const [selectedItem, setSelectedItem] = useState(null);
  const [modalViewerVisible, setModalViewerVisible] = useState(false);

  // State Modal Upload Dokumentasi Baru
  const [modalUploadVisible, setModalUploadVisible] = useState(false);
  const [inputJudul, setInputJudul] = useState('');
  const [inputNoTiket, setInputNoTiket] = useState('');
  const [inputKategori, setInputKategori] = useState('Keluarga');
  const [inputDeskripsi, setInputDeskripsi] = useState('');
  const [selectedFotoUri, setSelectedFotoUri] = useState(null);
  const [uploading, setUploading] = useState(false);

  const loadDaftar = useCallback(async () => {
    try {
      const data = await getDaftarDokumentasi();
      setDaftar(Array.isArray(data) ? data : []);
    } catch (_) {
      setDaftar([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDaftar();
    }, [loadDaftar])
  );

  // Periksa apakah layar dibuka dengan trigger buka modal
  useEffect(() => {
    if (route?.params?.openUploadModal && isAdmin) {
      setModalUploadVisible(true);
    }
  }, [route?.params?.openUploadModal, isAdmin]);

  const onRefresh = () => {
    setRefreshing(true);
    loadDaftar();
  };

  // Filter & Search List
  const filteredDaftar = useMemo(() => {
    return daftar.filter((item) => {
      const matchKategori =
        selectedKategori === 'Semua' ||
        (item.kategori || '').toLowerCase() === selectedKategori.toLowerCase();

      const query = searchQuery.toLowerCase().trim();
      const matchQuery =
        !query ||
        (item.judul || '').toLowerCase().includes(query) ||
        (item.no_tiket || '').toLowerCase().includes(query) ||
        (item.advokat && item.advokat.toLowerCase().includes(query));

      return matchKategori && matchQuery;
    });
  }, [daftar, selectedKategori, searchQuery]);

  // Buka Modal Viewer
  const handleBukaDetail = (item) => {
    setSelectedItem(item);
    setModalViewerVisible(true);
  };

  // Pilih Foto dari HP
  const handlePilihFoto = async () => {
    try {
      const res = await pickImage();
      if (res && res.uri) {
        setSelectedFotoUri(res.uri);
      }
    } catch (e) {
      Alert.alert('Gagal Memilih Foto', 'Tidak dapat mengakses galeri foto perangkat.');
    }
  };

  // Simpan Dokumentasi Baru ke API
  const handleSimpanDokumentasi = async () => {
    if (!inputJudul.trim()) {
      Alert.alert('Perhatian', 'Judul dokumentasi wajib diisi.');
      return;
    }
    if (!inputNoTiket.trim()) {
      Alert.alert('Perhatian', 'Nomor tiket perkara wajib dicantumkan.');
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('judul', inputJudul.trim());
      formData.append('no_tiket', inputNoTiket.trim().toUpperCase());
      formData.append('kategori', inputKategori);
      formData.append('deskripsi', inputDeskripsi.trim() || 'Dokumentasi arsip pendampingan hukum.');
      if (selectedFotoUri) {
        const filename = selectedFotoUri.split('/').pop();
        const ext = filename.split('.').pop()?.toLowerCase() || 'jpg';
        formData.append('foto', {
          uri: selectedFotoUri,
          name: filename,
          type: `image/${ext === 'jpg' ? 'jpeg' : ext}`,
        });
      }
      await createDokumentasi(formData);
      await loadDaftar();
      setModalUploadVisible(false);
      setInputJudul('');
      setInputNoTiket('');
      setInputDeskripsi('');
      setSelectedFotoUri(null);
      Alert.alert('Sukses', 'Dokumentasi perkara berhasil diunggah ke galeri sistem.');
    } catch (err) {
      Alert.alert('Kesalahan', err?.message || 'Gagal menyimpan dokumentasi perkara.');
    } finally {
      setUploading(false);
    }
  };

  // Render Item Grid
  const renderGridItem = ({ item }) => (
    <TouchableOpacity
      style={styles.gridCard}
      onPress={() => handleBukaDetail(item)}
      activeOpacity={0.85}
    >
      <Image
        source={{ uri: item.gambar || item.foto_url || item.foto || undefined }}
        style={styles.gridImage}
        resizeMode="cover"
      />
      <View style={styles.gridContent}>
        <View style={styles.kategoriBadge}>
          <Text style={styles.kategoriBadgeText}>{item.kategori}</Text>
        </View>
        <Text style={styles.gridTitle} numberOfLines={2}>
          {item.judul}
        </Text>
        <Text style={styles.gridTicket}>{item.no_tiket}</Text>
        <Text style={styles.gridDate}>{item.tanggal || item.created_at?.slice(0, 10) || ''}</Text>
      </View>
    </TouchableOpacity>
  );

  // Render Item List
  const renderListItem = ({ item }) => (
    <TouchableOpacity
      style={styles.listCard}
      onPress={() => handleBukaDetail(item)}
      activeOpacity={0.85}
    >
      <Image
        source={{ uri: item.gambar || item.foto_url || item.foto || undefined }}
        style={styles.listImage}
        resizeMode="cover"
      />
      <View style={styles.listContent}>
        <View style={styles.listHeaderRow}>
          <Text style={styles.listTicket}>{item.no_tiket}</Text>
          <View style={styles.kategoriBadge}>
            <Text style={styles.kategoriBadgeText}>{item.kategori}</Text>
          </View>
        </View>
        <Text style={styles.listTitle} numberOfLines={2}>
          {item.judul}
        </Text>
        <Text style={styles.listAdvokat} numberOfLines={1}>
          Advokat: {item.advokat || '-'}
        </Text>
        <Text style={styles.listDate}>{item.tanggal || item.created_at?.slice(0, 10) || ''}</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Dokumentasi Perkara</Text>
          <Text style={styles.headerSubtitle}>Galeri Arsip & Pendampingan Kasus</Text>
        </View>

        {/* Toggle Switch Grid / List */}
        <View style={styles.viewToggleContainer}>
          <TouchableOpacity
            style={[styles.toggleBtn, viewMode === 'grid' && styles.toggleBtnActive]}
            onPress={() => setViewMode('grid')}
            activeOpacity={0.7}
          >
            <Ionicons
              name="grid-outline"
              size={iconSizes.xs}
              color={viewMode === 'grid' ? colors.primary : colors.muted}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleBtn, viewMode === 'list' && styles.toggleBtnActive]}
            onPress={() => setViewMode('list')}
            activeOpacity={0.7}
          >
            <Ionicons
              name="list-outline"
              size={iconSizes.xs}
              color={viewMode === 'list' ? colors.primary : colors.muted}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Bar Pencarian */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={iconSizes.xs} color={colors.muted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Cari nomor tiket, judul kasus, atau advokat..."
            placeholderTextColor={colors.muted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={iconSizes.xs} color={colors.muted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Filter Kategori Chips */}
      <View style={styles.chipsWrapper}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsScroll}>
          {KATEGORI_FILTER_OPTIONS.map((kat) => {
            const active = selectedKategori === kat;
            return (
              <TouchableOpacity
                key={kat}
                style={[styles.chipItem, active && styles.chipItemActive]}
                onPress={() => setSelectedKategori(kat)}
                activeOpacity={0.7}
              >
                <Text style={[styles.chipItemText, active && styles.chipItemTextActive]}>
                  {kat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Daftar Grid / List */}
      {loading ? (
        <View style={styles.emptyContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.emptySubtitle}>Memuat dokumentasi...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredDaftar}
          key={viewMode} // Re-render FlatList when numColumns changes
          numColumns={viewMode === 'grid' ? 2 : 1}
          keyExtractor={(item) => String(item.id)}
          renderItem={viewMode === 'grid' ? renderGridItem : renderListItem}
          columnWrapperStyle={viewMode === 'grid' ? styles.gridRow : null}
          contentContainerStyle={styles.listContainer}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="images-outline" size={56} color={colors.muted} />
              <Text style={styles.emptyTitle}>Dokumentasi Tidak Ditemukan</Text>
              <Text style={styles.emptySubtitle}>
                Coba kata kunci pencarian atau pilih kategori lain.
              </Text>
            </View>
          }
        />
      )}

      {/* Floating Action Button (FAB) Khusus Admin */}
      {isAdmin && (
        <TouchableOpacity
          style={styles.fabButton}
          onPress={() => setModalUploadVisible(true)}
          activeOpacity={0.85}
        >
          <Ionicons name="add" size={iconSizes.md} color={colors.white} />
        </TouchableOpacity>
      )}

      {/* ======================================================== */}
      {/* MODAL VIEWER FULL SCREEN                                 */}
      {/* ======================================================== */}
      <Modal
        visible={modalViewerVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setModalViewerVisible(false)}
      >
        <View style={styles.viewerOverlay}>
          <View style={styles.viewerContainer}>
            {/* Header Viewer */}
            <View style={styles.viewerHeader}>
              <View style={styles.viewerHeaderLeft}>
                <Text style={styles.viewerTicket}>{selectedItem?.no_tiket}</Text>
                <Text style={styles.viewerKategori}>{selectedItem?.kategori}</Text>
              </View>
              <TouchableOpacity
                style={styles.viewerCloseBtn}
                onPress={() => setModalViewerVisible(false)}
              >
                <Ionicons name="close" size={iconSizes.sm} color={colors.white} />
              </TouchableOpacity>
            </View>

            {/* Gambar Dokumentasi Besar */}
            {selectedItem?.gambar ? (
              <Image
                source={{ uri: selectedItem.gambar }}
                style={styles.viewerImage}
                resizeMode="cover"
              />
            ) : null}

            {/* Konten Rincian */}
            <ScrollView style={styles.viewerContentScroll} showsVerticalScrollIndicator={false}>
              <Text style={styles.viewerTitle}>{selectedItem?.judul}</Text>

              <View style={styles.viewerMetaRow}>
                <View style={styles.viewerMetaItem}>
                  <Ionicons name="calendar-outline" size={iconSizes.xs} color={colors.gold} />
                  <Text style={styles.viewerMetaText}>{selectedItem?.tanggal}</Text>
                </View>
                <View style={styles.viewerMetaItem}>
                  <Ionicons name="person-outline" size={iconSizes.xs} color={colors.gold} />
                  <Text style={styles.viewerMetaText}>{selectedItem?.advokat}</Text>
                </View>
              </View>

              <View style={styles.viewerDivider} />

              <Text style={styles.viewerDescLabel}>Keterangan Pendampingan Perkara:</Text>
              <Text style={styles.viewerDescText}>{selectedItem?.deskripsi}</Text>
            </ScrollView>

            <View style={styles.viewerFooter}>
              <Button
                title="Tutup Pratinjau"
                variant="secondary"
                size="md"
                onPress={() => setModalViewerVisible(false)}
                style={{ width: '100%' }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* ======================================================== */}
      {/* MODAL UPLOAD DOKUMENTASI BARU                            */}
      {/* ======================================================== */}
      <Modal
        visible={modalUploadVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalUploadVisible(false)}
      >
        <View style={styles.uploadOverlay}>
          <View style={styles.uploadModalCard}>
            <View style={styles.uploadModalHeader}>
              <View style={styles.uploadHeaderTitleRow}>
                <Ionicons name="camera" size={iconSizes.sm} color={colors.primary} />
                <Text style={styles.uploadModalTitle}>Tambah Dokumentasi Perkara</Text>
              </View>
              <TouchableOpacity onPress={() => setModalUploadVisible(false)}>
                <Ionicons name="close" size={iconSizes.sm} color={colors.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.uploadModalBody} showsVerticalScrollIndicator={false}>
              <Input
                label="Judul Dokumentasi *"
                placeholder="Contoh: Sidang Pemeriksaan Saksi di PN Cirebon"
                value={inputJudul}
                onChangeText={setInputJudul}
              />

              <Input
                label="Nomor Tiket Perkara *"
                placeholder="Contoh: PKBH-202611-008"
                value={inputNoTiket}
                onChangeText={setInputNoTiket}
                autoCapitalize="characters"
              />

              {/* Pilihan Kategori */}
              <Text style={styles.uploadFieldLabel}>Kategori Kasus:</Text>
              <View style={styles.kategoriChoiceRow}>
                {['Keluarga', 'Perdata', 'Pidana', 'Tata Usaha Negara'].map((kat) => {
                  const sel = inputKategori === kat;
                  return (
                    <TouchableOpacity
                      key={kat}
                      style={[styles.kategoriChoiceBtn, sel && styles.kategoriChoiceBtnActive]}
                      onPress={() => setInputKategori(kat)}
                    >
                      <Text
                        style={[
                          styles.kategoriChoiceText,
                          sel && styles.kategoriChoiceTextActive,
                        ]}
                      >
                        {kat}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Picker Foto dari HP */}
              <Text style={styles.uploadFieldLabel}>Pilih Foto Dokumentasi:</Text>
              <TouchableOpacity
                style={styles.pickerBox}
                onPress={handlePilihFoto}
                activeOpacity={0.8}
              >
                {selectedFotoUri ? (
                  <View style={styles.pickerSelectedPreview}>
                    <Image source={{ uri: selectedFotoUri }} style={styles.pickerPreviewImg} />
                    <View style={styles.pickerChangeOverlay}>
                      <Ionicons name="camera-reverse" size={iconSizes.sm} color={colors.white} />
                      <Text style={styles.pickerChangeText}>Ganti Foto</Text>
                    </View>
                  </View>
                ) : (
                  <View style={styles.pickerPlaceholder}>
                    <Ionicons name="image-outline" size={36} color={colors.primary} />
                    <Text style={styles.pickerPlaceholderTitle}>Pilih Foto dari Galeri HP</Text>
                    <Text style={styles.pickerPlaceholderSub}>Format JPG, PNG (Maks 3 MB)</Text>
                  </View>
                )}
              </TouchableOpacity>

              <Input
                label="Deskripsi / Catatan Dokumentasi"
                placeholder="Tuliskan ringkasan kegiatan, hasil mediasi, atau jalannya persidangan..."
                value={inputDeskripsi}
                onChangeText={setInputDeskripsi}
                multiline
                numberOfLines={3}
                style={{ marginTop: spacing.sm }}
              />
            </ScrollView>

            <View style={styles.uploadModalFooter}>
              <Button
                title="Batal"
                variant="secondary"
                size="md"
                onPress={() => setModalUploadVisible(false)}
                style={{ flex: 1 }}
              />
              <Button
                title="Simpan Dokumentasi"
                variant="primary"
                size="md"
                loading={uploading}
                onPress={handleSimpanDokumentasi}
                style={{ flex: 1.5 }}
              />
            </View>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    backgroundColor: colors.background,
  },
  headerTitleContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  headerSubtitle: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    marginTop: 2,
  },
  viewToggleContainer: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.sm,
    padding: 2,
  },
  toggleBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: radius.xs,
  },
  toggleBtnActive: {
    backgroundColor: colors.white,
    ...shadows.xs,
  },
  searchContainer: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    gap: spacing.xs,
  },
  searchInput: {
    flex: 1,
    fontSize: typography.size.xs,
    color: colors.text,
    paddingVertical: 2,
  },
  chipsWrapper: {
    paddingBottom: spacing.sm,
  },
  chipsScroll: {
    paddingHorizontal: spacing.base,
    gap: spacing.xs,
  },
  chipItem: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.borderLight,
    backgroundColor: colors.surface,
  },
  chipItemActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipItemText: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    fontWeight: typography.weight.medium,
  },
  chipItemTextActive: {
    color: colors.white,
    fontWeight: typography.weight.bold,
  },
  listContainer: {
    paddingHorizontal: spacing.base,
    paddingBottom: 90,
  },
  gridRow: {
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  gridCard: {
    width: GRID_ITEM_WIDTH,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  gridImage: {
    width: '100%',
    height: 120,
    backgroundColor: colors.surfaceAlt,
  },
  gridContent: {
    padding: spacing.sm,
  },
  kategoriBadge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.xs,
    marginBottom: 4,
  },
  kategoriBadgeText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
  },
  gridTitle: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.text,
    lineHeight: 16,
    minHeight: 32,
  },
  gridTicket: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    marginTop: 4,
  },
  gridDate: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    marginTop: 2,
  },
  listCard: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderLight,
    marginBottom: spacing.sm,
  },
  listImage: {
    width: 100,
    height: 100,
    backgroundColor: colors.surfaceAlt,
  },
  listContent: {
    flex: 1,
    padding: spacing.sm,
    justifyContent: 'space-between',
  },
  listHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  listTicket: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  listTitle: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.text,
    marginVertical: 2,
  },
  listAdvokat: {
    fontSize: typography.size.xxs,
    color: colors.muted,
  },
  listDate: {
    fontSize: typography.size.xxs,
    color: colors.muted,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: spacing.xxl,
    gap: spacing.xs,
  },
  emptyTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
    marginTop: spacing.sm,
  },
  emptySubtitle: {
    fontSize: typography.size.xs,
    color: colors.muted,
    textAlign: 'center',
  },
  fabButton: {
    position: 'absolute',
    right: spacing.base,
    bottom: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.md,
  },
  viewerOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 14, 40, 0.95)',
    justifyContent: 'center',
    padding: spacing.base,
  },
  viewerContainer: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    overflow: 'hidden',
    maxHeight: '90%',
  },
  viewerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.primaryDark,
  },
  viewerHeaderLeft: {
    flex: 1,
  },
  viewerTicket: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  viewerKategori: {
    fontSize: typography.size.xxs,
    color: colors.gold,
    marginTop: 2,
  },
  viewerCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  viewerImage: {
    width: '100%',
    height: 220,
    backgroundColor: colors.black,
  },
  viewerContentScroll: {
    padding: spacing.base,
  },
  viewerTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  viewerMetaRow: {
    flexDirection: 'row',
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  viewerMetaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  viewerMetaText: {
    fontSize: typography.size.xs,
    color: colors.muted,
  },
  viewerDivider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginVertical: spacing.sm,
  },
  viewerDescLabel: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.text,
    marginBottom: 4,
  },
  viewerDescText: {
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  viewerFooter: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  uploadOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  uploadModalCard: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '90%',
    padding: spacing.base,
  },
  uploadModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  uploadHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  uploadModalTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  uploadModalBody: {
    marginTop: spacing.sm,
  },
  uploadFieldLabel: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.text,
    marginTop: spacing.xs,
    marginBottom: spacing.xxs,
  },
  kategoriChoiceRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  kategoriChoiceBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    backgroundColor: colors.surface,
  },
  kategoriChoiceBtnActive: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.primary,
  },
  kategoriChoiceText: {
    fontSize: typography.size.xxs,
    color: colors.muted,
  },
  kategoriChoiceTextActive: {
    color: colors.primary,
    fontWeight: typography.weight.bold,
  },
  pickerBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    marginBottom: spacing.sm,
    overflow: 'hidden',
  },
  pickerPlaceholder: {
    alignItems: 'center',
    gap: 4,
  },
  pickerPlaceholderTitle: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  pickerPlaceholderSub: {
    fontSize: typography.size.xxs,
    color: colors.muted,
  },
  pickerSelectedPreview: {
    width: '100%',
    height: 140,
    borderRadius: radius.sm,
    overflow: 'hidden',
    position: 'relative',
  },
  pickerPreviewImg: {
    width: '100%',
    height: '100%',
  },
  pickerChangeOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.6)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    gap: 4,
  },
  pickerChangeText: {
    color: colors.white,
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.semibold,
  },
  uploadModalFooter: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
});

