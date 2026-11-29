import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography, iconSizes } from '../theme';

export default function EmptyState({
  message = 'Informasi ini belum diisi oleh pengurus',
  icon = 'information-circle-outline',
  style,
}) {
  return (
    <View style={[styles.container, style]}>
      <Ionicons name={icon} size={iconSizes.lg} color={colors.muted} style={styles.icon} />
      <Text style={styles.message}>{message}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: spacing.base,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderStyle: 'dashed',
  },
  icon: {
    marginBottom: spacing.xs,
  },
  message: {
    fontSize: typography.size.sm,
    color: colors.muted,
    textAlign: 'center',
    fontStyle: 'italic',
  },
});

