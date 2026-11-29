import React, { useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useNotif } from '../context/NotifContext';
import { colors, radius, spacing, typography, iconSizes } from '../theme';

export default function NotifBell({
  color = colors.white,
  size = iconSizes.md,
  style = null,
}) {
  const navigation = useNavigation();
  const { unreadCount, refreshUnreadCount } = useNotif();

  // Segarkan jumlah saat layar mendapat fokus
  useFocusEffect(
    useCallback(() => {
      refreshUnreadCount();
    }, [refreshUnreadCount])
  );

  const handlePress = () => {
    navigation.navigate('Notifikasi');
  };

  const badgeText = unreadCount > 9 ? '9+' : String(unreadCount);

  return (
    <TouchableOpacity
      style={[styles.bellButton, style]}
      onPress={handlePress}
      activeOpacity={0.7}
      accessibilityLabel={`Notifikasi, ${unreadCount} belum dibaca`}
      accessibilityRole="button"
    >
      <Ionicons name="notifications-outline" size={size} color={color} />

      {/* Lencana angka: sembunyikan bila 0, tampilkan 9+ bila lebih dari 9 */}
      {unreadCount > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badgeText}</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  bellButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    borderWidth: 1.5,
    borderColor: colors.white,
  },
  badgeText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.white,
    textAlign: 'center',
    lineHeight: 12,
  },
});

