import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Alert,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { ubahPasswordUser } from '../../api/auth';
import { tambahLogAktivitas } from '../../data/mockData';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Badge from '../../components/Badge';
import Input from '../../components/Input';
import FeedbackModal from '../../components/FeedbackModal';
import { colors, radius, spacing, typography, iconSizes, shadows } from '../../theme';

const ROLE_LABELS = {
  pelapor: 'Pelapor',
  admin_pengurus: 'Admin Pengurus',
  admin_relawan: 'Admin Relawan',
  super_admin: 'Super Admin',
};

export default function AkunScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { user, logout, updateUserProfile } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  // Deteksi jenis akun: Civitas Akademika (Mahasiswa/Dosen/NIM/NIP) vs Masyarakat Umum
  const isAkunKampus = Boolean(
    user?.akun_kampus ||
    user?.nim_nip ||
    user?.tipe_pelapor === 'Mahasiswa' ||
    user?.tipe_pelapor === 'Dosen / Tendik' ||
    user?.tipe_pelapor === 'Dosen'
  );

  const roleLabel = ROLE_LABELS[user?.role] || user?.role || 'Pengguna';

  // State Modal Ubah Password Lokal (Masyarakat Umum)
  const [modalPasswordVisible, setModalPasswordVisible] = useState(false);
  const [passwordLama, setPasswordLama] = useState('');
  const [passwordBaru, setPasswordBaru] = useState('');
  const [konfirmasiPassword, setKonfirmasiPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);

  // State Modal Edit Profil (Masyarakat Umum)
  const [modalEditProfilVisible, setModalEditProfilVisible] = useState(false);
  const [editNama, setEditNama] = useState(user?.nama || '');
  const [editTelepon, setEditTelepon] = useState(user?.telepon || user?.no_telepon || '');
  const [editAlamat, setEditAlamat] = useState(user?.alamat || '');
  const [savingProfil, setSavingProfil] = useState(false);

  // Simpan Password Lokal
  const handleSimpanPasswordLokal = async () => {
    if (!passwordLama) {
      Alert.alert('Perhatian', 'Kata sandi saat ini wajib diisi.');
      return;
    }
    if (!passwordBaru || passwordBaru.length < 8) {
      Alert.alert('Perhatian', 'Kata sandi baru minimal 8 karakter.');
      return;
    }
    if (passwordBaru !== konfirmasiPassword) {
      Alert.alert('Perhatian', 'Konfirmasi kata sandi tidak cocok.');
      return;
    }

    try {
      setSavingPassword(true);
      await ubahPasswordUser({
        password_lama: passwordLama,
        password: passwordBaru,
        password_confirmation: konfirmasiPassword,
      });

      tambahLogAktivitas(
        'Ubah Password Akun',
        `Pengguna ${user?.nama} memperbarui kata sandi akun lokal.`,
        user?.nama || 'Pengguna',
        roleLabel
      );

      Alert.alert('Sukses', 'Kata sandi Anda telah berhasil diperbarui.');
      setModalPasswordVisible(false);
      setPasswordLama('');
      setPasswordBaru('');
      setKonfirmasiPassword('');
    } catch (err) {
      let msg = err.friendlyMessage || err.message || 'Gagal mengubah kata sandi.';
      if (err.response?.data) {
        const resData = err.response.data;
        if (resData.errors) {
          const firstErrKey = Object.keys(resData.errors)[0];
          if (firstErrKey && resData.errors[firstErrKey]?.[0]) {
            msg = resData.errors[firstErrKey][0];
          }
        } else if (resData.message) {
          msg = resData.message;
        }
      }
      Alert.alert('Gagal', msg);
    } finally {
      setSavingPassword(false);
    }
  };

  // Simpan Edit Profil
  const handleSimpanProfil = () => {
    if (!editNama.trim()) {
      Alert.alert('Perhatian', 'Nama lengkap wajib diisi.');
      return;
    }

    const cleanPhone = editTelepon.trim().replace(/[\s\-]/g, '');
    if (cleanPhone && !/^(08\d{7,15}|\+62\d{8,15})$/.test(cleanPhone)) {
      Alert.alert(
        'Format Telepon Tidak Valid',
        'Nomor telepon harus berformat Indonesia (diawali 08 atau +62, minimal 9 digit angka).'
      );
      return;
    }

    setSavingProfil(true);
    try {
      updateUserProfile({
        nama: editNama.trim(),
        telepon: editTelepon.trim(),
        no_telepon: editTelepon.trim(),
        alamat: editAlamat.trim(),
      });

      tambahLogAktivitas(
        'Perbarui Profil',
        `Pengguna ${user?.nama} memperbarui rincian kontak dan profil akun.`,
        editNama.trim(),
        roleLabel
      );

      Alert.alert('Sukses', 'Data profil Anda berhasil diperbarui.');
      setModalEditProfilVisible(false);
    } catch (err) {
      Alert.alert('Kesalahan', 'Gagal memperbarui profil.');
    } finally {
      setSavingProfil(false);
    }
  };

  const handleConfirmLogout = () => {
    setShowLogoutModal(true);
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <Text style={styles.headerTitle}>Akun & Pengaturan</Text>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ======================================================== */}
        {/* CARD PROFIL PENGGUNA                                     */}
        {/* ======================================================== */}
        <Card style={styles.profileCard}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarInitial}>
              {user?.nama ? user.nama.charAt(0).toUpperCase() : 'U'}
            </Text>
          </View>
          <Text style={styles.userName}>{user?.nama || 'Pengguna'}</Text>
          <Text style={styles.userEmail}>{user?.email || '-'}</Text>

          {/* Badge Peran & Jenis Akun */}
          <View style={styles.badgeRow}>
            <Badge label={roleLabel} status="approved" />
            {isAkunKampus ? (
              <View style={styles.campusBadge}>
                <Ionicons name="school" size={iconSizes.xxs} color={colors.primary} />
                <Text style={styles.campusBadgeText}>Civitas Akademika (Portal Kampus)</Text>
              </View>
            ) : (
              <View style={styles.umumBadge}>
                <Ionicons name="person" size={iconSizes.xxs} color={colors.goldDark} />
                <Text style={styles.umumBadgeText}>Masyarakat Umum</Text>
              </View>
            )}
          </View>

          {/* Tombol Cepat Edit Profil untuk Masyarakat Umum */}
          {!isAkunKampus && (
            <TouchableOpacity
              style={styles.editProfilQuickBtn}
              onPress={() => {
                setEditNama(user?.nama || '');
                setEditTelepon(user?.telepon || user?.no_telepon || '');
                setEditAlamat(user?.alamat || '');
                setModalEditProfilVisible(true);
              }}
              activeOpacity={0.7}
            >
              <Ionicons name="create-outline" size={iconSizes.xs} color={colors.primary} />
              <Text style={styles.editProfilQuickBtnText}>Edit Profil</Text>
            </TouchableOpacity>
          )}
        </Card>

        {/* ======================================================== */}
        {/* INFORMASI KEAMANAN & PENGATURAN PASSWORD                 */}
        {/* ======================================================== */}
        <Card>
          <Text style={styles.sectionTitle}>Keamanan & Akses Akun</Text>

          {isAkunKampus ? (
            /* Kunci Form Password untuk Civitas Mahasiswa/Dosen */
            <View style={styles.campusNoticeBox}>
              <View style={styles.campusNoticeHeader}>
                <Ionicons name="lock-closed" size={iconSizes.sm} color={colors.primary} />
                <Text style={styles.campusNoticeTitle}>Autentikasi Terintegrasi SSO</Text>
              </View>
              <Text style={styles.campusNoticeText}>
                Password akun kampus diubah melalui portal kampus (SSO / SIAKAD UINSSC). Akun Anda
                tersinkronisasi secara otomatis dengan sistem data akademik kampus.
              </Text>
              <View style={styles.lockedActionRow}>
                <Ionicons name="shield-checkmark" size={iconSizes.xs} color={colors.badgeSuccessText} />
                <Text style={styles.lockedActionText}>Keamanan akun dikelola oleh Pusat IT Kampus</Text>
              </View>
            </View>
          ) : (
            /* Form / Tombol Ubah Password Fungsional untuk Masyarakat */
            <View style={styles.umumSecurityBox}>
              <Text style={styles.umumSecuritySubtitle}>
                Kelola kata sandi akun Sigap Hukum Anda secara berkala untuk menjaga keamanan data.
              </Text>
              <TouchableOpacity
                style={styles.changePasswordBtn}
                onPress={() => setModalPasswordVisible(true)}
                activeOpacity={0.8}
              >
                <View style={styles.changePasswordLeft}>
                  <View style={styles.keyIconWrapper}>
                    <Ionicons name="key-outline" size={iconSizes.sm} color={colors.primary} />
                  </View>
                  <View>
                    <Text style={styles.changePasswordTitle}>Ubah Kata Sandi</Text>
                    <Text style={styles.changePasswordDesc}>Perbarui kata sandi akun Anda</Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={iconSizes.sm} color={colors.muted} />
              </TouchableOpacity>
            </View>
          )}
        </Card>

        {/* ======================================================== */}
        {/* KHUSUS PENGELOLA (ADMIN RELAWAN & PENGURUS): KELOLA KONTEN */}
        {/* ======================================================== */}
        {(user?.role === 'admin_relawan' || user?.role === 'admin_pengurus' || user?.role === 'super_admin') && (
          <Card>
            <Text style={styles.sectionTitle}>Kelola Konten & Layanan</Text>

            {/* Kelola Fitur Layanan Kami */}
            <TouchableOpacity
              style={styles.menuItemRow}
              onPress={() => navigation.navigate('AdminKelolaLayanan')}
              activeOpacity={0.7}
            >
              <View style={styles.menuItemLeft}>
                <View style={styles.menuIconWrapper}>
                  <Ionicons name="chatbubbles-outline" size={iconSizes.sm} color={colors.primary} />
                </View>
                <View style={styles.menuItemContent}>
                  <Text style={styles.menuItemTitle}>Kelola Deskripsi Layanan</Text>
                  <Text style={styles.menuItemSubtitle}>Atur fitur layanan & konsultasi hukum</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={iconSizes.sm} color={colors.muted} />
            </TouchableOpacity>

            {/* Kelola 5 Tahap Alur Perkara */}
            <TouchableOpacity
              style={styles.menuItemRow}
              onPress={() => navigation.navigate('AdminKelolaTahapan')}
              activeOpacity={0.7}
            >
              <View style={styles.menuItemLeft}>
                <View style={styles.menuIconWrapper}>
                  <Ionicons name="git-network-outline" size={iconSizes.sm} color={colors.primary} />
                </View>
                <View style={styles.menuItemContent}>
                  <Text style={styles.menuItemTitle}>Kelola 5 Tahap Perkembangan</Text>
                  <Text style={styles.menuItemSubtitle}>Ubah deskripsi tahapan alur perkara</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={iconSizes.sm} color={colors.muted} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItemRow}
              onPress={() => navigation.navigate('AdminKelolaProfil')}
              activeOpacity={0.7}
            >
              <View style={styles.menuItemLeft}>
                <View style={styles.menuIconWrapper}>
                  <Ionicons name="newspaper-outline" size={iconSizes.sm} color={colors.primary} />
                </View>
                <View style={styles.menuItemContent}>
                  <Text style={styles.menuItemTitle}>Kelola Profil PKBH</Text>
                  <Text style={styles.menuItemSubtitle}>Ubah sambutan, visi, misi, dan kontak</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={iconSizes.sm} color={colors.muted} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItemRow}
              onPress={() => navigation.navigate('AdminKelolaStruktur')}
              activeOpacity={0.7}
            >
              <View style={styles.menuItemLeft}>
                <View style={styles.menuIconWrapper}>
                  <Ionicons name="people-outline" size={iconSizes.sm} color={colors.primary} />
                </View>
                <View style={styles.menuItemContent}>
                  <Text style={styles.menuItemTitle}>Kelola Struktur Organisasi</Text>
                  <Text style={styles.menuItemSubtitle}>Atur bagan struktur dan anggota pengurus</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={iconSizes.sm} color={colors.muted} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.menuItemRow}
              onPress={() => navigation.navigate('AdminKelolaFormulir')}
              activeOpacity={0.7}
            >
              <View style={styles.menuItemLeft}>
                <View style={styles.menuIconWrapper}>
                  <Ionicons name="list-circle-outline" size={iconSizes.sm} color={colors.primary} />
                </View>
                <View style={styles.menuItemContent}>
                  <Text style={styles.menuItemTitle}>Kelola Formulir Pengajuan</Text>
                  <Text style={styles.menuItemSubtitle}>
                    Tambah, ubah, hapus, urutkan, & atur kolom wajib
                  </Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={iconSizes.sm} color={colors.muted} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.menuItemRow, { borderBottomWidth: 0 }]}
              onPress={() => navigation.navigate('Laporan')}
              activeOpacity={0.7}
            >
              <View style={styles.menuItemLeft}>
                <View style={styles.menuIconWrapper}>
                  <Ionicons name="stats-chart-outline" size={iconSizes.sm} color={colors.primary} />
                </View>
                <View style={styles.menuItemContent}>
                  <Text style={styles.menuItemTitle}>Laporan Perkara (CSV)</Text>
                  <Text style={styles.menuItemSubtitle}>Ringkasan kinerja dan unduh data perkara</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={iconSizes.sm} color={colors.muted} />
            </TouchableOpacity>
          </Card>
        )}

        {/* ======================================================== */}
        {/* INFORMASI RINCI AKUN                                     */}
        {/* ======================================================== */}
        <Card>
          <Text style={styles.sectionTitle}>Informasi Rinci</Text>

          <View style={styles.infoRow}>
            <View style={styles.infoIconWrapper}>
              <Ionicons name="person-outline" size={iconSizes.sm} color={colors.primary} />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Nama Lengkap</Text>
              <Text style={styles.infoValue}>{user?.nama || '-'}</Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <View style={styles.infoIconWrapper}>
              <Ionicons name="mail-outline" size={iconSizes.sm} color={colors.primary} />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Email Terdaftar</Text>
              <Text style={styles.infoValue}>{user?.email || '-'}</Text>
            </View>
          </View>

          <View style={styles.infoRow}>
            <View style={styles.infoIconWrapper}>
              <Ionicons name="shield-outline" size={iconSizes.sm} color={colors.primary} />
            </View>
            <View style={styles.infoContent}>
              <Text style={styles.infoLabel}>Peran Pengguna</Text>
              <Text style={styles.infoValue}>{roleLabel}</Text>
            </View>
          </View>

          {/* NIM / NIP bila ada */}
          {user?.nim_nip ? (
            <View style={styles.infoRow}>
              <View style={styles.infoIconWrapper}>
                <Ionicons name="card-outline" size={iconSizes.sm} color={colors.primary} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>NIM / NIP</Text>
                <Text style={styles.infoValue}>{user.nim_nip}</Text>
              </View>
            </View>
          ) : null}

          {/* Kontak Telepon */}
          {Boolean(user?.telepon || user?.no_telepon) && (
            <View style={styles.infoRow}>
              <View style={styles.infoIconWrapper}>
                <Ionicons name="call-outline" size={iconSizes.sm} color={colors.primary} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Nomor Telepon</Text>
                <Text style={styles.infoValue}>{user?.telepon || user?.no_telepon}</Text>
              </View>
            </View>
          )}

          {/* Alamat */}
          {Boolean(user?.alamat) && (
            <View style={styles.infoRow}>
              <View style={styles.infoIconWrapper}>
                <Ionicons name="location-outline" size={iconSizes.sm} color={colors.primary} />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Alamat Domisili</Text>
                <Text style={styles.infoValue}>{user.alamat}</Text>
              </View>
            </View>
          )}
        </Card>

        {/* Tombol Keluar dengan Konfirmasi */}
        <Button
          title="Keluar dari Akun"
          variant="outline-danger"
          size="lg"
          icon={<Ionicons name="log-out-outline" size={iconSizes.md} color={colors.danger} />}
          loading={loggingOut}
          onPress={handleConfirmLogout}
          style={styles.logoutBtn}
        />
      </ScrollView>

      {/* ======================================================== */}
      {/* MODAL UBAH PASSWORD LOKAL (MASYARAKAT UMUM)             */}
      {/* ======================================================== */}
      <Modal
        visible={modalPasswordVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalPasswordVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Ionicons name="key" size={iconSizes.sm} color={colors.primary} />
                <Text style={styles.modalTitle}>Ubah Kata Sandi</Text>
              </View>
              <TouchableOpacity onPress={() => setModalPasswordVisible(false)}>
                <Ionicons name="close" size={iconSizes.sm} color={colors.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              <Input
                label="Kata Sandi Saat Ini *"
                placeholder="Masukkan kata sandi lama Anda"
                value={passwordLama}
                onChangeText={setPasswordLama}
                isPassword
              />

              <Input
                label="Kata Sandi Baru *"
                placeholder="Minimal 6 karakter"
                value={passwordBaru}
                onChangeText={setPasswordBaru}
                isPassword
              />

              <Input
                label="Konfirmasi Kata Sandi Baru *"
                placeholder="Ulangi kata sandi baru"
                value={konfirmasiPassword}
                onChangeText={setKonfirmasiPassword}
                isPassword
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <Button
                title="Batal"
                variant="secondary"
                size="md"
                onPress={() => setModalPasswordVisible(false)}
                style={{ flex: 1 }}
              />
              <Button
                title="Simpan Sandi"
                variant="primary"
                size="md"
                loading={savingPassword}
                onPress={handleSimpanPasswordLokal}
                style={{ flex: 1.5 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* ======================================================== */}
      {/* MODAL EDIT PROFIL FUNGSIONAL (MASYARAKAT UMUM)           */}
      {/* ======================================================== */}
      <Modal
        visible={modalEditProfilVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalEditProfilVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Ionicons name="person" size={iconSizes.sm} color={colors.primary} />
                <Text style={styles.modalTitle}>Edit Profil Pengguna</Text>
              </View>
              <TouchableOpacity onPress={() => setModalEditProfilVisible(false)}>
                <Ionicons name="close" size={iconSizes.sm} color={colors.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody} showsVerticalScrollIndicator={false}>
              <Input
                label="Nama Lengkap *"
                placeholder="Masukkan nama lengkap"
                value={editNama}
                onChangeText={setEditNama}
              />

              <Input
                label="Nomor Telepon / WhatsApp"
                placeholder="Contoh: 081234567890"
                value={editTelepon}
                onChangeText={setEditTelepon}
                keyboardType="phone-pad"
              />

              <Input
                label="Alamat Tempat Tinggal"
                placeholder="Tuliskan alamat domisili lengkap..."
                value={editAlamat}
                onChangeText={setEditAlamat}
                multiline
                numberOfLines={3}
              />
            </ScrollView>

            <View style={styles.modalFooter}>
              <Button
                title="Batal"
                variant="secondary"
                size="md"
                onPress={() => setModalEditProfilVisible(false)}
                style={{ flex: 1 }}
              />
              <Button
                title="Simpan Profil"
                variant="primary"
                size="md"
                loading={savingProfil}
                onPress={handleSimpanProfil}
                style={{ flex: 1.5 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Modal Konfirmasi Keluar (Berjalan konsisten di Web & Mobile) */}
      <FeedbackModal
        visible={showLogoutModal}
        title="Konfirmasi Keluar"
        message="Apakah Anda yakin ingin keluar dari aplikasi Sigap Hukum?"
        type="warning"
        confirmText="Keluar"
        cancelText="Batal"
        isDestructive
        onConfirm={async () => {
          setShowLogoutModal(false);
          try {
            setLoggingOut(true);
            await logout();
          } catch (e) {
            console.error('Logout error:', e);
          } finally {
            setLoggingOut(false);
          }
        }}
        onClose={() => setShowLogoutModal(false)}
      />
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
    justifyContent: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    backgroundColor: colors.background,
  },
  headerTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  scrollContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  profileCard: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.base,
  },
  avatarCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
    ...shadows.sm,
  },
  avatarInitial: {
    fontSize: typography.size.xl,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  userName: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.text,
    textAlign: 'center',
  },
  userEmail: {
    fontSize: typography.size.xs,
    color: colors.muted,
    marginTop: 2,
    textAlign: 'center',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },
  campusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    gap: 4,
  },
  campusBadgeText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
  },
  umumBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.goldLight,
    borderWidth: 1,
    borderColor: colors.goldBorder,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    gap: 4,
  },
  umumBadgeText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.goldDark,
  },
  editProfilQuickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
    marginTop: spacing.sm,
    gap: 4,
  },
  editProfilQuickBtnText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
  },
  sectionTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    marginBottom: spacing.sm,
  },
  campusNoticeBox: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    gap: spacing.xs,
  },
  campusNoticeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  campusNoticeTitle: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  campusNoticeText: {
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  lockedActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  lockedActionText: {
    fontSize: typography.size.xxs,
    color: colors.badgeSuccessText,
    fontWeight: typography.weight.semibold,
  },
  umumSecurityBox: {
    gap: spacing.xs,
  },
  umumSecuritySubtitle: {
    fontSize: typography.size.xs,
    color: colors.muted,
    marginBottom: spacing.xs,
  },
  changePasswordBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  changePasswordLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  keyIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changePasswordTitle: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  changePasswordDesc: {
    fontSize: typography.size.xxs,
    color: colors.muted,
  },
  menuItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  menuItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  menuIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuItemContent: {
    flex: 1,
  },
  menuItemTitle: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.text,
  },
  menuItemSubtitle: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    marginTop: 2,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  infoIconWrapper: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: typography.size.xxs,
    color: colors.muted,
  },
  infoValue: {
    fontSize: typography.size.xs,
    color: colors.text,
    fontWeight: typography.weight.medium,
  },
  logoutBtn: {
    marginTop: spacing.xs,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '85%',
    padding: spacing.base,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  modalTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  modalBody: {
    marginTop: spacing.sm,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
});
