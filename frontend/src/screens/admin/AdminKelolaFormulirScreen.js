import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import {
  getAdminFormPengajuan,
  updateFieldAdmin,
  updateUrutanFieldsAdmin,
} from '../../api/pengajuan';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Badge from '../../components/Badge';
import Skeleton from '../../components/Skeleton';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import { colors, radius, spacing, typography, iconSizes, shadows } from '../../theme';

const TIPE_LABELS = {
  teks: 'Teks',
  teks_panjang: 'Teks Panjang',
  angka: 'Angka',
  email: 'Email',
  telepon: 'Telepon',
  pilihan: 'Pilihan',
  tanggal: 'Tanggal',
  berkas: 'Berkas',
};

export default function AdminKelolaFormulirScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const [pengaturan, setPengaturan] = useState(null);
  const [fields, setFields] = useState([]);
  const [initialOrderIds, setInitialOrderIds] = useState([]);
  const [savingUrutan, setSavingUrutan] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  // Akses penuh untuk pengelola (relawan, pengurus, super_admin)
  const isAuthorized = user?.role === 'admin_relawan' || user?.role === 'admin_pengurus' || user?.role === 'super_admin';

  const loadData = useCallback(async () => {
    if (!isAuthorized) {
      setLoading(false);
      return;
    }
    try {
      setError(null);
      const data = await getAdminFormPengajuan();
      if (data) {
        setPengaturan(data.pengaturan || null);
        const sortedFields = [...(data.fields || [])].sort(
          (a, b) => (a.urutan || 0) - (b.urutan || 0)
        );
        setFields(sortedFields);
        setInitialOrderIds(sortedFields.map((f) => f.id));
      }
    } catch (err) {
      if (err.response && err.response.status === 403) {
        setError('Akses ditolak. Fitur ini hanya untuk Admin Pengurus PKBH.');
      } else {
        setError(err.message || 'Gagal memuat konfigurasi formulir.');
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [isAuthorized]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  // Cek apakah urutan berubah dari urutan server awal
  const isOrderChanged = useMemo(() => {
    if (fields.length !== initialOrderIds.length) return false;
    return fields.some((f, idx) => f.id !== initialOrderIds[idx]);
  }, [fields, initialOrderIds]);

  // Geser urutan ke atas
  const handleMoveUp = (index) => {
    if (index <= 0) return;
    const newFields = [...fields];
    const temp = newFields[index - 1];
    newFields[index - 1] = newFields[index];
    newFields[index] = temp;
    setFields(newFields);
  };

  // Geser urutan ke bawah
  const handleMoveDown = (index) => {
    if (index >= fields.length - 1) return;
    const newFields = [...fields];
    const temp = newFields[index + 1];
    newFields[index + 1] = newFields[index];
    newFields[index] = temp;
    setFields(newFields);
  };

  // Simpan perubahan urutan
  const handleSaveUrutan = async () => {
    try {
      setSavingUrutan(true);
      const ids = fields.map((f) => f.id);
      await updateUrutanFieldsAdmin(ids);
      setInitialOrderIds(ids);
      Alert.alert('Sukses', 'Perubahan disimpan');
    } catch (err) {
      Alert.alert('Gagal', err.friendlyMessage || 'Gagal menyimpan urutan kolom formulir.');
    } finally {
      setSavingUrutan(false);
    }
  };

  // Reset perubahan urutan
  const handleResetUrutan = () => {
    const map = new Map(fields.map((f) => [f.id, f]));
    const restored = initialOrderIds.map((id) => map.get(id)).filter(Boolean);
    setFields(restored);
  };

  // Saklar toggle aktif langsung menyimpan
  const handleToggleAktif = async (field, newVal) => {
    if (field.inti) {
      Alert.alert('Informasi', 'Kolom inti sistem selalu aktif.');
      return;
    }
    const previousFields = [...fields];
    // Optimistic update
    setFields((prev) =>
      prev.map((f) => (f.id === field.id ? { ...f, aktif: newVal } : f))
    );
    setTogglingId(field.id);
    try {
      await updateFieldAdmin(field.id, { aktif: newVal });
      Alert.alert('Sukses', 'Perubahan disimpan');
    } catch (err) {
      // Rollback
      setFields(previousFields);
      Alert.alert('Gagal', err.friendlyMessage || 'Gagal mengubah status aktif kolom.');
    } finally {
      setTogglingId(null);
    }
  };

  if (!isAuthorized) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.headerBar}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={iconSizes.md} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Kelola Formulir</Text>
          <View style={styles.headerRightSpacer} />
        </View>
        <View style={styles.forbiddenContainer}>
          <Ionicons name="lock-closed-outline" size={iconSizes.xxl} color={colors.danger} />
          <Text style={styles.forbiddenTitle}>Akses Khusus Admin Pengurus</Text>
          <Text style={styles.forbiddenText}>
            Hanya Admin Pengurus PKBH yang memiliki kewenangan untuk mengatur dan mengubah kolom formulir permohonan.
          </Text>
          <Button
            title="Kembali"
            variant="outline"
            onPress={() => navigation.goBack()}
            style={{ marginTop: spacing.lg }}
          />
        </View>
      </View>
    );
  }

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
        <Text style={styles.headerTitle}>Kelola Formulir Pengajuan</Text>
        <TouchableOpacity
          style={styles.headerActionBtn}
          onPress={() =>
            navigation.navigate('AdminPratinjauForm', { fields, pengaturan })
          }
          activeOpacity={0.7}
        >
          <Ionicons name="eye-outline" size={iconSizes.sm} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {/* Tombol Aksi Cepat Atas */}
      <View style={styles.actionBar}>
        <TouchableOpacity
          style={styles.actionBtnPrimary}
          onPress={() => navigation.navigate('AdminEditField', { isEdit: false })}
          activeOpacity={0.8}
        >
          <Ionicons name="add-circle" size={iconSizes.sm} color={colors.white} />
          <Text style={styles.actionBtnPrimaryText}>Tambah Kolom</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionBtnSecondary}
          onPress={() =>
            navigation.navigate('AdminPengaturanForm', { pengaturan })
          }
          activeOpacity={0.8}
        >
          <Ionicons name="settings-outline" size={iconSizes.xs} color={colors.primary} />
          <Text style={styles.actionBtnSecondaryText}>Pengaturan</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionBtnSecondary}
          onPress={() =>
            navigation.navigate('AdminPratinjauForm', { fields, pengaturan })
          }
          activeOpacity={0.8}
        >
          <Ionicons name="eye-outline" size={iconSizes.xs} color={colors.primary} />
          <Text style={styles.actionBtnSecondaryText}>Pratinjau</Text>
        </TouchableOpacity>
      </View>

      {/* Spanduk Perubahan Urutan */}
      {isOrderChanged && (
        <View style={styles.orderBanner}>
          <View style={styles.orderBannerLeft}>
            <Ionicons name="swap-vertical" size={iconSizes.sm} color={colors.warningText} />
            <Text style={styles.orderBannerText}>Urutan kolom telah diubah</Text>
          </View>
          <View style={styles.orderBannerActions}>
            <TouchableOpacity
              style={styles.orderCancelBtn}
              onPress={handleResetUrutan}
              disabled={savingUrutan}
            >
              <Text style={styles.orderCancelBtnText}>Batal</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.orderSaveBtn}
              onPress={handleSaveUrutan}
              disabled={savingUrutan}
            >
              {savingUrutan ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <Text style={styles.orderSaveBtnText}>Simpan Urutan</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {loading ? (
        <View style={styles.loadingWrapper}>
          <Skeleton width="100%" height={90} style={{ marginBottom: spacing.sm }} />
          <Skeleton width="100%" height={90} style={{ marginBottom: spacing.sm }} />
          <Skeleton width="100%" height={90} style={{ marginBottom: spacing.sm }} />
          <Skeleton width="100%" height={90} />
        </View>
      ) : error ? (
        <View style={styles.errorWrapper}>
          <ErrorState message={error} onRetry={loadData} />
        </View>
      ) : fields.length === 0 ? (
        <View style={styles.emptyWrapper}>
          <EmptyState
            title="Belum Ada Kolom"
            message="Formulir belum memiliki kolom pertanyaan. Tambahkan kolom pertama sekarang."
            actionTitle="Tambah Kolom"
            onAction={() => navigation.navigate('AdminEditField', { isEdit: false })}
          />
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
          <Text style={styles.listSubtitle}>
            Daftar Kolom Pertanyaan ({fields.length}):
          </Text>

          {fields.map((field, index) => {
            const isFirst = index === 0;
            const isLast = index === fields.length - 1;
            const isToggling = togglingId === field.id;

            return (
              <TouchableOpacity
                key={field.id}
                style={[
                  styles.fieldCard,
                  !field.aktif ? styles.fieldCardInactive : null,
                ]}
                onPress={() =>
                  navigation.navigate('AdminEditField', { field, isEdit: true })
                }
                activeOpacity={0.85}
              >
                {/* Baris Atas: Label Kolom & Tombol Naik/Turun */}
                <View style={styles.fieldCardHeader}>
                  <View style={styles.fieldTitleBox}>
                    <Text style={styles.fieldUrutanBadge}>#{index + 1}</Text>
                    <Text
                      style={[
                        styles.fieldLabelText,
                        !field.aktif ? styles.fieldLabelInactive : null,
                      ]}
                      numberOfLines={2}
                    >
                      {field.label}
                    </Text>
                  </View>

                  {/* Tombol Reorder */}
                  <View style={styles.reorderGroup}>
                    <TouchableOpacity
                      style={[styles.reorderBtn, isFirst && styles.reorderBtnDisabled]}
                      onPress={() => handleMoveUp(index)}
                      disabled={isFirst}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons
                        name="chevron-up"
                        size={iconSizes.sm}
                        color={isFirst ? colors.border : colors.primary}
                      />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.reorderBtn, isLast && styles.reorderBtnDisabled]}
                      onPress={() => handleMoveDown(index)}
                      disabled={isLast}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <Ionicons
                        name="chevron-down"
                        size={iconSizes.sm}
                        color={isLast ? colors.border : colors.primary}
                      />
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Baris Tengah: Lencana & Kategori */}
                <View style={styles.badgeRow}>
                  {/* Lencana Tipe */}
                  <View style={styles.tipePill}>
                    <Ionicons
                      name={
                        field.tipe === 'berkas'
                          ? 'attach'
                          : field.tipe === 'pilihan'
                          ? 'list'
                          : field.tipe === 'tanggal'
                          ? 'calendar-outline'
                          : field.tipe === 'angka'
                          ? 'calculator-outline'
                          : 'document-text-outline'
                      }
                      size={iconSizes.xxs}
                      color={colors.primary}
                    />
                    <Text style={styles.tipePillText}>
                      {TIPE_LABELS[field.tipe] || field.tipe}
                    </Text>
                  </View>

                  {/* Lencana Inti */}
                  {field.inti ? (
                    <View style={styles.intiPill}>
                      <Ionicons name="shield-checkmark" size={iconSizes.xxs} color={colors.primaryDark} />
                      <Text style={styles.intiPillText}>Kolom Inti</Text>
                    </View>
                  ) : null}

                  {/* Lencana Wajib */}
                  {field.wajib ? (
                    <View style={styles.wajibPill}>
                      <Text style={styles.wajibPillText}>Wajib</Text>
                    </View>
                  ) : (
                    <View style={styles.opsionalPill}>
                      <Text style={styles.opsionalPillText}>Opsional</Text>
                    </View>
                  )}

                  {/* Lencana Banyak Berkas */}
                  {field.tipe === 'berkas' && field.banyak ? (
                    <View style={styles.banyakPill}>
                      <Text style={styles.banyakPillText}>Banyak File (Maks 5)</Text>
                    </View>
                  ) : null}

                  {/* Lencana Nonaktif */}
                  {!field.aktif ? (
                    <View style={styles.nonaktifPill}>
                      <Text style={styles.nonaktifPillText}>Nonaktif</Text>
                    </View>
                  ) : null}
                </View>

                {/* Petunjuk Pengisian bila ada */}
                {field.petunjuk ? (
                  <Text style={styles.petunjukText} numberOfLines={1}>
                    Petunjuk: {field.petunjuk}
                  </Text>
                ) : null}

                {/* Pembatas Card */}
                <View style={styles.cardDivider} />

                {/* Baris Bawah: Saklar Aktif & Tombol Ubah */}
                <View style={styles.fieldCardFooter}>
                  <View style={styles.switchContainer}>
                    <Text style={styles.switchLabel}>
                      Status: {field.aktif ? 'Aktif' : 'Nonaktif'}
                    </Text>
                    {isToggling ? (
                      <ActivityIndicator size="small" color={colors.primary} style={{ marginLeft: spacing.xs }} />
                    ) : (
                      <Switch
                        value={Boolean(field.aktif)}
                        onValueChange={(val) => handleToggleAktif(field, val)}
                        disabled={Boolean(field.inti)}
                        trackColor={{ false: colors.border, true: colors.primaryLight }}
                        thumbColor={field.aktif ? colors.primary : colors.muted}
                      />
                    )}
                  </View>

                  <View style={styles.editActionRow}>
                    <Text style={styles.editActionText}>Ubah</Text>
                    <Ionicons name="chevron-forward" size={iconSizes.xs} color={colors.primary} />
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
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
    flex: 1,
    textAlign: 'center',
    marginHorizontal: spacing.xs,
  },
  headerRightSpacer: {
    width: 40,
  },
  headerActionBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
  },
  actionBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  actionBtnPrimary: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    gap: 4,
  },
  actionBtnPrimaryText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  actionBtnSecondary: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
    gap: 4,
  },
  actionBtnSecondaryText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
  },
  orderBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.warningBg,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.warningBorder,
  },
  orderBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flex: 1,
  },
  orderBannerText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.warningText,
  },
  orderBannerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  orderCancelBtn: {
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
  },
  orderCancelBtnText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.semibold,
    color: colors.muted,
  },
  orderSaveBtn: {
    paddingVertical: 4,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
  },
  orderSaveBtnText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  loadingWrapper: {
    padding: spacing.base,
  },
  errorWrapper: {
    padding: spacing.base,
    flex: 1,
    justifyContent: 'center',
  },
  emptyWrapper: {
    flex: 1,
    justifyContent: 'center',
  },
  scrollContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxl,
  },
  listSubtitle: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing.sm,
  },
  fieldCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.sm,
  },
  fieldCardInactive: {
    opacity: 0.65,
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.border,
  },
  fieldCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  fieldTitleBox: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: spacing.sm,
    gap: spacing.xs,
  },
  fieldUrutanBadge: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.muted,
    backgroundColor: colors.borderLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  fieldLabelText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
    flex: 1,
  },
  fieldLabelInactive: {
    color: colors.muted,
  },
  reorderGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  reorderBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reorderBtnDisabled: {
    opacity: 0.35,
    borderColor: colors.borderLight,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginTop: spacing.xs,
  },
  tipePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.sm,
    gap: 3,
  },
  tipePillText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
  },
  intiPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.badgeProcessBg,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.sm,
    gap: 3,
  },
  intiPillText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.badgeProcessText,
  },
  wajibPill: {
    backgroundColor: colors.badgeRejectBg,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  wajibPillText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.badgeRejectText,
  },
  opsionalPill: {
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  opsionalPillText: {
    fontSize: typography.size.xxs,
    color: colors.muted,
  },
  banyakPill: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  banyakPillText: {
    fontSize: typography.size.xxs,
    color: colors.textSecondary,
  },
  nonaktifPill: {
    backgroundColor: colors.border,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  nonaktifPillText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.semibold,
    color: colors.muted,
  },
  petunjukText: {
    fontSize: typography.size.xs,
    color: colors.muted,
    fontStyle: 'italic',
    marginTop: spacing.xs,
  },
  cardDivider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginVertical: spacing.sm,
  },
  fieldCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  switchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  switchLabel: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.medium,
    color: colors.textSecondary,
  },
  editActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  editActionText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
  },
  forbiddenContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  forbiddenTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.danger,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  forbiddenText: {
    fontSize: typography.size.sm,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: typography.lineHeight.normal,
  },
});

