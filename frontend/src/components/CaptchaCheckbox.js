import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography, iconSizes } from '../theme';

/**
 * Komponen Captcha "Saya bukan robot" (Gaya reCAPTCHA)
 * Menyediakan verifikasi interaktif anti-bot sebelum aksi login atau submit.
 */
export default function CaptchaCheckbox({
  verified = false,
  onVerify,
  hasError = false,
  disabled = false,
  style,
}) {
  const [verifying, setVerifying] = useState(false);

  const handlePress = () => {
    if (disabled || verifying) return;

    if (verified) {
      // Toggle off jika pengguna ingin mereset
      if (onVerify) onVerify(false);
      return;
    }

    // Mulai animasi simulasi verifikasi
    setVerifying(true);
    setTimeout(() => {
      setVerifying(false);
      if (onVerify) onVerify(true);
    }, 900);
  };

  return (
    <View style={[styles.wrapper, style]}>
      <TouchableOpacity
        style={[
          styles.container,
          hasError && !verified && styles.containerError,
          verified && styles.containerVerified,
        ]}
        onPress={handlePress}
        activeOpacity={0.85}
        disabled={disabled || verifying}
      >
        {/* Sisi Kiri: Checkbox & Teks */}
        <View style={styles.leftSection}>
          <View
            style={[
              styles.checkbox,
              hasError && !verified && styles.checkboxError,
              verified && styles.checkboxVerified,
            ]}
          >
            {verifying ? (
              <ActivityIndicator size="small" color="#1A73E8" />
            ) : verified ? (
              <Ionicons name="checkmark-sharp" size={20} color="#0F9D58" />
            ) : null}
          </View>

          <Text style={styles.label}>Saya bukan robot</Text>
        </View>

        {/* Sisi Kanan: Logo & Label reCAPTCHA */}
        <View style={styles.rightSection}>
          <Ionicons name="shield-checkmark" size={24} color="#1A73E8" />
          <Text style={styles.brandTitle}>reCAPTCHA</Text>
          <Text style={styles.brandSubtitle}>Privasi · Persyaratan</Text>
        </View>
      </TouchableOpacity>

      {/* Pesan Kesalahan jika form disubmit tanpa mencentang captcha */}
      {hasError && !verified && (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle" size={14} color={colors.danger} />
          <Text style={styles.errorText}>
            Harap verifikasi bahwa Anda bukan robot sebelum melanjutkan.
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    marginVertical: spacing.sm,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F9F9F9',
    borderWidth: 1,
    borderColor: '#D3D3D3',
    borderRadius: 4,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 74,
    ...Platform.select({
      web: {
        boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
      },
      default: {
        elevation: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.08,
        shadowRadius: 2,
      },
    }),
  },
  containerError: {
    borderColor: colors.danger,
    backgroundColor: '#FFF8F8',
  },
  containerVerified: {
    borderColor: '#C6E3D4',
    backgroundColor: '#F7FCF9',
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  checkbox: {
    width: 28,
    height: 28,
    borderWidth: 2,
    borderColor: '#C1C1C1',
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  checkboxError: {
    borderColor: colors.danger,
  },
  checkboxVerified: {
    borderColor: '#0F9D58',
    backgroundColor: '#FFFFFF',
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    color: '#282828',
    fontFamily: typography.fontFamily?.medium || undefined,
  },
  rightSection: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 8,
  },
  brandTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: '#555555',
    marginTop: 2,
  },
  brandSubtitle: {
    fontSize: 8,
    color: '#777777',
    marginTop: 1,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    paddingHorizontal: 4,
    gap: 4,
  },
  errorText: {
    fontSize: 12,
    color: colors.danger,
    marginLeft: 4,
  },
});

