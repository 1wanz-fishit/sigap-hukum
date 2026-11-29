import React, { useState, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Animated,
  Easing,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Logo from '../../components/Logo';
import Button from '../../components/Button';
import Card from '../../components/Card';
import { colors, radius, spacing, typography } from '../../theme';

const { width } = Dimensions.get('window');

export default function WelcomeScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const [currentLayer, setCurrentLayer] = useState(0); // 0: Sambutan Awal, 1: Ketentuan Akun, 2: Tutorial Daftar, 3: Alur & Selesai
  const totalLayers = 4;

  // Animasi Transisi Halus (Slide & Fade)
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;
  const isAnimating = useRef(false);

  const transitionToLayer = (targetLayer, direction = 'next') => {
    if (isAnimating.current) return;
    isAnimating.current = true;

    const exitDistance = direction === 'next' ? -28 : 28;
    const enterDistance = direction === 'next' ? 28 : -28;

    // Fase Keluar
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 160,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: exitDistance,
        duration: 160,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
    ]).start(() => {
      // Ganti layer
      setCurrentLayer(targetLayer);
      slideAnim.setValue(enterDistance);

      // Fase Masuk
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(() => {
        isAnimating.current = false;
      });
    });
  };

  const handleNext = () => {
    if (currentLayer < totalLayers - 1) {
      transitionToLayer(currentLayer + 1, 'next');
    } else {
      // Selesai tutorial -> masuk ke halaman Register
      navigation.navigate('Register');
    }
  };

  const handlePrev = () => {
    if (currentLayer > 0) {
      transitionToLayer(currentLayer - 1, 'prev');
    }
  };

  const handleSkipToRegister = () => {
    navigation.navigate('Register');
  };

  const handleGoToLogin = () => {
    navigation.navigate('Login');
  };

  // Render Indikator Titik-Titik di Bagian Bawah
  const renderBottomIndicators = () => (
    <View style={styles.bottomIndicatorWrap}>
      {[0, 1, 2, 3].map((step) => {
        const isActive = currentLayer === step;
        const isPassed = currentLayer > step;
        return (
          <View
            key={step}
            style={[
              styles.indicatorDot,
              isActive && styles.indicatorDotActive,
              isPassed && styles.indicatorDotPassed,
            ]}
          />
        );
      })}
    </View>
  );

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      {/* Top Bar Navigation (Bersih: hanya tombol Sebelumnya & Lewati, indikator dipindah ke bawah) */}
      <View style={styles.topBar}>
        {currentLayer > 0 ? (
          <TouchableOpacity
            style={styles.backButton}
            onPress={handlePrev}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={18} color={colors.text} />
            <Text style={styles.backButtonText}>Sebelumnya</Text>
          </TouchableOpacity>
        ) : (
          <View style={{ width: 80 }} />
        )}

        <TouchableOpacity
          style={styles.skipButton}
          onPress={handleSkipToRegister}
          activeOpacity={0.7}
        >
          <Text style={styles.skipButtonText}>Lewati</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View
          style={[
            styles.animatedContainer,
            {
              opacity: fadeAnim,
              transform: [{ translateX: slideAnim }],
            },
          ]}
        >
          {/* ======================================================== */}
          {/* LAYER 0: SAMBUTAN & MEMULAI APLIKASI                     */}
          {/* HANYA MENAMPILKAN LOGO PKBH SAJA & KLIK MULAI           */}
          {/* ======================================================== */}
          {currentLayer === 0 && (
            <View style={styles.layerContainer}>
              {/* Hanya Logo PKBH saja, terpusat elegan */}
              <View style={styles.singleLogoWrap}>
                <Logo size={80} />
              </View>

              <Text style={styles.heroTitle}>Sigap Hukum PKBH</Text>
              <Text style={styles.heroSubtitle}>
                Pusat Konsultasi dan Bantuan Hukum{'\n'}UIN Siber Syekh Nurjati Cirebon
              </Text>

              <Card style={styles.highlightCard}>
                <View style={styles.highlightIconBg}>
                  <Ionicons name="scale" size={32} color={colors.primary} />
                </View>
                <Text style={styles.highlightCardTitle}>
                  Layanan Bantuan Hukum Cuma-Cuma (Pro Bono)
                </Text>
                <Text style={styles.highlightCardDesc}>
                  Menyediakan layanan konsultasi hukum cuma-cuma, penanganan pengaduan hukum, dan pendampingan perkara litigasi maupun non-litigasi bagi sivitas akademika dan masyarakat luas.
                </Text>
              </Card>

              {/* Indikator Slide di Bawah */}
              {renderBottomIndicators()}

              <View style={styles.layerActionRow}>
                <Button
                  title="Mulai"
                  variant="primary"
                  size="lg"
                  rightIcon={<Ionicons name="arrow-forward" size={18} color={colors.white} />}
                  onPress={handleNext}
                  style={{ width: '100%', marginBottom: spacing.sm }}
                />

                <Button
                  title="Sudah Memiliki Akun? Masuk"
                  variant="outline"
                  size="lg"
                  onPress={handleGoToLogin}
                  style={{ width: '100%', marginBottom: spacing.sm }}
                />

                <TouchableOpacity
                  style={styles.linkTextWrap}
                  onPress={() => navigation.navigate('PublicHome')}
                  activeOpacity={0.7}
                >
                  <Text style={styles.linkText}>Lihat Profil & Struktur PKBH</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ======================================================== */}
          {/* LAYER 1: KETENTUAN AKUN KAMPUS VS MASYARAKAT             */}
          {/* ======================================================== */}
          {currentLayer === 1 && (
            <View style={styles.layerContainer}>
              <View style={styles.stepHeaderBadge}>
                <Text style={styles.stepHeaderBadgeText}>LANGKAH 01 DARI 03</Text>
              </View>
              <Text style={styles.layerTitle}>Ketentuan Akun Masuk</Text>
              <Text style={styles.layerSubtitle}>
                Pahami jenis akun Anda sebelum memulai pendaftaran atau login:
              </Text>

              {/* Opsi 1: Civitas Kampus */}
              <Card style={[styles.choiceCard, styles.choiceCardCampus]}>
                <View style={styles.choiceHeaderRow}>
                  <View style={[styles.choiceIconCircle, { backgroundColor: '#e0f2fe' }]}>
                    <Ionicons name="school" size={24} color="#0284c7" />
                  </View>
                  <View style={{ flex: 1, marginLeft: spacing.sm }}>
                    <Text style={styles.choiceTitle}>Civitas Akademika UINSSC</Text>
                    <Text style={styles.choiceSubtitle}>Mahasiswa, Dosen, & Pegawai/Tendik</Text>
                  </View>
                </View>
                <View style={styles.choiceNoteBox}>
                  <Ionicons name="checkmark-circle" size={16} color="#0284c7" style={{ marginRight: 6 }} />
                  <Text style={styles.choiceNoteText}>
                    <Text style={styles.boldText}>TIDAK PERLU DAFTAR!</Text> Langsung login menggunakan NIM/NIP dan kata sandi Portal Akademik UINSSC.
                  </Text>
                </View>
              </Card>

              {/* Opsi 2: Masyarakat Umum */}
              <Card style={[styles.choiceCard, styles.choiceCardPublic]}>
                <View style={styles.choiceHeaderRow}>
                  <View style={[styles.choiceIconCircle, { backgroundColor: '#fef3c7' }]}>
                    <Ionicons name="people" size={24} color="#b45309" />
                  </View>
                  <View style={{ flex: 1, marginLeft: spacing.sm }}>
                    <Text style={styles.choiceTitle}>Masyarakat Umum Luar Kampus</Text>
                    <Text style={styles.choiceSubtitle}>Masyarakat pencari keadilan</Text>
                  </View>
                </View>
                <View style={[styles.choiceNoteBox, { backgroundColor: '#fffbeb' }]}>
                  <Ionicons name="alert-circle" size={16} color="#b45309" style={{ marginRight: 6 }} />
                  <Text style={[styles.choiceNoteText, { color: '#92400e' }]}>
                    <Text style={styles.boldText}>Wajib mendaftarkan akun baru</Text> terlebih dahulu agar permohonan perkara dapat terdata secara resmi.
                  </Text>
                </View>
              </Card>

              {/* Indikator Slide di Bawah */}
              {renderBottomIndicators()}

              <View style={styles.layerActionRow}>
                <Button
                  title="Selanjutnya"
                  variant="primary"
                  size="lg"
                  rightIcon={<Ionicons name="arrow-forward" size={18} color={colors.white} />}
                  onPress={handleNext}
                  style={{ width: '100%', marginBottom: spacing.sm }}
                />
                <TouchableOpacity onPress={handleGoToLogin} style={styles.linkTextWrap}>
                  <Text style={styles.linkText}>Sudah memiliki akun? Masuk langsung</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ======================================================== */}
          {/* LAYER 2: TUTORIAL CARA MENDAFTAR BAGI MASYARAKAT         */}
          {/* ======================================================== */}
          {currentLayer === 2 && (
            <View style={styles.layerContainer}>
              <View style={styles.stepHeaderBadge}>
                <Text style={styles.stepHeaderBadgeText}>LANGKAH 02 DARI 03</Text>
              </View>
              <Text style={styles.layerTitle}>Tutorial Pendaftaran Akun</Text>
              <Text style={styles.layerSubtitle}>
                Hanya membutuhkan waktu 1 menit untuk melengkapi data:
              </Text>

              <View style={styles.stepsList}>
                <Card style={styles.stepCardItem}>
                  <View style={styles.stepNumberBadge}>
                    <Text style={styles.stepNumberBadgeText}>1</Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: spacing.sm }}>
                    <Text style={styles.stepItemTitle}>Isi Nama Lengkap & NIK</Text>
                    <Text style={styles.stepItemDesc}>
                      Masukkan nama lengkap dan NIK KTP yang sah untuk keperluan verifikasi berkas permohonan hukum.
                    </Text>
                  </View>
                </Card>

                <Card style={styles.stepCardItem}>
                  <View style={[styles.stepNumberBadge, { backgroundColor: colors.gold }]}>
                    <Text style={styles.stepNumberBadgeText}>2</Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: spacing.sm }}>
                    <Text style={styles.stepItemTitle}>Cantumkan No. WhatsApp Aktif</Text>
                    <Text style={styles.stepItemDesc}>
                      Pastikan nomor WhatsApp Anda aktif agar tim advokat dan relawan PKBH dapat menghubungi Anda.
                    </Text>
                  </View>
                </Card>

                <Card style={styles.stepCardItem}>
                  <View style={[styles.stepNumberBadge, { backgroundColor: '#16a34a' }]}>
                    <Text style={styles.stepNumberBadgeText}>3</Text>
                  </View>
                  <View style={{ flex: 1, marginLeft: spacing.sm }}>
                    <Text style={styles.stepItemTitle}>Buat Kata Sandi Akun</Text>
                    <Text style={styles.stepItemDesc}>
                      Tentukan kata sandi minimal 6 karakter yang mudah diingat untuk masuk ke aplikasi.
                    </Text>
                  </View>
                </Card>
              </View>

              {/* Indikator Slide di Bawah */}
              {renderBottomIndicators()}

              <View style={styles.layerActionRow}>
                <Button
                  title="Selanjutnya"
                  variant="primary"
                  size="lg"
                  rightIcon={<Ionicons name="arrow-forward" size={18} color={colors.white} />}
                  onPress={handleNext}
                  style={{ width: '100%', marginBottom: spacing.sm }}
                />
                <TouchableOpacity onPress={handleGoToLogin} style={styles.linkTextWrap}>
                  <Text style={styles.linkText}>Sudah memiliki akun? Masuk langsung</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ======================================================== */}
          {/* LAYER 3: ALUR 5 TAHAP & SELESAI MENUJU REGISTER           */}
          {/* ======================================================== */}
          {currentLayer === 3 && (
            <View style={styles.layerContainer}>
              <View style={[styles.stepHeaderBadge, { backgroundColor: '#dcfce7' }]}>
                <Text style={[styles.stepHeaderBadgeText, { color: '#15803d' }]}>LANGKAH TERAKHIR (03 DARI 03)</Text>
              </View>
              <Text style={styles.layerTitle}>Alur Transparan 5 Tahap</Text>
              <Text style={styles.layerSubtitle}>
                Setelah mendaftar, Anda dapat langsung mengajukan dan memantau perkara:
              </Text>

              <Card style={styles.finalFlowCard}>
                <View style={styles.flowRow}>
                  <View style={styles.flowDot} />
                  <Text style={styles.flowText}><Text style={styles.boldText}>01. Isi Formulir Kasus:</Text> Uraikan kronologi & unggah KTP.</Text>
                </View>
                <View style={styles.flowRow}>
                  <View style={styles.flowDot} />
                  <Text style={styles.flowText}><Text style={styles.boldText}>02. Verifikasi Berkas:</Text> Pemeriksaan keabsahan dokumen.</Text>
                </View>
                <View style={styles.flowRow}>
                  <View style={styles.flowDot} />
                  <Text style={styles.flowText}><Text style={styles.boldText}>03. Analisis Hukum:</Text> Kajian konstruksi hukum advokat.</Text>
                </View>
                <View style={styles.flowRow}>
                  <View style={[styles.flowDot, { backgroundColor: colors.gold }]} />
                  <Text style={styles.flowText}><Text style={styles.boldText}>04. Bantuan Hukum:</Text> Hubungi advokat pendamping langsung via WA/Telepon.</Text>
                </View>
                <View style={styles.flowRow}>
                  <View style={[styles.flowDot, { backgroundColor: '#16a34a' }]} />
                  <Text style={styles.flowText}><Text style={styles.boldText}>05. Selesai & Unduh PDF:</Text> Dapatkan 1 berkas rekapitulasi perkara PDF terpadu.</Text>
                </View>
              </Card>

              {/* Indikator Slide di Bawah */}
              {renderBottomIndicators()}

              <View style={styles.layerActionRow}>
                <Button
                  title="Masuk Akun"
                  variant="primary"
                  size="lg"
                  rightIcon={<Ionicons name="log-in-outline" size={20} color={colors.white} />}
                  onPress={handleGoToLogin}
                  style={{ width: '100%', marginBottom: spacing.sm }}
                />

                <Button
                  title="Daftar Akun"
                  variant="secondary"
                  size="lg"
                  rightIcon={<Ionicons name="person-add-outline" size={18} color={colors.primary} />}
                  onPress={handleNext}
                  style={{ width: '100%', marginBottom: spacing.sm }}
                />
              </View>
            </View>
          )}
        </Animated.View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  backButtonText: {
    fontSize: typography.size.xs,
    color: colors.text,
    fontWeight: typography.weight.semibold,
  },
  skipButton: {
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: radius.full,
    backgroundColor: 'rgba(0, 32, 130, 0.06)',
  },
  skipButtonText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.base,
  },
  animatedContainer: {
    flex: 1,
    width: '100%',
  },
  layerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  singleLogoWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.base,
    padding: spacing.xs,
  },
  heroTitle: {
    fontSize: typography.size.xxl,
    fontWeight: typography.weight.extrabold,
    color: colors.primary,
    marginBottom: 4,
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  heroSubtitle: {
    fontSize: typography.size.xs,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: spacing.lg,
  },
  highlightCard: {
    alignItems: 'center',
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderColor: colors.border,
    marginBottom: spacing.md,
    width: '100%',
  },
  highlightIconBg: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(0, 32, 130, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  highlightCardTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  highlightCardDesc: {
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  bottomIndicatorWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginVertical: spacing.md,
  },
  indicatorDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.border,
  },
  indicatorDotActive: {
    width: 24,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  indicatorDotPassed: {
    backgroundColor: colors.primaryDark,
  },
  layerActionRow: {
    width: '100%',
    alignItems: 'center',
  },
  linkTextWrap: {
    paddingVertical: spacing.xs,
  },
  linkText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
    textDecorationLine: 'underline',
  },
  stepHeaderBadge: {
    backgroundColor: 'rgba(0, 32, 130, 0.08)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radius.full,
    marginBottom: spacing.xs,
  },
  stepHeaderBadgeText: {
    fontSize: 10,
    fontWeight: typography.weight.bold,
    color: colors.primary,
    letterSpacing: 0.5,
  },
  layerTitle: {
    fontSize: typography.size.lg,
    fontWeight: typography.weight.bold,
    color: colors.text,
    textAlign: 'center',
    marginBottom: 4,
  },
  layerSubtitle: {
    fontSize: typography.size.xs,
    color: colors.muted,
    textAlign: 'center',
    marginBottom: spacing.base,
    lineHeight: 18,
  },
  choiceCard: {
    width: '100%',
    marginBottom: spacing.sm,
    borderWidth: 1.5,
  },
  choiceCardCampus: {
    borderColor: '#bae6fd',
    backgroundColor: '#f0f9ff',
  },
  choiceCardPublic: {
    borderColor: '#fde68a',
    backgroundColor: '#fffbeb',
  },
  choiceHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  choiceIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  choiceSubtitle: {
    fontSize: typography.size.xxs,
    color: colors.muted,
  },
  choiceNoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#e0f2fe',
    padding: spacing.sm,
    borderRadius: radius.sm,
    marginTop: spacing.xs,
  },
  choiceNoteText: {
    flex: 1,
    fontSize: typography.size.xxs + 1,
    color: '#0369a1',
    lineHeight: 16,
  },
  stepsList: {
    width: '100%',
    gap: spacing.xs,
  },
  stepCardItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm + 2,
    marginBottom: spacing.xs,
  },
  stepNumberBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberBadgeText: {
    fontSize: 14,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  stepItemTitle: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  stepItemDesc: {
    fontSize: typography.size.xxs,
    color: colors.textSecondary,
    lineHeight: 16,
    marginTop: 2,
  },
  finalFlowCard: {
    width: '100%',
    padding: spacing.base,
    backgroundColor: colors.surface,
    marginBottom: spacing.sm,
  },
  flowRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  flowDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
    marginTop: 5,
    marginRight: 8,
  },
  flowText: {
    flex: 1,
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  boldText: {
    fontWeight: typography.weight.bold,
  },
});

