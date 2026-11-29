import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography, iconSizes, shadows } from '../theme';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

/**
 * Modal Pratinjau Gambar Interaktif
 * Memungkinkan Admin & Pelapor melihat foto dokumen (KTP, SKTM, Berkas Bukti) secara langsung dan jelas.
 */
export default function ImagePreviewModal({
  visible = false,
  imageUrl = null,
  fileName = 'Pratinjau Gambar',
  onClose = () => {},
  onDownload = null,
}) {
  const [loading, setLoading] = useState(true);
  const [hasError, setHasError] = useState(false);

  if (!visible) return null;

  const handleDownloadPress = () => {
    if (onDownload) {
      onDownload();
    } else if (imageUrl && Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(imageUrl, '_blank');
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        {/* Header Bar */}
        <View style={styles.header}>
          <View style={styles.headerTitleContainer}>
            <Ionicons name="image-outline" size={iconSizes.sm} color={colors.white} />
            <Text style={styles.headerTitle} numberOfLines={1}>
              {fileName}
            </Text>
          </View>

          <View style={styles.headerActions}>
            <TouchableOpacity
              style={styles.actionBtn}
              onPress={handleDownloadPress}
              activeOpacity={0.7}
              accessibilityLabel="Unduh / Buka Gambar"
            >
              <Ionicons name="download-outline" size={20} color={colors.white} />
              <Text style={styles.actionBtnText}>Unduh</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              activeOpacity={0.7}
              accessibilityLabel="Tutup"
            >
              <Ionicons name="close" size={22} color={colors.white} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Konten Gambar */}
        <View style={styles.imageContainer}>
          {loading && (
            <View style={styles.loadingWrapper}>
              <ActivityIndicator size="large" color={colors.gold || colors.primary} />
              <Text style={styles.loadingText}>Memuat gambar...</Text>
            </View>
          )}

          {hasError ? (
            <View style={styles.errorWrapper}>
              <Ionicons name="alert-circle-outline" size={48} color={colors.dangerLight || '#F87171'} />
              <Text style={styles.errorTitle}>Gagal Memuat Gambar</Text>
              <Text style={styles.errorSub}>Tautan berkas mungkin telah kedaluwarsa atau server offline.</Text>
              <TouchableOpacity
                style={styles.retryBtn}
                onPress={() => {
                  setHasError(false);
                  setLoading(true);
                }}
              >
                <Text style={styles.retryBtnText}>Coba Muat Ulang</Text>
              </TouchableOpacity>
            </View>
          ) : imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              style={styles.image}
              resizeMode="contain"
              onLoadStart={() => {
                setLoading(true);
                setHasError(false);
              }}
              onLoadEnd={() => setLoading(false)}
              onError={() => {
                setLoading(false);
                setHasError(true);
              }}
            />
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 10, 30, 0.95)',
    zIndex: 9999,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingTop: Platform.OS === 'ios' ? spacing.xxl : spacing.md,
    paddingBottom: spacing.md,
    backgroundColor: 'rgba(0, 20, 82, 0.8)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  headerTitleContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginRight: spacing.md,
  },
  headerTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radius.md,
    gap: 4,
  },
  actionBtnText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.white,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
  },
  image: {
    width: '100%',
    height: '100%',
    maxWidth: 900,
    maxHeight: '90%',
  },
  loadingWrapper: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  loadingText: {
    fontSize: typography.size.sm,
    color: colors.white,
  },
  errorWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.xs,
  },
  errorTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.white,
    marginTop: spacing.sm,
  },
  errorSub: {
    fontSize: typography.size.xs,
    color: 'rgba(255, 255, 255, 0.7)',
    textAlign: 'center',
    maxWidth: 300,
    marginBottom: spacing.md,
  },
  retryBtn: {
    backgroundColor: colors.primaryLight || '#1E3E9E',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  retryBtnText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
});

