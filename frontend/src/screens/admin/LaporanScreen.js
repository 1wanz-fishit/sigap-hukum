import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { getRingkasanLaporan, unduhLaporanCsv } from '../../api/laporan';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Skeleton from '../../components/Skeleton';
import DatePickerModal from '../../components/DatePickerModal';
import { colors, radius, spacing, typography, iconSizes } from '../../theme';

const STATUS_FILTER_OPTIONS = [
  { key: 'all', label: 'Semua Status' },
  { key: 'diajukan', label: 'Diajukan' },
  { key: 'perlu_dilengkapi', label: 'Perlu Dilengkapi' },
  { key: 'terverifikasi', label: 'Terverifikasi' },
  { key: 'dianalisis', label: 'Dianalisis' },
  { key: 'penanganan', label: 'Penanganan' },
  { key: 'selesai', label: 'Selesai' },
  { key: 'ditolak', label: 'Ditolak' },
  { key: 'dibatalkan', label: 'Dibatalkan' },
];

const LAYANAN_FILTER_OPTIONS = [
  { key: 'all', label: 'Semua Layanan' },
  { key: 'konsultasi', label: 'Konsultasi' },
  { key: 'pengaduan', label: 'Pengaduan' },
  { key: 'bantuan_hukum', label: 'Bantuan Hukum' },
];

export default function LaporanScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();

  // State Filter Periode & Kriteria
  const [dari, setDari] = useState('');
  const [sampai, setSampai] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [selectedLayanan, setSelectedLayanan] = useState('all');
  const [datePickerTarget, setDatePickerTarget] = useState(null); // 'dari' | 'sampai' | null

  // State Data & Pemuatan
  const [ringkasan, setRingkasan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [downloadingCsv, setDownloadingCsv] = useState(false);

  const loadLaporan = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getRingkasanLaporan({ dari, sampai });
      setRingkasan(data);
    } catch (err) {
      Alert.alert('Gagal Memuat Laporan', err.message || 'Terjadi kesalahan saat memuat ringkasan laporan.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [dari, sampai]);

  useEffect(() => {
    loadLaporan();
  }, [loadLaporan]);

  const onRefresh = () => {
    setRefreshing(true);
    loadLaporan();
  };

  const handleResetFilter = () => {
    setDari('');
    setSampai('');
    setSelectedStatus('all');
    setSelectedLayanan('all');
  };

  const handleUnduhCsv = async () => {
    try {
      setDownloadingCsv(true);
      await unduhLaporanCsv({
        dari,
        sampai,
        status: selectedStatus === 'all' ? '' : selectedStatus,
        jenis_layanan: selectedLayanan === 'all' ? '' : selectedLayanan,
      });
    } catch (err) {
      Alert.alert('Gagal Mengunduh CSV', err.message || 'Terjadi kendala saat memproses unduhan berkas CSV.');
    } finally {
      setDownloadingCsv(false);
    }
  };

  // Data Per Kategori & Per Advokat
  const kategoriList = Object.entries(ringkasan?.per_kategori || {}).map(([nama, jumlah]) => ({
    nama,
    jumlah: Number(jumlah) || 0,
  }));
  const maxKategori = Math.max(...kategoriList.map((k) => k.jumlah), 1);

  const advokatList = Array.isArray(ringkasan?.per_advokat) ? ringkasan.per_advokat : [];
  const maxAdvokat = Math.max(...advokatList.map((a) => Number(a.jumlah) || 0), 1);

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={iconSizes.sm} color={colors.primary} />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Laporan & Statistik Perkara</Text>
          <Text style={styles.headerSubtitle}>PKBH UIN Siber Syekh Nurjati Cirebon</Text>
        </View>
        <TouchableOpacity
          style={styles.refreshButton}
          onPress={onRefresh}
          activeOpacity={0.7}
        >
          <Ionicons name="refresh" size={iconSizes.sm} color={colors.primary} />
        </TouchableOpacity>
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
        {/* PANEL FILTER PERIODE & STATUS                            */}
        {/* ======================================================== */}
        <Card style={styles.filterCard}>
          <View style={styles.filterHeader}>
            <View style={styles.filterHeaderLeft}>
              <Ionicons name="calendar-outline" size={iconSizes.sm} color={colors.primary} />
              <Text style={styles.filterTitle}>Filter Periode & Kriteria</Text>
            </View>
            {(Boolean(dari) || Boolean(sampai) || selectedStatus !== 'all' || selectedLayanan !== 'all') && (
              <TouchableOpacity onPress={handleResetFilter} activeOpacity={0.7}>
                <Text style={styles.resetFilterText}>Atur Ulang</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Kolom Periode YYYY-MM-DD */}
          <View style={styles.dateInputsRow}>
            <View style={styles.dateInputCol}>
              <Text style={styles.inputLabel}>Dari Tanggal:</Text>
              <TouchableOpacity
                style={styles.inputWrapper}
                onPress={() => setDatePickerTarget('dari')}
                activeOpacity={0.7}
              >
                <Ionicons name="calendar-clear-outline" size={iconSizes.xs} color={colors.primary} />
                <Text style={[styles.dateTextDisplay, !dari ? styles.dateTextPlaceholder : null]}>
                  {dari || 'Pilih tanggal...'}
                </Text>
                {dari ? (
                  <TouchableOpacity
                    onPress={(e) => {
                      e.stopPropagation();
                      setDari('');
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="close-circle" size={16} color={colors.muted} />
                  </TouchableOpacity>
                ) : null}
              </TouchableOpacity>
            </View>

            <View style={styles.dateInputCol}>
              <Text style={styles.inputLabel}>Sampai Tanggal:</Text>
              <TouchableOpacity
                style={styles.inputWrapper}
                onPress={() => setDatePickerTarget('sampai')}
                activeOpacity={0.7}
              >
                <Ionicons name="calendar-clear-outline" size={iconSizes.xs} color={colors.primary} />
                <Text style={[styles.dateTextDisplay, !sampai ? styles.dateTextPlaceholder : null]}>
                  {sampai || 'Pilih tanggal...'}
                </Text>
                {sampai ? (
                  <TouchableOpacity
                    onPress={(e) => {
                      e.stopPropagation();
                      setSampai('');
                    }}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="close-circle" size={16} color={colors.muted} />
                  </TouchableOpacity>
                ) : null}
              </TouchableOpacity>
            </View>
          </View>

          {/* Filter Status */}
          <Text style={[styles.inputLabel, { marginTop: spacing.sm }]}>Filter Status Perkara:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
            {STATUS_FILTER_OPTIONS.map((opt) => {
              const active = selectedStatus === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  style={[styles.filterChip, active ? styles.filterChipActive : null]}
                  onPress={() => setSelectedStatus(opt.key)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.filterChipText, active ? styles.filterChipTextActive : null]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Filter Jenis Layanan */}
          <Text style={[styles.inputLabel, { marginTop: spacing.sm }]}>Filter Jenis Layanan:</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
            {LAYANAN_FILTER_OPTIONS.map((opt) => {
              const active = selectedLayanan === opt.key;
              return (
                <TouchableOpacity
                  key={opt.key}
                  style={[styles.filterChip, active ? styles.filterChipActive : null]}
                  onPress={() => setSelectedLayanan(opt.key)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.filterChipText, active ? styles.filterChipTextActive : null]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <Button
            title="Terapkan Periode"
            variant="primary"
            size="sm"
            onPress={loadLaporan}
            style={styles.applyBtn}
          />
        </Card>

        {/* ======================================================== */}
        {/* KARTU METRIK UTAMA                                       */}
        {/* ======================================================== */}
        {loading ? (
          <View style={styles.loadingWrapper}>
            <Skeleton width="100%" height={90} style={{ marginBottom: spacing.sm }} />
            <Skeleton width="100%" height={90} style={{ marginBottom: spacing.sm }} />
            <Skeleton width="100%" height={160} />
          </View>
        ) : (
          <>
            {/* Grid Kartu Total, Selesai, Ditolak, Dibatalkan */}
            <View style={styles.metricsGrid}>
              <Card style={styles.metricCard}>
                <Ionicons name="document-text-outline" size={iconSizes.sm} color={colors.primary} />
                <Text style={styles.metricNumber}>{ringkasan?.total ?? 0}</Text>
                <Text style={styles.metricLabel}>Total Pengajuan</Text>
              </Card>

              <Card style={styles.metricCard}>
                <Ionicons name="checkmark-done-circle-outline" size={iconSizes.sm} color={colors.badgeSuccessText} />
                <Text style={[styles.metricNumber, { color: colors.badgeSuccessText }]}>
                  {ringkasan?.selesai ?? 0}
                </Text>
                <Text style={styles.metricLabel}>Selesai</Text>
              </Card>

              <Card style={styles.metricCard}>
                <Ionicons name="close-circle-outline" size={iconSizes.sm} color={colors.statusDitolak} />
                <Text style={[styles.metricNumber, { color: colors.statusDitolak }]}>
                  {ringkasan?.ditolak ?? 0}
                </Text>
                <Text style={styles.metricLabel}>Ditolak</Text>
              </Card>

              <Card style={styles.metricCard}>
                <Ionicons name="ban-outline" size={iconSizes.sm} color={colors.statusBatal} />
                <Text style={[styles.metricNumber, { color: colors.statusBatal }]}>
                  {ringkasan?.dibatalkan ?? 0}
                </Text>
                <Text style={styles.metricLabel}>Dibatalkan</Text>
              </Card>
            </View>

            {/* Kartu Rata-Rata Waktu Penyelesaian */}
            <Card style={styles.avgCard}>
              <View style={styles.avgIconBox}>
                <Ionicons name="time-outline" size={iconSizes.md} color={colors.goldDark} />
              </View>
              <View style={styles.avgTextContainer}>
                <Text style={styles.avgLabel}>Kecepatan Penanganan Perkara</Text>
                <Text style={styles.avgValue}>
                  {ringkasan?.rata_rata_hari_selesai !== null && ringkasan?.rata_rata_hari_selesai !== undefined
                    ? `Rata-rata penyelesaian: ${ringkasan.rata_rata_hari_selesai} hari`
                    : 'Rata-rata penyelesaian: Belum ada data'}
                </Text>
              </View>
            </Card>

            {/* ======================================================== */}
            {/* DIAGRAM BATANG SEDERHANA: PER ADVOKAT PENDAMPING         */}
            {/* ======================================================== */}
            <Card style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <Ionicons name="shield-checkmark-outline" size={iconSizes.sm} color={colors.primary} />
                <Text style={styles.sectionTitle}>Distribusi Per Advokat Pendamping</Text>
              </View>

              {advokatList.length === 0 ? (
                <Text style={styles.emptyNoticeText}>Belum ada data advokat pendamping.</Text>
              ) : (
                <View style={styles.barsList}>
                  {advokatList.map((adv, idx) => {
                    const jumlah = Number(adv.jumlah) || 0;
                    const percent = (jumlah / maxAdvokat) * 100;

                    return (
                      <View key={idx} style={styles.barItem}>
                        <View style={styles.barTextRow}>
                          <Text style={styles.barLabel}>{adv.nama || 'Belum Ditugaskan'}</Text>
                          <Text style={styles.barValue}>{jumlah} perkara</Text>
                        </View>
                        <View style={styles.barTrack}>
                          <View
                            style={[
                              styles.barFill,
                              {
                                width: `${Math.max(percent, jumlah > 0 ? 5 : 0)}%`,
                                backgroundColor: colors.primary,
                              },
                            ]}
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </Card>

            {/* ======================================================== */}
            {/* DIAGRAM BATANG SEDERHANA: PER KATEGORI KASUS             */}
            {/* ======================================================== */}
            <Card style={styles.sectionCard}>
              <View style={styles.sectionHeader}>
                <Ionicons name="folder-open-outline" size={iconSizes.sm} color={colors.goldDark} />
                <Text style={styles.sectionTitle}>Distribusi Per Kategori Kasus</Text>
              </View>

              {kategoriList.length === 0 ? (
                <Text style={styles.emptyNoticeText}>Belum ada data kategori kasus.</Text>
              ) : (
                <View style={styles.barsList}>
                  {kategoriList.map((kat, idx) => {
                    const jumlah = kat.jumlah;
                    const percent = (jumlah / maxKategori) * 100;

                    return (
                      <View key={idx} style={styles.barItem}>
                        <View style={styles.barTextRow}>
                          <Text style={styles.barLabel}>{kat.nama}</Text>
                          <Text style={styles.barValue}>{jumlah} perkara</Text>
                        </View>
                        <View style={styles.barTrack}>
                          <View
                            style={[
                              styles.barFill,
                              {
                                width: `${Math.max(percent, jumlah > 0 ? 5 : 0)}%`,
                                backgroundColor: colors.goldDark,
                              },
                            ]}
                          />
                        </View>
                      </View>
                    );
                  })}
                </View>
              )}
            </Card>

            {/* ======================================================== */}
            {/* TOMBOL UNDUH CSV DENGAN LEMBAR BAGIKAN PERANGKAT         */}
            {/* ======================================================== */}
            <Card style={styles.downloadCard}>
              <View style={styles.downloadHeaderRow}>
                <Ionicons name="cloud-download-outline" size={iconSizes.md} color={colors.primary} />
                <View style={styles.downloadTextContainer}>
                  <Text style={styles.downloadTitle}>Ekspor Data Pengajuan (CSV)</Text>
                  <Text style={styles.downloadSubtitle}>
                    Unduh file rekapan data pengajuan sesuai filter periode dan status yang dipilih.
                  </Text>
                </View>
              </View>

              <Button
                title={downloadingCsv ? 'Menyiapkan File CSV...' : 'Unduh CSV'}
                variant="primary"
                size="lg"
                loading={downloadingCsv}
                disabled={downloadingCsv}
                onPress={handleUnduhCsv}
                leftIcon={
                  !downloadingCsv && (
                    <Ionicons name="download-outline" size={iconSizes.sm} color={colors.white} />
                  )
                }
                style={styles.downloadBtn}
              />
            </Card>
          </>
        )}
      </ScrollView>

      {/* DatePickerModal untuk filter periode */}
      <DatePickerModal
        visible={Boolean(datePickerTarget)}
        value={datePickerTarget === 'dari' ? dari : datePickerTarget === 'sampai' ? sampai : ''}
        title={datePickerTarget === 'dari' ? 'Pilih Dari Tanggal' : 'Pilih Sampai Tanggal'}
        onSelect={(selectedDate) => {
          if (datePickerTarget === 'dari') {
            setDari(selectedDate);
          } else if (datePickerTarget === 'sampai') {
            setSampai(selectedDate);
          }
        }}
        onClose={() => setDatePickerTarget(null)}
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
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    backgroundColor: colors.background,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: spacing.xs,
  },
  headerTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    marginTop: 2,
    textAlign: 'center',
  },
  refreshButton: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
  },
  scrollContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxxl,
    gap: spacing.md,
  },
  filterCard: {
    padding: spacing.md,
  },
  filterHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  filterHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  filterTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  resetFilterText: {
    fontSize: typography.size.xs,
    color: colors.primary,
    fontWeight: typography.weight.semibold,
  },
  dateInputsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  dateInputCol: {
    flex: 1,
  },
  inputLabel: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    fontWeight: typography.weight.semibold,
    marginBottom: spacing.xxs,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    gap: spacing.xs,
    minHeight: 38,
  },
  dateTextDisplay: {
    flex: 1,
    fontSize: typography.size.xs,
    color: colors.text,
    fontWeight: typography.weight.medium,
  },
  dateTextPlaceholder: {
    color: colors.muted,
  },
  textInput: {
    flex: 1,
    fontSize: typography.size.xs,
    color: colors.text,
    paddingVertical: 2,
  },
  chipsScroll: {
    marginVertical: spacing.xxs,
  },
  filterChip: {
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.borderLight,
    backgroundColor: colors.surface,
    marginRight: spacing.xs,
  },
  filterChipActive: {
    borderColor: colors.primary,
    backgroundColor: colors.surfaceAlt,
  },
  filterChipText: {
    fontSize: typography.size.xxs,
    color: colors.textSecondary,
  },
  filterChipTextActive: {
    color: colors.primary,
    fontWeight: typography.weight.bold,
  },
  applyBtn: {
    marginTop: spacing.md,
  },
  loadingWrapper: {
    gap: spacing.md,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  metricCard: {
    flex: 1,
    minWidth: '45%',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    gap: 4,
  },
  metricNumber: {
    fontSize: typography.size.xl,
    fontWeight: typography.weight.extrabold,
    color: colors.primary,
  },
  metricLabel: {
    fontSize: typography.size.xs,
    color: colors.muted,
    fontWeight: typography.weight.medium,
    textAlign: 'center',
  },
  avgCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    backgroundColor: colors.surfaceCard,
    borderLeftWidth: 4,
    borderLeftColor: colors.goldDark,
    gap: spacing.md,
  },
  avgIconBox: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.goldLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avgTextContainer: {
    flex: 1,
  },
  avgLabel: {
    fontSize: typography.size.xs,
    color: colors.muted,
  },
  avgValue: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
    marginTop: 2,
  },
  sectionCard: {
    padding: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    paddingBottom: spacing.xs,
  },
  sectionTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  emptyNoticeText: {
    fontSize: typography.size.xs,
    color: colors.muted,
    fontStyle: 'italic',
    paddingVertical: spacing.sm,
  },
  barsList: {
    gap: spacing.md,
  },
  barItem: {
    gap: 4,
  },
  barTextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  barLabel: {
    fontSize: typography.size.xs,
    color: colors.text,
    fontWeight: typography.weight.medium,
    flex: 1,
    marginRight: spacing.sm,
  },
  barValue: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.textSecondary,
  },
  barTrack: {
    height: 8,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.full,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: radius.full,
  },
  downloadCard: {
    padding: spacing.md,
    gap: spacing.md,
  },
  downloadHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  downloadTextContainer: {
    flex: 1,
  },
  downloadTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  downloadSubtitle: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    marginTop: 2,
    lineHeight: 16,
  },
  downloadBtn: {
    width: '100%',
  },
});

