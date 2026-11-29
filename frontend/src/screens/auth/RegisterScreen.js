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
import { useAuth } from '../../context/AuthContext';
import Input from '../../components/Input';
import Button from '../../components/Button';
import Logo from '../../components/Logo';
import { colors, spacing, typography, layout, iconSizes } from '../../theme';

export default function RegisterScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const { register } = useAuth();

  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const handleRegister = async () => {
    setErrorMessage(null);

    const trimmedNama = nama.trim();
    const trimmedEmail = email.trim();

    if (!trimmedNama) {
      setErrorMessage('Silakan masukkan nama lengkap Anda.');
      return;
    }
    if (!trimmedEmail) {
      setErrorMessage('Silakan masukkan alamat email Anda.');
      return;
    }
    if (!password) {
      setErrorMessage('Silakan masukkan kata sandi Anda.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Kata sandi minimal harus terdiri dari 6 karakter.');
      return;
    }
    if (password !== passwordConfirmation) {
      setErrorMessage('Konfirmasi kata sandi tidak cocok.');
      return;
    }

    try {
      setLoading(true);
      await register({
        nama: trimmedNama,
        email: trimmedEmail,
        password,
        password_confirmation: passwordConfirmation,
      });
      // Setelah berhasil, AuthContext langsung menyimpan token dan mengarahkan ke tab pelapor
    } catch (error) {
      setErrorMessage(error.friendlyMessage || error.message || 'Pendaftaran gagal. Silakan coba lagi.');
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
            <Text style={styles.title}>Daftar Akun Masyarakat</Text>
            <Text style={styles.subtitle}>
              Lengkapi formulir berikut untuk mengajukan layanan konsultasi dan bantuan hukum
            </Text>
          </View>

          {errorMessage ? (
            <View style={styles.errorBox}>
              <Ionicons name="alert-circle" size={iconSizes.sm} color={colors.danger} />
              <Text style={styles.errorText}>{errorMessage}</Text>
            </View>
          ) : null}

          <View style={styles.form}>
            <Input
              label="Nama Lengkap"
              placeholder="Masukkan nama lengkap Anda"
              value={nama}
              onChangeText={(text) => {
                setNama(text);
                if (errorMessage) setErrorMessage(null);
              }}
              leftIcon={<Ionicons name="person-outline" size={iconSizes.sm} color={colors.muted} />}
            />

            <Input
              label="Alamat Email"
              placeholder="nama@email.com"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                if (errorMessage) setErrorMessage(null);
              }}
              keyboardType="email-address"
              autoCapitalize="none"
              leftIcon={<Ionicons name="mail-outline" size={iconSizes.sm} color={colors.muted} />}
            />

            <Input
              label="Kata Sandi"
              placeholder="Minimal 6 karakter"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                if (errorMessage) setErrorMessage(null);
              }}
              isPassword
              leftIcon={<Ionicons name="lock-closed-outline" size={iconSizes.sm} color={colors.muted} />}
            />

            <Input
              label="Konfirmasi Kata Sandi"
              placeholder="Ulangi kata sandi"
              value={passwordConfirmation}
              onChangeText={(text) => {
                setPasswordConfirmation(text);
                if (errorMessage) setErrorMessage(null);
              }}
              isPassword
              leftIcon={<Ionicons name="shield-checkmark-outline" size={iconSizes.sm} color={colors.muted} />}
            />

            <Button
              title="Daftar Sekarang"
              variant="primary"
              size="lg"
              loading={loading}
              onPress={handleRegister}
              style={styles.registerButton}
            />
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.footerText}>Sudah memiliki akun? </Text>
            <TouchableOpacity onPress={() => navigation.navigate('Login')}>
              <Text style={styles.footerLink}>Masuk di sini</Text>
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
    paddingBottom: spacing.xxl,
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
  registerButton: {
    marginTop: spacing.sm,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: spacing.md,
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

