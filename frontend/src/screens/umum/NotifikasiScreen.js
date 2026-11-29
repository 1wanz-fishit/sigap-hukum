import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { useNotif } from '../../context/NotifContext';
import {
  fetchNotifikasi,
  tandaiNotifikasiDibaca,
  tandaiSemuaNotifikasiDibaca,
} from '../../api/notifikasi';
import { formatTanggal } from '../../utils/dateFormatter';
import Card from '../../components/Card';
import Skeleton from '../../components/Skeleton';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import { colors, radius, spacing, typography, iconSizes, shadows } from '../../theme';

export default function NotifikasiScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { user } = useAuth();
  const { refreshUnreadCount } = useNotif();

  const [daftar, setDaftar] = useState([]);
  const [page, setPage] = useState(1);
  const [lastPage, setLastPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);

  // Memuat data awal
  const loadInitialData = useCallback(async () => {
    try {
      setError(null);
      setLoading(true);
      const res = await fetchNotifikasi(1);
      setDaftar(res.data || []);
      setPage(1);
      setLastPage(res.last_page || 1);
      refreshUnreadCount();
    } catch (err) {
      setError(err.friendlyMessage || err.message || 'Gagal memuat notifikasi.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [refreshUnreadCount]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Tarik untuk menyegarkan (Pull to refresh)
  const onRefresh = () => {
    setRefreshing(true);
    loadInitialData();
  };

  // Muat halaman berikutnya (infinite scroll)
  const handleLoadMore = async () => {
    if (loadingMore || loading || refreshing || page >= lastPage) {
      return;
    }

    try {
      setLoadingMore(true);
      const nextPage = page + 1;
      const res = await fetchNotifikasi(nextPage);
      if (res && Array.isArray(res.data)) {
        setDaftar((prev) => [...prev, ...res.data]);
        setPage(nextPage);
        setLastPage(res.last_page || nextPage);
      }
    } catch (err) {
      // ignore pagination error
    } finally {
      setLoadingMore(false);
    }
  };

  // Tandai semua dibaca
  const handleTandaiSemuaDibaca = async () => {
    if (markingAll) return;
    try {
      setMarkingAll(true);
      // Optimistic update
      setDaftar((prev) => prev.map((item) => ({ ...item, dibaca: true })));
      await tandaiSemuaNotifikasiDibaca();
      await refreshUnreadCount();
    } catch (err) {
      Alert.alert('Gagal', 'Tidak dapat menandai semua notifikasi.');
    } finally {
      setMarkingAll(false);
    }
  };

  // Menekan item notifikasi
  const handlePressItem = async (item) => {
    // 1. Tandai dibaca jika belum
    if (!item.dibaca) {
      setDaftar((prev) =>
        prev.map((n) => (n.id === item.id ? { ...n, dibaca: true } : n))
      );
      try {
        await tandaiNotifikasiDibaca(item.id);
        refreshUnreadCount();
      } catch (e) {
        // ignore
      }
    }

    // 2. Buka detail pengajuan sesuai peran memakai rute yang sudah ada
    const pengajuanId = item.pengajuan_id;
    if (!pengajuanId) return;

    if (user?.role === 'pelapor') {
      navigation.navigate('DetailPengajuanPelapor', { id: pengajuanId });
    } else {
      // admin_pengurus, admin_relawan, super_admin
      navigation.navigate('AdminDetailPengajuan', { id: pengajuanId });
    }
  };

  const hasUnread = daftar.some((n) => !n.dibaca);

  // Render Baris Notifikasi
  const renderItem = ({ item }) => {
    const isUnread = !item.dibaca;

    return (
      <TouchableOpacity
        style={[styles.notifCard, isUnread ? styles.notifCardUnread : null]}
        onPress={() => handlePressItem(item)}
        activeOpacity={0.75}
      >
        <View style={styles.notifHeaderRow}>
          {/* Titik Warna Indikator Belum Dibaca */}
          <View style={styles.indicatorContainer}>
            {isUnread ? (
              <View style={styles.unreadDot} />
            ) : (
              <View style={styles.readDot} />
            )}
          </View>

          {/* Konten Notifikasi */}
          <View style={styles.notifMainContent}>
            <View style={styles.notifTopRow}>
              <Text
                style={[
                  styles.notifTitle,
                  isUnread ? styles.notifTitleUnread : styles.notifTitleRead,
                ]}
                numberOfLines={2}
              >
                {item.judul}
              </Text>
            </View>

            <Text
              style={[
                styles.notifPesan,
                isUnread ? styles.notifPesanUnread : styles.notifPesanRead,
              ]}
              numberOfLines={3}
            >
              {item.pesan}
            </Text>

            <View style={styles.notifMetaRow}>
              {item.no_tiket ? (
                <View style={styles.ticketPill}>
                  <Ionicons name="document-text-outline" size={iconSizes.xxs} color={colors.primary} />
                  <Text style={styles.ticketPillText}>#{item.no_tiket}</Text>
                </View>
              ) : null}

              <Text style={styles.notifWaktu}>
                {formatTanggal(item.created_at)}
              </Text>
            </View>
          </View>

          <Ionicons
            name="chevron-forward"
            size={iconSizes.xs}
            color={isUnread ? colors.primary : colors.muted}
            style={{ marginLeft: spacing.xs, alignSelf: 'center' }}
          />
        </View>
      </TouchableOpacity>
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

        <Text style={styles.headerTitle}>Notifikasi</Text>

        {hasUnread ? (
          <TouchableOpacity
            style={styles.markAllBtn}
            onPress={handleTandaiSemuaDibaca}
            disabled={markingAll}
            activeOpacity={0.7}
          >
            {markingAll ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Text style={styles.markAllBtnText}>Tandai semua dibaca</Text>
            )}
          </TouchableOpacity>
        ) : (
          <View style={styles.headerRightSpacer} />
        )}
      </View>

      {/* Konten Utama */}
      {loading ? (
        <View style={styles.loadingWrapper}>
          <Skeleton width="100%" height={90} style={{ marginBottom: spacing.sm }} />
          <Skeleton width="100%" height={90} style={{ marginBottom: spacing.sm }} />
          <Skeleton width="100%" height={90} style={{ marginBottom: spacing.sm }} />
          <Skeleton width="100%" height={90} />
        </View>
      ) : error ? (
        <View style={styles.errorWrapper}>
          <ErrorState message={error} onRetry={loadInitialData} />
        </View>
      ) : daftar.length === 0 ? (
        <View style={styles.emptyWrapper}>
          <EmptyState
            title="Belum Ada Notifikasi"
            message="Belum ada notifikasi."
            icon="notifications-off-outline"
          />
        </View>
      ) : (
        <FlatList
          data={daftar}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.4}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
            />
          }
          ListFooterComponent={
            loadingMore ? (
              <View style={styles.footerLoader}>
                <ActivityIndicator size="small" color={colors.primary} />
              </View>
            ) : null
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
    textAlign: 'center',
  },
  headerRightSpacer: {
    width: 40,
  },
  markAllBtn: {
    paddingVertical: 6,
    paddingHorizontal: spacing.xs,
  },
  markAllBtnText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
  },
  loadingWrapper: {
    padding: spacing.base,
  },
  errorWrapper: {
    flex: 1,
    padding: spacing.base,
    justifyContent: 'center',
  },
  emptyWrapper: {
    flex: 1,
    justifyContent: 'center',
  },
  listContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxl,
  },
  notifCard: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    ...shadows.sm,
  },
  notifCardUnread: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.primary,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
  },
  notifHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  indicatorContainer: {
    width: 14,
    paddingTop: 4,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  readDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'transparent',
  },
  notifMainContent: {
    flex: 1,
    marginRight: spacing.xs,
  },
  notifTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  notifTitle: {
    fontSize: typography.size.sm,
    lineHeight: 18,
  },
  notifTitleUnread: {
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  notifTitleRead: {
    fontWeight: typography.weight.medium,
    color: colors.textSecondary,
  },
  notifPesan: {
    fontSize: typography.size.xs,
    lineHeight: 16,
    marginBottom: spacing.xs,
  },
  notifPesanUnread: {
    color: colors.text,
    fontWeight: typography.weight.medium,
  },
  notifPesanRead: {
    color: colors.muted,
  },
  notifMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  ticketPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.xs,
    borderWidth: 1,
    borderColor: colors.borderLight,
    gap: 3,
  },
  ticketPillText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
  },
  notifWaktu: {
    fontSize: typography.size.xxs,
    color: colors.muted,
  },
  footerLoader: {
    paddingVertical: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

