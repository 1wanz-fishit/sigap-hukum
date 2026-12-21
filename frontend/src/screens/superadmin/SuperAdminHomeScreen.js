import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { fetchSemuaPengajuanAdmin } from '../../api/pengajuan';
import Card from '../../components/Card';
import Skeleton from '../../components/Skeleton';
import { colors, radius, spacing, typography, iconSizes, shadows } from '../../theme';

const STATUS_CONFIGS = [
  {
    key: 'diajukan',
    label: 'Menunggu Verifikasi',
    shortLabel: 'Verif',
    color: colors.primary,
    bgColor: colors.badgePendingBg,
    icon: 'hourglass-outline',
  },
  {
    key: 'perlu_dilengkapi',
    label: 'Perlu Dilengkapi',
    shortLabel: 'Lengkapi',
    color: colors.statusAmber,
    bgColor: colors.badgeAmberBg,
    icon: 'alert-circle-outline',
  },
  {
    key: 'terverifikasi',
    label: 'Terverifikasi',
    shortLabel: 'Lolos',
    color: '#0D9488',
    bgColor: '#E6FFFA',
    icon: 'checkmark-circle-outline',
  },
  {
    key: 'dianalisis',
    label: 'Analisis Kasus',
    shortLabel: 'Analisis',
    color: '#2563EB',
    bgColor: '#EFF6FF',
    icon: 'search-outline',
  },
  {
    key: 'penanganan',
    label: 'Dalam Penanganan',
    shortLabel: 'Proses',
    color: '#7C3AED',
    bgColor: '#F5F3FF',
    icon: 'briefcase-outline',
  },
  {
    key: 'selesai',
    label: 'Selesai',
    shortLabel: 'Selesai',
    color: colors.badgeSuccessText,
    bgColor: colors.badgeSuccessBg,
    icon: 'ribbon-outline',
  },
  {
    key: 'ditolak',
    label: 'Ditolak',
    shortLabel: 'Ditolak',
    color: colors.statusDitolak,
    bgColor: colors.badgeDitolakBg,
    icon: 'close-circle-outline',
  },
];

export default function SuperAdminHomeScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  const [daftar, setDaftar] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedStatusKey, setSelectedStatusKey] = useState(null);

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

  // Agregasi data status perkara
  const totalPengajuan = daftar.length;
  const statusCounts = STATUS_CONFIGS.reduce((acc, curr) => {
    acc[curr.key] = daftar.filter((item) => {
      const s = String(item.status || 'diajukan').toLowerCase();
      return s === curr.key;
    }).length;
    return acc;
  }, {});

  const maxCount = Math.max(...Object.values(statusCounts), 1);
  const activeStatuses = STATUS_CONFIGS.filter((cfg) => (statusCounts[cfg.key] || 0) > 0);

  const selectedConfig = selectedStatusKey
    ? STATUS_CONFIGS.find((cfg) => cfg.key === selectedStatusKey)
    : null;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Dashboard Monitoring</Text>
          <Text style={styles.headerSubtitle}>PKBH UIN Siber Syekh Nurjati Cirebon</Text>
        </View>
        <View style={styles.headerRightActions}>
          <TouchableOpacity
            style={styles.laporanHeaderButton}
            onPress={() => navigation.navigate('Laporan')}
            activeOpacity={0.7}
          >
            <Ionicons name="bar-chart-outline" size={iconSizes.xs} color={colors.white} />
            <Text style={styles.laporanHeaderButtonText}>Laporan</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.refreshButton}
            onPress={onRefresh}
            activeOpacity={0.7}
          >
            <Ionicons name="refresh" size={iconSizes.sm} color={colors.primary} />
          </TouchableOpacity>
        </View>
      </View>

      {loading ? (
        <View style={styles.loadingWrapper}>
          <Skeleton width="100%" height={90} style={{ marginBottom: spacing.md }} />
          <Skeleton width="100%" height={320} style={{ marginBottom: spacing.md }} />
          <Skeleton width="100%" height={120} />
        </View>
      ) : (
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
          {/* Ringkasan Angka Cepat (Quick Stat Cards) */}
          <View style={styles.quickStatsRow}>
            <Card style={styles.quickStatCard}>
              <View style={styles.quickStatIconCircle}>
                <Ionicons name="documents-outline" size={iconSizes.xs} color={colors.primary} />
              </View>
              <Text style={styles.quickStatValue}>{totalPengajuan}</Text>
              <Text style={styles.quickStatLabel}>Total Permohonan</Text>
            </Card>

            <Card style={styles.quickStatCard}>
              <View style={[styles.quickStatIconCircle, { backgroundColor: colors.badgeAmberBg }]}>
                <Ionicons name="alert-circle-outline" size={iconSizes.xs} color={colors.statusAmber} />
              </View>
              <Text style={[styles.quickStatValue, { color: colors.statusAmber }]}>
                {statusCounts.perlu_dilengkapi || 0}
              </Text>
              <Text style={styles.quickStatLabel}>Perlu Dilengkapi</Text>
            </Card>

            <Card style={styles.quickStatCard}>
              <View style={[styles.quickStatIconCircle, { backgroundColor: colors.badgeDitolakBg }]}>
                <Ionicons name="close-circle-outline" size={iconSizes.xs} color={colors.statusDitolak} />
              </View>
              <Text style={[styles.quickStatValue, { color: colors.statusDitolak }]}>
                {statusCounts.ditolak || 0}
              </Text>
              <Text style={styles.quickStatLabel}>Ditolak</Text>
            </Card>
          </View>

          {/* ======================================================== */}
          {/* DIAGRAM BATANG VERTIKAL (VERTICAL BAR CHART)             */}
          {/* ======================================================== */}
          <Card style={styles.chartCard}>
            <View style={styles.chartHeader}>
              <View style={styles.chartHeaderLeft}>
                <Ionicons name="stats-chart" size={iconSizes.sm} color={colors.primary} />
                <View>
                  <Text style={styles.chartTitle}>Diagram Batang Status Perkara</Text>
                  <Text style={styles.chartSubtitle}>
                    Grafik perbandingan volume kasus per tahapan
                  </Text>
                </View>
              </View>
              <View style={styles.totalBadge}>
                <Text style={styles.totalBadgeText}>{totalPengajuan} Kasus</Text>
              </View>
            </View>

            {/* Area Grafik Batang Vertikal */}
            <View style={styles.verticalChartWrapper}>
              {/* Garis Grid Y-Axis */}
              <View style={styles.yAxisGuideContainer}>
                <View style={styles.yAxisRow}>
                  <Text style={styles.yAxisLabel}>{maxCount}</Text>
                  <View style={styles.gridLine} />
                </View>
                <View style={styles.yAxisRow}>
                  <Text style={styles.yAxisLabel}>{Math.max(Math.round(maxCount / 2), 1)}</Text>
                  <View style={styles.gridLine} />
                </View>
                <View style={styles.yAxisRow}>
                  <Text style={styles.yAxisLabel}>0</Text>
                  <View style={styles.gridLineBase} />
                </View>
              </View>

              {/* Kolom-kolom Batang Diagram */}
              <View style={styles.columnsContainer}>
                {STATUS_CONFIGS.map((cfg) => {
                  const count = statusCounts[cfg.key] || 0;
                  const percentage =
                    totalPengajuan > 0 ? Math.round((count / totalPengajuan) * 100) : 0;
                  const ratio = maxCount > 0 ? count / maxCount : 0;
                  const isSelected = selectedStatusKey === cfg.key;

                  return (
                    <TouchableOpacity
                      key={cfg.key}
                      style={[
                        styles.barColumnWrapper,
                        isSelected && styles.barColumnWrapperSelected,
                      ]}
                      onPress={() =>
                        setSelectedStatusKey(isSelected ? null : cfg.key)
                      }
                      activeOpacity={0.7}
                    >
                      {/* Nilai / Angka di atas batang */}
                      <View
                        style={[
                          styles.valuePill,
                          count > 0 ? { backgroundColor: cfg.color } : styles.valuePillEmpty,
                        ]}
                      >
                        <Text
                          style={[
                            styles.valuePillText,
                            count > 0 ? { color: colors.white } : { color: colors.muted },
                          ]}
                        >
                          {count}
                        </Text>
                      </View>

                      {/* Tiang Batang Vertikal */}
                      <View style={styles.verticalTrack}>
                        <View
                          style={[
                            styles.verticalBarFill,
                            {
                              height: `${Math.max(ratio * 100, count > 0 ? 8 : 0)}%`,
                              backgroundColor: cfg.color,
                            },
                          ]}
                        />
                      </View>

                      {/* Label & Persentase Sumbu X */}
                      <View style={styles.columnMeta}>
                        <Text
                          style={[
                            styles.columnShortLabel,
                            isSelected && { color: cfg.color, fontWeight: typography.weight.bold },
                          ]}
                          numberOfLines={1}
                        >
                          {cfg.shortLabel}
                        </Text>
                        <Text style={styles.columnPercent}>{percentage}%</Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Callout Detail Jika Kolom Diklik */}
            {selectedConfig && (
              <View style={[styles.detailCallout, { borderColor: selectedConfig.color }]}>
                <View style={styles.detailCalloutContent}>
                  <View style={[styles.detailCalloutDot, { backgroundColor: selectedConfig.color }]} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.detailCalloutTitle}>{selectedConfig.label}</Text>
                    <Text style={styles.detailCalloutSubtitle}>
                      {statusCounts[selectedConfig.key] || 0} perkara ({totalPengajuan > 0 ? Math.round(((statusCounts[selectedConfig.key] || 0) / totalPengajuan) * 100) : 0}% dari total)
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.detailCalloutBtn, { backgroundColor: selectedConfig.color }]}
                    onPress={() => navigation.navigate('Pengajuan')}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.detailCalloutBtnText}>Buka</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
          </Card>

          {/* ======================================================== */}
          {/* KOMPOSISI & CHART PROPORSI (CART / DISTRIBUTION CARD)    */}
          {/* ======================================================== */}
          <Card style={styles.distributionCard}>
            <View style={styles.distributionHeader}>
              <View style={styles.distributionHeaderLeft}>
                <Ionicons name="pie-chart-outline" size={iconSizes.sm} color={colors.goldDark} />
                <View>
                  <Text style={styles.chartTitle}>Proporsi & Distribusi Kasus</Text>
                  <Text style={styles.chartSubtitle}>
                    Persentase kontribusi beban perkara aktif
                  </Text>
                </View>
              </View>
            </View>

            {/* Segmented Bar Proporsi Kasus */}
            {totalPengajuan === 0 ? (
              <View style={styles.emptySegmentedBar}>
                <Text style={styles.emptySegmentedText}>Belum ada permohonan perkara</Text>
              </View>
            ) : (
              <View style={styles.segmentedBar}>
                {activeStatuses.map((cfg) => {
                  const count = statusCounts[cfg.key] || 0;
                  const ratio = count / totalPengajuan;
                  return (
                    <View
                      key={cfg.key}
                      style={[
                        styles.segmentSlice,
                        {
                          flex: ratio,
                          backgroundColor: cfg.color,
                        },
                      ]}
                    />
                  );
                })}
              </View>
            )}

            {/* Grid Kartu Rincian Tiap Status */}
            <View style={styles.statusGrid}>
              {STATUS_CONFIGS.map((cfg) => {
                const count = statusCounts[cfg.key] || 0;
                const percentage =
                  totalPengajuan > 0 ? Math.round((count / totalPengajuan) * 100) : 0;
                const isSelected = selectedStatusKey === cfg.key;

                return (
                  <TouchableOpacity
                    key={cfg.key}
                    style={[
                      styles.statusGridItem,
                      isSelected && { borderColor: cfg.color, backgroundColor: colors.surface },
                    ]}
                    onPress={() =>
                      setSelectedStatusKey(isSelected ? null : cfg.key)
                    }
                    activeOpacity={0.7}
                  >
                    <View style={styles.statusGridItemTop}>
                      <View style={[styles.statusBullet, { backgroundColor: cfg.color }]} />
                      <Text style={styles.statusGridItemLabel} numberOfLines={1}>
                        {cfg.label}
                      </Text>
                    </View>
                    <View style={styles.statusGridItemBottom}>
                      <Text style={[styles.statusGridItemCount, { color: count > 0 ? colors.text : colors.muted }]}>
                        {count} <Text style={styles.statusGridItemUnit}>kasus</Text>
                      </Text>
                      <Text style={styles.statusGridItemPercent}>
                        {percentage}%
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </Card>

          {/* Akses Cepat ke Daftar Pengajuan */}
          <Card style={styles.actionCard}>
            <View style={styles.actionCardContent}>
              <Ionicons name="document-text-outline" size={iconSizes.lg} color={colors.primary} />
              <View style={styles.actionCardTextContainer}>
                <Text style={styles.actionCardTitle}>Lihat Rincian Perkara</Text>
                <Text style={styles.actionCardSubtitle}>
                  Buka tab Pengajuan untuk memantau detail atau status tiap permohonan.
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => navigation.navigate('Pengajuan')}
              activeOpacity={0.8}
            >
              <Text style={styles.actionButtonText}>Buka Pengajuan</Text>
              <Ionicons name="arrow-forward" size={iconSizes.xs} color={colors.white} />
            </TouchableOpacity>
          </Card>

          {/* Akses ke Layar Laporan */}
          <Card style={styles.laporanCard}>
            <View style={styles.actionCardContent}>
              <Ionicons name="stats-chart-outline" size={iconSizes.lg} color={colors.goldDark} />
              <View style={styles.actionCardTextContainer}>
                <Text style={styles.actionCardTitle}>Laporan & Ekspor CSV</Text>
                <Text style={styles.actionCardSubtitle}>
                  Ringkasan kinerja penanganan kasus, distribusi advokat, dan unduh rekapan CSV.
                </Text>
              </View>
            </View>

            <TouchableOpacity
              style={styles.laporanButton}
              onPress={() => navigation.navigate('Laporan')}
              activeOpacity={0.8}
            >
              <Text style={styles.laporanButtonText}>Buka Laporan</Text>
              <Ionicons name="arrow-forward" size={iconSizes.xs} color={colors.white} />
            </TouchableOpacity>
          </Card>
        </ScrollView>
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
  headerTitleContainer: {
    flex: 1,
  },
  headerTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  headerSubtitle: {
    fontSize: typography.size.xs,
    color: colors.muted,
    marginTop: 2,
  },
  refreshButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingWrapper: {
    padding: spacing.base,
  },
  scrollContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxxl,
  },
  quickStatsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.base,
  },
  quickStatCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
  },
  quickStatIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs,
  },
  quickStatValue: {
    fontSize: typography.size.lg,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  quickStatLabel: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 2,
    fontWeight: typography.weight.medium,
  },

  // Diagram Batang Section
  chartCard: {
    marginBottom: spacing.base,
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    paddingBottom: spacing.sm,
  },
  chartHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
  },
  chartTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  chartSubtitle: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    marginTop: 2,
  },
  totalBadge: {
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.full,
  },
  totalBadgeText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },

  // Vertical Bar Chart
  verticalChartWrapper: {
    position: 'relative',
    height: 190,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
  },
  yAxisGuideContainer: {
    position: 'absolute',
    top: 24,
    left: 0,
    right: 0,
    height: 110,
    justifyContent: 'space-between',
  },
  yAxisRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  yAxisLabel: {
    width: 18,
    fontSize: typography.size.xxs,
    color: colors.muted,
    textAlign: 'right',
    marginRight: 6,
  },
  gridLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.borderLight,
  },
  gridLineBase: {
    flex: 1,
    height: 1.5,
    backgroundColor: colors.border,
  },
  columnsContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginLeft: 24,
    height: '100%',
    paddingBottom: 2,
  },
  barColumnWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  barColumnWrapperSelected: {
    backgroundColor: colors.surfaceAlt,
  },
  valuePill: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: radius.full,
    marginBottom: 4,
    minWidth: 18,
    alignItems: 'center',
  },
  valuePillEmpty: {
    backgroundColor: 'transparent',
  },
  valuePillText: {
    fontSize: 10,
    fontWeight: typography.weight.bold,
  },
  verticalTrack: {
    width: 22,
    height: 105,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.xs,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  verticalBarFill: {
    width: '100%',
    borderRadius: radius.xs,
  },
  columnMeta: {
    alignItems: 'center',
    marginTop: 6,
  },
  columnShortLabel: {
    fontSize: 10,
    fontWeight: typography.weight.medium,
    color: colors.text,
  },
  columnPercent: {
    fontSize: 9,
    color: colors.muted,
    marginTop: 1,
  },

  // Callout Detail
  detailCallout: {
    marginTop: spacing.md,
    padding: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  detailCalloutContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  detailCalloutDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  detailCalloutTitle: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  detailCalloutSubtitle: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    marginTop: 1,
  },
  detailCalloutBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
  detailCalloutBtnText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },

  // Distribution & Composition Card (Cart)
  distributionCard: {
    marginBottom: spacing.base,
  },
  distributionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    paddingBottom: spacing.sm,
  },
  distributionHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  segmentedBar: {
    height: 12,
    borderRadius: radius.full,
    flexDirection: 'row',
    overflow: 'hidden',
    backgroundColor: colors.surfaceAlt,
    marginBottom: spacing.md,
  },
  segmentSlice: {
    height: '100%',
  },
  emptySegmentedBar: {
    height: 28,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  emptySegmentedText: {
    fontSize: typography.size.xxs,
    color: colors.muted,
  },
  statusGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  statusGridItem: {
    width: '48.5%',
    backgroundColor: colors.surfaceAlt,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  statusGridItemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  statusBullet: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusGridItemLabel: {
    flex: 1,
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.medium,
    color: colors.text,
  },
  statusGridItemBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  statusGridItemCount: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
  },
  statusGridItemUnit: {
    fontSize: 9,
    fontWeight: typography.weight.regular,
    color: colors.muted,
  },
  statusGridItemPercent: {
    fontSize: 10,
    fontWeight: typography.weight.semibold,
    color: colors.muted,
  },

  // Actions
  actionCard: {
    gap: spacing.md,
  },
  actionCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  actionCardTextContainer: {
    flex: 1,
  },
  actionCardTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  actionCardSubtitle: {
    fontSize: typography.size.xs,
    color: colors.muted,
    marginTop: 2,
    lineHeight: 18,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    gap: spacing.xs,
  },
  actionButtonText: {
    color: colors.white,
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  laporanHeaderButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 6,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.full,
    gap: 4,
  },
  laporanHeaderButtonText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  laporanCard: {
    gap: spacing.md,
    marginTop: spacing.xs,
  },
  laporanButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.goldDark,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    gap: spacing.xs,
  },
  laporanButtonText: {
    color: colors.white,
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
  },
});
