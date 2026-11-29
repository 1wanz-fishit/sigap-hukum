import React, { useState, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  TextInput,
  ScrollView,
  RefreshControl,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { getLogAudit } from '../../api/logAktivitas';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import { colors, radius, spacing, typography, iconSizes } from '../../theme';

const ROLE_FILTERS = [
  'Semua Role',
  'Super Admin',
  'Admin Pengurus',
  'Admin Relawan',
];

const TANGGAL_FILTERS = [
  { key: 'all', label: 'Semua Waktu' },
  { key: 'today', label: 'Hari Ini' },
  { key: '7days', label: '7 Hari Terakhir' },
  { key: 'month', label: 'Bulan Ini' },
];

/** Hitung batas waktu untuk filter tanggal (ms) */
function getDateThreshold(key) {
  const now = Date.now();
  if (key === 'today') return now - 24 * 60 * 60 * 1000;
  if (key === '7days') return now - 7 * 24 * 60 * 60 * 1000;
  if (key === 'month') return now - 30 * 24 * 60 * 60 * 1000;
  return null;
}

export default function LogAktivitasScreen({ navigation }) {
  const insets = useSafeAreaInsets();

  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRole, setSelectedRole] = useState('Semua Role');
  const [selectedTanggal, setSelectedTanggal] = useState('all');
  const [refreshing, setRefreshing] = useState(false);

  // Modal Detail Log
  const [selectedLog, setSelectedLog] = useState(null);
  const [modalDetailVisible, setModalDetailVisible] = useState(false);

  const loadLogs = useCallback(async () => {
    try {
      const result = await getLogAudit({ page: 1 });
      setLogs(Array.isArray(result.data) ? result.data : []);
    } catch (_) {
      setLogs([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadLogs();
    }, [loadLogs])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadLogs();
  };

  // Filter & Search Logic
  const filteredLogs = useMemo(() => {
    return logs.filter((item) => {
      // Filter Role — mendukung field 'role' atau 'causer_type' dari Laravel
      const itemRole = (item.role || item.causer_type || '').toLowerCase();
      const matchRole =
        selectedRole === 'Semua Role' ||
        itemRole.includes(selectedRole.toLowerCase().replace(' ', '_'));

      // Filter Tanggal
      let matchTanggal = true;
      if (selectedTanggal !== 'all') {
        const threshold = getDateThreshold(selectedTanggal);
        const ts = item.created_at || item.timestamp;
        if (threshold && ts) {
          matchTanggal = new Date(ts).getTime() >= threshold;
        }
      }

      // Filter Query
      const q = searchQuery.toLowerCase().trim();
      const matchQuery =
        !q ||
        (item.user || item.causer_name || '').toLowerCase().includes(q) ||
        (item.aksi || item.description || item.event || '').toLowerCase().includes(q) ||
        (item.detail || item.properties || '').toString().toLowerCase().includes(q) ||
        (item.ip_address || '').toLowerCase().includes(q);

      return matchRole && matchTanggal && matchQuery;
    });
  }, [logs, selectedRole, selectedTanggal, searchQuery]);

  const getRoleBadgeColor = (role) => {
    const r = (role || '').toLowerCase();
    if (r.includes('super')) {
      return { bg: colors.badgeDitolakBg, text: colors.statusDitolak };
    }
    if (r.includes('pengurus')) {
      return { bg: colors.badgeProcessBg, text: colors.primary };
    }
    if (r.includes('relawan')) {
      return { bg: colors.badgeAmberBg, text: colors.statusAmber };
    }
    return { bg: colors.surfaceAlt, text: colors.textSecondary };
  };

  /** Normalisasi field log dari berbagai format Laravel audit */
  const normalizeLog = (item) => ({
    id: item.id,
    user: item.user || item.causer_name || 'Sistem',
    role: item.role || item.causer_type || '-',
    aksi: item.aksi || item.description || item.event || '-',
    detail: item.detail || (typeof item.properties === 'string' ? item.properties : JSON.stringify(item.properties || {})),
    timestamp: item.timestamp || item.created_at || '-',
    ip_address: item.ip_address || '-',
  });

  const renderLogItem = ({ item: rawItem }) => {
    const item = normalizeLog(rawItem);
    const roleStyle = getRoleBadgeColor(item.role);

    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => {
          setSelectedLog(item);
          setModalDetailVisible(true);
        }}
      >
        <Card style={styles.logCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.userColumn}>
              <Text style={styles.userName}>{item.user}</Text>
              <View style={[styles.roleBadge, { backgroundColor: roleStyle.bg }]}>
                <Text style={[styles.roleBadgeText, { color: roleStyle.text }]}>
                  {item.role}
                </Text>
              </View>
            </View>
            <Text style={styles.timestampText}>
              {item.timestamp ? String(item.timestamp).slice(0, 16).replace('T', ' ') : '-'}
            </Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.aksiRow}>
            <View style={styles.aksiDot} />
            <Text style={styles.aksiTitle}>{item.aksi}</Text>
          </View>

          <Text style={styles.detailText} numberOfLines={2}>
            {item.detail}
          </Text>

          <View style={styles.cardFooter}>
            <View style={styles.ipContainer}>
              <Ionicons name="hardware-chip-outline" size={iconSizes.xxs} color={colors.muted} />
              <Text style={styles.ipText}>IP: {item.ip_address}</Text>
            </View>
            <View style={styles.lihatDetailAction}>
              <Text style={styles.lihatDetailText}>Lihat Audit</Text>
              <Ionicons name="chevron-forward" size={iconSizes.xxs} color={colors.primary} />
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
        <View style={styles.headerTitleContainer}>
          <Text style={styles.headerTitle}>Log Aktivitas Sistem</Text>
          <Text style={styles.headerSubtitle}>Audit Trail & Keamanan Akses Pengurus</Text>
        </View>
        <TouchableOpacity
          style={styles.refreshButton}
          onPress={onRefresh}
          activeOpacity={0.7}
        >
          <Ionicons name="refresh" size={iconSizes.sm} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Bar Pencarian */}
      <View style={styles.searchContainer}>
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={iconSizes.xs} color={colors.muted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Cari nama admin, aksi, atau detail..."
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

      {/* Filter Role & Tanggal */}
      <View style={styles.filtersWrapper}>
        {/* Chip Filter Role */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterScroll}>
          {ROLE_FILTERS.map((r) => {
            const active = selectedRole === r;
            return (
              <TouchableOpacity
                key={r}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setSelectedRole(r)}
                activeOpacity={0.7}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {r}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Chip Filter Tanggal */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.filterScroll, { marginTop: 6 }]}>
          {TANGGAL_FILTERS.map((t) => {
            const active = selectedTanggal === t.key;
            return (
              <TouchableOpacity
                key={t.key}
                style={[styles.tanggalChip, active && styles.tanggalChipActive]}
                onPress={() => setSelectedTanggal(t.key)}
                activeOpacity={0.7}
              >
                <Text style={[styles.tanggalChipText, active && styles.tanggalChipTextActive]}>
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Info Jumlah Hasil */}
      <View style={styles.resultInfoRow}>
        <Text style={styles.resultInfoText}>
          Menampilkan <Text style={styles.resultInfoBold}>{filteredLogs.length}</Text> rekaman aktivitas
        </Text>
      </View>

      {/* List Audit Log */}
      {loading ? (
        <View style={styles.emptyContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.emptySubtitle}>Memuat log aktivitas...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredLogs}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderLogItem}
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
              <Ionicons name="document-text-outline" size={56} color={colors.muted} />
              <Text style={styles.emptyTitle}>Log Aktivitas Tidak Ditemukan</Text>
              <Text style={styles.emptySubtitle}>
                Tidak ada aktivitas yang sesuai dengan filter pencarian Anda.
              </Text>
            </View>
          }
        />
      )}

      {/* Modal Detail Log */}
      <Modal
        visible={modalDetailVisible}
        animationType="fade"
        transparent
        onRequestClose={() => setModalDetailVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <Ionicons name="shield-checkmark" size={iconSizes.sm} color={colors.primary} />
                <Text style={styles.modalHeaderTitle}>Rincian Log Audit Sistem</Text>
              </View>
              <TouchableOpacity
                onPress={() => setModalDetailVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Ionicons name="close" size={iconSizes.sm} color={colors.muted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalContentScroll} showsVerticalScrollIndicator={false}>
              <View style={styles.logDetailMetaBox}>
                <View style={styles.logMetaRow}>
                  <Text style={styles.logMetaLabel}>Pelaku Aksi:</Text>
                  <Text style={styles.logMetaValue}>{selectedLog?.user}</Text>
                </View>
                <View style={styles.logMetaRow}>
                  <Text style={styles.logMetaLabel}>Peran / Jabatan:</Text>
                  <Text style={styles.logMetaValue}>{selectedLog?.role}</Text>
                </View>
                <View style={styles.logMetaRow}>
                  <Text style={styles.logMetaLabel}>Waktu Kejadian:</Text>
                  <Text style={styles.logMetaValue}>{selectedLog?.timestamp}</Text>
                </View>
                <View style={styles.logMetaRow}>
                  <Text style={styles.logMetaLabel}>Alamat IP:</Text>
                  <Text style={styles.logMetaValue}>{selectedLog?.ip_address}</Text>
                </View>
              </View>

              <Text style={styles.detailSectionLabel}>Aksi yang Dijalankan:</Text>
              <View style={styles.aksiBoxHighlight}>
                <Text style={styles.aksiHighlightText}>{selectedLog?.aksi}</Text>
              </View>

              <Text style={[styles.detailSectionLabel, { marginTop: spacing.md }]}>
                Uraian & Keterangan Lengkap:
              </Text>
              <View style={styles.detailTextBox}>
                <Text style={styles.fullDetailText}>{selectedLog?.detail}</Text>
              </View>
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={styles.closeFullBtn}
                onPress={() => setModalDetailVisible(false)}
                activeOpacity={0.8}
              >
                <Text style={styles.closeFullBtnText}>Tutup Rincian</Text>
              </TouchableOpacity>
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
  refreshButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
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
  filtersWrapper: {
    paddingBottom: spacing.xs,
  },
  filterScroll: {
    paddingHorizontal: spacing.base,
    gap: spacing.xs,
  },
  filterChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.borderLight,
    backgroundColor: colors.surface,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterChipText: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    fontWeight: typography.weight.medium,
  },
  filterChipTextActive: {
    color: colors.white,
    fontWeight: typography.weight.bold,
  },
  tanggalChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
  },
  tanggalChipActive: {
    backgroundColor: colors.primaryLight,
  },
  tanggalChipText: {
    fontSize: typography.size.xxs,
    color: colors.textSecondary,
  },
  tanggalChipTextActive: {
    color: colors.white,
    fontWeight: typography.weight.bold,
  },
  resultInfoRow: {
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.xs,
  },
  resultInfoText: {
    fontSize: typography.size.xxs,
    color: colors.muted,
  },
  resultInfoBold: {
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  listContainer: {
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.xxxl,
    gap: spacing.sm,
  },
  logCard: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderColor: colors.borderLight,
    borderWidth: 1,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  userColumn: {
    flex: 1,
    marginRight: spacing.sm,
  },
  userName: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  roleBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.xs,
    marginTop: 2,
  },
  roleBadgeText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
  },
  timestampText: {
    fontSize: typography.size.xxs,
    color: colors.muted,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginVertical: spacing.xs,
  },
  aksiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  aksiDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
  },
  aksiTitle: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  detailText: {
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  ipContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  ipText: {
    fontSize: typography.size.xxs,
    color: colors.muted,
  },
  lihatDetailAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  lihatDetailText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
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
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    padding: spacing.base,
  },
  modalCard: {
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.lg,
    maxHeight: '85%',
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  modalHeaderTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  modalCloseBtn: {
    padding: 2,
  },
  modalContentScroll: {
    padding: spacing.base,
  },
  logDetailMetaBox: {
    backgroundColor: colors.surface,
    padding: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    gap: 4,
    marginBottom: spacing.md,
  },
  logMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  logMetaLabel: {
    fontSize: typography.size.xxs,
    color: colors.muted,
  },
  logMetaValue: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  detailSectionLabel: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.text,
    marginBottom: 4,
  },
  aksiBoxHighlight: {
    backgroundColor: colors.surfaceAlt,
    paddingVertical: 6,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  aksiHighlightText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  detailTextBox: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  fullDetailText: {
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  modalFooter: {
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  closeFullBtn: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    alignItems: 'center',
  },
  closeFullBtnText: {
    color: colors.white,
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
  },
});

