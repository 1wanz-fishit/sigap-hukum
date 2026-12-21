import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Logo from './Logo';
import NotifBell from './NotifBell';
import { colors, spacing, typography, layout, iconSizes } from '../theme';

export default function Header({ user = null }) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { paddingTop: Math.max(insets.top + spacing.sm, spacing.base) }]}>
      <View style={styles.content}>
        <View style={styles.leftRow}>
          <View style={styles.logoBox}>
            <Logo size={36} />
          </View>
          <View style={styles.titleColumn}>
            <Text style={styles.appName}>Sigap Hukum</Text>
            <Text style={styles.subtitle} numberOfLines={1}>
              {user?.nama ? `Halo, ${user.nama.toUpperCase()}` : 'Layanan Bantuan Hukum PKBH'}
            </Text>
          </View>
        </View>

        <View style={styles.rightActionsRow}>
          <NotifBell style={styles.actionBtn} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: colors.primary,
    paddingBottom: spacing.base,
    paddingHorizontal: spacing.base,
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: spacing.sm,
  },
  logoBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 3,
  },
  titleColumn: {
    flex: 1,
  },
  appName: {
    fontSize: typography.size.lg,
    fontWeight: typography.weight.bold,
    color: colors.white,
    letterSpacing: 0.3,
  },
  subtitle: {
    fontSize: typography.size.xs,
    color: '#BAE6FD',
    marginTop: 2,
    fontWeight: typography.weight.semibold,
    letterSpacing: 0.2,
  },
  rightActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

