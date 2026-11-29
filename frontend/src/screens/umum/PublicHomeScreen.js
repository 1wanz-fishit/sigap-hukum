import React from 'react';
import { View, StyleSheet, TouchableOpacity, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import BerandaContent from '../../components/BerandaContent';
import { colors, spacing, typography, iconSizes } from '../../theme';

export default function PublicHomeScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const canGoBack = navigation.canGoBack();

  return (
    <View style={styles.container}>
      {canGoBack ? (
        <View style={[styles.topBar, { paddingTop: insets.top + spacing.xs }]}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={iconSizes.sm} color={colors.white} />
            <Text style={styles.backText}>Kembali ke Menu Awal</Text>
          </TouchableOpacity>
        </View>
      ) : null}
      <BerandaContent />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    backgroundColor: colors.primaryDark,
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.xs,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  backText: {
    color: colors.white,
    fontSize: typography.size.sm,
    fontWeight: typography.weight.medium,
  },
});

