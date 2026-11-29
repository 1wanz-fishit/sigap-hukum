import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  saveCustomServerUrl,
  getCustomServerUrl,
  deleteCustomServerUrl,
} from '../api/storage';
import {
  setActiveCustomBaseUrl,
  getActiveCustomBaseUrl,
  testServerConnection,
} from '../api/client';
import {
  API_URL,
  CLOUDFLARE_TUNNEL_URL,
  IP_WIFI,
  IP_TETHER,
} from '../config';
import { colors, radius, spacing, typography } from '../theme';

export default function ServerConfigModal({ visible, onClose, onSaved }) {
  const [urlInput, setUrlInput] = useState('');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState(null); // { success: boolean, message: string }

  const quickPresets = [
    {
      id: 'wifi',
      title: 'Wi-Fi Laptop (Lokal)',
      subtitle: `IP Laptop saat ini: ${IP_WIFI}`,
      url: `http://${IP_WIFI}:8000`,
      icon: 'wifi-outline',
      recommended: true,
    },
    {
      id: 'tether',
      title: 'USB Tethering',
      subtitle: `IP Kabel USB Tethering: ${IP_TETHER}`,
      url: `http://${IP_TETHER}:8000`,
      icon: 'git-commit-outline',
    },
    {
      id: 'tunnel',
      title: 'Cloudflare Tunnel (Internet)',
      subtitle: 'Akses bebas hambatan (Wi-Fi Kampus / Kuota HP)',
      url: CLOUDFLARE_TUNNEL_URL,
      icon: 'globe-outline',
    },
  ];

  useEffect(() => {
    if (visible) {
      loadCurrentConfig();
    }
  }, [visible]);

  const loadCurrentConfig = async () => {
    setTestResult(null);
    const saved = await getCustomServerUrl();
    const active = getActiveCustomBaseUrl();
    const current = saved || active || API_URL.replace(/\/api(\/v1)?\/?$/, '');
    setUrlInput(current);
  };

  const handleTest = async (overrideUrl) => {
    const target = (overrideUrl || urlInput).trim();
    if (!target) {
      setTestResult({
        success: false,
        message: 'Masukkan alamat server terlebih dahulu.',
      });
      return;
    }

    setTesting(true);
    setTestResult(null);

    const result = await testServerConnection(target);
    setTesting(false);

    if (result.success) {
      setTestResult({
        success: true,
        message: 'Koneksi Berhasil! Server backend PKBH merespons dengan normal.',
      });
    } else {
      setTestResult({
        success: false,
        message: `Gagal terhubung (${result.error || 'Server tidak merespons'}). Pastikan server backend berjalan di port 8000.`,
      });
    }
  };

  const handleSave = async () => {
    const clean = urlInput.trim();
    if (!clean) {
      Alert.alert('Perhatian', 'Alamat server tidak boleh kosong.');
      return;
    }

    let formatted = clean.replace(/\/+$/, '');
    if (!formatted.startsWith('http://') && !formatted.startsWith('https://')) {
      formatted = `http://${formatted}:8000`;
    }

    await saveCustomServerUrl(formatted);
    setActiveCustomBaseUrl(formatted);

    Alert.alert('Berhasil', 'Alamat server berhasil disimpan dan diterapkan.');
    if (onSaved) onSaved(formatted);
    onClose();
  };

  const handleReset = async () => {
    await deleteCustomServerUrl();
    setActiveCustomBaseUrl(null);
    setUrlInput(API_URL.replace(/\/api(\/v1)?\/?$/, ''));
    setTestResult(null);
    Alert.alert('Kembali ke Default', 'Pengaturan server dikembalikan ke deteksi otomatis.');
    if (onSaved) onSaved(null);
    onClose();
  };

  const handleSelectPreset = (presetUrl) => {
    setUrlInput(presetUrl);
    handleTest(presetUrl);
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <View style={styles.iconCircle}>
                <Ionicons name="hardware-chip-outline" size={22} color={colors.primary} />
              </View>
              <View style={{ flex: 1, marginLeft: spacing.sm }}>
                <Text style={styles.title}>Pengaturan Sambungan Server</Text>
                <Text style={styles.subtitle}>
                  Pastikan HP dapat terhubung ke laptop di jaringan manapun
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="close" size={24} color={colors.muted} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scrollBody} showsVerticalScrollIndicator={false}>
            {/* Quick Presets */}
            <Text style={styles.sectionLabel}>PILIHAN CEPAT (PRESET):</Text>
            {quickPresets.map((preset) => {
              const isSelected = urlInput.trim().toLowerCase() === preset.url.trim().toLowerCase();
              return (
                <TouchableOpacity
                  key={preset.id}
                  style={[styles.presetCard, isSelected && styles.presetCardActive]}
                  onPress={() => handleSelectPreset(preset.url)}
                  activeOpacity={0.7}
                >
                  <View style={[styles.presetIconWrap, isSelected && styles.presetIconWrapActive]}>
                    <Ionicons
                      name={preset.icon}
                      size={20}
                      color={isSelected ? colors.white : colors.primary}
                    />
                  </View>
                  <View style={{ flex: 1, marginLeft: spacing.sm }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                      <Text style={[styles.presetTitle, isSelected && styles.presetTitleActive]}>
                        {preset.title}
                      </Text>
                      {preset.recommended && (
                        <View style={styles.recBadge}>
                          <Text style={styles.recBadgeText}>Aktif</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.presetSubtitle}>{preset.subtitle}</Text>
                    <Text style={styles.presetUrl} numberOfLines={1}>
                      {preset.url}
                    </Text>
                  </View>
                  <Ionicons
                    name={isSelected ? 'radio-button-on' : 'radio-button-off'}
                    size={20}
                    color={isSelected ? colors.primary : colors.border}
                  />
                </TouchableOpacity>
              );
            })}

            {/* Custom Input */}
            <Text style={[styles.sectionLabel, { marginTop: spacing.md }]}>
              ALAMAT SERVER (URL / IP):
            </Text>
            <View style={styles.inputContainer}>
              <Ionicons name="link-outline" size={18} color={colors.muted} style={{ marginRight: 8 }} />
              <TextInput
                style={styles.textInput}
                value={urlInput}
                onChangeText={setUrlInput}
                placeholder="http://10.162.10.167:8000"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                autoCorrect={false}
              />
              {urlInput ? (
                <TouchableOpacity onPress={() => setUrlInput('')}>
                  <Ionicons name="close-circle" size={18} color={colors.muted} />
                </TouchableOpacity>
              ) : null}
            </View>

            {/* Test Result Feedback */}
            {testResult && (
              <View
                style={[
                  styles.resultBox,
                  testResult.success ? styles.resultBoxSuccess : styles.resultBoxError,
                ]}
              >
                <Ionicons
                  name={testResult.success ? 'checkmark-circle' : 'alert-circle'}
                  size={20}
                  color={testResult.success ? '#16a34a' : '#dc2626'}
                  style={{ marginRight: 8 }}
                />
                <Text
                  style={[
                    styles.resultText,
                    testResult.success ? styles.resultTextSuccess : styles.resultTextError,
                  ]}
                >
                  {testResult.message}
                </Text>
              </View>
            )}

            {/* Action Buttons */}
            <View style={styles.buttonRow}>
              <TouchableOpacity
                style={[styles.btn, styles.btnTest]}
                onPress={() => handleTest()}
                disabled={testing}
              >
                {testing ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <>
                    <Ionicons name="refresh" size={16} color={colors.primary} style={{ marginRight: 6 }} />
                    <Text style={styles.btnTestText}>Uji Sambungan</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.btn, styles.btnSave]}
                onPress={handleSave}
              >
                <Ionicons name="save-outline" size={16} color={colors.white} style={{ marginRight: 6 }} />
                <Text style={styles.btnSaveText}>Simpan & Terapkan</Text>
              </TouchableOpacity>
            </View>

            {/* Reset to Auto */}
            <TouchableOpacity style={styles.btnReset} onPress={handleReset}>
              <Text style={styles.btnResetText}>Kembalikan ke Deteksi Otomatis</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '90%',
    paddingBottom: Platform.OS === 'ios' ? 34 : 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(0, 32, 130, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: typography.size.base,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  subtitle: {
    fontSize: typography.size.xs,
    color: colors.muted,
  },
  scrollBody: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: typography.weight.bold,
    color: colors.muted,
    letterSpacing: 0.5,
    marginBottom: spacing.xs,
  },
  presetCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm + 2,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    marginBottom: spacing.xs,
    backgroundColor: colors.surface,
  },
  presetCardActive: {
    borderColor: colors.primary,
    backgroundColor: 'rgba(0, 32, 130, 0.04)',
  },
  presetIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetIconWrapActive: {
    backgroundColor: colors.primary,
  },
  presetTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  presetTitleActive: {
    color: colors.primary,
  },
  presetSubtitle: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    marginTop: 1,
  },
  presetUrl: {
    fontSize: 11,
    color: colors.muted,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    marginTop: 2,
  },
  recBadge: {
    backgroundColor: '#dcfce7',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.full,
    marginLeft: spacing.xs,
  },
  recBadgeText: {
    fontSize: 10,
    color: '#15803d',
    fontWeight: typography.weight.bold,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.surface,
    height: 46,
  },
  textInput: {
    flex: 1,
    fontSize: typography.size.sm,
    color: colors.text,
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
  },
  resultBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm,
    borderRadius: radius.md,
    marginTop: spacing.sm,
  },
  resultBoxSuccess: {
    backgroundColor: '#f0fdf4',
    borderWidth: 1,
    borderColor: '#bbf7d0',
  },
  resultBoxError: {
    backgroundColor: '#fef2f2',
    borderWidth: 1,
    borderColor: '#fecaca',
  },
  resultText: {
    flex: 1,
    fontSize: 12,
  },
  resultTextSuccess: {
    color: '#15803d',
  },
  resultTextError: {
    color: '#b91c1c',
  },
  buttonRow: {
    flexDirection: 'row',
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  btn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    borderRadius: radius.md,
  },
  btnTest: {
    backgroundColor: 'rgba(0, 32, 130, 0.08)',
    borderWidth: 1,
    borderColor: colors.primary,
  },
  btnTestText: {
    fontSize: 13,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  btnSave: {
    backgroundColor: colors.primary,
  },
  btnSaveText: {
    fontSize: 13,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  btnReset: {
    alignItems: 'center',
    paddingVertical: spacing.md,
    marginTop: spacing.xs,
  },
  btnResetText: {
    fontSize: 12,
    color: colors.muted,
    textDecorationLine: 'underline',
  },
});
