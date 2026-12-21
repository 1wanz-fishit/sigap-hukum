import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { fetchPengajuanPelapor } from '../../api/pengajuan';
import { ALUR_TAHAPAN } from '../../data/pengajuanStore';
import { formatTanggal } from '../../utils/dateFormatter';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Skeleton from '../../components/Skeleton';
import EmptyState from '../../components/EmptyState';
import { colors, radius, spacing, typography, iconSizes, shadows } from '../../theme';

export default function RiwayatScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { user } = useAuth();

  const [daftar, setDaftar] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadRiwayat = useCallback(async () => {
    try {
      const data = await fetchPengajuanPelapor(user);
      setDaftar(Array.isArray(data) ? data : []);
    } catch (e) {
      setDaftar([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      loadRiwayat();
    }, [loadRiwayat])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadRiwayat();
  };

  const getStatusInfo = (status) => {
    let s = String(status || 'diajukan').toLowerCase();
    if (s === 'diverifikasi') s = 'terverifikasi';
    if (s === 'ditangani') s = 'penanganan';
    if (s === 'perlu_dilengkapi') {
      return { stepNum: 2, stepText: '(Perlu Dilengkapi)', label: 'Perlu Dilengkapi', badgeStatus: 'perlu_dilengkapi' };
    }
    if (s === 'dibatalkan') {
      return { stepNum: 0, stepText: '(Dibatalkan)', label: 'Dibatalkan', badgeStatus: 'ditolak' };
    }
    if (s === 'ditolak' || s.includes('tolak')) {
      return { stepNum: 0, stepText: '(Ditolak)', label: 'Ditolak', badgeStatus: 'ditolak' };
    }
    const found = ALUR_TAHAPAN.find((a) => a.code === s);
    if (found) {
      return {
        stepNum: found.step,
        stepText: `(Tahap 0${found.step}/05)`,
        label: found.statusBadge,
        badgeStatus: s === 'selesai' ? 'selesai' : s === 'penanganan' ? 'diproses' : 'diajukan',
      };
    }
    return { stepNum: 1, stepText: '(Tahap 01/05)', label: 'Menunggu Verifikasi', badgeStatus: 'diajukan' };
  };

  const formatLayananLabel = (jenis) => {
    const j = String(jenis || '').toLowerCase();
    if (j === 'konsultasi') return 'Konsultasi Hukum';
    if (j === 'pengaduan') return 'Pengaduan Hukum';
    if (j === 'bantuan_hukum') return 'Bantuan Hukum';
    return jenis || '-';
  };

  const getJawabanValue = (item, kunci) => {
    if (item[kunci]) return item[kunci];
    if (Array.isArray(item.jawaban)) {
      const found = item.jawaban.find((j) => j.kunci === kunci);
      if (found && found.nilai) return found.nilai;
    }
    return null;
  };

  const renderItem = ({ item }) => {
    const statusInfo = getStatusInfo(item.status);
    const kategori = getJawabanValue(item, 'kategori');
    const kronologi = getJawabanValue(item, 'kronologi');
    const isTerminated = statusInfo.stepNum === 0;
    const progressPercent = isTerminated
      ? 100
      : Math.min(Math.max((statusInfo.stepNum / 5) * 100, 15), 100);

    return (
      <TouchableOpacity
        activeOpacity={0.88}
        onPress={() => navigation.navigate('DetailPengajuanPelapor', { id: item.id })}
      >
        <Card style={styles.cardItem}>
          {/* Header Row: No Tiket & Badge Status */}
          <View style={styles.cardHeaderRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.noTiketText}>
                {item.no_tiket?.startsWith('#') ? item.no_tiket : `#${item.no_tiket || 'SH-2026-0001'}`}
              </Text>
              <Text style={styles.tanggalText}>
                {item.created_at ? formatTanggal(item.created_at) : 'Baru diajukan'}
              </Text>
            </View>

            <View style={styles.badgeColumn}>
              <View style={[
                styles.customStatusBadge,
                statusInfo.badgeStatus === 'selesai' && styles.badgeSuccess,
                statusInfo.badgeStatus === 'diproses' && styles.badgeProcess,
                statusInfo.badgeStatus === 'ditolak' && styles.badgeReject,
                statusInfo.badgeStatus === 'perlu_dilengkapi' && styles.badgeWarning,
              ]}>
                <Text style={[
                  styles.customStatusText,
                  statusInfo.badgeStatus === 'selesai' && styles.badgeSuccessText,
                  statusInfo.badgeStatus === 'diproses' && styles.badgeProcessText,
                  statusInfo.badgeStatus === 'ditolak' && styles.badgeRejectText,
                  statusInfo.badgeStatus === 'perlu_dilengkapi' && styles.badgeWarningText,
                ]}>
                  {statusInfo.label}
                </Text>
              </View>

              <Text style={styles.stepCounterText}>{statusInfo.stepText}</Text>
              
              {/* Mini Progress Bar */}
              <View style={styles.miniProgressBarTrack}>
                <View
                  style={[
                    styles.miniProgressBarFill,
                    { width: `${progressPercent}%` },
                    isTerminated && { backgroundColor: colors.danger },
                  ]}
                />
              </View>
            </View>
          </View>

          <View style={styles.divider} />

          {/* Table Grid 2 Kolom: Layanan & Kategori */}
          <View style={styles.gridTable}>
            <View style={styles.gridColLeft}>
              <Text style={styles.infoLabel}>Layanan:</Text>
              <Text style={styles.infoLabel}>Kategori Kasus:</Text>
            </View>
            <View style={styles.gridColRight}>
              <Text style={styles.infoValue} numberOfLines={1}>
                {formatLayananLabel(item.jenis_layanan || item.jenis_bantuan)}
              </Text>
              <Text style={styles.infoValue} numberOfLines={1}>
                {kategori || 'Perdata / Umum'}
              </Text>
            </View>
          </View>

          {/* Snippet Kronologi Kasus */}
          <View style={styles.kasusContainer}>
            <Text style={styles.kasusHeaderLabel}>Kasus:</Text>
            <Text style={styles.kronologiPreview} numberOfLines={2}>
              "{kronologi || 'Permohonan bantuan hukum resmi diajukan untuk mendapatkan penanganan dan pendampingan.'}"
            </Text>
          </View>

          {/* Kartu Advokat Pendamping jika sudah tahap penanganan/tersedia */}
          {item.advokat_pendamping ? (
            <View style={styles.advokatBox}>
              <View style={styles.advokatAvatarCircle}>
                <Ionicons name="person" size={14} color={colors.white} />
              </View>
              <Text style={styles.advokatText}>
                Pendamping: <Text style={styles.advokatName}>{item.advokat_pendamping}</Text>
              </Text>
            </View>
          ) : (
            <View style={styles.advokatBoxStandby}>
              <Ionicons name="shield-outline" size={14} color={colors.primary} />
              <Text style={styles.advokatStandbyText}>PKBH UIN Siber Syekh Nurjati Cirebon</Text>
            </View>
          )}

          {/* Footer Action Card */}
          <View style={styles.cardFooter}>
            <Text
              style={[
                styles.lihatDetailText,
                statusInfo.badgeStatus === 'perlu_dilengkapi' && { color: colors.goldDark },
              ]}
            >
              {statusInfo.badgeStatus === 'perlu_dilengkapi'
                ? 'Perlu Dilengkapi — Ketuk untuk Perbaiki'
                : 'Lihat Tracking & Perkembangan'}
            </Text>
            <Ionicons
              name="arrow-forward"
              size={14}
              color={statusInfo.badgeStatus === 'perlu_dilengkapi' ? colors.goldDark : colors.primary}
            />
          </View>
        </Card>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Header Bar Elegan Navy */}
      <View style={[styles.headerBar, { paddingTop: insets.top + spacing.xs }]}>
        <Text style={styles.headerTitle}>Riwayat Pengajuan</Text>
        <Text style={styles.headerSubtitle}>Pantau status & alur perkembangan perkara Anda</Text>
      </View>

      {loading ? (
        <View style={styles.loadingWrapper}>
          <Skeleton width="100%" height={110} style={{ marginBottom: spacing.md }} />
          <Skeleton width="100%" height={110} style={{ marginBottom: spacing.md }} />
          <Skeleton width="100%" height={110} />
        </View>
      ) : daftar.length === 0 ? (
        <View style={styles.emptyContainer}>
          <EmptyState
            message="Anda belum memiliki riwayat pengajuan bantuan hukum."
            icon="document-text-outline"
          />
          <Button
            title="Ajukan Permohonan Sekarang"
            variant="primary"
            size="md"
            onPress={() => navigation.navigate('Ajukan')}
            style={styles.emptyBtn}
          />
        </View>
      ) : (
        <FlatList
          data={daftar}
          keyExtractor={(item) => String(item.id || item.no_tiket)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  headerBar: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.base,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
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
  loadingWrapper: {
    padding: spacing.base,
  },
  emptyContainer: {
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
  },
  emptyBtn: {
    marginTop: spacing.md,
    minWidth: 200,
  },
  listContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxxl,
  },
  cardItem: {
    marginBottom: spacing.md,
    padding: spacing.base,
    borderRadius: 16,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#002082',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  noTiketText: {
    fontSize: 16,
    fontWeight: typography.weight.bold,
    color: colors.primary,
    letterSpacing: 0.2,
  },
  tanggalText: {
    fontSize: 11.5,
    color: '#6B7280',
    marginTop: 2,
  },
  badgeColumn: {
    alignItems: 'flex-end',
  },
  customStatusBadge: {
    backgroundColor: '#E0F2FE',
    paddingHorizontal: 10,
    paddingVertical: 3.5,
    borderRadius: radius.full,
    marginBottom: 2,
  },
  customStatusText: {
    fontSize: 11,
    fontWeight: typography.weight.bold,
    color: '#0284C7',
  },
  badgeSuccess: {
    backgroundColor: '#DCFCE7',
  },
  badgeSuccessText: {
    color: '#15803D',
  },
  badgeProcess: {
    backgroundColor: '#E0F2FE',
  },
  badgeProcessText: {
    color: '#0369A1',
  },
  badgeReject: {
    backgroundColor: '#FEE2E2',
  },
  badgeRejectText: {
    color: '#B91C1C',
  },
  badgeWarning: {
    backgroundColor: colors.goldLight,
  },
  badgeWarningText: {
    color: colors.goldDark,
  },
  stepCounterText: {
    fontSize: 10.5,
    fontWeight: typography.weight.semibold,
    color: '#64748B',
    marginTop: 2,
  },
  miniProgressBarTrack: {
    width: 76,
    height: 4,
    backgroundColor: '#E2E8F0',
    borderRadius: 2,
    overflow: 'hidden',
    marginTop: 4,
  },
  miniProgressBarFill: {
    height: '100%',
    backgroundColor: colors.primary,
    borderRadius: 2,
  },
  divider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: spacing.sm,
  },
  gridTable: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  gridColLeft: {
    flex: 1,
    gap: 4,
  },
  gridColRight: {
    flex: 1.4,
    alignItems: 'flex-end',
    gap: 4,
  },
  infoLabel: {
    fontSize: 12.5,
    color: '#6B7280',
  },
  infoValue: {
    fontSize: 12.5,
    fontWeight: typography.weight.bold,
    color: '#111827',
  },
  kasusContainer: {
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
  },
  kasusHeaderLabel: {
    fontSize: 12,
    fontWeight: typography.weight.bold,
    color: '#374151',
    marginBottom: 2,
  },
  kronologiPreview: {
    fontSize: 12,
    color: '#4B5563',
    fontStyle: 'italic',
    lineHeight: 18,
  },
  advokatBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    padding: spacing.xs,
    borderRadius: radius.md,
    marginTop: spacing.sm,
    gap: spacing.xs,
  },
  advokatAvatarCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  advokatText: {
    fontSize: 11.5,
    color: '#1E3A8A',
  },
  advokatName: {
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  advokatBoxStandby: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: spacing.xs,
    borderRadius: radius.md,
    marginTop: spacing.sm,
    gap: spacing.xs,
  },
  advokatStandbyText: {
    fontSize: 11,
    color: colors.muted,
    fontWeight: typography.weight.medium,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: spacing.md,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 4,
  },
  lihatDetailText: {
    fontSize: 12.5,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
});

