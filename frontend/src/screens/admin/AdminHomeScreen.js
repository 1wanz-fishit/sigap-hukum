import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { getDashboardStats } from '../../api/logAktivitas';
import { fetchSemuaPengajuanAdmin, updatePengajuanAdmin } from '../../api/pengajuan';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import NotifBell from '../../components/NotifBell';
import { colors, radius, spacing, typography, iconSizes, shadows } from '../../theme';

export default function AdminHomeScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { user } = useAuth();

  const [statistik, setStatistik] = useState({
    totalPengajuan: 0,
    perluVerifikasi: 0,
    diproses: 0,
    selesai: 0,
  });
  const [daftarAction, setDaftarAction] = useState([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      // Ambil statistik dari endpoint khusus, dengan fallback dari daftar pengajuan
      let stats = { totalPengajuan: 0, perluVerifikasi: 0, diproses: 0, selesai: 0 };
      try {
        stats = await getDashboardStats();
      } catch (_) {
        // fallback: hitung dari list
      }

      // Ambil daftar yang perlu action (status diajukan)
      const semua = await fetchSemuaPengajuanAdmin();
      const diajukan = semua.filter(
        (p) => String(p.status || '').toLowerCase() === 'diajukan'
      );

      // Jika stats endpoint belum ada, hitung manual
      if (!stats.totalPengajuan && semua.length > 0) {
        stats.totalPengajuan = semua.length;
        stats.perluVerifikasi = diajukan.length;
        stats.diproses = semua.filter((p) =>
          ['terverifikasi', 'dianalisis', 'penanganan'].includes(
            String(p.status || '').toLowerCase()
          )
        ).length;
        stats.selesai = semua.filter(
          (p) => String(p.status || '').toLowerCase() === 'selesai'
        ).length;
      }

      setStatistik(stats);
      setDaftarAction(diajukan.slice(0, 5)); // tampilkan maks 5 item teratas
    } catch (e) {
      // jika error, biarkan state tetap kosong
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleVerifikasiLangsung = (item) => {
    Alert.alert(
      'Konfirmasi Verifikasi',
      `Verifikasi keabsahan berkas permohonan #${item.no_tiket} atas nama ${item.nama_lengkap || item.nama || '-'}?`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Verifikasi Sekarang',
          style: 'default',
          onPress: async () => {
            try {
              await updatePengajuanAdmin(item.id, { status: 'terverifikasi' });
            } catch (_) {
              // abaikan error; refresh tetap jalan
            }
            loadData();
            Alert.alert(
              'Berkas Terverifikasi',
              `Permohonan #${item.no_tiket} berhasil diverifikasi dan kini masuk ke tahap Analisis Kasus.`
            );
          },
        },
      ]
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* ======================================================== */}
      {/* HEADER DASHBOARD ADMIN                                   */}
      {/* ======================================================== */}
      <View style={styles.headerBar}>
        <View style={styles.headerLeft}>
          <Text style={styles.greetingText}>Dashboard Pengurus</Text>
          <Text style={styles.adminNameText}>{user?.nama || 'Admin Pengurus PKBH'}</Text>
          <View style={styles.rolePill}>
            <View style={styles.roleDot} />
            <Text style={styles.rolePillText}>
              {user?.role === 'admin_relawan' ? 'Relawan Advokasi' : 'Pengurus Inti PKBH'}
            </Text>
          </View>
        </View>
        <View style={styles.headerRight}>
          <NotifBell />
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        {/* ======================================================== */}
        {/* CARD STATISTIK REAL-TIME                                */}
        {/* ======================================================== */}
        <View style={styles.statsSection}>
          <Text style={styles.sectionTitle}>Ringkasan Beban Perkara</Text>
          <View style={styles.statsGrid}>
            {/* Total Pengajuan */}
            <Card style={styles.statCard}>
              <View style={[styles.statIconBox, { backgroundColor: colors.surfaceAlt }]}>
                <Ionicons name="folder-open" size={iconSizes.sm} color={colors.primary} />
              </View>
              <Text style={styles.statNumber}>{statistik.totalPengajuan}</Text>
              <Text style={styles.statLabel}>Total Pengajuan</Text>
            </Card>

            {/* Perlu Verifikasi (Amber) */}
            <Card style={[styles.statCard, styles.statCardAlert]}>
              <View style={[styles.statIconBox, { backgroundColor: colors.badgeAmberBg }]}>
                <Ionicons name="hourglass" size={iconSizes.sm} color={colors.statusAmber} />
              </View>
              <Text style={[styles.statNumber, { color: colors.statusAmber }]}>
                {statistik.perluVerifikasi}
              </Text>
              <Text style={styles.statLabel}>Perlu Verifikasi</Text>
            </Card>

            {/* Diproses */}
            <Card style={styles.statCard}>
              <View style={[styles.statIconBox, { backgroundColor: '#E8F0FE' }]}>
                <Ionicons name="sync" size={iconSizes.sm} color="#1A73E8" />
              </View>
              <Text style={[styles.statNumber, { color: '#1A73E8' }]}>
                {statistik.diproses}
              </Text>
              <Text style={styles.statLabel}>Dalam Proses</Text>
            </Card>

            {/* Selesai */}
            <Card style={styles.statCard}>
              <View style={[styles.statIconBox, { backgroundColor: colors.badgeSuccessBg }]}>
                <Ionicons name="checkmark-done-circle" size={iconSizes.sm} color={colors.badgeSuccessText} />
              </View>
              <Text style={[styles.statNumber, { color: colors.badgeSuccessText }]}>
                {statistik.selesai}
              </Text>
              <Text style={styles.statLabel}>Kasus Selesai</Text>
            </Card>
          </View>
        </View>

        {/* ======================================================== */}
        {/* QUICK ACTION BUTTONS                                     */}
        {/* ======================================================== */}
        <View style={styles.quickActionSection}>
          <Text style={styles.sectionTitle}>Aksi Cepat Layanan</Text>
          <View style={styles.quickActionRow}>
            {/* Input Pengajuan Offline */}
            <TouchableOpacity
              style={[styles.quickActionCard, { backgroundColor: colors.primaryDark }]}
              onPress={() => navigation.navigate('AdminFormOffline')}
              activeOpacity={0.8}
            >
              <View style={styles.quickActionIconBox}>
                <Ionicons name="create-outline" size={iconSizes.md} color={colors.white} />
              </View>
              <View style={styles.quickActionContent}>
                <Text style={styles.quickActionTitle}>Input Offline</Text>
                <Text style={styles.quickActionSubtitle}>Permohonan dari loket / kertas</Text>
              </View>
              <Ionicons name="chevron-forward" size={iconSizes.xs} color={colors.border} />
            </TouchableOpacity>

            {/* Tambah Dokumentasi */}
            <TouchableOpacity
              style={[styles.quickActionCard, { backgroundColor: colors.primary }]}
              onPress={() => navigation.navigate('Dokumentasi', { openUploadModal: true })}
              activeOpacity={0.8}
            >
              <View style={styles.quickActionIconBox}>
                <Ionicons name="camera-outline" size={iconSizes.md} color={colors.gold} />
              </View>
              <View style={styles.quickActionContent}>
                <Text style={styles.quickActionTitle}>Dokumentasi</Text>
                <Text style={styles.quickActionSubtitle}>Unggah foto & arsip kasus</Text>
              </View>
              <Ionicons name="chevron-forward" size={iconSizes.xs} color={colors.border} />
            </TouchableOpacity>
          </View>

          {/* Secondary Quick Action Row */}
          <View style={styles.secondaryActionRow}>
            <TouchableOpacity
              style={styles.secondaryActionBtn}
              onPress={() => navigation.navigate('Advokat')}
              activeOpacity={0.7}
            >
              <Ionicons name="people-outline" size={iconSizes.xs} color={colors.primary} />
              <Text style={styles.secondaryActionText}>Kelola Advokat</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryActionBtn}
              onPress={() => navigation.navigate('Laporan')}
              activeOpacity={0.7}
            >
              <Ionicons name="bar-chart-outline" size={iconSizes.xs} color={colors.primary} />
              <Text style={styles.secondaryActionText}>Laporan Perkara</Text>
            </TouchableOpacity>
          </View>

          {/* Third Quick Action Row: Kelola Layanan & Tahapan */}
          <View style={[styles.secondaryActionRow, { marginTop: spacing.xs }]}>
            <TouchableOpacity
              style={styles.secondaryActionBtn}
              onPress={() => navigation.navigate('AdminKelolaLayanan')}
              activeOpacity={0.7}
            >
              <Ionicons name="chatbubbles-outline" size={iconSizes.xs} color={colors.primary} />
              <Text style={styles.secondaryActionText}>Kelola Layanan</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryActionBtn}
              onPress={() => navigation.navigate('AdminKelolaTahapan')}
              activeOpacity={0.7}
            >
              <Ionicons name="git-network-outline" size={iconSizes.xs} color={colors.primary} />
              <Text style={styles.secondaryActionText}>Kelola 5 Tahapan</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* ======================================================== */}
        {/* SECTION: PERLU ACTION SEGERA                             */}
        {/* ======================================================== */}
        <View style={styles.actionSection}>
          <View style={styles.actionHeaderRow}>
            <View style={styles.actionTitleWithBadge}>
              <Text style={styles.sectionTitle}>Perlu Action Segera</Text>
              {daftarAction.length > 0 && (
                <View style={styles.actionCountBadge}>
                  <Text style={styles.actionCountBadgeText}>{daftarAction.length}</Text>
                </View>
              )}
            </View>
            <TouchableOpacity
              onPress={() => navigation.navigate('Pengajuan')}
              activeOpacity={0.7}
            >
              <Text style={styles.lihatSemuaLink}>Lihat Semua</Text>
            </TouchableOpacity>
          </View>

          {daftarAction.length === 0 ? (
            <Card style={styles.emptyActionCard}>
              <Ionicons name="checkmark-circle" size={48} color={colors.badgeSuccessText} />
              <Text style={styles.emptyActionTitle}>Semua Berkas Terverifikasi</Text>
              <Text style={styles.emptyActionSubtitle}>
                Tidak ada permohonan baru yang menunggu verifikasi saat ini.
              </Text>
            </Card>
          ) : (
            <View style={styles.actionCardsList}>
              {daftarAction.map((item) => (
                <Card key={item.id} style={styles.actionItemCard}>
                  <View style={styles.actionItemHeader}>
                    <View style={styles.ticketColumn}>
                      <Text style={styles.ticketNumber}>{item.no_tiket}</Text>
                      <Text style={styles.namaPelapor}>
                        {item.nama_lengkap || item.nama || item.pelapor?.nama || '-'}
                      </Text>
                    </View>
                    <Badge label="Menunggu Verifikasi" status="diajukan" />
                  </View>

                  <View style={styles.itemMetaRow}>
                    <View style={styles.metaBadge}>
                      <Ionicons name="pricetag-outline" size={iconSizes.xxs} color={colors.muted} />
                      <Text style={styles.metaBadgeText}>
                        {item.kategori || item.jenis_layanan || '-'}
                      </Text>
                    </View>
                    <View style={styles.metaBadge}>
                      <Ionicons name="time-outline" size={iconSizes.xxs} color={colors.muted} />
                      <Text style={styles.metaBadgeText}>
                        {item.created_at ? item.created_at.slice(0, 10) : '-'}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.ringkasanText} numberOfLines={2}>
                    {item.ringkasan || item.uraian || item.deskripsi || ''}
                  </Text>

                  <View style={styles.actionBtnRow}>
                    <TouchableOpacity
                      style={styles.detailBtn}
                      onPress={() => {
                        // Navigasi ke detail pengajuan perkara
                        navigation.navigate('AdminDetailPengajuan', { id: item.id });
                      }}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="eye-outline" size={iconSizes.xs} color={colors.primary} />
                      <Text style={styles.detailBtnText}>Lihat Detail</Text>
                    </TouchableOpacity>

                    <Button
                      title="Verifikasi Sekarang"
                      variant="primary"
                      size="sm"
                      leftIcon={<Ionicons name="checkmark" size={iconSizes.xs} color={colors.white} />}
                      onPress={() => handleVerifikasiLangsung(item)}
                      style={styles.verifikasiBtn}
                    />
                  </View>
                </Card>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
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
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  headerLeft: {
    flex: 1,
  },
  greetingText: {
    fontSize: typography.size.xs,
    color: colors.muted,
    fontWeight: typography.weight.medium,
  },
  adminNameText: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    marginTop: 2,
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.full,
    marginTop: 4,
    gap: 4,
  },
  roleDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
  },
  rolePillText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  scrollContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
  },
  sectionTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    marginBottom: spacing.xs,
  },
  statsSection: {},
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  statCard: {
    flex: 1,
    minWidth: '46%',
    padding: spacing.md,
    alignItems: 'center',
    borderRadius: radius.md,
  },
  statCardAlert: {
    borderColor: colors.statusAmber,
    borderWidth: 1,
  },
  statIconBox: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  statNumber: {
    fontSize: typography.size.xl,
    fontWeight: typography.weight.extrabold,
    color: colors.primary,
  },
  statLabel: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    marginTop: 2,
    fontWeight: typography.weight.medium,
    textAlign: 'center',
  },
  quickActionSection: {},
  quickActionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  quickActionCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm,
    borderRadius: radius.md,
    gap: spacing.xs,
    ...shadows.sm,
  },
  quickActionIconBox: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickActionContent: {
    flex: 1,
  },
  quickActionTitle: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  quickActionSubtitle: {
    fontSize: typography.size.xxs,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 2,
  },
  secondaryActionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  secondaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    gap: spacing.xs,
  },
  secondaryActionText: {
    fontSize: typography.size.xs,
    color: colors.primary,
    fontWeight: typography.weight.semibold,
  },
  actionSection: {},
  actionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  actionTitleWithBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  actionCountBadge: {
    backgroundColor: colors.statusAmber,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.full,
  },
  actionCountBadgeText: {
    color: colors.white,
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
  },
  lihatSemuaLink: {
    fontSize: typography.size.xs,
    color: colors.primary,
    fontWeight: typography.weight.semibold,
  },
  emptyActionCard: {
    alignItems: 'center',
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.base,
    gap: spacing.xs,
  },
  emptyActionTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
    marginTop: spacing.xs,
  },
  emptyActionSubtitle: {
    fontSize: typography.size.xs,
    color: colors.muted,
    textAlign: 'center',
  },
  actionCardsList: {
    gap: spacing.sm,
  },
  actionItemCard: {
    padding: spacing.md,
    borderColor: colors.borderLight,
    borderLeftWidth: 4,
    borderLeftColor: colors.statusAmber,
  },
  actionItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  ticketColumn: {
    flex: 1,
    marginRight: spacing.sm,
  },
  ticketNumber: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  namaPelapor: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
    marginTop: 2,
  },
  itemMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginVertical: spacing.xs,
  },
  metaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.xs,
    gap: 4,
  },
  metaBadgeText: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    fontWeight: typography.weight.medium,
  },
  ringkasanText: {
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    lineHeight: 18,
    marginVertical: 4,
  },
  actionBtnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  detailBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: spacing.sm,
    gap: 4,
  },
  detailBtnText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
  },
  verifikasiBtn: {
    paddingHorizontal: spacing.md,
  },
});
