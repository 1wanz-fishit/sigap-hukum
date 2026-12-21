import React, { useState, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  ActivityIndicator,
  RefreshControl,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import {
  getAdminFormPengajuan,
  updateFieldAdmin,
  updateUrutanFieldsAdmin,
  deleteFieldAdmin,
} from '../../api/pengajuan';
import Button from '../../components/Button';
import Skeleton from '../../components/Skeleton';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import FeedbackModal from '../../components/FeedbackModal';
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

const WEB_POINTER = Platform.select({
  web: { cursor: 'pointer', transition: 'all 0.15s ease' },
  default: {},
});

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
  const [togglingWajibId, setTogglingWajibId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  // Modal Feedback & Konfirmasi Hapus (Web & Mobile)
  const [feedback, setFeedback] = useState({
    visible: false,
    title: '',
    message: '',
    type: 'info',
    confirmText: null,
    cancelText: 'Batal',
    isDestructive: false,
    onConfirm: null,
  });

  const showNotice = useCallback((title, message, type = 'info') => {
    setFeedback({
      visible: true,
      title,
      message,
      type,
      confirmText: null,
      cancelText: 'Batal',
      isDestructive: false,
      onConfirm: null,
    });
  }, []);

  const showConfirm = useCallback((title, message, onConfirm, confirmText = 'Ya, Hapus') => {
    setFeedback({
      visible: true,
      title,
      message,
      type: 'confirm',
      confirmText,
      cancelText: 'Batal',
      isDestructive: true,
      onConfirm,
    });
  }, []);

  // Seluruh peran pengelola/admin (pengurus, relawan, super_admin) dapat mengelola kolom formulir
  const canManage =
    user?.role === 'admin_pengurus' ||
    user?.role === 'admin_relawan' ||
    user?.role === 'super_admin';

  const loadData = useCallback(async () => {
    if (!canManage) {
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
      setError(err.friendlyMessage || err.message || 'Gagal memuat konfigurasi formulir.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [canManage]);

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
    if (!canManage || fields.length !== initialOrderIds.length) return false;
    return fields.some((f, idx) => f.id !== initialOrderIds[idx]);
  }, [canManage, fields, initialOrderIds]);

  const activeCount = useMemo(
    () => fields.filter((f) => f.aktif !== false).length,
    [fields]
  );

  const wajibCount = useMemo(
    () => fields.filter((f) => Boolean(f.wajib)).length,
    [fields]
  );

  // Geser urutan ke atas
  const handleMoveUp = (index) => {
    if (!canManage || index <= 0) return;
    const newFields = [...fields];
    const temp = newFields[index - 1];
    newFields[index - 1] = newFields[index];
    newFields[index] = temp;
    setFields(newFields);
  };

  // Geser urutan ke bawah
  const handleMoveDown = (index) => {
    if (!canManage || index >= fields.length - 1) return;
    const newFields = [...fields];
    const temp = newFields[index + 1];
    newFields[index + 1] = newFields[index];
    newFields[index] = temp;
    setFields(newFields);
  };

  // Simpan perubahan urutan
  const handleSaveUrutan = async () => {
    if (!canManage) return;
    try {
      setSavingUrutan(true);
      const ids = fields.map((f) => f.id);
      await updateUrutanFieldsAdmin(ids);
      setInitialOrderIds(ids);
      showNotice('Berhasil', 'Urutan kolom formulir berhasil diperbarui.', 'success');
    } catch (err) {
      showNotice('Gagal', err.friendlyMessage || 'Gagal menyimpan urutan kolom formulir.', 'error');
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

  // Saklar toggle Aktif / Nonaktif
  const handleToggleAktif = async (field, newVal) => {
    if (!canManage) return;
    if (field.inti) {
      showNotice('Kolom Inti Sistem', 'Kolom inti selalu aktif dan tidak dapat dinonaktifkan.', 'info');
      return;
    }
    const previousFields = [...fields];
    setFields((prev) =>
      prev.map((f) => (f.id === field.id ? { ...f, aktif: newVal } : f))
    );
    setTogglingId(field.id);
    try {
      await updateFieldAdmin(field.id, { aktif: newVal });
      showNotice(
        'Status Diperbarui',
        `Kolom "${field.label}" sekarang ${newVal ? 'aktif' : 'nonaktif'}.`,
        'success'
      );
    } catch (err) {
      setFields(previousFields);
      showNotice('Gagal', err.friendlyMessage || 'Gagal mengubah status aktif kolom.', 'error');
    } finally {
      setTogglingId(null);
    }
  };

  // Saklar toggle Wajib / Opsional (bisa langsung diatur dari daftar!)
  const handleToggleWajib = async (field, newVal) => {
    if (!canManage) return;
    if (field.inti) {
      showNotice('Kolom Inti Sistem', 'Kolom inti selalu wajib diisi oleh pelapor.', 'info');
      return;
    }
    const previousFields = [...fields];
    setFields((prev) =>
      prev.map((f) => (f.id === field.id ? { ...f, wajib: newVal } : f))
    );
    setTogglingWajibId(field.id);
    try {
      await updateFieldAdmin(field.id, { wajib: newVal });
      showNotice(
        'Pengaturan Diperbarui',
        `Kolom "${field.label}" sekarang bersifat ${newVal ? 'Wajib Diisi' : 'Opsional (Tidak Wajib)'}.`,
        'success'
      );
    } catch (err) {
      setFields(previousFields);
      showNotice('Gagal', err.friendlyMessage || 'Gagal mengubah status wajib kolom.', 'error');
    } finally {
      setTogglingWajibId(null);
    }
  };

  // Hapus Kolom langsung dari kartu daftar
  const handleRequestDeleteField = (field) => {
    if (field.inti) {
      showNotice('Kolom Inti Sistem', 'Kolom inti tidak dapat dihapus.', 'warning');
      return;
    }

    showConfirm(
      'Hapus Kolom Formulir',
      `Apakah Anda yakin ingin menghapus kolom "${field.label}"? Data pengajuan lama tetap aman tersimpan.`,
      async () => {
        try {
          setDeletingId(field.id);
          await deleteFieldAdmin(field.id);
          setFields((prev) => prev.filter((f) => f.id !== field.id));
          setInitialOrderIds((prev) => prev.filter((id) => id !== field.id));
          showNotice('Kolom Dihapus', `Kolom "${field.label}" berhasil dihapus dari formulir.`, 'success');
        } catch (err) {
          const msg =
            err.response?.data?.message ||
            err.friendlyMessage ||
            err.message ||
            'Gagal menghapus kolom formulir.';
          showNotice('Gagal Menghapus', msg, 'error');
        } finally {
          setDeletingId(null);
        }
      },
      'Ya, Hapus'
    );
  };

  if (!canManage) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.headerBar}>
          <View style={styles.headerInner}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
              activeOpacity={0.7}
            >
              <Ionicons name="arrow-back" size={iconSizes.md} color={colors.primaryDark} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Kelola Formulir</Text>
            <View style={styles.headerRightSpacer} />
          </View>
        </View>
        <View style={styles.forbiddenContainer}>
          <View style={styles.forbiddenIconCircle}>
            <Ionicons name="lock-closed" size={iconSizes.xl} color={colors.danger} />
          </View>
          <Text style={styles.forbiddenTitle}>Akses Terbatas</Text>
          <Text style={styles.forbiddenText}>
            Hanya Admin PKBH yang dapat mengelola susunan formulir permohonan.
          </Text>
          <Button
            title="Kembali"
            variant="outline"
            onPress={() => navigation.goBack()}
            style={{ marginTop: spacing.lg, minWidth: 160 }}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header Bar (tanpa ikon mata duplikat — tombol Pratinjau ada di bar aksi di bawah) */}
      <View style={styles.headerBar}>
        <View style={styles.headerInner}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={iconSizes.md} color={colors.primaryDark} />
          </TouchableOpacity>
          <View style={styles.headerTitleWrap}>
            <Text style={styles.headerTitle}>Kelola Formulir Pengajuan</Text>
            <Text style={styles.headerSubtitle}>
              {fields.length > 0
                ? `${activeCount} aktif • ${wajibCount} wajib dari ${fields.length} kolom`
                : 'Konfigurasi kolom dinamis'}
            </Text>
          </View>
          <View style={styles.headerRightSpacer} />
        </View>
      </View>

      {/* Tombol Aksi Cepat Atas (Tambah Kolom, Pengaturan, Pratinjau) */}
      <View style={styles.actionBarOuter}>
        <View style={styles.actionBar}>
          <TouchableOpacity
            style={styles.actionBtnPrimary}
            onPress={() => navigation.navigate('AdminEditField', { isEdit: false })}
            activeOpacity={0.85}
          >
            <Ionicons name="add-circle" size={iconSizes.sm} color={colors.white} />
            <Text style={styles.actionBtnPrimaryText}>Tambah Kolom</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtnSecondary}
            onPress={() =>
              navigation.navigate('AdminPengaturanForm', { pengaturan })
            }
            activeOpacity={0.85}
          >
            <Ionicons name="settings-outline" size={iconSizes.xs} color={colors.primary} />
            <Text style={styles.actionBtnSecondaryText}>Pengaturan</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtnSecondary}
            onPress={() =>
              navigation.navigate('AdminPratinjauForm', { fields, pengaturan })
            }
            activeOpacity={0.85}
          >
            <Ionicons name="eye-outline" size={iconSizes.xs} color={colors.primary} />
            <Text style={styles.actionBtnSecondaryText}>Pratinjau</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Spanduk Perubahan Urutan */}
      {isOrderChanged && (
        <View style={styles.orderBannerOuter}>
          <View style={styles.orderBanner}>
            <View style={styles.orderBannerLeft}>
              <Ionicons name="swap-vertical" size={iconSizes.sm} color={colors.goldDark} />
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
        </View>
      )}

      {loading ? (
        <View style={styles.loadingWrapper}>
          <Skeleton width="100%" height={100} style={{ marginBottom: spacing.sm, borderRadius: radius.lg }} />
          <Skeleton width="100%" height={100} style={{ marginBottom: spacing.sm, borderRadius: radius.lg }} />
          <Skeleton width="100%" height={100} style={{ marginBottom: spacing.sm, borderRadius: radius.lg }} />
          <Skeleton width="100%" height={100} style={{ borderRadius: radius.lg }} />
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
          <View style={styles.contentWrapper}>
            {/* Ringkasan Header Formulir */}
            {pengaturan?.judul ? (
              <View style={styles.summaryCard}>
                <View style={styles.summaryIconBox}>
                  <Ionicons name="document-text" size={20} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.summaryTitle}>{pengaturan.judul}</Text>
                  {pengaturan.catatan ? (
                    <Text style={styles.summaryNote} numberOfLines={2}>
                      {pengaturan.catatan}
                    </Text>
                  ) : null}
                </View>
              </View>
            ) : null}

            <Text style={styles.listSubtitle}>
              Daftar Kolom Pertanyaan ({fields.length}):
            </Text>

            {fields.map((field, index) => {
              const isFirst = index === 0;
              const isLast = index === fields.length - 1;
              const isToggling = togglingId === field.id;
              const isTogglingWajib = togglingWajibId === field.id;
              const isDeleting = deletingId === field.id;
              const isActiveField = field.aktif !== false;
              const isWajibField = Boolean(field.wajib);
              const isIntiField = Boolean(field.inti);

              return (
                <View
                  key={field.id}
                  style={[
                    styles.fieldCard,
                    !isActiveField ? styles.fieldCardInactive : null,
                  ]}
                >
                  {/* Baris Atas: Urutan, Label Kolom & Tombol Naik/Turun */}
                  <View style={styles.fieldCardHeader}>
                    <View style={styles.fieldTitleBox}>
                      <Text style={styles.fieldUrutanBadge}>#{index + 1}</Text>
                      <Text
                        style={[
                          styles.fieldLabelText,
                          !isActiveField ? styles.fieldLabelInactive : null,
                        ]}
                        numberOfLines={2}
                      >
                        {field.label}
                      </Text>
                    </View>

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

                  {/* Baris Tengah: Lencana Tipe, Inti, Wajib/Opsional, Banyak File, Nonaktif */}
                  <View style={styles.badgeRow}>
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
                        size={iconSizes.xs}
                        color={colors.primary}
                      />
                      <Text style={styles.tipePillText}>
                        {TIPE_LABELS[field.tipe] || field.tipe}
                      </Text>
                    </View>

                    {isIntiField ? (
                      <View style={styles.intiPill}>
                        <Ionicons name="shield-checkmark" size={iconSizes.xs} color={colors.primaryDark} />
                        <Text style={styles.intiPillText}>Kolom Inti</Text>
                      </View>
                    ) : null}

                    {isWajibField ? (
                      <View style={styles.wajibPill}>
                        <Text style={styles.wajibPillText}>Wajib Diisi</Text>
                      </View>
                    ) : (
                      <View style={styles.opsionalPill}>
                        <Text style={styles.opsionalPillText}>Opsional</Text>
                      </View>
                    )}

                    {field.tipe === 'berkas' && field.banyak ? (
                      <View style={styles.banyakPill}>
                        <Text style={styles.banyakPillText}>Banyak File (Maks 5)</Text>
                      </View>
                    ) : null}

                    {!isActiveField ? (
                      <View style={styles.nonaktifPill}>
                        <Text style={styles.nonaktifPillText}>Nonaktif</Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Petunjuk Pengisian bila ada */}
                  {field.petunjuk ? (
                    <Text style={styles.petunjukText} numberOfLines={2}>
                      Petunjuk: {field.petunjuk}
                    </Text>
                  ) : null}

                  <View style={styles.cardDivider} />

                  {/* Baris Bawah: Kontrol Wajib/Aktif + Tombol Edit & Hapus */}
                  <View style={styles.fieldCardFooter}>
                    <View style={styles.togglesGroup}>
                      {/* Saklar Wajib Diisi / Tidak */}
                      <View style={styles.switchContainer}>
                        <Text style={styles.switchLabel}>Wajib</Text>
                        {isTogglingWajib ? (
                          <ActivityIndicator size="small" color={colors.primary} style={{ marginLeft: 4 }} />
                        ) : (
                          <Switch
                            value={isWajibField}
                            onValueChange={(val) => handleToggleWajib(field, val)}
                            disabled={isIntiField}
                            trackColor={{ false: colors.border, true: colors.goldBorder }}
                            thumbColor={isWajibField ? colors.goldDark : colors.muted}
                          />
                        )}
                      </View>

                      {/* Saklar Aktif / Nonaktif */}
                      <View style={styles.switchContainer}>
                        <Text style={styles.switchLabel}>Aktif</Text>
                        {isToggling ? (
                          <ActivityIndicator size="small" color={colors.primary} style={{ marginLeft: 4 }} />
                        ) : (
                          <Switch
                            value={isActiveField}
                            onValueChange={(val) => handleToggleAktif(field, val)}
                            disabled={isIntiField}
                            trackColor={{ false: colors.border, true: colors.primaryLight }}
                            thumbColor={isActiveField ? colors.primary : colors.muted}
                          />
                        )}
                      </View>
                    </View>

                    {/* Tombol Edit & Hapus */}
                    <View style={styles.cardActionButtons}>
                      <TouchableOpacity
                        style={styles.editBtnChip}
                        onPress={() =>
                          navigation.navigate('AdminEditField', { field, isEdit: true })
                        }
                        activeOpacity={0.8}
                      >
                        <Ionicons name="create-outline" size={14} color={colors.primary} />
                        <Text style={styles.editBtnChipText}>Edit</Text>
                      </TouchableOpacity>

                      {!isIntiField && (
                        <TouchableOpacity
                          style={styles.deleteBtnChip}
                          onPress={() => handleRequestDeleteField(field)}
                          disabled={isDeleting}
                          activeOpacity={0.8}
                        >
                          {isDeleting ? (
                            <ActivityIndicator size="small" color={colors.danger} />
                          ) : (
                            <>
                              <Ionicons name="trash-outline" size={14} color={colors.danger} />
                              <Text style={styles.deleteBtnChipText}>Hapus</Text>
                            </>
                          )}
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        </ScrollView>
      )}

      <FeedbackModal
        visible={feedback.visible}
        title={feedback.title}
        message={feedback.message}
        type={feedback.type}
        confirmText={feedback.confirmText}
        cancelText={feedback.cancelText}
        isDestructive={feedback.isDestructive}
        onConfirm={feedback.onConfirm}
        onClose={() => setFeedback((prev) => ({ ...prev, visible: false, onConfirm: null }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  headerBar: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    backgroundColor: colors.background,
    ...shadows.xs,
  },
  headerInner: {
    maxWidth: 860,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...WEB_POINTER,
  },
  headerTitleWrap: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: spacing.xs,
  },
  headerTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    textAlign: 'center',
  },
  headerSubtitle: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    marginTop: 1,
    fontWeight: typography.weight.medium,
  },
  headerRightSpacer: {
    width: 40,
  },
  actionBarOuter: {
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  actionBar: {
    maxWidth: 860,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  actionBtnPrimary: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 10,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    gap: 5,
    ...shadows.xs,
    ...WEB_POINTER,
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
    borderColor: colors.border,
    paddingVertical: 10,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.md,
    gap: 5,
    ...WEB_POINTER,
  },
  actionBtnSecondaryText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
  },
  orderBannerOuter: {
    backgroundColor: colors.goldLight,
    borderBottomWidth: 1,
    borderBottomColor: colors.goldBorder,
  },
  orderBanner: {
    maxWidth: 860,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
  },
  orderBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flex: 1,
  },
  orderBannerText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.goldDark,
  },
  orderBannerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  orderCancelBtn: {
    paddingVertical: 6,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    ...WEB_POINTER,
  },
  orderCancelBtnText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.semibold,
    color: colors.muted,
  },
  orderSaveBtn: {
    paddingVertical: 6,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    backgroundColor: colors.primary,
    ...WEB_POINTER,
  },
  orderSaveBtnText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  loadingWrapper: {
    padding: spacing.base,
    maxWidth: 860,
    width: '100%',
    alignSelf: 'center',
  },
  errorWrapper: {
    padding: spacing.base,
    flex: 1,
    justifyContent: 'center',
    maxWidth: 860,
    width: '100%',
    alignSelf: 'center',
  },
  emptyWrapper: {
    flex: 1,
    justifyContent: 'center',
    maxWidth: 860,
    width: '100%',
    alignSelf: 'center',
  },
  scrollContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxl,
  },
  contentWrapper: {
    maxWidth: 860,
    width: '100%',
    alignSelf: 'center',
  },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    ...shadows.xs,
  },
  summaryIconBox: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  summaryNote: {
    fontSize: typography.size.xs,
    color: colors.muted,
    marginTop: 2,
    lineHeight: 16,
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
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.sm,
  },
  fieldCardInactive: {
    opacity: 0.72,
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
    color: colors.primary,
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: 7,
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
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...WEB_POINTER,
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
    gap: 4,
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
    gap: 4,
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
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  togglesGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  switchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  switchLabel: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.textSecondary,
  },
  cardActionButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  editBtnChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.sm,
    ...WEB_POINTER,
  },
  editBtnChipText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  deleteBtnChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.dangerLight,
    borderWidth: 1,
    borderColor: colors.badgeRejectBg,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    borderRadius: radius.sm,
    ...WEB_POINTER,
  },
  deleteBtnChipText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.danger,
  },
  forbiddenContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  forbiddenIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.dangerLight,
    alignItems: 'center',
    justifyContent: 'center',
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
    maxWidth: 320,
  },
});
