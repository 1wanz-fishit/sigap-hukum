import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { fetchSemuaPengajuanAdmin } from '../../api/pengajuan';
import { ALUR_TAHAPAN } from '../../data/pengajuanStore';
import { formatTanggal } from '../../utils/dateFormatter';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Skeleton from '../../components/Skeleton';
import EmptyState from '../../components/EmptyState';
import { colors, radius, spacing, typography, iconSizes, shadows } from '../../theme';

const formatLayananTitle = (jenis) => {
  if (!jenis) return '-';
  if (jenis === 'konsultasi') return 'Konsultasi Hukum';
  if (jenis === 'pengaduan') return 'Pengaduan Hukum';
  if (jenis === 'bantuan_hukum') return 'Bantuan Hukum';
  return jenis;
};

const STATUS_FILTERS = [
  { key: 'all', label: 'Semua' },
  { key: 'diajukan', label: 'Verifikasi' },
  { key: 'perlu_dilengkapi', label: 'Perlu Dilengkapi' },
  { key: 'terverifikasi', label: 'Terverifikasi' },
  { key: 'dianalisis', label: 'Analisis' },
  { key: 'penanganan', label: 'Penanganan' },
  { key: 'selesai', label: 'Selesai' },
  { key: 'ditolak', label: 'Ditolak' },
];

export default function AdminPengajuanListScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { user } = useAuth();

  const [daftar, setDaftar] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedFilter, setSelectedFilter] = useState('all');

  const loadData = useCallback(async () => {
    try {
      const data = await fetchSemuaPengajuanAdmin();
      setDaftar(Array.isArray(data) ? data : []);
    } catch (e) {
      setDaftar([]);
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

  // Filter & Search
  const filteredList = useMemo(() => {
    let result = [...daftar];

    // Filter status
    if (selectedFilter !== 'all') {
      result = result.filter(
        (item) => String(item.status || 'diajukan').toLowerCase() === selectedFilter
      );
    }

    // Search query
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      result = result.filter(
        (item) =>
          (item.no_tiket && item.no_tiket.toLowerCase().includes(q)) ||
          (item.nama_lengkap && item.nama_lengkap.toLowerCase().includes(q)) ||
          (item.kategori && item.kategori.toLowerCase().includes(q)) ||
          (item.email && item.email.toLowerCase().includes(q))
      );
    }

    return result;
  }, [daftar, selectedFilter, searchQuery]);

  const getStatusBadge = (status) => {
    let s = String(status || 'diajukan').toLowerCase();
    if (s === 'diverifikasi') s = 'terverifikasi';
    if (s === 'ditangani') s = 'penanganan';
    if (s === 'perlu_dilengkapi') {
      return { label: 'Perlu dilengkapi', badgeType: 'perlu_dilengkapi' };
    }
    if (s === 'dibatalkan') {
      return { label: 'Dibatalkan', badgeType: 'ditolak' };
    }
    if (s === 'ditolak' || s.includes('tolak')) {
      return { label: 'Ditolak', badgeType: 'ditolak' };
    }
    const stage = ALUR_TAHAPAN.find((a) => a.code === s);
    if (stage) {
      return {
        label: stage.statusBadge,
        badgeType: s === 'selesai' ? 'selesai' : s === 'penanganan' ? 'diproses' : 'diajukan',
      };
    }
    return { label: 'Menunggu Verifikasi', badgeType: 'diajukan' };
  };

  const renderItem = ({ item }) => {
    const statusObj = getStatusBadge(item.status);
    const nama = item.nama_lengkap || item.jawaban?.find((j) => j.kunci === 'nama_lengkap')?.nilai || item.user?.nama || item.user?.name || '-';
    const kategoriKasus = item.kategori || item.jawaban?.find((j) => j.kunci === 'kategori')?.nilai || '-';
    const kontak =
      item.no_telepon ||
      item.jawaban?.find((j) => ['no_telepon', 'telepon', 'no_hp'].includes(j.kunci))?.nilai ||
      item.email ||
      item.user?.email ||
      '-';

    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => navigation.navigate('AdminDetailPengajuan', { id: item.id })}
      >
        <Card style={styles.itemCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.ticketColumn}>
              <View style={styles.ticketBadgeRow}>
                <Text style={styles.noTiket}>{item.no_tiket}</Text>
                {(item.sumber === 'offline' || item.is_offline) && (
                  <View style={styles.offlinePill}>
                    <Text style={styles.offlinePillText}>Offline</Text>
                  </View>
                )}
              </View>
              <Text style={styles.namaPemohon}>{nama}</Text>
            </View>
            <Badge label={statusObj.label} status={statusObj.badgeType} />
          </View>

          <View style={styles.divider} />

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Layanan:</Text>
            <Text style={styles.infoValue}>{formatLayananTitle(item.jenis_layanan || item.jenis_bantuan)}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Kategori Kasus:</Text>
            <Text style={styles.infoValue}>{kategoriKasus}</Text>
          </View>

          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Kontak:</Text>
            <Text style={styles.infoValue}>{kontak}</Text>
          </View>

          {item.advokat_pendamping ? (
            <View style={styles.advokatRow}>
              <Ionicons name="shield-checkmark" size={iconSizes.xs} color={colors.primary} />
              <Text style={styles.advokatText}>
                Pendamping: <Text style={styles.advokatBold}>{item.advokat_pendamping}</Text>
              </Text>
            </View>
          ) : null}

          <View style={styles.cardFooter}>
            <Text style={styles.tanggalText}>Diajukan: {item.created_at ? formatTanggal(item.created_at) : '-'}</Text>
            <View style={styles.manageAction}>
              <Text style={styles.manageActionText}>Kelola Kasus</Text>
              <Ionicons name="create-outline" size={iconSizes.xs} color={colors.primary} />
            </View>
          </View>
        </Card>
      </TouchableOpacity>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <Text style={styles.headerTitle}>Kelola Pengajuan Kasus</Text>
        {(user?.role === 'admin_pengurus' || user?.role === 'admin_relawan') && (
          <TouchableOpacity
            style={styles.offlineButton}
            onPress={() => navigation.navigate('AdminFormOffline')}
            activeOpacity={0.8}
          >
            <Ionicons name="document-text-outline" size={iconSizes.xs} color={colors.white} />
            <Text style={styles.offlineButtonText}>Formulir Offline</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Search Input */}
      <View style={styles.searchContainer}>
        <View style={styles.searchWrapper}>
          <Ionicons name="search-outline" size={iconSizes.sm} color={colors.muted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Cari nomor tiket, nama pemohon, kategori..."
            placeholderTextColor={colors.muted}
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={iconSizes.sm} color={colors.muted} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterBar}>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={STATUS_FILTERS}
          keyExtractor={(item) => item.key}
          contentContainerStyle={styles.filterList}
          renderItem={({ item }) => {
            const active = selectedFilter === item.key;
            return (
              <TouchableOpacity
                style={[styles.filterChip, active ? styles.filterChipActive : null]}
                onPress={() => setSelectedFilter(item.key)}
                activeOpacity={0.7}
              >
                <Text style={[styles.filterChipText, active ? styles.filterChipTextActive : null]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      </View>

      {/* Content List */}
      {loading ? (
        <View style={styles.loadingWrapper}>
          <Skeleton width="100%" height={120} style={{ marginBottom: spacing.md }} />
          <Skeleton width="100%" height={120} style={{ marginBottom: spacing.md }} />
          <Skeleton width="100%" height={120} />
        </View>
      ) : filteredList.length === 0 ? (
        <View style={styles.emptyWrapper}>
          <EmptyState
            message={
              searchQuery
                ? 'Tidak ada permohonan yang sesuai dengan pencarian.'
                : 'Tidak ada pengajuan kasus pada kategori ini.'
            }
            icon="folder-open-outline"
          />
        </View>
      ) : (
        <FlatList
          data={filteredList}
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
    backgroundColor: colors.background,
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
  headerTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    flex: 1,
  },
  offlineButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.md,
    gap: 4,
  },
  offlineButtonText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  searchContainer: {
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
  },
  searchWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 44,
  },
  searchInput: {
    flex: 1,
    marginLeft: spacing.xs,
    fontSize: typography.size.sm,
    color: colors.text,
  },
  filterBar: {
    backgroundColor: colors.surface,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  filterList: {
    paddingHorizontal: spacing.base,
    gap: spacing.xs,
  },
  filterChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterChipText: {
    fontSize: typography.size.xs,
    color: colors.muted,
    fontWeight: typography.weight.medium,
  },
  filterChipTextActive: {
    color: colors.white,
    fontWeight: typography.weight.bold,
  },
  loadingWrapper: {
    padding: spacing.base,
  },
  emptyWrapper: {
    padding: spacing.xl,
    flex: 1,
    justifyContent: 'center',
  },
  listContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxxl,
  },
  itemCard: {
    marginBottom: spacing.md,
    padding: spacing.base,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  ticketColumn: {
    flex: 1,
    marginRight: spacing.sm,
  },
  ticketBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  offlinePill: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.xs,
  },
  offlinePillText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  noTiket: {
    fontSize: typography.size.base,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  namaPemohon: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.semibold,
    color: colors.text,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginVertical: spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xxs,
  },
  infoLabel: {
    fontSize: typography.size.xs,
    color: colors.muted,
  },
  infoValue: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.medium,
    color: colors.text,
  },
  advokatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    padding: spacing.xs,
    borderRadius: radius.sm,
    marginTop: spacing.xs,
    gap: spacing.xs,
  },
  advokatText: {
    fontSize: typography.size.xxs,
    color: colors.text,
  },
  advokatBold: {
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  tanggalText: {
    fontSize: typography.size.xxs,
    color: colors.muted,
  },
  manageAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xxs,
  },
  manageActionText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
});

