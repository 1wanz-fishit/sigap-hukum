import React from 'react';
import { View, Text, Image, StyleSheet } from 'react-native';
import { LOGO_SOURCE } from '../config';
import { colors, radius, typography, layout } from '../theme';

export default function Logo({ size = layout.logoSizeMd, style, circular = false }) {
  if (LOGO_SOURCE) {
    const imageSource = typeof LOGO_SOURCE === 'string' ? { uri: LOGO_SOURCE } : LOGO_SOURCE;
    return (
      <View
        style={[
          styles.imageContainer,
          {
            width: size,
            height: size,
            borderRadius: circular ? size / 2 : radius.md,
          },
          style,
        ]}
      >
        <Image
          source={imageSource}
          style={styles.image}
          resizeMode="contain"
        />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.fallbackCircle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
        },
        style,
      ]}
    >
      <Text
        style={[
          styles.fallbackText,
          {
            fontSize: Math.round(size * 0.42),
          },
        ]}
      >
        SH
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  imageContainer: {
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    padding: 2,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  fallbackCircle: {
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.primaryDark,
  },
  fallbackText: {
    color: colors.white,
    fontWeight: typography.weight.bold,
    letterSpacing: 0.5,
  },
});
