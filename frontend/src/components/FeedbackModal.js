import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Dimensions,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography, iconSizes, shadows } from '../theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

/**
 * Komponen Notifikasi Pop-up / Dialog Konfirmasi Modern & Menarik
 * Menggantikan window.alert dan window.confirm dengan tampilan visual selaras identitas PKBH UINSSC.
 *
 * @param {boolean} visible Apakah modal tampil
 * @param {string} title Judul notifikasi
 * @param {string} message Pesan deskripsi
 * @param {'success'|'error'|'danger'|'warning'|'info'|'confirm'} type Tipe visual notifikasi
 * @param {string} confirmText Teks tombol konfirmasi (default: 'OK' atau 'Lanjutkan')
 * @param {string} cancelText Teks tombol batal (jika ada)
 * @param {function} onConfirm Callback ketika tombol konfirmasi diklik
 * @param {function} onClose Callback untuk menutup modal
 * @param {boolean} isDestructive Apakah aksi konfirmasi bersifat berbahaya (merah)
 */
export default function FeedbackModal({
  visible = false,
  title = '',
  message = '',
  type = 'info',
  confirmText,
  cancelText = 'Batal',
  onConfirm = null,
  onClose = () => {},
  isDestructive = false,
}) {
  if (!visible) return null;

  // Konfigurasi visual berdasarkan tipe notifikasi
  const getConfig = () => {
    switch (type) {
      case 'success':
        return {
          icon: 'checkmark-circle',
          iconColor: colors.badgeSuccessText || '#0B6B3A',
          bgColor: colors.badgeSuccessBg || '#E6F4EA',
          borderColor: '#A3D9B5',
          btnColor: colors.badgeSuccessText || '#0B6B3A',
          defaultConfirm: 'Selesai',
        };
      case 'error':
      case 'danger':
        return {
          icon: 'close-circle',
          iconColor: colors.danger || '#B3261E',
          bgColor: colors.dangerLight || '#FDE8E8',
          borderColor: '#F8B4B4',
          btnColor: colors.danger || '#B3261E',
          defaultConfirm: 'Mengerti',
        };
      case 'warning':
        return {
          icon: 'warning',
          iconColor: colors.goldDark || '#C28500',
          bgColor: colors.goldLight || '#FEF8E7',
          borderColor: colors.goldBorder || '#F9DF98',
          btnColor: colors.goldDark || '#C28500',
          defaultConfirm: 'OK',
        };
      case 'confirm':
        return {
          icon: isDestructive ? 'alert-circle' : 'help-circle',
          iconColor: isDestructive ? colors.danger : colors.primary,
          bgColor: isDestructive ? colors.dangerLight : colors.surfaceAlt,
          borderColor: isDestructive ? '#F8B4B4' : colors.border,
          btnColor: isDestructive ? colors.danger : colors.primary,
          defaultConfirm: 'Lanjutkan',
        };
      case 'info':
      default:
        return {
          icon: 'information-circle',
          iconColor: colors.primary,
          bgColor: colors.surfaceAlt,
          borderColor: colors.border,
          btnColor: colors.primary,
          defaultConfirm: 'OK',
        };
    }
  };

  const config = getConfig();
  const finalConfirmText = confirmText || config.defaultConfirm;
  const isConfirmDialog = Boolean(onConfirm);

  const handleConfirmPress = () => {
    if (onConfirm) {
      onConfirm();
    }
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={isConfirmDialog ? undefined : onClose}
      >
        <TouchableOpacity
          style={styles.card}
          activeOpacity={1}
          onPress={(e) => {
            if (e && e.stopPropagation) e.stopPropagation();
          }}
        >
          {/* Ikon Header */}
          <View style={[styles.iconWrapper, { backgroundColor: config.bgColor, borderColor: config.borderColor }]}>
            <Ionicons name={config.icon} size={36} color={config.iconColor} />
          </View>

          {/* Judul & Pesan */}
          <Text style={styles.titleText}>{title}</Text>
          <Text style={styles.messageText}>{message}</Text>

          {/* Tombol Aksi */}
          <View style={styles.actionRow}>
            {isConfirmDialog && (
              <TouchableOpacity
                style={styles.cancelBtn}
                onPress={onClose}
                activeOpacity={0.7}
              >
                <Text style={styles.cancelBtnText}>{cancelText}</Text>
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[
                styles.confirmBtn,
                { backgroundColor: config.btnColor },
                !isConfirmDialog ? { flex: 1 } : null,
              ]}
              onPress={handleConfirmPress}
              activeOpacity={0.8}
            >
              <Text style={styles.confirmBtnText}>{finalConfirmText}</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 20, 82, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
    zIndex: 9999,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surfaceCard || colors.white,
    borderRadius: radius.xxl || 24,
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xl + 4,
    paddingBottom: spacing.lg,
    alignItems: 'center',
    ...shadows.lg,
    elevation: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.8)',
  },
  iconWrapper: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  titleText: {
    fontSize: typography.size.lg,
    fontWeight: typography.weight.bold,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  messageText: {
    fontSize: typography.size.sm,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.xl,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    width: '100%',
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: spacing.md - 2,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.semibold,
    color: colors.textSecondary || colors.text,
  },
  confirmBtn: {
    flex: 1,
    paddingVertical: spacing.md - 2,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.sm,
  },
  confirmBtnText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
});

