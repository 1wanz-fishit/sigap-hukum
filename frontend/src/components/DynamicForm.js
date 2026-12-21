import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Modal,
  FlatList,
  Alert,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography, iconSizes, shadows } from '../theme';
import {
  pickFromCamera,
  pickFromGallery,
  pickPdfDocument,
  formatFileSize,
} from '../utils/filePicker';
import DatePickerModal, { formatTanggalIndo } from './DatePickerModal';

export default function DynamicForm({
  fields = [],
  values = {},
  onChange = () => {},
  errors = {},
  files = {},
  onFilesChange = () => {},
  disabled = false,
  onFieldLayout = () => {},
}) {
  // Modal State untuk Pemilih Tanggal (Kalender)
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [currentDateField, setCurrentDateField] = useState(null);

  // Modal State untuk Tipe Pilihan > 4 item
  const [modalPickerVisible, setModalPickerVisible] = useState(false);
  const [currentPickerField, setCurrentPickerField] = useState(null);

  // Modal State untuk Pemilih Berkas (Kamera / Galeri / PDF)
  const [fileActionVisible, setFileActionVisible] = useState(false);
  const [currentFileField, setCurrentFileField] = useState(null);

  // Mengurutkan field berdasarkan field.urutan
  const sortedFields = [...(fields || [])].sort(
    (a, b) => (Number(a.urutan) || 0) - (Number(b.urutan) || 0)
  );

  // Format pesan error agar ramah pengguna (termasuk kode translasi Laravel)
  const formatErrorMsg = (msg) => {
    if (!msg) return null;
    const str = typeof msg === 'string' ? msg : String(msg);
    if (str === 'validation.file' || str.includes('validation.file')) {
      return 'Berkas yang diunggah harus berupa file yang sah (JPG, PNG, atau PDF).';
    }
    if (str === 'validation.required' || str.includes('validation.required')) {
      return 'Kolom ini wajib diisi / berkas wajib diunggah.';
    }
    if (str === 'validation.mimes' || str.includes('validation.mimes')) {
      return 'Format berkas tidak didukung. Gunakan format JPG, PNG, atau PDF.';
    }
    if (str === 'validation.max.file' || str.includes('validation.max')) {
      return 'Ukuran berkas melebihi batas maksimal 5 MB.';
    }
    return str;
  };

  // Ambil error untuk field tertentu
  const getFieldError = (kunci) => {
    if (!errors) return null;
    let found = null;
    if (errors[kunci]) {
      found = Array.isArray(errors[kunci]) ? errors[kunci][0] : errors[kunci];
    } else if (errors[`jawaban.${kunci}`]) {
      found = Array.isArray(errors[`jawaban.${kunci}`])
        ? errors[`jawaban.${kunci}`][0]
        : errors[`jawaban.${kunci}`];
    } else if (errors[`berkas.${kunci}`]) {
      found = Array.isArray(errors[`berkas.${kunci}`])
        ? errors[`berkas.${kunci}`][0]
        : errors[`berkas.${kunci}`];
    } else if (errors[`berkas.${kunci}.0`]) {
      found = Array.isArray(errors[`berkas.${kunci}.0`])
        ? errors[`berkas.${kunci}.0`][0]
        : errors[`berkas.${kunci}.0`];
    } else {
      // Cek pattern matching jika ada array error berkas.kunci.*
      const matchKey = Object.keys(errors).find(
        (k) =>
          k === kunci ||
          k.startsWith(`jawaban.${kunci}`) ||
          k.startsWith(`berkas.${kunci}`)
      );
      if (matchKey) {
        const val = errors[matchKey];
        found = Array.isArray(val) ? val[0] : val;
      }
    }
    return formatErrorMsg(found);
  };

  // Normalisasi daftar pilihan
  const parseOptions = (pilihan) => {
    if (!pilihan) return [];
    if (Array.isArray(pilihan)) return pilihan;
    if (typeof pilihan === 'string') {
      return pilihan
        .split(/[\n,]/)
        .map((item) => item.trim())
        .filter(Boolean);
    }
    return [];
  };

  // Handler Pilih Berkas
  const handleTriggerFilePicker = (field) => {
    if (disabled) return;
    const currentList = files[field.kunci];
    if (field.banyak && Array.isArray(currentList) && currentList.length >= 5) {
      Alert.alert('Batas Maksimal', 'Maksimal 5 berkas untuk kolom ini.');
      return;
    }
    setCurrentFileField(field);
    setFileActionVisible(true);
  };

  const handleSelectFileResult = (newFile) => {
    if (!newFile || !currentFileField) return;
    const kunci = currentFileField.kunci;
    const isBanyak = Boolean(currentFileField.banyak);

    if (isBanyak) {
      const existing = Array.isArray(files[kunci]) ? files[kunci] : [];
      if (existing.length >= 5) {
        Alert.alert('Batas Maksimal', 'Maksimal 5 berkas untuk kolom ini.');
        return;
      }
      onFilesChange(kunci, [...existing, newFile]);
    } else {
      onFilesChange(kunci, newFile);
    }

    setFileActionVisible(false);
    setCurrentFileField(null);
  };

  const handleRemoveFile = (kunci, isBanyak, fileIndex) => {
    if (disabled) return;
    if (isBanyak) {
      const existing = Array.isArray(files[kunci]) ? [...files[kunci]] : [];
      existing.splice(fileIndex, 1);
      onFilesChange(kunci, existing);
    } else {
      onFilesChange(kunci, null);
    }
  };

  // ==========================================================
  // RENDER PER TIPE FIELD
  // ==========================================================

  const renderFieldInput = (field) => {
    const value = values[field.kunci] !== undefined ? String(values[field.kunci]) : '';
    const error = getFieldError(field.kunci);
    const hasError = Boolean(error);

    switch (field.tipe) {
      case 'teks_panjang': {
        const charCount = value.length;
        return (
          <View>
            <TextInput
              style={[
                styles.inputBase,
                styles.inputMultiline,
                hasError ? styles.inputError : null,
                disabled ? styles.inputDisabled : null,
              ]}
              value={value}
              onChangeText={(text) => onChange(field.kunci, text)}
              placeholder={field.petunjuk || `Masukkan ${field.label.toLowerCase()}`}
              placeholderTextColor={colors.muted}
              multiline
              numberOfLines={4}
              editable={!disabled}
            />
            <View style={styles.charCountRow}>
              <Text style={styles.charCountText}>{charCount} karakter</Text>
            </View>
          </View>
        );
      }

      case 'angka':
        return (
          <TextInput
            style={[
              styles.inputBase,
              hasError ? styles.inputError : null,
              disabled ? styles.inputDisabled : null,
            ]}
            value={value}
            onChangeText={(text) => onChange(field.kunci, text.replace(/[^0-9]/g, ''))}
            onKeyPress={(e) => {
              if (Platform.OS === 'web') {
                const key = e?.nativeEvent?.key;
                if (key && key.length === 1 && !/^\d$/.test(key) && !e?.nativeEvent?.ctrlKey && !e?.nativeEvent?.metaKey) {
                  e.preventDefault?.();
                }
              }
            }}
            placeholder={field.petunjuk || '0'}
            placeholderTextColor={colors.muted}
            keyboardType="numeric"
            inputMode="numeric"
            maxLength={12}
            editable={!disabled}
          />
        );

      case 'email':
        return (
          <TextInput
            style={[
              styles.inputBase,
              hasError ? styles.inputError : null,
              disabled ? styles.inputDisabled : null,
            ]}
            value={value}
            onChangeText={(text) => onChange(field.kunci, text)}
            placeholder={field.petunjuk || 'nama@email.com'}
            placeholderTextColor={colors.muted}
            keyboardType="email-address"
            autoCapitalize="none"
            editable={!disabled}
          />
        );

      case 'telepon': {
        const sanitizeIndoPhone = (text) => {
          let cleaned = String(text || '').replace(/[^0-9+\-\s]/g, '');
          if (cleaned.includes('+')) {
            const startsPlus = cleaned.startsWith('+');
            cleaned = cleaned.replace(/\+/g, '');
            if (startsPlus) {
              cleaned = '+' + cleaned;
            }
          }
          return cleaned.slice(0, 20);
        };

        return (
          <TextInput
            style={[
              styles.inputBase,
              hasError ? styles.inputError : null,
              disabled ? styles.inputDisabled : null,
            ]}
            value={value}
            onChangeText={(text) => onChange(field.kunci, sanitizeIndoPhone(text))}
            onKeyPress={(e) => {
              if (Platform.OS === 'web') {
                const key = e?.nativeEvent?.key;
                if (
                  key &&
                  key.length === 1 &&
                  !/^[0-9+\-\s]$/.test(key) &&
                  !e?.nativeEvent?.ctrlKey &&
                  !e?.nativeEvent?.metaKey
                ) {
                  e.preventDefault?.();
                }
              }
            }}
            placeholder={field.petunjuk || 'Contoh: 081234567890 atau +6281234567890'}
            placeholderTextColor={colors.muted}
            keyboardType="phone-pad"
            inputMode="tel"
            maxLength={20}
            editable={!disabled}
          />
        );
      }

      case 'tanggal': {
        const formattedDate = value ? formatTanggalIndo(value) : '';
        const handleOpenDatePicker = () => {
          if (disabled) return;
          setCurrentDateField(field);
          setDatePickerVisible(true);
        };
        return (
          <View>
            <TouchableOpacity
              style={[
                styles.dateInputWrapper,
                hasError ? styles.inputError : null,
                disabled ? styles.inputDisabled : null,
              ]}
              onPress={handleOpenDatePicker}
              activeOpacity={0.7}
            >
              <TouchableOpacity
                style={styles.dateIconWrapper}
                onPress={handleOpenDatePicker}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="calendar"
                  size={iconSizes.sm}
                  color={colors.primary}
                />
              </TouchableOpacity>

              <View style={styles.dateTextContainer} pointerEvents="none">
                {value ? (
                  <View style={styles.dateSelectedRow}>
                    <Text style={styles.dateDisplayText} numberOfLines={1}>
                      {value}
                    </Text>
                    <Text style={styles.dateSubText} numberOfLines={1}>
                      • {formattedDate}
                    </Text>
                  </View>
                ) : (
                  <Text style={styles.datePlaceholder} numberOfLines={1}>
                    {field.petunjuk || 'Pilih tanggal kejadian... (Klik kalender)'}
                  </Text>
                )}
              </View>

              {value && !disabled ? (
                <TouchableOpacity
                  style={styles.clearDateBtn}
                  onPress={(e) => {
                    e.stopPropagation();
                    onChange(field.kunci, '');
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close-circle" size={18} color={colors.muted} />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={styles.arrowDateBtn}
                  onPress={handleOpenDatePicker}
                  activeOpacity={0.7}
                >
                  <Ionicons name="chevron-down" size={16} color={colors.muted} />
                </TouchableOpacity>
              )}
            </TouchableOpacity>
          </View>
        );
      }

      case 'pilihan': {
        const options = parseOptions(field.pilihan);

        // Jika <= 4 pilihan: Tampilkan chip / radio
        if (options.length <= 4) {
          return (
            <View style={styles.radioGroup}>
              {options.map((opt) => {
                const isSelected = value === opt;
                return (
                  <TouchableOpacity
                    key={opt}
                    style={[
                      styles.radioItem,
                      isSelected ? styles.radioItemSelected : null,
                      disabled ? styles.inputDisabled : null,
                    ]}
                    onPress={() => !disabled && onChange(field.kunci, opt)}
                    activeOpacity={0.7}
                  >
                    <View
                      style={[
                        styles.radioCircle,
                        isSelected ? styles.radioCircleSelected : null,
                      ]}
                    >
                      {isSelected && <View style={styles.radioCircleDot} />}
                    </View>
                    <Text
                      style={[
                        styles.radioLabel,
                        isSelected ? styles.radioLabelSelected : null,
                      ]}
                    >
                      {opt}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          );
        }

        // Jika > 4 pilihan: Tampilkan Dropdown Button yang membuka Modal
        return (
          <View>
            <TouchableOpacity
              style={[
                styles.dropdownTrigger,
                hasError ? styles.inputError : null,
                disabled ? styles.inputDisabled : null,
              ]}
              onPress={() => {
                if (disabled) return;
                setCurrentPickerField({ ...field, options });
                setModalPickerVisible(true);
              }}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.dropdownTriggerText,
                  !value ? styles.dropdownPlaceholder : null,
                ]}
                numberOfLines={1}
              >
                {value || field.petunjuk || 'Pilih salah satu opsi...'}
              </Text>
              <Ionicons
                name="chevron-down"
                size={iconSizes.sm}
                color={colors.muted}
              />
            </TouchableOpacity>
          </View>
        );
      }

      case 'berkas': {
        const isBanyak = Boolean(field.banyak);
        const fileList = isBanyak
          ? Array.isArray(files[field.kunci])
            ? files[field.kunci]
            : []
          : files[field.kunci]
          ? [files[field.kunci]]
          : [];

        const canAddMore = isBanyak ? fileList.length < 5 : fileList.length === 0;

        return (
          <View style={styles.berkasContainer}>
            {/* Tombol Pilih File */}
            {canAddMore && !disabled && (
              <TouchableOpacity
                style={styles.pilihBerkasButton}
                onPress={() => handleTriggerFilePicker(field)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="cloud-upload-outline"
                  size={iconSizes.sm}
                  color={colors.primary}
                />
                <Text style={styles.pilihBerkasButtonText}>
                  {fileList.length > 0 ? 'Tambah File Lagi' : 'Pilih File (Foto / PDF)'}
                </Text>
              </TouchableOpacity>
            )}

            {/* Daftar File Terpilih */}
            {fileList.map((fileItem, idx) => {
              if (!fileItem) return null;
              const isPdf =
                (fileItem.name && fileItem.name.toLowerCase().endsWith('.pdf')) ||
                (fileItem.type && fileItem.type.includes('pdf'));

              return (
                <View key={idx} style={styles.fileItemCard}>
                  <View style={styles.fileItemLeft}>
                    <View style={styles.fileIconBox}>
                      <Ionicons
                        name={isPdf ? 'document-text' : 'image'}
                        size={iconSizes.sm}
                        color={isPdf ? colors.danger : colors.primary}
                      />
                    </View>
                    <View style={styles.fileMetaBox}>
                      <Text style={styles.fileNameText} numberOfLines={1}>
                        {fileItem.name || 'Berkas Terunggah'}
                      </Text>
                      {fileItem.size ? (
                        <Text style={styles.fileSizeText}>
                          {formatFileSize(fileItem.size)}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  {!disabled && (
                    <TouchableOpacity
                      style={styles.fileDeleteButton}
                      onPress={() => handleRemoveFile(field.kunci, isBanyak, idx)}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name="trash-outline"
                        size={iconSizes.sm}
                        color={colors.danger}
                      />
                    </TouchableOpacity>
                  )}
                </View>
              );
            })}
          </View>
        );
      }

      case 'teks':
      default:
        return (
          <TextInput
            style={[
              styles.inputBase,
              hasError ? styles.inputError : null,
              disabled ? styles.inputDisabled : null,
            ]}
            value={value}
            onChangeText={(text) => onChange(field.kunci, text)}
            placeholder={field.petunjuk || `Masukkan ${field.label.toLowerCase()}`}
            placeholderTextColor={colors.muted}
            editable={!disabled}
          />
        );
    }
  };

  return (
    <View style={styles.container}>
      {sortedFields.map((field) => {
        const error = getFieldError(field.kunci);

        return (
          <View
            key={field.kunci || field.id}
            style={styles.fieldWrapper}
            onLayout={(event) => {
              if (typeof onFieldLayout === 'function') {
                const y = event?.nativeEvent?.layout?.y;
                if (typeof y === 'number') {
                  onFieldLayout(field.kunci, y);
                }
              }
            }}
          >
            {/* Label Field */}
            <Text style={styles.fieldLabel}>
              {field.label}
              {field.wajib ? <Text style={styles.requiredAsterisk}> *</Text> : null}
            </Text>

            {/* Input Component */}
            {renderFieldInput(field)}

            {/* Petunjuk Bawah Field */}
            {field.petunjuk && field.tipe !== 'teks_panjang' && (
              <Text style={styles.petunjukText}>{field.petunjuk}</Text>
            )}

            {/* Error Message */}
            {error ? <Text style={styles.errorText}>{error}</Text> : null}
          </View>
        );
      })}

      {/* ========================================================== */}
      {/* MODAL PICKER (Untuk pilihan > 4 opsi)                      */}
      {/* ========================================================== */}
      <Modal
        visible={modalPickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setModalPickerVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setModalPickerVisible(false)}
        >
          <TouchableOpacity
            style={styles.modalCard}
            activeOpacity={1}
            onPress={(e) => {
              if (e && e.stopPropagation) e.stopPropagation();
            }}
          >
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {currentPickerField?.label || 'Pilih Opsi'}
              </Text>
              <TouchableOpacity
                onPress={() => setModalPickerVisible(false)}
                style={styles.modalCloseBtn}
              >
                <Ionicons name="close" size={iconSizes.sm} color={colors.text} />
              </TouchableOpacity>
            </View>

            <FlatList
              data={currentPickerField?.options || []}
              keyExtractor={(item) => String(item)}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => {
                const isSelected =
                  values[currentPickerField?.kunci] === item;

                return (
                  <TouchableOpacity
                    style={[
                      styles.modalOptionItem,
                      isSelected ? styles.modalOptionSelected : null,
                    ]}
                    onPress={() => {
                      if (currentPickerField) {
                        onChange(currentPickerField.kunci, item);
                      }
                      setModalPickerVisible(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.modalOptionText,
                        isSelected ? styles.modalOptionTextSelected : null,
                      ]}
                    >
                      {item}
                    </Text>
                    {isSelected && (
                      <Ionicons
                        name="checkmark"
                        size={iconSizes.sm}
                        color={colors.primary}
                      />
                    )}
                  </TouchableOpacity>
                );
              }}
            />
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* ========================================================== */}
      {/* MODAL ACTION PILIH BERKAS (Kamera / Galeri / PDF)           */}
      {/* ========================================================== */}
      <Modal
        visible={fileActionVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setFileActionVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setFileActionVisible(false)}
        >
          <View style={styles.fileActionCard}>
            <Text style={styles.fileActionTitle}>Unggah Berkas</Text>
            <Text style={styles.fileActionSubtitle}>
              Maksimal 5 MB per file (Format: JPG, PNG, atau PDF)
            </Text>

            <TouchableOpacity
              style={styles.fileActionButton}
              onPress={async () => {
                const res = await pickFromCamera();
                handleSelectFileResult(res);
              }}
            >
              <View style={[styles.fileActionIcon, { backgroundColor: colors.surfaceAlt }]}>
                <Ionicons name="camera-outline" size={iconSizes.md} color={colors.primary} />
              </View>
              <View style={styles.fileActionTextContainer}>
                <Text style={styles.fileActionBtnText}>Ambil Foto dengan Kamera</Text>
                <Text style={styles.fileActionBtnDesc}>Gunakan kamera langsung dari HP</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.fileActionButton}
              onPress={async () => {
                const res = await pickFromGallery();
                handleSelectFileResult(res);
              }}
            >
              <View style={[styles.fileActionIcon, { backgroundColor: colors.surfaceAlt }]}>
                <Ionicons name="image-outline" size={iconSizes.md} color={colors.primary} />
              </View>
              <View style={styles.fileActionTextContainer}>
                <Text style={styles.fileActionBtnText}>Pilih Foto dari Galeri</Text>
                <Text style={styles.fileActionBtnDesc}>Pilih gambar format JPG / PNG</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.fileActionButton}
              onPress={async () => {
                const res = await pickPdfDocument();
                handleSelectFileResult(res);
              }}
            >
              <View style={[styles.fileActionIcon, { backgroundColor: colors.dangerLight }]}>
                <Ionicons name="document-text-outline" size={iconSizes.md} color={colors.danger} />
              </View>
              <View style={styles.fileActionTextContainer}>
                <Text style={styles.fileActionBtnText}>Pilih Dokumen PDF</Text>
                <Text style={styles.fileActionBtnDesc}>Pilih berkas dokumen PDF</Text>
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.fileActionCancelBtn}
              onPress={() => setFileActionVisible(false)}
            >
              <Text style={styles.fileActionCancelText}>Batal</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      {/* ========================================================== */}
      {/* MODAL KALENDER PEMILIH TANGGAL (Hari, Bulan, Tahun)        */}
      {/* ========================================================== */}
      <DatePickerModal
        visible={datePickerVisible}
        value={currentDateField ? values[currentDateField.kunci] : ''}
        title={currentDateField ? `Pilih ${currentDateField.label}` : 'Pilih Tanggal'}
        onSelect={(selectedDate) => {
          if (currentDateField) {
            onChange(currentDateField.kunci, selectedDate);
          }
        }}
        onClose={() => {
          setDatePickerVisible(false);
          setCurrentDateField(null);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
  },
  fieldWrapper: {
    marginBottom: spacing.base,
  },
  fieldLabel: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  requiredAsterisk: {
    color: colors.danger,
    fontWeight: typography.weight.bold,
  },
  petunjukText: {
    fontSize: typography.size.xs,
    color: colors.muted,
    marginTop: spacing.xxs,
    lineHeight: typography.lineHeight.tight,
  },
  errorText: {
    fontSize: typography.size.xs,
    color: colors.danger,
    marginTop: spacing.xxs,
    fontWeight: typography.weight.medium,
  },

  // Base Inputs
  inputBase: {
    height: 48,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    fontSize: typography.size.base,
    color: colors.text,
    ...Platform.select({
      web: {
        outlineStyle: 'none',
        outlineWidth: 0,
      },
      default: {},
    }),
  },
  inputMultiline: {
    minHeight: 96,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    textAlignVertical: 'top',
  },
  inputError: {
    borderColor: colors.danger,
    backgroundColor: colors.surface,
  },
  inputDisabled: {
    opacity: 0.6,
    backgroundColor: colors.borderLight,
  },
  charCountRow: {
    alignItems: 'flex-end',
    marginTop: 2,
  },
  charCountText: {
    fontSize: typography.size.xxs,
    color: colors.muted,
  },

  // Tanggal Input
  dateInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 48,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    justifyContent: 'space-between',
    cursor: 'pointer',
  },
  dateIconWrapper: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  dateTextContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  dateSelectedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  dateDisplayText: {
    fontSize: typography.size.base,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  dateSubText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.medium,
    color: colors.primary,
  },
  datePlaceholder: {
    fontSize: typography.size.sm,
    color: colors.muted,
  },
  clearDateBtn: {
    padding: 4,
    marginLeft: spacing.xs,
  },
  arrowDateBtn: {
    padding: 4,
  },

  // Radio / Chip <= 4 Pilihan
  radioGroup: {
    gap: spacing.xs,
  },
  radioItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    backgroundColor: colors.surface,
  },
  radioItemSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.surfaceAlt,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.muted,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  radioCircleSelected: {
    borderColor: colors.primary,
  },
  radioCircleDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  radioLabel: {
    fontSize: typography.size.sm,
    color: colors.text,
    flex: 1,
  },
  radioLabelSelected: {
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },

  // Dropdown > 4 Pilihan
  dropdownTrigger: {
    height: 48,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownTriggerText: {
    fontSize: typography.size.base,
    color: colors.text,
    flex: 1,
  },
  dropdownPlaceholder: {
    color: colors.muted,
  },

  // Berkas Tipe
  berkasContainer: {
    marginTop: spacing.xxs,
  },
  pilihBerkasButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderStyle: 'dashed',
    backgroundColor: colors.surfaceAlt,
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  pilihBerkasButtonText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  fileItemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceCard,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.sm,
    marginTop: spacing.xs,
    ...shadows.light,
  },
  fileItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: spacing.sm,
  },
  fileIconBox: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  fileMetaBox: {
    flex: 1,
  },
  fileNameText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  fileSizeText: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    marginTop: 2,
  },
  fileDeleteButton: {
    padding: spacing.xs,
  },

  // Modal Dialogs
  modalOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxHeight: '75%',
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.base,
    ...shadows.subtle,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    marginBottom: spacing.xs,
  },
  modalTitle: {
    fontSize: typography.size.base,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    flex: 1,
  },
  modalCloseBtn: {
    padding: spacing.xs,
  },
  modalOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  modalOptionSelected: {
    backgroundColor: colors.surfaceAlt,
    marginHorizontal: -16,
    paddingHorizontal: spacing.base,
  },
  modalOptionText: {
    fontSize: typography.size.sm,
    color: colors.text,
    flex: 1,
  },
  modalOptionTextSelected: {
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },

  // File Action Sheet Card
  fileActionCard: {
    width: '100%',
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    padding: spacing.lg,
    ...shadows.subtle,
  },
  fileActionTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  fileActionSubtitle: {
    fontSize: typography.size.xs,
    color: colors.muted,
    marginBottom: spacing.base,
  },
  fileActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  fileActionIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  fileActionTextContainer: {
    flex: 1,
  },
  fileActionBtnText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  fileActionBtnDesc: {
    fontSize: typography.size.xs,
    color: colors.muted,
    marginTop: 2,
  },
  fileActionCancelBtn: {
    marginTop: spacing.base,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
  },
  fileActionCancelText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.muted,
  },
});

