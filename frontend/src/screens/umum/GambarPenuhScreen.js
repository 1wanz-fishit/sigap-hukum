import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors, spacing, typography, iconSizes } from '../../theme';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export default function GambarPenuhScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const { imageUrl, title } = route.params || {};
  const [loading, setLoading] = useState(true);

  const imageSource = imageUrl
    ? typeof imageUrl === 'string'
      ? { uri: imageUrl }
      : imageUrl
    : null;

  return (
    <View style={styles.container}>
      {/* Header with Title and Close Button */}
      <View style={[styles.header, { paddingTop: insets.top + spacing.xs }]}>
        <Text style={styles.title} numberOfLines={1}>
          {title || 'Tampilan Gambar'}
        </Text>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Ionicons name="close" size={iconSizes.md} color={colors.white} />
        </TouchableOpacity>
      </View>

      {/* Main Image View with Zoom Support */}
      <ScrollView
        style={styles.zoomScroll}
        contentContainerStyle={styles.zoomScrollContent}
        maximumZoomScale={3.5}
        minimumZoomScale={1}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        centerContent
      >
        {loading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.white} />
          </View>
        )}

        {imageSource ? (
          <Image
            source={imageSource}
            style={styles.image}
            resizeMode="contain"
            onLoadEnd={() => setLoading(false)}
          />
        ) : (
          <Text style={styles.emptyText}>Gambar tidak tersedia</Text>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.black,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingBottom: spacing.sm,
    backgroundColor: colors.overlay,
    zIndex: 10,
  },
  title: {
    flex: 1,
    color: colors.white,
    fontSize: typography.size.sm,
    fontWeight: typography.weight.semibold,
    marginRight: spacing.md,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.overlayLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomScroll: {
    flex: 1,
  },
  zoomScrollContent: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: SCREEN_HEIGHT * 0.8,
  },
  loadingContainer: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT * 0.8,
  },
  emptyText: {
    color: colors.muted,
    fontSize: typography.size.base,
  },
});

