import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import Input from '../../components/Input';
import Button from '../../components/Button';
import Logo from '../../components/Logo';
import CaptchaCheckbox from '../../components/CaptchaCheckbox';
import ServerConfigModal from '../../components/ServerConfigModal';
import { LOGO_UINSSC } from '../../config';
import { colors, radius, spacing, typography, layout, iconSizes } from '../../theme';

export default function LoginScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { login } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [isCaptchaVerified, setIsCaptchaVerified] = useState(false);
  const [captchaError, setCaptchaError] = useState(false);
  const [showServerModal, setShowServerModal] = useState(false);

  const handleLogin = async () => {
    setErrorMessage(null);
    setCaptchaError(false);

    const cleanIdentifier = identifier.trim();
    if (!cleanIdentifier) {
      setErrorMessage('Silakan masukkan NIM, NIP, atau alamat email Anda.');
      return;
    }
    if (!password) {
      setErrorMessage('Silakan masukkan kata sandi Anda.');
      return;
    }
    if (!isCaptchaVerified) {
      setCaptchaError(true);
      setErrorMessage('Silakan selesaikan verifikasi captcha "Saya bukan robot" terlebih dahulu.');
      return;
    }

    try {
      setLoading(true);
      await login({ email: cleanIdentifier, password });
    } catch (error) {
      setErrorMessage(error.friendlyMessage || error.message || 'Gagal masuk. Silakan coba lagi.');
      setIsCaptchaVerified(false);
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

          <TouchableOpacity
            style={styles.serverButton}
            onPress={() => setShowServerModal(true)}
            activeOpacity={0.7}
          >
            <Ionicons name="hardware-chip-outline" size={15} color={colors.primary} />
            <Text style={styles.serverButtonText}>Atur IP / Server</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.brandRow}>
            <View style={styles.logosContainer}>
              <Logo size={64} style={styles.logo} />
              <View style={styles.logoDivider} />
              <Image source={LOGO_UINSSC} style={styles.uinLogo} resizeMode="contain" />
            </View>
            <Text style={styles.title}>Masuk ke Sigap Hukum PKBH</Text>
            <Text style={styles.subtitle}>
              Layanan Bantuan Hukum Resmi PKBH UINSSC
            </Text>
            <View style={styles.campusBadge}>
              <Ionicons name="school" size={14} color={colors.primary} />
              <Text style={styles.campusBadgeText}>Terintegrasi Portal UINSSC</Text>
            </View>
          </View>

          {errorMessage ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={iconSizes.sm} color={colors.danger} />
              <View style={{ flex: 1 }}>
                <Text style={styles.errorText}>{errorMessage}</Text>
                {errorMessage.toLowerCase().includes('server') && (
                  <TouchableOpacity
                    onPress={() => setShowServerModal(true)}
                    style={styles.errorActionBtn}
                  >
                    <Ionicons name="settings-outline" size={13} color={colors.danger} />
                    <Text style={styles.errorActionText}>Ubah / Tes Sambungan IP Server</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ) : null}

          {/* Form Login */}
          <View style={styles.form}>
            <Input
              label="NIM / NIP / Alamat Email"
              placeholder="Contoh: 2108101088 atau nama@email.com"
              value={identifier}
              onChangeText={(text) => {
                setIdentifier(text);
                if (errorMessage) setErrorMessage(null);
              }}
              autoCapitalize="none"
              helperText="Mahasiswa & Dosen gunakan akun portal kampus (NIM/NIP & Password). Masyarakat umum gunakan email terdaftar."
              leftIcon={<Ionicons name="person-circle-outline" size={iconSizes.sm} color={colors.muted} />}
            />

            <Input
              label="Kata Sandi"
              placeholder="Masukkan kata sandi"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (errorMessage) setErrorMessage(null);
              }}
              isPassword
              leftIcon={<Ionicons name="lock-closed-outline" size={iconSizes.sm} color={colors.muted} />}
            />

            <View style={styles.forgotPasswordRow}>
              <TouchableOpacity
                onPress={() => navigation.navigate('LupaPassword')}
                activeOpacity={0.7}
              >
                <Text style={styles.forgotPasswordText}>Lupa kata sandi?</Text>
              </TouchableOpacity>
            </View>

            {/* Verifikasi Captcha "Saya bukan robot" */}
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
              title="Masuk"
              variant="primary"
              size="lg"
              loading={loading}
              onPress={handleLogin}
              style={styles.loginButton}
            />
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Belum memiliki akun? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Register')}>
              <Text style={styles.footerLink}>Daftar sebagai masyarakat</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>

        {/* Modal Pengaturan Server / IP */}
        <ServerConfigModal
          visible={showServerModal}
          onClose={() => setShowServerModal(false)}
        />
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  serverButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 92, 57, 0.08)',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: 'rgba(16, 92, 57, 0.2)',
  },
  serverButtonText: {
    fontSize: 12,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
    marginLeft: 4,
  },
  errorActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    paddingVertical: 3,
  },
  errorActionText: {
    fontSize: 12,
    fontWeight: typography.weight.bold,
    color: colors.danger,
    marginLeft: 4,
    textDecorationLine: 'underline',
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
  logosContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  logo: {
    // standard Logo styling
  },
  logoDivider: {
    width: 1.5,
    height: 44,
    backgroundColor: colors.border,
  },
  uinLogo: {
    width: 64,
    height: 64,
  },
  title: {
    fontSize: typography.size.xxl,
    fontWeight: typography.weight.bold,
    color: colors.primary,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: typography.size.sm,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: typography.lineHeight.normal,
  },
  campusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    paddingVertical: 5,
    borderRadius: radius.full,
    marginTop: spacing.sm,
    gap: 6,
  },
  campusBadgeText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.dangerLight,
    padding: spacing.md,
    borderRadius: spacing.sm,
    marginBottom: spacing.base,
    gap: spacing.xs,
  },
  errorText: {
    flex: 1,
    fontSize: typography.size.xs,
    color: colors.danger,
    lineHeight: typography.lineHeight.tight,
  },
  form: {
    marginBottom: spacing.lg,
  },
  forgotPasswordRow: {
    alignItems: 'flex-end',
    marginTop: -4,
    marginBottom: spacing.sm,
  },
  forgotPasswordText: {
    fontSize: typography.size.xs,
    color: colors.primary,
    fontWeight: typography.weight.semibold,
  },
  loginButton: {
    marginTop: spacing.sm,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.sm,
    marginBottom: spacing.xl,
  },
  footerText: {
    fontSize: typography.size.sm,
    color: colors.muted,
  },
  footerLink: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
});
