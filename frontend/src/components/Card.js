import React from 'react';
import { View, StyleSheet } from 'react-native';
import { colors, radius, spacing, shadows } from '../theme';

export default function Card({ children, style, variant = 'elevated' }) {
  const isOutline = variant === 'outline';

  return (
    <View
      style={[
        styles.base,
        isOutline ? styles.outline : styles.elevated,
        style,
      ]}
    >
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.base,
    marginBottom: spacing.base,
  },
  elevated: {
    ...shadows.light,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  outline: {
    borderWidth: 1,
    borderColor: colors.border,
  },
});

