import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  Alert,
  TouchableOpacity,
  RefreshControl,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { getStrukturPkbh, deleteStrukturPkbh } from '../../api/pkbh';
import { DEFAULT_STRUKTUR_PKBH } from '../../data/defaultPkbhData';
import { DEFAULT_FOTO_KETUA } from '../../config';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Badge from '../../components/Badge';
import Skeleton from '../../components/Skeleton';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import { colors, radius, spacing, typography, iconSizes, shadows } from '../../theme';

export default function AdminKelolaStrukturScreen({ navigation }) {
  const insets = useSafeAreaInsets();

  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const fetchStruktur = useCallback(async () => {
    try {
      setError(null);
      const data = await getStrukturPkbh();
      const list = Array.isArray(data) && data.length > 0 ? [...data] : [...DEFAULT_STRUKTUR_PKBH];
      // Urutkan berdasarkan urutan (ascending)
      list.sort((a, b) => (Number(a.urutan) || 0) - (Number(b.urutan) || 0));
      setMembers(list);
    } catch (err) {
      // Jika server offline, gunakan struktur kepengurusan resmi bawaan
      setMembers([...DEFAULT_STRUKTUR_PKBH]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // Muat ulang setiap kali layar kembali aktif (focus)
  useFocusEffect(
    useCallback(() => {
      fetchStruktur();
    }, [fetchStruktur])
  );

  const onRefresh = () => {
    setRefreshing(true);
    fetchStruktur();
  };

  const handleTambah = () => {
    navigation.navigate('AdminFormStruktur', { member: null });
  };

  const handleUbah = (item) => {
    navigation.navigate('AdminFormStruktur', { member: item });
  };

  const handleKonfirmasiHapus = (item) => {
    const msg = `Apakah Anda yakin ingin menghapus "${item.nama}" dari struktur pengurus?`;
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm(`Konfirmasi Hapus\n\n${msg}`)) {
        prosesHapus(item.id);
      }
    } else {
      Alert.alert('Konfirmasi Hapus', msg, [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: () => prosesHapus(item.id),
        },
      ]);
    }
  };

  const prosesHapus = async (id) => {
    try {
      setDeletingId(id);
      await deleteStrukturPkbh(id);
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.alert('Berhasil: Anggota berhasil dihapus.');
      } else {
        Alert.alert('Berhasil', 'Anggota berhasil dihapus.');
      }
      fetchStruktur();
    } catch (err) {
      const errMsg = err.friendlyMessage || 'Terjadi kesalahan saat menghapus.';
      if (Platform.OS === 'web' && typeof window !== 'undefined') {
        window.alert(`Gagal Menghapus: ${errMsg}`);
      } else {
        Alert.alert('Gagal Menghapus', errMsg);
      }
    } finally {
      setDeletingId(null);
    }
  };

  const renderMemberItem = ({ item }) => {
    const isDeleting = deletingId === item.id;

    const isKetuaPerson =
      item.isKetua || (item.nama && item.nama.toLowerCase().includes('khoirudin'));
    const photoSource = item.foto_url
      ? { uri: item.foto_url }
      : isKetuaPerson
      ? DEFAULT_FOTO_KETUA
      : null;

    return (
      <Card style={styles.memberCard}>
        <View style={styles.memberHeaderRow}>
          {/* Avatar foto */}
          <View style={styles.avatarContainer}>
            {photoSource ? (
              <Image source={photoSource} style={styles.avatarImage} resizeMode="cover" />
            ) : (
              <View style={styles.avatarFallback}>
                <Ionicons name="person" size={iconSizes.lg} color={colors.primary} />
              </View>
            )}
          </View>

          {/* Info teks */}
          <View style={styles.infoContainer}>
            <View style={styles.badgeRow}>
              <Badge label={`Urutan #${item.urutan !== undefined ? item.urutan : '-'}`} status="process" />
              {item.kelompok ? (
                <Text style={styles.kelompokBadgeText} numberOfLines={1}>
                  {item.kelompok}
                </Text>
              ) : null}
            </View>

            <Text style={styles.namaText}>{item.nama}</Text>
            <Text style={styles.jabatanText}>{item.jabatan}</Text>
          </View>
        </View>

        <View style={styles.divider} />

        {/* Action Buttons */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.actionBtnEdit}
            onPress={() => handleUbah(item)}
            activeOpacity={0.7}
          >
            <Ionicons name="create-outline" size={iconSizes.sm} color={colors.primary} />
            <Text style={styles.actionBtnEditText}>Ubah</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionBtnDelete}
            onPress={() => handleKonfirmasiHapus(item)}
            disabled={isDeleting}
            activeOpacity={0.7}
          >
            <Ionicons name="trash-outline" size={iconSizes.sm} color={colors.danger} />
            <Text style={styles.actionBtnDeleteText}>
              {isDeleting ? 'Menghapus...' : 'Hapus'}
            </Text>
          </TouchableOpacity>
        </View>
      </Card>
    );
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate('AdminRoot'))}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={iconSizes.md} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Kelola Struktur PKBH</Text>
        <View style={styles.headerRightSpacer} />
      </View>

      {/* Bar Tombol Tambah */}
      <View style={styles.topActionBar}>
        <Button
          title="Tambah Anggota"
          variant="primary"
          size="md"
          icon={<Ionicons name="add" size={iconSizes.sm} color={colors.white} />}
          onPress={handleTambah}
          style={styles.tambahButton}
        />
      </View>

      {loading ? (
        <View style={styles.loadingWrapper}>
          <Skeleton width="100%" height={90} style={{ marginBottom: spacing.sm }} />
          <Skeleton width="100%" height={90} style={{ marginBottom: spacing.sm }} />
          <Skeleton width="100%" height={90} />
        </View>
      ) : error ? (
        <View style={styles.errorWrapper}>
          <ErrorState message={error} onRetry={fetchStruktur} />
        </View>
      ) : members.length === 0 ? (
        <View style={styles.emptyWrapper}>
          <EmptyState
            message="Belum ada anggota dalam struktur organisasi."
            icon="people-outline"
          />
        </View>
      ) : (
        <FlatList
          data={members}
          keyExtractor={(item) => String(item.id || item.nama)}
          renderItem={renderMemberItem}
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
  },
  headerRightSpacer: {
    width: 40,
  },
  topActionBar: {
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  tambahButton: {
    width: '100%',
  },
  loadingWrapper: {
    padding: spacing.base,
  },
  errorWrapper: {
    padding: spacing.base,
  },
  emptyWrapper: {
    padding: spacing.xl,
  },
  listContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxxl,
  },
  memberCard: {
    marginBottom: spacing.md,
    padding: spacing.base,
  },
  memberHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    overflow: 'hidden',
    backgroundColor: colors.surfaceAlt,
    marginRight: spacing.md,
  },
  avatarImage: {
    width: '100%',
    height: '100%',
  },
  avatarFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoContainer: {
    flex: 1,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xxs,
  },
  kelompokBadgeText: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    fontWeight: typography.weight.semibold,
  },
  namaText: {
    fontSize: typography.size.base,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  jabatanText: {
    fontSize: typography.size.xs,
    color: colors.primaryDark,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginVertical: spacing.sm,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.base,
  },
  actionBtnEdit: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  actionBtnEditText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
  },
  actionBtnDelete: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  actionBtnDeleteText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.danger,
  },
});

