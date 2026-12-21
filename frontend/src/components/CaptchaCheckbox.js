import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Platform,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography, shadows } from '../theme';

const CHALLENGE_POOL = [
  {
    key: 'scale',
    targetLabel: 'Timbangan Hukum',
    targetIcon: 'scale',
    targetColor: '#002082',
    tileBg: '#EFF6FF',
  },
  {
    key: 'document',
    targetLabel: 'Dokumen Berkas',
    targetIcon: 'document-text',
    targetColor: '#0F766E',
    tileBg: '#F0FDFA',
  },
  {
    key: 'shield',
    targetLabel: 'Perisai Keadilan',
    targetIcon: 'shield-checkmark',
    targetColor: '#B45309',
    tileBg: '#FFFBEB',
  },
  {
    key: 'book',
    targetLabel: 'Buku Peraturan',
    targetIcon: 'book',
    targetColor: '#4338CA',
    tileBg: '#EEF2FF',
  },
  {
    key: 'key',
    targetLabel: 'Kunci Keamanan',
    targetIcon: 'key',
    targetColor: '#BE123C',
    tileBg: '#FFF1F2',
  },
  {
    key: 'briefcase',
    targetLabel: 'Tas Advokat',
    targetIcon: 'briefcase',
    targetColor: '#1D4ED8',
    tileBg: '#EFF6FF',
  },
  {
    key: 'home',
    targetLabel: 'Gedung Lembaga',
    targetIcon: 'business',
    targetColor: '#15803D',
    tileBg: '#F0FDF4',
  },
  {
    key: 'mail',
    targetLabel: 'Surat Pengaduan',
    targetIcon: 'mail',
    targetColor: '#7C3AED',
    tileBg: '#F5F3FF',
  },
  {
    key: 'call',
    targetLabel: 'Telepon Bantuan',
    targetIcon: 'call',
    targetColor: '#0369A1',
    tileBg: '#F0F9FF',
  },
];

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateChallenge() {
  const shuffledPool = shuffleArray(CHALLENGE_POOL);
  const target = shuffledPool[0];
  const distractors = shuffledPool.slice(1);
  const targetCount = 3; // 3 ubin target dalam kisi 3x3

  const tiles = [];
  for (let i = 0; i < targetCount; i++) {
    tiles.push({
      id: `t-${i}-${Math.random().toString(36).slice(2, 6)}`,
      isTarget: true,
      icon: target.targetIcon,
      color: target.targetColor,
      bg: target.tileBg,
      rotate: `${(i % 2 === 0 ? -1 : 1) * (4 + i * 3)}deg`,
    });
  }

  for (let i = 0; i < 9 - targetCount; i++) {
    const dist = distractors[i % distractors.length];
    tiles.push({
      id: `d-${i}-${Math.random().toString(36).slice(2, 6)}`,
      isTarget: false,
      icon: dist.targetIcon,
      color: dist.targetColor,
      bg: dist.tileBg,
      rotate: `${(i % 2 === 0 ? 1 : -1) * (3 + i * 2)}deg`,
    });
  }

  return {
    targetLabel: target.targetLabel,
    targetIcon: target.targetIcon,
    tiles: shuffleArray(tiles),
  };
}

/**
 * Komponen Captcha Interaktif "Saya bukan robot" (Gaya reCAPTCHA dengan Tantangan Visual 3x3)
 */
export default function CaptchaCheckbox({
  verified = false,
  onVerify,
  hasError = false,
  disabled = false,
  style,
}) {
  const [verifying, setVerifying] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [challenge, setChallenge] = useState(() => generateChallenge());
  const [selectedIds, setSelectedIds] = useState([]);
  const [challengeError, setChallengeError] = useState('');

  const handleOpenChallenge = useCallback(() => {
    if (disabled || verifying) return;

    if (verified) {
      if (onVerify) onVerify(false);
      return;
    }

    setChallenge(generateChallenge());
    setSelectedIds([]);
    setChallengeError('');
    setModalVisible(true);
  }, [disabled, verifying, verified, onVerify]);

  const handleRefreshChallenge = () => {
    setChallenge(generateChallenge());
    setSelectedIds([]);
    setChallengeError('');
  };

  const toggleTile = (tileId) => {
    setChallengeError('');
    setSelectedIds((prev) =>
      prev.includes(tileId) ? prev.filter((id) => id !== tileId) : [...prev, tileId]
    );
  };

  const handleVerifySubmit = () => {
    if (selectedIds.length === 0) {
      setChallengeError(`Pilih semua ubin bergambar "${challenge.targetLabel}" terlebih dahulu.`);
      return;
    }

    const expectedIds = challenge.tiles.filter((t) => t.isTarget).map((t) => t.id);
    const isCorrect =
      selectedIds.length === expectedIds.length &&
      expectedIds.every((id) => selectedIds.includes(id));

    if (!isCorrect) {
      setChallengeError('Pilihan belum tepat. Silakan coba tantangan baru berikut.');
      setChallenge(generateChallenge());
      setSelectedIds([]);
      return;
    }

    setModalVisible(false);
    setVerifying(true);
    setTimeout(() => {
      setVerifying(false);
      if (onVerify) onVerify(true);
    }, 350);
  };

  return (
    <View style={[styles.wrapper, style]}>
      <TouchableOpacity
        style={[
          styles.container,
          hasError && !verified && styles.containerError,
          verified && styles.containerVerified,
        ]}
        onPress={handleOpenChallenge}
        activeOpacity={0.85}
        disabled={disabled || verifying}
      >
        {/* Sisi Kiri: Checkbox & Teks */}
        <View style={styles.leftSection}>
          <View
            style={[
              styles.checkbox,
              hasError && !verified && styles.checkboxError,
              verified && styles.checkboxVerified,
            ]}
          >
            {verifying ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : verified ? (
              <Ionicons name="checkmark-sharp" size={20} color="#0F9D58" />
            ) : null}
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.label}>
              {verified ? 'Terverifikasi bukan robot' : 'Saya bukan robot'}
            </Text>
            <Text style={styles.helperSubtext}>
              {verified
                ? 'Ketuk untuk mengulang verifikasi keamanan'
                : 'Ketuk untuk menyelesaikan tantangan visual'}
            </Text>
          </View>
        </View>

        {/* Sisi Kanan: Logo & Label reCAPTCHA */}
        <View style={styles.rightSection}>
          <Ionicons name="shield-checkmark" size={24} color="#1A73E8" />
          <Text style={styles.brandTitle}>reCAPTCHA</Text>
          <Text style={styles.brandSubtitle}>Privasi · Persyaratan</Text>
        </View>
      </TouchableOpacity>

      {/* Pesan Kesalahan jika form disubmit tanpa menyelesaikan captcha */}
      {hasError && !verified && (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle" size={14} color={colors.danger} />
          <Text style={styles.errorText}>
            Harap selesaikan tantangan verifikasi bahwa Anda bukan robot terlebih dahulu.
          </Text>
        </View>
      )}

      {/* Modal Tantangan Gambar reCAPTCHA 3x3 */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setModalVisible(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={styles.challengeCard}
            onPress={(e) => {
              if (e && e.stopPropagation) e.stopPropagation();
            }}
          >
            {/* Header Biru ala reCAPTCHA */}
            <View style={styles.challengeHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.challengePromptSmall}>Pilih semua kotak yang berisi</Text>
                <Text style={styles.challengeTargetTitle}>{challenge.targetLabel}</Text>
                <Text style={styles.challengePromptHint}>
                  Ketuk setiap gambar yang sesuai lalu tekan Verifikasi
                </Text>
              </View>
              <View style={styles.challengeSampleBadge}>
                <Ionicons name={challenge.targetIcon} size={24} color={colors.white} />
              </View>
            </View>

            {/* Grid 3x3 */}
            <View style={styles.gridWrapper}>
              {challenge.tiles.map((tile) => {
                const isSelected = selectedIds.includes(tile.id);
                return (
                  <TouchableOpacity
                    key={tile.id}
                    style={[
                      styles.gridTile,
                      { backgroundColor: tile.bg },
                      isSelected && styles.gridTileSelected,
                    ]}
                    onPress={() => toggleTile(tile.id)}
                    activeOpacity={0.8}
                  >
                    {/* Pola Latar Belakang Dekoratif Anti-OCR */}
                    <View style={[styles.tileDecoCircle, { borderColor: `${tile.color}22` }]} />
                    <View style={[styles.tileDecoLine, { backgroundColor: `${tile.color}18` }]} />

                    <View style={{ transform: [{ rotate: tile.rotate }] }}>
                      <Ionicons name={tile.icon} size={34} color={tile.color} />
                    </View>

                    {isSelected && (
                      <View style={styles.tileCheckBadge}>
                        <Ionicons name="checkmark" size={14} color={colors.white} />
                      </View>
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>

            {challengeError ? (
              <View style={styles.challengeErrorBox}>
                <Ionicons name="alert-circle" size={15} color={colors.danger} />
                <Text style={styles.challengeErrorText}>{challengeError}</Text>
              </View>
            ) : null}

            {/* Footer Modal */}
            <View style={styles.challengeFooter}>
              <View style={styles.footerLeftActions}>
                <TouchableOpacity
                  style={styles.iconActionBtn}
                  onPress={handleRefreshChallenge}
                  activeOpacity={0.7}
                >
                  <Ionicons name="refresh" size={19} color={colors.textSecondary} />
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.iconActionBtn}
                  onPress={() => setModalVisible(false)}
                  activeOpacity={0.7}
                >
                  <Ionicons name="close" size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.verifyBtn}
                onPress={handleVerifySubmit}
                activeOpacity={0.85}
              >
                <Text style={styles.verifyBtnText}>VERIFIKASI</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
    marginVertical: spacing.sm,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F9F9F9',
    borderWidth: 1,
    borderColor: '#D3D3D3',
    borderRadius: 6,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 74,
    ...Platform.select({
      web: {
        boxShadow: '0 1px 3px rgba(0,0,0,0.08)',
        cursor: 'pointer',
      },
      default: {
        elevation: 1,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.08,
        shadowRadius: 2,
      },
    }),
  },
  containerError: {
    borderColor: colors.danger,
    backgroundColor: '#FFF8F8',
  },
  containerVerified: {
    borderColor: '#86EFAC',
    backgroundColor: '#F0FDF4',
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  checkbox: {
    width: 28,
    height: 28,
    borderWidth: 2,
    borderColor: '#C1C1C1',
    borderRadius: 4,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  checkboxError: {
    borderColor: colors.danger,
  },
  checkboxVerified: {
    borderColor: '#0F9D58',
    backgroundColor: '#FFFFFF',
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },
  helperSubtext: {
    fontSize: 11,
    color: '#6B7280',
    marginTop: 2,
  },
  rightSection: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingLeft: 8,
  },
  brandTitle: {
    fontSize: 10,
    fontWeight: '700',
    color: '#555555',
    marginTop: 2,
  },
  brandSubtitle: {
    fontSize: 8,
    color: '#777777',
    marginTop: 1,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    paddingHorizontal: 4,
    gap: 4,
  },
  errorText: {
    fontSize: 12,
    color: colors.danger,
    marginLeft: 4,
    flex: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.base,
    ...Platform.select({
      web: { backdropFilter: 'blur(4px)' },
      default: {},
    }),
  },
  challengeCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: colors.white,
    borderRadius: radius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.lg,
    elevation: 20,
  },
  challengeHeader: {
    backgroundColor: '#1A73E8',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  challengePromptSmall: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.9)',
    fontWeight: '500',
  },
  challengeTargetTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.white,
    marginVertical: 2,
  },
  challengePromptHint: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.85)',
  },
  challengeSampleBadge: {
    width: 48,
    height: 48,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  gridWrapper: {
    padding: 8,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 6,
    backgroundColor: colors.white,
  },
  gridTile: {
    width: '31.5%',
    aspectRatio: 1,
    borderRadius: radius.sm,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'hidden',
    ...Platform.select({
      web: { cursor: 'pointer' },
      default: {},
    }),
  },
  gridTileSelected: {
    borderColor: '#1A73E8',
    borderWidth: 2.5,
    transform: [{ scale: 0.94 }],
  },
  tileDecoCircle: {
    position: 'absolute',
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 6,
  },
  tileDecoLine: {
    position: 'absolute',
    width: '140%',
    height: 8,
    transform: [{ rotate: '-28deg' }],
  },
  tileCheckBadge: {
    position: 'absolute',
    top: 4,
    left: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#1A73E8',
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.xs,
  },
  challengeErrorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginHorizontal: 10,
    marginBottom: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radius.sm,
    backgroundColor: colors.dangerLight,
  },
  challengeErrorText: {
    flex: 1,
    fontSize: 11.5,
    color: colors.danger,
    fontWeight: '600',
  },
  challengeFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    backgroundColor: '#FAFAFA',
  },
  footerLeftActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconActionBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    ...Platform.select({
      web: { cursor: 'pointer' },
      default: {},
    }),
  },
  verifyBtn: {
    backgroundColor: '#1A73E8',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: radius.sm,
    ...Platform.select({
      web: { cursor: 'pointer' },
      default: {},
    }),
  },
  verifyBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.white,
    letterSpacing: 0.5,
  },
});
