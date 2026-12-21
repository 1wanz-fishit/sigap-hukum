import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { getAdminFormPengajuan, getFormPengajuan } from '../../api/pengajuan';
import DynamicForm from '../../components/DynamicForm';
import Card from '../../components/Card';
import Skeleton from '../../components/Skeleton';
import ErrorState from '../../components/ErrorState';
import { colors, radius, spacing, typography, iconSizes } from '../../theme';

export default function AdminPratinjauFormScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const routeParams = route.params || {};

  const [loading, setLoading] = useState(!routeParams.fields);
  const [error, setError] = useState(null);
  const [fields, setFields] = useState(routeParams.fields || []);
  const [pengaturan, setPengaturan] = useState(routeParams.pengaturan || null);

  // State simulasi interaksi form dalam pratinjau
  const [formValues, setFormValues] = useState({});
  const [formFiles, setFormFiles] = useState({});

  useEffect(() => {
    if (!routeParams.fields || routeParams.fields.length === 0) {
      loadData();
    }
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      let data = null;
      try {
        data = await getAdminFormPengajuan();
      } catch (e) {
        if (e?.response?.status === 403) {
          data = await getFormPengajuan();
        } else {
          throw e;
        }
      }
      if (data) {
        setPengaturan(data.pengaturan || null);
        setFields(data.fields || []);
      }
    } catch (err) {
      setError(err.message || 'Gagal memuat pratinjau formulir.');
    } finally {
      setLoading(false);
    }
  };

  const handleFieldChange = (kunci, value) => {
    setFormValues((prev) => ({
      ...prev,
      [kunci]: value,
    }));
  };

  const handleFilesChange = (kunci, files) => {
    setFormFiles((prev) => ({
      ...prev,
      [kunci]: files,
    }));
  };

  // Hanya tampilkan kolom yang statusnya aktif (aktif !== false)
  const activeFields = fields
    .filter((f) => f.aktif !== false)
    .sort((a, b) => (a.urutan || 0) - (b.urutan || 0));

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
        <Text style={styles.headerTitle}>Pratinjau Formulir</Text>
        <View style={styles.headerRightSpacer} />
      </View>

      {/* Spanduk Pratinjau Tampilan Pelapor */}
      <View style={styles.previewBanner}>
        <Ionicons name="eye" size={iconSizes.sm} color={colors.primary} />
        <View style={styles.previewBannerTextContainer}>
          <Text style={styles.previewBannerTitle}>Pratinjau tampilan pelapor</Text>
          <Text style={styles.previewBannerSubtitle}>
            Ini adalah tampilan nyata yang akan dilihat dan diisi oleh masyarakat/pelapor. Tombol kirim sengaja ditiadakan dalam mode pratinjau.
          </Text>
        </View>
      </View>

      {loading ? (
        <View style={styles.loadingWrapper}>
          <Skeleton width="100%" height={80} style={{ marginBottom: spacing.md }} />
          <Skeleton width="100%" height={120} style={{ marginBottom: spacing.md }} />
          <Skeleton width="100%" height={120} />
        </View>
      ) : error ? (
        <View style={styles.errorWrapper}>
          <ErrorState message={error} onRetry={loadData} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Kartu Header Pengaturan (Judul & Catatan Persyaratan) */}
          <Card style={styles.noteCard}>
            <View style={styles.noteHeaderRow}>
              <Ionicons name="information-circle" size={iconSizes.md} color={colors.primary} />
              <Text style={styles.noteTitle}>
                {pengaturan?.judul || 'Formulir Permohonan Layanan Bantuan Hukum'}
              </Text>
            </View>
            <Text style={styles.noteText}>
              {pengaturan?.catatan ||
                'Mohon lengkapi formulir permohonan berikut dengan data yang sebenar-benarnya. Tim PKBH UINSSC akan menjaga kerahasiaan identitas dan data perkara Anda.'}
            </Text>
          </Card>

          {/* Form Dinamis dengan Seluruh Kolom Aktif */}
          <DynamicForm
            fields={activeFields}
            values={formValues}
            onChange={handleFieldChange}
            errors={{}}
            files={formFiles}
            onFilesChange={handleFilesChange}
            disabled={false}
          />

          {/* Catatan Bawah Mode Pratinjau */}
          <View style={styles.bottomNoteCard}>
            <Ionicons name="checkmark-done-circle-outline" size={iconSizes.sm} color={colors.muted} />
            <Text style={styles.bottomNoteText}>
              Total {activeFields.length} kolom aktif ditampilkan.
            </Text>
          </View>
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
  previewBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.surfaceAlt,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  previewBannerTextContainer: {
    flex: 1,
  },
  previewBannerTitle: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  previewBannerSubtitle: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    lineHeight: 14,
    marginTop: 2,
  },
  loadingWrapper: {
    padding: spacing.base,
  },
  errorWrapper: {
    flex: 1,
    padding: spacing.base,
    justifyContent: 'center',
  },
  scrollContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxl,
  },
  noteCard: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.borderLight,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  noteHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  noteTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    flex: 1,
  },
  noteText: {
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    lineHeight: typography.lineHeight.normal,
  },
  bottomNoteCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.lg,
  },
  bottomNoteText: {
    fontSize: typography.size.xs,
    color: colors.muted,
  },
});

