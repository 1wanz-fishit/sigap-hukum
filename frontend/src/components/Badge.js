import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, radius, spacing, typography } from '../theme';

export default function Badge({ label, status = 'default', style, textStyle }) {
  const normStatus = (status || label || '').toLowerCase();

  let bg = colors.badgeDefaultBg;
  let text = colors.badgeDefaultText;
  let displayLabel = label || status;

  if (normStatus.includes('perlu_dilengkapi') || normStatus.includes('dilengkapi') || normStatus === 'amber') {
    bg = colors.badgeAmberBg;
    text = colors.badgeAmberText;
    if (displayLabel.toLowerCase() === 'perlu_dilengkapi') {
      displayLabel = 'Perlu dilengkapi';
    }
  } else if (normStatus === 'ditolak' || normStatus.includes('tolak')) {
    bg = colors.badgeDitolakBg;
    text = colors.badgeDitolakText;
    if (displayLabel.toLowerCase() === 'ditolak') {
      displayLabel = 'Ditolak';
    }
  } else if (normStatus === 'dibatalkan' || normStatus.includes('batal')) {
    bg = colors.badgeDefaultBg;
    text = colors.statusBatal || colors.muted;
  } else if (normStatus.includes('selesai') || normStatus.includes('terima') || normStatus === 'approved') {
    bg = colors.badgeSuccessBg;
    text = colors.badgeSuccessText;
  } else if (normStatus.includes('tunggu') || normStatus.includes('diajukan') || normStatus === 'pending') {
    bg = colors.badgePendingBg;
    text = colors.badgePendingText;
  } else if (normStatus.includes('proses') || normStatus.includes('verifikasi') || normStatus === 'process') {
    bg = colors.badgeProcessBg;
    text = colors.badgeProcessText;
  }

  return (
    <View style={[styles.badge, { backgroundColor: bg }, style]}>
      <Text style={[styles.text, { color: text }, textStyle]}>
        {displayLabel}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderRadius: radius.full,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    textTransform: 'capitalize',
  },
});

