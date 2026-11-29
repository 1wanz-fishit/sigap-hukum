import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Input from '../../components/Input';
import Button from '../../components/Button';
import Logo from '../../components/Logo';
import Card from '../../components/Card';
import CaptchaCheckbox from '../../components/CaptchaCheckbox';
import { lupaPassword } from '../../api/auth';
import { colors, radius, spacing, typography, layout, iconSizes } from '../../theme';

export default function LupaPasswordScreen({ navigation }) {
  const insets = useSafeAreaInsets();

  const [identifier, setIdentifier] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [isCaptchaVerified, setIsCaptchaVerified] = useState(false);
  const [captchaError, setCaptchaError] = useState(false);
  const [resultData, setResultData] = useState(null);

  const handleSubmit = async () => {
    setErrorMessage(null);
    setCaptchaError(false);

    const cleanIdentifier = identifier.trim();
    if (!cleanIdentifier) {
      setErrorMessage('Silakan masukkan NIM, NIP, atau alamat email Anda.');
      return;
    }

    if (!isCaptchaVerified) {
      setCaptchaError(true);
      setErrorMessage('Silakan selesaikan verifikasi captcha "Saya bukan robot" terlebih dahulu.');
      return;
    }

    try {
      setLoading(true);
      const res = await lupaPassword(cleanIdentifier);
      setResultData(res);
    } catch (err) {
      if (err.is_kampus) {
        setResultData(err);
      } else {
        setErrorMessage(err.message || 'Gagal memproses permohonan pemulihan kata sandi.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.keyboardAvoid}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        {/* Header Bar */}
        <View style={styles.headerBar}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={iconSizes.md} color={colors.text} />
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.brandRow}>
            <Logo size={layout.logoSizeLg} style={styles.logo} />
            <Text style={styles.title}>Pemulihan Kata Sandi</Text>
            <Text style={styles.subtitle}>
              Layanan Bantuan Akun PKBH UIN Sunan Gunung Djati / UINSSC
            </Text>
          </View>

          {/* Pesan Kesalahan */}
          {errorMessage && (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={iconSizes.sm} color={colors.danger} />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          )}

          {/* Hasil Sukses / Instruksi Khusus */}
          {resultData ? (
            <View style={styles.resultContainer}>
              {resultData.is_kampus ? (
                <Card style={styles.campusCard}>
                  <View style={styles.resultHeaderRow}>
                    <Ionicons name="school" size={28} color={colors.goldDark} />
                    <Text style={styles.campusTitle}>Akun Sivitas Akademika</Text>
                  </View>
                  <Text style={styles.resultDesc}>
                    {resultData.message ||
                      'Akun Mahasiswa dan Dosen terintegrasi dengan Single Sign-On (SSO) Kampus UINSSC.'}
                  </Text>
                  <View style={styles.infoTipBox}>
                    <Ionicons name="information-circle-outline" size={20} color={colors.primary} />
                    <Text style={styles.infoTipText}>
                      Silakan hubungi Helpdesk Pustipanda UINSSC atau akses portal resmi kampus untuk mengubah kata sandi akun SSO Anda.
                    </Text>
                  </View>
                  <Button
                    title="Kembali ke Halaman Masuk"
                    variant="primary"
                    size="md"
                    onPress={() => navigation.navigate('Login')}
                    style={styles.actionBtn}
                  />
                </Card>
              ) : (
                <Card style={styles.successCard}>
                  <View style={styles.resultHeaderRow}>
                    <Ionicons name="checkmark-circle" size={32} color="#0B6B3A" />
                    <Text style={styles.successTitle}>Pemulihan Berhasil</Text>
                  </View>
                  <Text style={styles.resultDesc}>
                    {resultData.message ||
                      'Kata sandi sementara baru Anda telah berhasil dibuat.'}
                  </Text>

                  {resultData.password_sementara && (
                    <View style={styles.passwordDisplayBox}>
                      <Text style={styles.passwordDisplayLabel}>Kata Sandi Sementara Baru:</Text>
                      <Text style={styles.passwordDisplayText} selectable>
                        {resultData.password_sementara}
                      </Text>
                      <Text style={styles.passwordDisplaySub}>
                        Gunakan kata sandi ini untuk masuk, lalu segera perbarui kata sandi di menu profil demi keamanan.
                      </Text>
                    </View>
                  )}

                  <Button
                    title="Masuk dengan Kata Sandi Baru"
                    variant="primary"
                    size="md"
                    onPress={() => navigation.navigate('Login')}
                    style={styles.actionBtn}
                  />
                </Card>
              )}
            </View>
          ) : (
            /* Formulir Lupa Password */
            <View style={styles.form}>
              <Text style={styles.formHelpText}>
                Masukkan NIM, NIP, atau alamat email yang terdaftar. Kami akan membantu Anda memulihkan akses ke akun Sigap Hukum.
              </Text>

              <Input
                label="NIM / NIP / Alamat Email"
                placeholder="Contoh: 2108101088 atau nama@email.com"
                value={identifier}
                onChangeText={(text) => {
                  setIdentifier(text);
                  if (errorMessage) setErrorMessage(null);
                }}
                autoCapitalize="none"
                leftIcon={<Ionicons name="mail-outline" size={iconSizes.sm} color={colors.muted} />}
              />

              {/* Captcha "Saya bukan robot" */}
              <CaptchaCheckbox
                verified={isCaptchaVerified}
                onVerify={(val) => {
                  setIsCaptchaVerified(val);
                  setCaptchaError(false);
                  if (errorMessage) setErrorMessage(null);
                }}
                hasError={captchaError}
                disabled={loading}
              />

              <Button
                title="Kirim Permohonan Pemulihan"
                variant="primary"
                size="lg"
                loading={loading}
                onPress={handleSubmit}
                style={styles.submitButton}
              />
            </View>
          )}

          {/* Navigasi Bawah */}
          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Sudah ingat kata sandi Anda? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Login')}>
              <Text style={styles.footerLink}>Masuk sekarang</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardAvoid: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
  },
  headerBar: {
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  scrollContent: {
    paddingHorizontal: spacing.xl,
    paddingBottom: spacing.xxxl,
  },
  brandRow: {
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  logo: {
    marginBottom: spacing.md,
  },
  title: {
    fontSize: typography.size.xxl,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: typography.size.sm,
    color: colors.muted,
    textAlign: 'center',
    paddingHorizontal: spacing.md,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.dangerLight,
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.base,
    gap: spacing.sm,
  },
  errorText: {
    color: colors.danger,
    fontSize: typography.size.sm,
    flex: 1,
  },
  form: {
    gap: spacing.md,
  },
  formHelpText: {
    fontSize: typography.size.sm,
    color: colors.textSecondary,
    lineHeight: 20,
    marginBottom: spacing.xs,
  },
  submitButton: {
    marginTop: spacing.sm,
  },
  resultContainer: {
    marginVertical: spacing.sm,
  },
  campusCard: {
    borderLeftWidth: 4,
    borderLeftColor: colors.goldDark,
    backgroundColor: '#FFFDF5',
    padding: spacing.base,
  },
  successCard: {
    borderLeftWidth: 4,
    borderLeftColor: '#0B6B3A',
    backgroundColor: '#F7FCF9',
    padding: spacing.base,
  },
  resultHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  campusTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.goldDark,
  },
  successTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: '#0B6B3A',
  },
  resultDesc: {
    fontSize: typography.size.sm,
    color: colors.text,
    lineHeight: 20,
    marginBottom: spacing.base,
  },
  infoTipBox: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    padding: spacing.sm,
    borderRadius: radius.sm,
    alignItems: 'flex-start',
    gap: spacing.xs,
    marginBottom: spacing.base,
  },
  infoTipText: {
    fontSize: 12,
    color: colors.primaryDark,
    flex: 1,
    lineHeight: 18,
  },
  passwordDisplayBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#A3D9B5',
    borderRadius: radius.md,
    padding: spacing.base,
    alignItems: 'center',
    marginBottom: spacing.base,
  },
  passwordDisplayLabel: {
    fontSize: 12,
    color: colors.muted,
    marginBottom: 4,
  },
  passwordDisplayText: {
    fontSize: 22,
    fontWeight: typography.weight.extrabold,
    color: colors.primaryDark,
    letterSpacing: 2,
    marginVertical: 4,
  },
  passwordDisplaySub: {
    fontSize: 11,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 4,
  },
  actionBtn: {
    marginTop: spacing.xs,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.xl,
  },
  footerText: {
    color: colors.muted,
    fontSize: typography.size.sm,
  },
  footerLink: {
    color: colors.primary,
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
  },
});

