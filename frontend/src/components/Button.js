import React from 'react';
import { TouchableOpacity, Text, StyleSheet, ActivityIndicator, View } from 'react-native';
import { colors, radius, spacing, typography, layout } from '../theme';

export default function Button({
  title,
  onPress,
  variant = 'primary', // 'primary' | 'secondary' | 'outline' | 'danger' | 'outline-danger' | 'ghost'
  size = 'md', // 'sm' | 'md' | 'lg'
  loading = false,
  disabled = false,
  icon = null,
  rightIcon = null,
  style,
  textStyle,
}) {
  const isPrimary = variant === 'primary';
  const isSecondary = variant === 'secondary' || variant === 'outline';
  const isDanger = variant === 'danger';
  const isOutlineDanger = variant === 'outline-danger';
  const isGhost = variant === 'ghost';

  const getContainerStyle = () => {
    let containerStyle = [styles.base];

    // Ukuran
    if (size === 'sm') {
      containerStyle.push(styles.sizeSm);
    } else if (size === 'lg') {
      containerStyle.push(styles.sizeLg);
    } else {
      containerStyle.push(styles.sizeMd);
    }

    // Varian
    if (isPrimary) {
      containerStyle.push(styles.primaryContainer);
    } else if (isSecondary) {
      containerStyle.push(styles.secondaryContainer);
    } else if (isDanger) {
      containerStyle.push(styles.dangerContainer);
    } else if (isOutlineDanger) {
      containerStyle.push(styles.outlineDangerContainer);
    } else if (isGhost) {
      containerStyle.push(styles.ghostContainer);
    }

    if (disabled || loading) {
      containerStyle.push(styles.disabledContainer);
    }

    return containerStyle;
  };

  const getTextStyle = () => {
    let tStyle = [styles.baseText];

    if (size === 'sm') {
      tStyle.push(styles.textSm);
    } else if (size === 'lg') {
      tStyle.push(styles.textLg);
    } else {
      tStyle.push(styles.textMd);
    }

    if (isPrimary || isDanger) {
      tStyle.push(styles.whiteText);
    } else if (isSecondary || isGhost) {
      tStyle.push(styles.primaryText);
    } else if (isOutlineDanger) {
      tStyle.push(styles.dangerText);
    }

    return tStyle;
  };

  const indicatorColor = (isPrimary || isDanger) ? colors.white : colors.primary;

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      style={[getContainerStyle(), style]}
      onPress={onPress}
      disabled={disabled || loading}
    >
      {loading ? (
        <ActivityIndicator color={indicatorColor} size="small" />
      ) : (
        <View style={styles.contentRow}>
          {icon ? <View style={styles.iconMargin}>{icon}</View> : null}
          <Text style={[getTextStyle(), textStyle]}>{title}</Text>
          {rightIcon ? <View style={styles.rightIconMargin}>{rightIcon}</View> : null}
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  contentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconMargin: {
    marginRight: spacing.sm,
  },
  rightIconMargin: {
    marginLeft: spacing.sm,
  },
  // Sizes
  sizeSm: {
    height: layout.buttonHeightSm,
    paddingHorizontal: spacing.md,
  },
  sizeMd: {
    height: layout.buttonHeightMd,
    paddingHorizontal: spacing.lg,
  },
  sizeLg: {
    height: layout.buttonHeightLg,
    paddingHorizontal: spacing.xl,
  },
  // Variants
  primaryContainer: {
    backgroundColor: colors.primary,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  secondaryContainer: {
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  dangerContainer: {
    backgroundColor: colors.danger,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  outlineDangerContainer: {
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.danger,
  },
  ghostContainer: {
    backgroundColor: 'transparent',
    borderWidth: 0,
  },
  disabledContainer: {
    opacity: 0.6,
  },
  // Texts
  baseText: {
    fontWeight: typography.weight.semibold,
    textAlign: 'center',
  },
  textSm: {
    fontSize: typography.size.sm,
  },
  textMd: {
    fontSize: typography.size.base,
  },
  textLg: {
    fontSize: typography.size.md,
  },
  whiteText: {
    color: colors.white,
  },
  primaryText: {
    color: colors.primary,
  },
  dangerText: {
    color: colors.danger,
  },
});

