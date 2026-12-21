import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Image,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../context/AuthContext';
import { getProfilPkbh, getStrukturPkbh } from '../api/pkbh';
import { fetchPengajuanPelapor } from '../api/pengajuan';
import { DEFAULT_PROFIL_PKBH, DEFAULT_STRUKTUR_PKBH } from '../data/defaultPkbhData';
import { getDaftarLayanan, DEFAULT_LAYANAN_LIST } from '../data/kontenLayananStore';
import { DEFAULT_FOTO_KETUA, DEFAULT_STRUKTUR_ORGANISASI } from '../config';
import Header from './Header';
import Card from './Card';
import Button from './Button';
import Badge from './Badge';
import Skeleton from './Skeleton';
import ErrorState from './ErrorState';
import EmptyState from './EmptyState';
import { colors, radius, spacing, typography, iconSizes, shadows } from '../theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const formatLayananTitle = (jenis) => {
  if (!jenis) return '-';
  if (jenis === 'konsultasi') return 'Konsultasi Hukum';
  if (jenis === 'pengaduan') return 'Pengaduan Hukum';
  if (jenis === 'bantuan_hukum') return 'Bantuan Hukum';
  return jenis;
};

export default function BerandaContent() {
  const navigation = useNavigation();
  const { user } = useAuth();

  // States Profil PKBH
  const [profil, setProfil] = useState(DEFAULT_PROFIL_PKBH);
  const [loadingProfil, setLoadingProfil] = useState(false);
  const [errorProfil, setErrorProfil] = useState(null);

  // States Struktur PKBH
  const [struktur, setStruktur] = useState(DEFAULT_STRUKTUR_PKBH);
  const [loadingStruktur, setLoadingStruktur] = useState(false);
  const [errorStruktur, setErrorStruktur] = useState(null);

  // States Pengajuan Terakhir (khusus pelapor)
  const [pengajuanTerakhir, setPengajuanTerakhir] = useState(null);
  const [loadingPengajuan, setLoadingPengajuan] = useState(false);
  const [errorPengajuan, setErrorPengajuan] = useState(null);
  const [layananData, setLayananData] = useState(DEFAULT_LAYANAN_LIST);

  // Refresh state
  const [refreshing, setRefreshing] = useState(false);

  // Fetch Profil
  const fetchProfil = useCallback(async () => {
    try {
      setErrorProfil(null);
      const data = await getProfilPkbh();
      if (data && (data.nama_ketua || data.sambutan || data.tentang)) {
        setProfil({
          ...DEFAULT_PROFIL_PKBH,
          ...data,
          nama_ketua: data.nama_ketua ?? DEFAULT_PROFIL_PKBH.nama_ketua,
          jabatan_ketua: data.jabatan_ketua ?? DEFAULT_PROFIL_PKBH.jabatan_ketua,
          sambutan: data.sambutan !== undefined && data.sambutan !== null ? data.sambutan : DEFAULT_PROFIL_PKBH.sambutan,
          tentang: data.tentang || DEFAULT_PROFIL_PKBH.tentang,
          visi: data.visi || DEFAULT_PROFIL_PKBH.visi,
          misi: data.misi || DEFAULT_PROFIL_PKBH.misi,
          alamat: data.alamat || DEFAULT_PROFIL_PKBH.alamat,
          kontak: data.kontak || DEFAULT_PROFIL_PKBH.kontak,
        });
      } else {
        setProfil(DEFAULT_PROFIL_PKBH);
      }
    } catch (err) {
      // Jika server offline / error, tetap gunakan data resmi PKBH UINSSC bawaan
      setProfil(DEFAULT_PROFIL_PKBH);
    }
  }, []);

  // Fetch Struktur
  const fetchStruktur = useCallback(async () => {
    try {
      setErrorStruktur(null);
      const data = await getStrukturPkbh();
      if (Array.isArray(data) && data.length > 0) {
        setStruktur(data);
      } else {
        setStruktur(DEFAULT_STRUKTUR_PKBH);
      }
    } catch (err) {
      // Jika server offline / error, gunakan susunan struktur resmi bawaan
      setStruktur(DEFAULT_STRUKTUR_PKBH);
    }
  }, []);

  // Fetch Pengajuan (hanya jika pelapor)
  const fetchPengajuan = useCallback(async () => {
    if (user?.role !== 'pelapor') {
      setPengajuanTerakhir(null);
      return;
    }
    try {
      setLoadingPengajuan(true);
      setErrorPengajuan(null);
      const data = await fetchPengajuanPelapor(user);
      if (Array.isArray(data) && data.length > 0) {
        setPengajuanTerakhir(data[0]);
      } else {
        setPengajuanTerakhir(null);
      }
    } catch (err) {
      setPengajuanTerakhir(null);
    } finally {
      setLoadingPengajuan(false);
    }
  }, [user]);

  const fetchLayanan = useCallback(async () => {
    try {
      const data = await getDaftarLayanan();
      if (data && data.length > 0) {
        setLayananData(data);
      }
    } catch (_) {}
  }, []);

  // Load all
  const loadAllData = useCallback(async () => {
    await Promise.all([
      fetchProfil(),
      fetchStruktur(),
      fetchPengajuan(),
      fetchLayanan(),
    ]);
  }, [fetchProfil, fetchStruktur, fetchPengajuan, fetchLayanan]);

  // Muat ulang data saat layar Beranda mendapatkan fokus / dibuka kembali
  useFocusEffect(
    useCallback(() => {
      loadAllData();
    }, [loadAllData])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAllData();
    setRefreshing(false);
  };

  const formatLayananTitle = (jenis) => {
    const j = String(jenis || '').toLowerCase();
    if (j === 'konsultasi') return 'Konsultasi Hukum';
    if (j === 'pengaduan') return 'Pengaduan Hukum';
    if (j === 'bantuan_hukum') return 'Bantuan Hukum';
    return jenis || '-';
  };

  // Navigasi saat kartu layanan ditekan
  const handleLayananPress = (jenisLayanan) => {
    if (user?.role === 'pelapor') {
      navigation.navigate('Ajukan', { jenis: jenisLayanan });
    } else if (user) {
      try {
        navigation.navigate('Pengajuan');
      } catch (e) {
        // ignore
      }
    } else {
      navigation.navigate('Login');
    }
  };

  // Tentukan sumber foto ketua (remote URL atau aset lokal)
  const fotoKetuaSource = useMemo(() => {
    if (profil?.foto_ketua_url) {
      return { uri: profil.foto_ketua_url };
    }
    return DEFAULT_FOTO_KETUA;
  }, [profil?.foto_ketua_url]);

  // Tentukan sumber gambar bagan struktur (remote URL atau aset lokal)
  const gambarStrukturSource = useMemo(() => {
    if (profil?.gambar_struktur_url) {
      return { uri: profil.gambar_struktur_url };
    }
    return DEFAULT_STRUKTUR_ORGANISASI;
  }, [profil?.gambar_struktur_url]);

  // Buka Sambutan Lengkap
  const handleOpenSambutan = () => {
    navigation.navigate('Sambutan', {
      foto: fotoKetuaSource,
      nama: profil?.nama_ketua || DEFAULT_PROFIL_PKBH.nama_ketua,
      jabatan: profil?.jabatan_ketua || DEFAULT_PROFIL_PKBH.jabatan_ketua,
      sambutan: profil?.sambutan || DEFAULT_PROFIL_PKBH.sambutan,
    });
  };

  // Buka Gambar Penuh
  const handleOpenGambar = (source, title) => {
    if (!source) return;
    navigation.navigate('GambarPenuh', {
      imageUrl: source,
      title: title || 'Bagan Struktur Organisasi PKBH UINSSC',
    });
  };

  // Kelompokkan struktur pengurus per 'kelompok'
  const groupedStruktur = useMemo(() => {
    const list = Array.isArray(struktur) && struktur.length > 0 ? struktur : DEFAULT_STRUKTUR_PKBH;
    return list.reduce((acc, item) => {
      const groupName = item.kelompok || 'Pengurus';
      if (!acc[groupName]) {
        acc[groupName] = [];
      }
      acc[groupName].push(item);
      return acc;
    }, {});
  }, [struktur]);

  // Helper styling & tema visual kartu layanan (selaras mockup resmi)
  const getLayananVisual = (judul, index) => {
    const j = String(judul || '').toLowerCase();
    if (j.includes('konsultasi')) {
      return {
        icon: 'chatbubble-ellipses',
        bgColor: '#EDE9FE',
        iconColor: '#7C3AED',
      };
    }
    if (j.includes('pengaduan')) {
      return {
        icon: 'shield-checkmark',
        bgColor: '#DBEAFE',
        iconColor: '#2563EB',
      };
    }
    return {
      icon: 'scale',
      bgColor: '#FEF3C7',
      iconColor: '#D97706',
    };
  };

  return (
    <View style={styles.container}>
      <Header user={user} />

      <ScrollView
        style={styles.scrollView}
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
        {/* KHUSUS PELAPOR: KARTU PENGAJUAN TERAKHIR                 */}
        {/* ======================================================== */}
        {user?.role === 'pelapor' && pengajuanTerakhir && (
          <View style={styles.sectionContainer}>
            <Card style={styles.pengajuanCard}>
              <View style={styles.pengajuanHeader}>
                <View style={styles.pengajuanHeaderLeft}>
                  <Ionicons name="document-text" size={iconSizes.md} color={colors.primary} />
                  <Text style={styles.pengajuanSectionTitle}>Pengajuan Terakhir Anda</Text>
                </View>
                <Badge label={pengajuanTerakhir.status || 'Diajukan'} status={pengajuanTerakhir.status} />
              </View>

              <View style={styles.divider} />

              <View style={styles.pengajuanRow}>
                <Text style={styles.pengajuanLabel}>Nomor Tiket:</Text>
                <Text style={styles.pengajuanValue}>{pengajuanTerakhir.no_tiket || '-'}</Text>
              </View>

              <View style={styles.pengajuanRow}>
                <Text style={styles.pengajuanLabel}>Layanan:</Text>
                <Text style={styles.pengajuanValue}>{formatLayananTitle(pengajuanTerakhir.jenis_layanan)}</Text>
              </View>

              {pengajuanTerakhir.kategori || pengajuanTerakhir.jawaban?.find((j) => j.kunci === 'kategori')?.nilai ? (
                <View style={styles.pengajuanRow}>
                  <Text style={styles.pengajuanLabel}>Kategori:</Text>
                  <Text style={styles.pengajuanValue}>
                    {pengajuanTerakhir.kategori || pengajuanTerakhir.jawaban?.find((j) => j.kunci === 'kategori')?.nilai}
                  </Text>
                </View>
              ) : null}

              <TouchableOpacity
                style={styles.riwayatLink}
                onPress={() => {
                  try {
                    navigation.navigate('Riwayat');
                  } catch (e) {}
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.riwayatLinkText}>Lihat Semua Riwayat</Text>
                <Ionicons name="chevron-forward" size={iconSizes.xs} color={colors.primary} />
              </TouchableOpacity>
            </Card>
          </View>
        )}

        {/* ======================================================== */}
        {/* BAGIAN 1: SAMBUTAN KETUA PKBH                            */}
        {/* ======================================================== */}
        <View style={styles.sectionContainer}>
          <Text style={styles.subHeader}>SAMBUTAN</Text>
          <Text style={styles.headerTitle}>
            {profil?.jabatan_ketua || 'Ketua PKBH UINSSC'}
          </Text>

          {loadingProfil ? (
            <Card style={styles.sambutanCard}>
              <Skeleton
                width="100%"
                height={SCREEN_WIDTH * 0.9}
                borderRadius={radius.lg}
                style={{ marginBottom: spacing.md }}
              />
              <Skeleton width="60%" height={20} style={{ marginBottom: spacing.xs }} />
              <Skeleton width="40%" height={14} style={{ marginBottom: spacing.md }} />
            </Card>
          ) : (
            <Card style={styles.sambutanCard}>
              {/* Foto Potret Ketua Rasio Sekitar 4:5 */}
              <View style={styles.portraitWrapper}>
                <Image
                  source={fotoKetuaSource}
                  style={styles.portraitImage}
                  resizeMode="cover"
                />
              </View>

              <View style={styles.ketuaMetaContainer}>
                <Text style={styles.ketuaNama}>
                  {profil?.nama_ketua || 'H. Ahmad Khoirudin, Lc., M.H., C.Md.'}
                </Text>
                <Text style={styles.ketuaJabatan}>
                  {profil?.jabatan_ketua || 'Ketua PKBH UINSSC'}
                </Text>
              </View>

              {(() => {
                const rawSambutan = String(profil?.sambutan ?? DEFAULT_PROFIL_PKBH.sambutan ?? '').trim();
                const hasLongSambutan =
                  rawSambutan.length >= 220 || rawSambutan.split('\n').length >= 5;

                if (!rawSambutan) {
                  return (
                    <Text style={styles.sambutanText}>
                      Sambutan resmi Ketua PKBH UINSSC belum tersedia.
                    </Text>
                  );
                }

                return (
                  <>
                    <Text
                      style={[
                        styles.sambutanText,
                        !hasLongSambutan && { marginBottom: 0 },
                      ]}
                      numberOfLines={hasLongSambutan ? 5 : undefined}
                    >
                      {rawSambutan}
                    </Text>
                    {hasLongSambutan ? (
                      <Button
                        title="Selengkapnya"
                        variant="secondary"
                        size="sm"
                        onPress={handleOpenSambutan}
                        style={styles.selengkapnyaBtn}
                      />
                    ) : null}
                  </>
                );
              })()}
            </Card>
          )}
        </View>

        {/* ======================================================== */}
        {/* BAGIAN 2: LAYANAN KAMI (BANTUAN HUKUM PROFESIONAL)        */}
        {/* ======================================================== */}
        <View style={styles.sectionContainer}>
          <Text style={styles.subHeader}>LAYANAN KAMI</Text>
          <Text style={styles.headerTitle}>Bantuan Hukum Profesional</Text>

          <View style={styles.layananGrid}>
            {(layananData || DEFAULT_LAYANAN_LIST).map((layanan, idx) => {
              const visual = getLayananVisual(layanan.judul, idx);
              return (
                <TouchableOpacity
                  key={layanan.id || layanan.kode || idx}
                  activeOpacity={0.88}
                  style={styles.layananCard}
                  onPress={() => handleLayananPress(layanan.judul)}
                >
                  <View style={styles.layananCardInner}>
                    <View style={[styles.layananIllustrationBox, { backgroundColor: visual.bgColor }]}>
                      <Ionicons name={visual.icon} size={30} color={visual.iconColor} />
                    </View>

                    <View style={styles.layananContentCol}>
                      <Text style={styles.layananTitle}>{layanan.judul}</Text>
                      <Text style={styles.layananDesc} numberOfLines={3}>
                        {layanan.deskripsi}
                      </Text>

                      <View style={styles.layananActionRow}>
                        <View style={styles.ajukanPillBtn}>
                          <Text style={styles.ajukanPillText}>Ajukan</Text>
                          <Ionicons name="arrow-forward" size={13} color={colors.white} />
                        </View>
                      </View>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* ======================================================== */}
        {/* BAGIAN STRUKTUR ORGANISASI PKBH                          */}
        {/* ======================================================== */}
        <View style={styles.sectionContainer}>
          <Text style={styles.subHeader}>STRUKTUR ORGANISASI</Text>
          <Text style={styles.headerTitle}>Kepengurusan PKBH Periode 2025-2029</Text>

          {/* Bagan Struktur Organisasi */}
          <Card style={styles.strukturImageCard}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() =>
                handleOpenGambar(
                  gambarStrukturSource,
                  'Bagan Struktur Organisasi PKBH UINSSC 2025-2029'
                )
              }
            >
              <Image
                source={gambarStrukturSource}
                style={styles.strukturBannerImage}
                resizeMode="cover"
              />
              <View style={styles.zoomHintOverlay}>
                <Ionicons name="expand" size={iconSizes.sm} color={colors.white} />
                <Text style={styles.zoomHintText}>Sentuh untuk melihat gambar bagan penuh</Text>
              </View>
            </TouchableOpacity>
          </Card>

          {/* Daftar Anggota Per Kelompok */}
          {Object.keys(groupedStruktur).map((kelompok) => {
            const members = groupedStruktur[kelompok] || [];
            const useHorizontalScroll = members.length > 3;

            const renderMemberCard = (item, isStaticRow) => {
              const isKetuaPerson =
                item.isKetua || (item.nama && item.nama.toLowerCase().includes('khoirudin'));
              const memberPhoto = item.foto_url
                ? { uri: item.foto_url }
                : isKetuaPerson
                ? DEFAULT_FOTO_KETUA
                : null;

              return (
                <View
                  key={item.id || item.nama}
                  style={[styles.memberCard, isStaticRow && styles.memberCardStatic]}
                >
                  <View style={styles.memberAvatarContainer}>
                    {memberPhoto ? (
                      <Image
                        source={memberPhoto}
                        style={styles.memberAvatar}
                        resizeMode="cover"
                      />
                    ) : (
                      <View style={styles.memberAvatarFallback}>
                        <Ionicons name="person" size={iconSizes.xl} color={colors.primary} />
                      </View>
                    )}
                  </View>
                  <Text style={styles.memberName} numberOfLines={2}>
                    {item.nama}
                  </Text>
                  <Text style={styles.memberJabatan} numberOfLines={2}>
                    {item.jabatan}
                  </Text>
                </View>
              );
            };

            return (
              <View key={kelompok} style={styles.groupContainer}>
                <Text style={styles.groupTitle}>{kelompok}</Text>
                {useHorizontalScroll ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.memberHorizontalList}
                  >
                    {members.map((item) => renderMemberCard(item, false))}
                  </ScrollView>
                ) : (
                  <View style={styles.memberStaticRow}>
                    {members.map((item) => renderMemberCard(item, true))}
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {/* ======================================================== */}
        {/* BAGIAN TENTANG PKBH                                      */}
        {/* ======================================================== */}
        <View style={styles.sectionContainer}>
          <Text style={styles.subHeader}>PROFIL LEMBAGA</Text>
          <Text style={styles.headerTitle}>Pusat Konsultasi & Bantuan Hukum</Text>

          <Card>
            <View style={styles.tentangItem}>
              <Text style={styles.tentangSubtitle}>Tentang PKBH UINSSC</Text>
              <Text style={styles.tentangBody}>{profil?.tentang || DEFAULT_PROFIL_PKBH.tentang}</Text>
            </View>

            <View style={styles.tentangItem}>
              <Text style={styles.tentangSubtitle}>Visi</Text>
              <Text style={styles.tentangBody}>{profil?.visi || DEFAULT_PROFIL_PKBH.visi}</Text>
            </View>

            <View style={styles.tentangItem}>
              <Text style={styles.tentangSubtitle}>Misi</Text>
              <Text style={styles.tentangBody}>{profil?.misi || DEFAULT_PROFIL_PKBH.misi}</Text>
            </View>

            <View style={styles.tentangItemRow}>
              <Ionicons name="location" size={iconSizes.md} color={colors.primary} style={styles.infoIcon} />
              <View style={styles.infoTextContainer}>
                <Text style={styles.infoTitle}>Alamat Sekretariat</Text>
                <Text style={styles.infoValue}>{profil?.alamat || DEFAULT_PROFIL_PKBH.alamat}</Text>
              </View>
            </View>

            <View style={styles.tentangItemRow}>
              <Ionicons name="call" size={iconSizes.md} color={colors.primary} style={styles.infoIcon} />
              <View style={styles.infoTextContainer}>
                <Text style={styles.infoTitle}>Kontak Layanan</Text>
                <Text style={styles.infoValue}>{profil?.kontak || DEFAULT_PROFIL_PKBH.kontak}</Text>
              </View>
            </View>
          </Card>
        </View>

        <View style={styles.footerSpacing} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.base,
    paddingTop: spacing.base,
    paddingBottom: spacing.xxxl,
  },
  sectionContainer: {
    marginBottom: spacing.xl,
  },
  subHeader: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.gold,
    letterSpacing: 1.2,
    marginBottom: spacing.xxs,
  },
  headerTitle: {
    fontSize: typography.size.xl,
    fontWeight: typography.weight.bold,
    color: colors.primary,
    marginBottom: spacing.md,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginVertical: spacing.sm,
  },

  // Pengajuan Terakhir Card
  pengajuanCard: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.goldBorder,
    borderWidth: 1.5,
  },
  pengajuanHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pengajuanHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pengajuanSectionTitle: {
    fontSize: typography.size.base,
    fontWeight: typography.weight.bold,
    color: colors.text,
    marginLeft: spacing.xs,
  },
  pengajuanRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  pengajuanLabel: {
    fontSize: typography.size.sm,
    color: colors.muted,
  },
  pengajuanValue: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.semibold,
    color: colors.text,
  },
  riwayatLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
  },
  riwayatLinkText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
    marginRight: spacing.xxs,
  },

  // Sambutan Section
  sambutanCard: {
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
  portraitWrapper: {
    width: '100%',
    aspectRatio: 4 / 5,
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#F1F5F9',
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  portraitImage: {
    width: '100%',
    height: '100%',
  },
  ketuaMetaContainer: {
    marginBottom: spacing.sm,
  },
  ketuaNama: {
    fontSize: 16.5,
    fontWeight: typography.weight.bold,
    color: '#0D1B2A',
  },
  ketuaJabatan: {
    fontSize: 12.5,
    color: colors.primary,
    fontWeight: typography.weight.bold,
    marginTop: 2,
    letterSpacing: 0.2,
  },
  sambutanText: {
    fontSize: 12.5,
    color: '#4B5563',
    lineHeight: 19,
    marginBottom: spacing.md,
  },
  selengkapnyaBtn: {
    alignSelf: 'flex-start',
    borderRadius: radius.full,
  },

  // Layanan Grid
  layananGrid: {
    gap: spacing.md,
  },
  layananCard: {
    backgroundColor: colors.white,
    borderRadius: 16,
    padding: spacing.base,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#002082',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 3,
  },
  layananCardInner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
  },
  layananIllustrationBox: {
    width: 56,
    height: 56,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  layananContentCol: {
    flex: 1,
  },
  layananTitle: {
    fontSize: 15.5,
    fontWeight: typography.weight.bold,
    color: '#0D1B2A',
    marginBottom: 4,
  },
  layananDesc: {
    fontSize: 12.5,
    color: '#4B5563',
    lineHeight: 18,
    marginBottom: spacing.sm,
  },
  layananActionRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 2,
  },
  ajukanPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 6,
    paddingHorizontal: 14,
    borderRadius: radius.full,
    gap: 4,
  },
  ajukanPillText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },

  // Struktur Organisasi
  strukturImageCard: {
    padding: 0,
    overflow: 'hidden',
    borderRadius: radius.lg,
    marginBottom: spacing.base,
  },
  strukturBannerImage: {
    width: '100%',
    height: 200,
  },
  zoomHintOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.overlay,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.xs,
    gap: spacing.xs,
  },
  zoomHintText: {
    fontSize: typography.size.xs,
    color: colors.white,
    fontWeight: typography.weight.medium,
  },
  groupContainer: {
    marginBottom: spacing.md,
  },
  groupTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    marginBottom: spacing.sm,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
    paddingLeft: spacing.xs,
  },
  memberHorizontalList: {
    gap: spacing.md,
    paddingRight: spacing.base,
  },
  memberStaticRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
  },
  memberCard: {
    width: 120,
    alignItems: 'center',
    backgroundColor: colors.surfaceCard,
    borderRadius: radius.md,
    padding: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.light,
  },
  memberCardStatic: {
    width: undefined,
    flex: 1,
    minWidth: 0,
    paddingHorizontal: spacing.xs,
  },
  memberAvatarContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    overflow: 'hidden',
    marginBottom: spacing.xs,
    backgroundColor: colors.surface,
  },
  memberAvatar: {
    width: '100%',
    height: '100%',
  },
  memberAvatarFallback: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceAlt,
  },
  memberName: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.text,
    textAlign: 'center',
  },
  memberJabatan: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 2,
  },

  // Tentang PKBH
  tentangItem: {
    marginBottom: spacing.base,
  },
  tentangSubtitle: {
    fontSize: typography.size.base,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    marginBottom: spacing.xs,
  },
  tentangBody: {
    fontSize: typography.size.sm,
    color: colors.textSecondary,
    lineHeight: typography.lineHeight.normal,
  },
  tentangItemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginTop: spacing.sm,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  infoIcon: {
    marginRight: spacing.sm,
    marginTop: 2,
  },
  infoTextContainer: {
    flex: 1,
  },
  infoTitle: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  infoValue: {
    fontSize: typography.size.sm,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: typography.lineHeight.tight,
  },
  footerSpacing: {
    height: spacing.xl,
  },
});
