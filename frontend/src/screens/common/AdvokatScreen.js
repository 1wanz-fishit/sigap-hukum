import React, { useState, useMemo, useCallback } from 'react';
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
  Linking,
  RefreshControl,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import {
  getDaftarAdvokat,
  createAdvokat as createAdvokatApi,
  updateAdvokat as updateAdvokatApi,
  deleteAdvokat as deleteAdvokatApi,
} from '../../api/advokat';
import { pickImage, appendFileToFormData } from '../../utils/imagePicker';
import { resolveImageUrl } from '../../utils/imageUrl';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Input from '../../components/Input';
import { colors, radius, spacing, typography, iconSizes, shadows } from '../../theme';

// Helper dialog konfirmasi lintas platform (Web Browser & Mobile Native)
const confirmAction = (title, message, onConfirm) => {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const isOk = window.confirm(`${title}\n\n${message}`);
    if (isOk) {
      onConfirm();
    }
  } else {
    Alert.alert(title, message, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: onConfirm },
    ]);
  }
};

const showFeedback = (title, message) => {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    window.alert(`${title}: ${message}`);
  } else {
    Alert.alert(title, message);
  }
};

/**
 * Komponen Card Advokat individual dengan penanganan fallback foto jika gagal dimuat
 */
const AdvokatCardItem = React.memo(({ item, isAdmin, onSelect, onEdit, onDelete, onContact }) => {
  const [imageError, setImageError] = useState(false);
  const fotoUri = resolveImageUrl(item.foto_url || item.foto_path || item.foto);

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={() => onSelect(item)}
    >
      <Card style={styles.advokatCard}>
        <View style={styles.cardHeaderRow}>
          {fotoUri && !imageError ? (
            <Image
              source={{ uri: fotoUri }}
              style={styles.avatarImage}
              resizeMode="cover"
              onError={() => setImageError(true)}
            />
          ) : (
            <View style={[styles.avatarImage, styles.avatarPlaceholder]}>
              <Ionicons name="person" size={28} color={colors.white} />
            </View>
          )}

          <View style={styles.headerInfoCol}>
            <View style={styles.statusPillRow}>
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={styles.advokatNama} numberOfLines={1}>{item.nama}</Text>
                <Text style={styles.advokatSpesialisasi} numberOfLines={1}>
                  {item.spesialisasi || 'Hukum Perdata & Pidana'}
                </Text>
              </View>

              <View
                style={[
                  styles.statusPill,
                  {
                    backgroundColor:
                      item.status === 'Tersedia'
                        ? '#059669'
                        : '#D97706',
                  },
                ]}
              >
                <Text style={styles.statusPillText}>
                  {item.status || 'Tersedia'}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/* Bio Singkat */}
        <Text style={styles.advokatBio} numberOfLines={2}>
          {item.bio || 'Data contoh profil dan konselor resmi Lembaga Bantuan Hukum PKBH UINSSC.'}
        </Text>

        {/* Informasi Tambahan / Tags */}
        <View style={styles.cardMetaRow}>
          <View style={styles.metaItem}>
            <Ionicons name="ribbon-outline" size={14} color="#D97706" />
            <Text style={styles.metaText}>{item.pengalaman || 'Pengacara Senior'}</Text>
          </View>
          {item.telepon ? (
            <View style={[styles.metaItem, styles.metaItemWa]}>
              <Ionicons name="logo-whatsapp" size={14} color="#15803D" />
              <Text style={[styles.metaText, { color: '#15803D' }]}>{item.telepon}</Text>
            </View>
          ) : isAdmin ? (
            <View style={[styles.metaItem, styles.metaItemWarning]}>
              <Ionicons name="alert-circle-outline" size={14} color="#B45309" />
              <Text style={[styles.metaText, { color: '#B45309' }]}>No. WA belum diisi</Text>
            </View>
          ) : null}
          <View style={[styles.metaItem, styles.metaItemOfficial]}>
            <Ionicons name="shield-checkmark" size={14} color={colors.primary} />
            <Text style={[styles.metaText, { color: colors.primary }]}>Advokat Resmi PKBH</Text>
          </View>
        </View>

        {/* Tombol Aksi Bawah */}
        <View style={styles.cardFooterActions}>
          {isAdmin ? (
            <View style={styles.adminActionButtonsRow}>
              <TouchableOpacity
                style={styles.editBtn}
                onPress={() => onEdit(item)}
                activeOpacity={0.7}
              >
                <Ionicons name="create-outline" size={iconSizes.xs} color={colors.primary} />
                <Text style={styles.editBtnText}>Edit</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.deleteBtn}
                onPress={() => onDelete(item)}
                activeOpacity={0.7}
              >
                <Ionicons name="trash-outline" size={iconSizes.xs} color={colors.danger} />
                <Text style={styles.deleteBtnText}>Hapus</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.hubungiAdminBtn}
                onPress={() => onContact(item)}
                activeOpacity={0.7}
              >
                <Ionicons name="logo-whatsapp" size={iconSizes.xs} color={colors.white} />
                <Text style={styles.hubungiAdminBtnText}>Kontak</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.lihatProfilBtn}>
              <Text style={styles.lihatProfilBtnText}>Lihat profil lengkap & keahlian</Text>
              <Ionicons name="chevron-forward" size={16} color={colors.white} />
            </View>
          )}
        </View>
      </Card>
    </TouchableOpacity>
  );
});

export default function AdvokatScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const isAdmin =
    user?.role === 'admin_pengurus' ||
    user?.role === 'admin_relawan' ||
    user?.role === 'super_admin';

  // State Daftar Advokat & Pencarian
  const [daftarAdvokat, setDaftarAdvokat] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // State Modal Detail Advokat (Pelapor & Admin)
  const [selectedAdvokat, setSelectedAdvokat] = useState(null);
  const [modalDetailVisible, setModalDetailVisible] = useState(false);
  const [detailImageError, setDetailImageError] = useState(false);

  // State Modal CRUD (Tambah / Edit) Khusus Admin
  const [modalFormVisible, setModalFormVisible] = useState(false);
  const [editingId, setEditingId] = useState(null); // null = Tambah, id = Edit
  const [formNama, setFormNama] = useState('');
  const [formSpesialisasi, setFormSpesialisasi] = useState('');
  const [formPengalaman, setFormPengalaman] = useState('');
  const [formTelepon, setFormTelepon] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formBio, setFormBio] = useState('');
  const [fotoFile, setFotoFile] = useState(null);
  const [fotoCurrent, setFotoCurrent] = useState(null);
  const [hapusFoto, setHapusFoto] = useState(false);
  const [saving, setSaving] = useState(false);

  const handlePilihFoto = async () => {
    const file = await pickImage();
    if (file) {
      setFotoFile(file);
      setHapusFoto(false);
    }
  };

  const handleHapusFoto = () => {
    setFotoFile(null);
    setFotoCurrent(null);
    setHapusFoto(true);
  };

  const loadAdvokat = useCallback(async () => {
    try {
      const data = await getDaftarAdvokat();
      setDaftarAdvokat(Array.isArray(data) ? data : []);
    } catch (_) {
      setDaftarAdvokat([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadAdvokat();
    }, [loadAdvokat])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadAdvokat();
  };

  // Filter Search
  const filteredAdvokat = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return daftarAdvokat;
    return daftarAdvokat.filter(
      (adv) =>
        (adv.nama || '').toLowerCase().includes(q) ||
        (adv.spesialisasi || '').toLowerCase().includes(q) ||
        (adv.bio && adv.bio.toLowerCase().includes(q))
    );
  }, [daftarAdvokat, searchQuery]);

  // Aksi Hubungi via WhatsApp
  const handleHubungi = (adv) => {
    const rawPhone = adv.telepon || (!adv.kontak?.includes('@') ? adv.kontak : '') || '';
    const cleanPhone = rawPhone.replace(/[^0-9]/g, '');
    const formatted = cleanPhone.startsWith('0') ? `62${cleanPhone.slice(1)}` : cleanPhone;
    const msg = `Halo Bapak/Ibu ${adv.nama}, saya ingin berkonsultasi mengenai permasalahan hukum melalui PKBH UINSSC.`;
    const url = `https://wa.me/${formatted}?text=${encodeURIComponent(msg)}`;

    Linking.openURL(url).catch(() => {
      showFeedback('Kontak Advokat', `Nomor WhatsApp: ${rawPhone || '-'}\nEmail: ${adv.email || adv.kontak || '-'}`);
    });
  };

  // Buka Modal Tambah Baru
  const handleBukaTambah = () => {
    setEditingId(null);
    setFormNama('');
    setFormSpesialisasi('');
    setFormPengalaman('');
    setFormTelepon('');
    setFormEmail('');
    setFormBio('');
    setFotoFile(null);
    setFotoCurrent(null);
    setHapusFoto(false);
    setModalFormVisible(true);
  };

  // Buka Modal Edit
  const handleBukaEdit = (adv) => {
    setEditingId(adv.id);
    setFormNama(adv.nama || '');
    setFormSpesialisasi(adv.spesialisasi || '');
    setFormPengalaman(adv.pengalaman || '');
    const phoneVal = adv.telepon || (!adv.kontak?.includes('@') ? adv.kontak : '') || '';
    const emailVal = adv.email || (adv.kontak?.includes('@') ? adv.kontak : '') || '';
    setFormTelepon(phoneVal);
    setFormEmail(emailVal);
    setFormBio(adv.bio || '');
    setFotoFile(null);
    setFotoCurrent(adv.foto_url || adv.foto || null);
    setHapusFoto(false);
    setModalDetailVisible(false);
    setModalFormVisible(true);
  };

  // Hapus Advokat
  const handleHapusAdvokat = (adv) => {
    confirmAction(
      'Hapus Advokat',
      `Apakah Anda yakin ingin menghapus profil ${adv.nama} dari daftar advokat aktif PKBH?`,
      async () => {
        try {
          await deleteAdvokatApi(adv.id);
          setDaftarAdvokat((prev) => prev.filter((item) => String(item.id) !== String(adv.id)));
          setModalDetailVisible(false);
          showFeedback('Sukses', 'Profil advokat berhasil dihapus.');
          await loadAdvokat();
        } catch (err) {
          const pesanError =
            err.response?.data?.message ||
            (err.response?.data?.errors && typeof err.response.data.errors === 'object'
              ? Object.values(err.response.data.errors).flat().join('\n')
              : null) ||
            err.friendlyMessage ||
            err.message ||
            'Tidak dapat menghapus advokat.';
          showFeedback('Gagal', pesanError);
        }
      }
    );
  };

  // Simpan Form CRUD
  const handleSimpanForm = async () => {
    if (!formNama.trim()) {
      showFeedback('Perhatian', 'Nama lengkap & gelar advokat wajib diisi.');
      return;
    }
    if (!formSpesialisasi.trim()) {
      showFeedback('Perhatian', 'Bidang keahlian / spesialisasi hukum wajib diisi.');
      return;
    }

    const cleanTelepon = formTelepon.trim().replace(/[\s-]/g, '');
    if (cleanTelepon && !/^(08|\+62)[0-9]{8,13}$/.test(cleanTelepon)) {
      showFeedback(
        'Format Nomor Tidak Valid',
        'Nomor telepon / WhatsApp harus diawali 08 atau +62 (10–15 digit).'
      );
      return;
    }

    const cleanEmail = formEmail.trim();

    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('nama', formNama.trim());
      formData.append('spesialisasi', formSpesialisasi.trim());
      formData.append('pengalaman', formPengalaman.trim() || 'Berpengalaman di PKBH');
      formData.append('telepon', cleanTelepon);
      if (cleanEmail) {
        formData.append('email', cleanEmail);
      }
      formData.append('kontak', cleanTelepon || cleanEmail || '');
      formData.append('bio', formBio.trim() || 'Advokat pendamping di Pusat Konsultasi dan Bantuan Hukum UINSSC.');
      formData.append('status_aktif', '1');

      if (fotoFile) {
        await appendFileToFormData(formData, 'foto', fotoFile);
      }
      if (hapusFoto) {
        formData.append('hapus_foto', '1');
      }

      if (editingId) {
        const updated = await updateAdvokatApi(editingId, formData);
        setDaftarAdvokat((prev) =>
          prev.map((item) =>
            String(item.id) === String(editingId)
              ? {
                  ...item,
                  nama: formNama.trim(),
                  spesialisasi: formSpesialisasi.trim(),
                  pengalaman: formPengalaman.trim(),
                  telepon: formTelepon.trim(),
                  email: formEmail.trim(),
                  bio: formBio.trim(),
                  foto: fotoFile?.uri || (hapusFoto ? null : item.foto),
                  foto_url: fotoFile?.uri || (hapusFoto ? null : item.foto_url),
                  ...updated,
                }
              : item
          )
        );
        showFeedback('Sukses', 'Data profil advokat berhasil diperbarui.');
      } else {
        const created = await createAdvokatApi(formData);
        setDaftarAdvokat((prev) => [created || { id: Date.now(), nama: formNama.trim() }, ...prev]);
        showFeedback('Sukses', 'Advokat baru berhasil ditambahkan.');
      }

      setModalFormVisible(false);
      await loadAdvokat();
    } catch (err) {
      const pesanError =
        err.response?.data?.message ||
        (err.response?.data?.errors && typeof err.response.data.errors === 'object'
          ? Object.values(err.response.data.errors).flat().join('\n')
          : null) ||
        err.friendlyMessage ||
        err.message ||
        'Gagal menyimpan data advokat.';
      showFeedback('Kesalahan', pesanError);
    } finally {
      setSaving(false);
    }
  };

  // Handler Buka Detail
  const handleBukaDetail = (adv) => {
    setDetailImageError(false);
    setSelectedAdvokat(adv);
    setModalDetailVisible(true);
  };

  // Render Card Advokat
  const renderItemAdvokat = ({ item }) => {
    return (
      <AdvokatCardItem
        item={item}
        isAdmin={isAdmin}
        onSelect={handleBukaDetail}
        onEdit={handleBukaEdit}
        onDelete={handleHapusAdvokat}
        onContact={handleHubungi}
      />
    );
  };

  return (
    <View style={styles.container}>
      {/* Header Bar Elegan Navy */}
      <View style={[styles.headerBar, { paddingTop: insets.top + spacing.xs }]}>
        <View style={styles.headerTopRow}>
          <View style={styles.headerTitleContainer}>
            <Text style={styles.headerTitle}>Katalog Advokat & Konselor</Text>
            <Text style={styles.headerSubtitle}>Tim Ahli Hukum PKBH UINSSC</Text>
          </View>

          {/* Tombol Tambah Advokat Baru Khusus Admin */}
          {isAdmin && (
            <TouchableOpacity
              style={styles.tambahHeaderBtn}
              onPress={handleBukaTambah}
              activeOpacity={0.8}
            >
              <Ionicons name="add" size={iconSizes.sm} color={colors.white} />
              <Text style={styles.tambahHeaderBtnText}>Tambah</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Bar Pencarian Terintegrasi di Bawah Judul Header */}
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Cari nama advokat..."
            placeholderTextColor="#94A3B8"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* List Advokat */}
      {loading ? (
        <View style={styles.emptyContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.emptySubtitle}>Memuat daftar advokat...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredAdvokat}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItemAdvokat}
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
              <Ionicons name="people-outline" size={56} color={colors.muted} />
              <Text style={styles.emptyTitle}>Advokat Tidak Ditemukan</Text>
              <Text style={styles.emptySubtitle}>
                Coba gunakan kata kunci nama atau spesialisasi hukum yang lain.
              </Text>
            </View>
          }
        />
      )}

      {/* ======================================================== */}
      {/* MODAL DETAIL PROFIL ADVOKAT                              */}
      {/* ======================================================== */}
      <Modal
        visible={modalDetailVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setModalDetailVisible(false)}
      >
        <View style={styles.detailOverlay}>
          <View style={styles.detailCard}>
            <View style={styles.detailHeader}>
              <Text style={styles.detailHeaderTitle}>Profil Lengkap Advokat</Text>
              <TouchableOpacity
                onPress={() => setModalDetailVisible(false)}
                style={styles.detailCloseBtn}
              >
                <Ionicons name="close" size={iconSizes.sm} color={colors.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.detailScroll} showsVerticalScrollIndicator={false}>
              <View style={styles.detailProfileTop}>
                {resolveImageUrl(selectedAdvokat?.foto_url || selectedAdvokat?.foto_path || selectedAdvokat?.foto) && !detailImageError ? (
                  <Image
                    source={{ uri: resolveImageUrl(selectedAdvokat?.foto_url || selectedAdvokat?.foto_path || selectedAdvokat?.foto) }}
                    style={styles.detailAvatar}
                    resizeMode="cover"
                    onError={() => setDetailImageError(true)}
                  />
                ) : (
                  <View style={[styles.detailAvatar, styles.avatarPlaceholder]}>
                    <Ionicons name="person" size={44} color={colors.primary} />
                  </View>
                )}
                <Text style={styles.detailNama}>{selectedAdvokat?.nama}</Text>
                <Text style={styles.detailSpesialisasi}>{selectedAdvokat?.spesialisasi}</Text>
                <View style={styles.detailStatusPill}>
                  <Text style={styles.detailStatusText}>
                    Status: {selectedAdvokat?.status || 'Tersedia'}
                  </Text>
                </View>
              </View>

              <View style={styles.detailDivider} />

              <Text style={styles.detailSectionLabel}>Biografi Singkat & Pengalaman:</Text>
              <Text style={styles.detailBioText}>
                {selectedAdvokat?.bio || 'Advokat dan konselor resmi di Lembaga Konsultasi & Bantuan Hukum PKBH UINSSC.'}
              </Text>

              {isAdmin ? (
                <>
                  <Text style={[styles.detailSectionLabel, { marginTop: spacing.md }]}>
                    Informasi Kontak Internal (Admin):
                  </Text>
                  <View style={styles.detailContactRow}>
                    <Ionicons name="call" size={iconSizes.xs} color={colors.primary} />
                    <Text style={styles.detailContactText}>
                      WhatsApp: {selectedAdvokat?.telepon || (!selectedAdvokat?.kontak?.includes('@') ? selectedAdvokat?.kontak : null) || '-'}
                    </Text>
                  </View>
                  <View style={styles.detailContactRow}>
                    <Ionicons name="mail" size={iconSizes.xs} color={colors.primary} />
                    <Text style={styles.detailContactText}>
                      Email: {selectedAdvokat?.email || (selectedAdvokat?.kontak?.includes('@') ? selectedAdvokat?.kontak : null) || '-'}
                    </Text>
                  </View>
                  <View style={styles.detailContactRow}>
                    <Ionicons name="time" size={iconSizes.xs} color={colors.primary} />
                    <Text style={styles.detailContactText}>Pengalaman: {selectedAdvokat?.pengalaman || '-'}</Text>
                  </View>
                </>
              ) : (
                <>
                  <View style={[styles.detailContactRow, { marginTop: spacing.md }]}>
                    <Ionicons name="ribbon" size={iconSizes.xs} color={colors.goldDark} />
                    <Text style={styles.detailContactText}>
                      Pengalaman: {selectedAdvokat?.pengalaman || 'Pengacara Senior PKBH'}
                    </Text>
                  </View>
                  <View style={styles.infoAlurBox}>
                    <Ionicons name="information-circle" size={iconSizes.sm} color={colors.primary} style={{ marginTop: 2 }} />
                    <Text style={styles.infoAlurText}>
                      Pendampingan advokat resmi PKBH UINSSC dikoordinasikan secara terpusat melalui permohonan perkara resmi. Silakan ajukan permohonan melalui menu "Ajukan".
                    </Text>
                  </View>
                </>
              )}
            </ScrollView>

            <View style={styles.detailFooter}>
              {isAdmin ? (
                <>
                  <Button
                    title="Edit"
                    variant="outline"
                    size="md"
                    leftIcon={<Ionicons name="create-outline" size={iconSizes.xs} color={colors.primary} />}
                    onPress={() => {
                      if (selectedAdvokat) handleBukaEdit(selectedAdvokat);
                    }}
                    style={{ flex: 1 }}
                  />
                  <Button
                    title="Hapus"
                    variant="danger"
                    size="md"
                    leftIcon={<Ionicons name="trash-outline" size={iconSizes.xs} color={colors.white} />}
                    onPress={() => {
                      if (selectedAdvokat) handleHapusAdvokat(selectedAdvokat);
                    }}
                    style={{ flex: 1 }}
                  />
                  <Button
                    title="WhatsApp"
                    variant="primary"
                    size="md"
                    leftIcon={<Ionicons name="logo-whatsapp" size={iconSizes.xs} color={colors.white} />}
                    onPress={() => {
                      setModalDetailVisible(false);
                      if (selectedAdvokat) handleHubungi(selectedAdvokat);
                    }}
                    style={{ flex: 1.2 }}
                  />
                </>
              ) : (
                <Button
                  title="Tutup Profil"
                  variant="secondary"
                  size="md"
                  onPress={() => setModalDetailVisible(false)}
                  style={{ flex: 1 }}
                />
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* ======================================================== */}
      {/* MODAL FORM TAMBAH / EDIT ADVOKAT (KHUSUS ADMIN)          */}
      {/* ======================================================== */}
      <Modal
        visible={modalFormVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalFormVisible(false)}
      >
        <View style={styles.formOverlay}>
          <View style={styles.formModalCard}>
            <View style={styles.formHeader}>
              <View style={styles.formHeaderTitleRow}>
                <Ionicons name="people" size={iconSizes.sm} color={colors.primary} />
                <Text style={styles.formTitle}>
                  {editingId ? 'Edit Profil Advokat' : 'Tambah Advokat Baru'}
                </Text>
              </View>
              <TouchableOpacity onPress={() => setModalFormVisible(false)}>
                <Ionicons name="close" size={iconSizes.sm} color={colors.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.formScroll} showsVerticalScrollIndicator={false}>
              {/* Pengelolaan Foto Advokat */}
              <View style={styles.fotoSection}>
                <Text style={styles.fotoSectionLabel}>Foto Profil Advokat</Text>
                <View style={styles.fotoPickerRow}>
                  {resolveImageUrl(fotoFile?.uri || (!hapusFoto && fotoCurrent)) ? (
                    <Image
                      source={{ uri: resolveImageUrl(fotoFile?.uri || (!hapusFoto && fotoCurrent)) }}
                      style={styles.fotoPickerPreview}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.fotoPickerPlaceholder}>
                      <Ionicons name="person-outline" size={36} color={colors.muted} />
                    </View>
                  )}

                  <View style={styles.fotoPickerActionsCol}>
                    <TouchableOpacity
                      style={styles.btnPilihFoto}
                      onPress={handlePilihFoto}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="camera-outline" size={iconSizes.xs} color={colors.white} />
                      <Text style={styles.btnPilihFotoText}>
                        {fotoFile?.uri || (!hapusFoto && fotoCurrent) ? 'Ganti Foto' : 'Pilih Foto'}
                      </Text>
                    </TouchableOpacity>

                    {(fotoFile?.uri || (!hapusFoto && fotoCurrent)) && (
                      <TouchableOpacity
                        style={styles.btnHapusFoto}
                        onPress={handleHapusFoto}
                        activeOpacity={0.8}
                      >
                        <Ionicons name="trash-outline" size={iconSizes.xs} color={colors.danger} />
                        <Text style={styles.btnHapusFotoText}>Hapus Foto</Text>
                      </TouchableOpacity>
                    )}

                    <Text style={styles.fotoHelperText}>
                      Format JPG / PNG, disarankan rasio 1:1 (maks. 2MB).
                    </Text>
                  </View>
                </View>
              </View>

              <Input
                label="Nama Lengkap & Gelar *"
                placeholder="Contoh: Ahmad Dzuizzin, S.H., M.H."
                value={formNama}
                onChangeText={setFormNama}
              />

              <Input
                label="Spesialisasi / Bidang Keahlian *"
                placeholder="Contoh: Hukum Pidana & HAM"
                value={formSpesialisasi}
                onChangeText={setFormSpesialisasi}
              />

              <Input
                label="Pengalaman Praktik"
                placeholder="Contoh: 10 Tahun Praktik"
                value={formPengalaman}
                onChangeText={setFormPengalaman}
              />

              <Input
                label="Nomor Telepon / WhatsApp"
                placeholder="Contoh: 081234567890 atau +6281234567890"
                value={formTelepon}
                onChangeText={setFormTelepon}
                keyboardType="phone-pad"
                helperText="Otomatis terisi saat advokat ditugaskan ke kasus pelapor."
              />

              <Input
                label="Email Kantor"
                placeholder="Contoh: advokat@uinssc.ac.id"
                value={formEmail}
                onChangeText={setFormEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />

              <Input
                label="Biografi & Uraian Singkat"
                placeholder="Tuliskan latar belakang pendidikan, keahlian khusus, dan integritas advokat..."
                value={formBio}
                onChangeText={setFormBio}
                multiline
                numberOfLines={3}
              />
            </ScrollView>

            <View style={styles.formFooter}>
              <Button
                title="Batal"
                variant="secondary"
                size="md"
                onPress={() => setModalFormVisible(false)}
                style={{ flex: 1 }}
              />
              <Button
                title={editingId ? 'Simpan Perubahan' : 'Tambahkan Advokat'}
                variant="primary"
                size="md"
                loading={saving}
                onPress={handleSimpanForm}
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
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.base,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  headerTitleContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: typography.size.xl,
    fontWeight: typography.weight.bold,
    color: colors.white,
    letterSpacing: 0.3,
  },
  headerSubtitle: {
    fontSize: typography.size.xs,
    color: '#BAE6FD',
    marginTop: 2,
    fontWeight: typography.weight.medium,
  },
  tambahHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    gap: 4,
  },
  tambahHeaderBtnText: {
    color: colors.white,
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 10 : 6,
    gap: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  searchInput: {
    flex: 1,
    fontSize: typography.size.sm,
    color: colors.text,
    paddingVertical: 2,
  },
  listContainer: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.base,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  advokatCard: {
    backgroundColor: colors.white,
    padding: spacing.base,
    borderRadius: 16,
    borderColor: '#E2E8F0',
    borderWidth: 1,
    shadowColor: '#002082',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  avatarImage: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.surfaceAlt,
  },
  headerInfoCol: {
    flex: 1,
  },
  statusPillRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderRadius: radius.full,
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  kasusCountText: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    fontWeight: typography.weight.semibold,
  },
  advokatNama: {
    fontSize: 15.5,
    fontWeight: typography.weight.bold,
    color: '#0D1B2A',
  },
  advokatSpesialisasi: {
    fontSize: 12.5,
    color: '#4B5563',
    fontWeight: typography.weight.medium,
    marginTop: 2,
  },
  advokatBio: {
    fontSize: 12,
    color: '#4B5563',
    lineHeight: 18,
    marginTop: spacing.xs,
  },
  cardMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
    gap: 4,
  },
  metaItemOfficial: {
    backgroundColor: '#EFF6FF',
  },
  metaItemWa: {
    backgroundColor: '#DCFCE7',
  },
  metaItemWarning: {
    backgroundColor: '#FEF3C7',
  },
  metaText: {
    fontSize: 11,
    color: '#334155',
    fontWeight: typography.weight.semibold,
  },
  cardFooterActions: {
    marginTop: spacing.sm,
  },
  lihatProfilBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.primary,
    paddingVertical: 10,
    paddingHorizontal: spacing.base,
    borderRadius: 12,
    marginTop: 2,
  },
  lihatProfilBtnText: {
    fontSize: 12.5,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  adminActionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  editBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    gap: 4,
  },
  editBtnText: {
    fontSize: typography.size.xs,
    color: colors.primary,
    fontWeight: typography.weight.semibold,
  },
  deleteBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.dangerLight,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    gap: 4,
  },
  deleteBtnText: {
    fontSize: typography.size.xs,
    color: colors.danger,
    fontWeight: typography.weight.semibold,
  },
  hubungiAdminBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#25D366',
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    gap: 4,
  },
  hubungiAdminBtnText: {
    fontSize: typography.size.xs,
    color: colors.white,
    fontWeight: typography.weight.bold,
  },
  hubungiFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    gap: spacing.xs,
  },
  hubungiFullBtnText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.white,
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
  detailOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    padding: spacing.base,
  },
  detailCard: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    maxHeight: '85%',
    overflow: 'hidden',
  },
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  detailHeaderTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  detailCloseBtn: {
    padding: 2,
  },
  detailScroll: {
    padding: spacing.base,
  },
  detailProfileTop: {
    alignItems: 'center',
  },
  detailAvatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.surfaceAlt,
    marginBottom: spacing.xs,
  },
  detailNama: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.text,
    textAlign: 'center',
  },
  detailSpesialisasi: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
    marginTop: 2,
    textAlign: 'center',
  },
  detailStatusPill: {
    backgroundColor: colors.badgeSuccessBg,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    marginTop: spacing.xs,
  },
  detailStatusText: {
    fontSize: typography.size.xxs,
    color: colors.badgeSuccessText,
    fontWeight: typography.weight.semibold,
  },
  detailDivider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginVertical: spacing.md,
  },
  detailSectionLabel: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.text,
    marginBottom: 4,
  },
  detailBioText: {
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  detailContactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: 4,
  },
  detailContactText: {
    fontSize: typography.size.xs,
    color: colors.text,
  },
  detailFooter: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  formOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  formModalCard: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '90%',
    padding: spacing.base,
  },
  formHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  formHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  formTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  formScroll: {
    marginTop: spacing.sm,
  },
  formFooter: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  avatarPlaceholder: {
    backgroundColor: colors.primaryLight + '25',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lihatProfilRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    paddingHorizontal: spacing.sm,
    backgroundColor: '#F1F5F9',
    borderRadius: radius.md,
  },
  lihatProfilText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.medium,
    color: colors.primary,
  },
  infoAlurBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  infoAlurText: {
    flex: 1,
    fontSize: typography.size.xs,
    color: colors.primaryDark,
    lineHeight: 18,
  },
  fotoSection: {
    marginBottom: spacing.base,
    padding: spacing.md,
    backgroundColor: '#F8FAFC',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  fotoSectionLabel: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  fotoPickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  fotoPickerPreview: {
    width: 80,
    height: 80,
    borderRadius: radius.md,
    backgroundColor: colors.borderLight,
  },
  fotoPickerPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: radius.md,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
  },
  fotoPickerActionsCol: {
    flex: 1,
    gap: 6,
  },
  btnPilihFoto: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    gap: 6,
  },
  btnPilihFotoText: {
    color: colors.white,
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
  },
  btnHapusFoto: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEE2E2',
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    gap: 6,
  },
  btnHapusFotoText: {
    color: colors.danger,
    fontSize: typography.size.xs,
    fontWeight: typography.weight.medium,
  },
  fotoHelperText: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    marginTop: 2,
  },
});

