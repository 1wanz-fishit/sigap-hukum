import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography, iconSizes } from '../../theme';

export default function PlaceholderScreen({ route, title: propTitle }) {
  const insets = useSafeAreaInsets();
  const featureName = route?.params?.title || propTitle || 'Fitur Ini';

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.content}>
        <View style={styles.iconCircle}>
          <Ionicons name="time-outline" size={iconSizes.hero} color={colors.primary} />
        </View>

        <Text style={styles.tag}>PENGEMBANGAN TAHAP BERIKUTNYA</Text>
        <Text style={styles.title}>Segera Hadir</Text>
        <Text style={styles.featureName}>{featureName}</Text>

        <Text style={styles.description}>
          Layanan {featureName} saat ini sedang dalam proses integrasi dan akan dapat digunakan pada tahap rilis berikutnya.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
  },
  content: {
    alignItems: 'center',
    maxWidth: 340,
  },
  iconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.lg,
    borderWidth: 2,
    borderColor: colors.sage,
  },
  tag: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.gold,
    letterSpacing: 1.2,
    marginBottom: spacing.xs,
  },
  title: {
    fontSize: typography.size.xxl,
    fontWeight: typography.weight.extrabold,
    color: colors.primary,
    marginBottom: spacing.xxs,
  },
  featureName: {
    fontSize: typography.size.lg,
    fontWeight: typography.weight.bold,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  description: {
    fontSize: typography.size.sm,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: typography.lineHeight.normal,
  },
});

