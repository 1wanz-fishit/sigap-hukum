import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  getFormPengajuan,
  cariPelaporAdmin,
  kirimPengajuanOfflineAdmin,
} from '../../api/pengajuan';
import { appendFileToFormData } from '../../utils/filePicker';
import { unduhFormulirPdfPelapor } from '../../utils/pdfGenerator';
import { LAYANAN_OPTIONS } from '../../data/pengajuanStore';
import DynamicForm from '../../components/DynamicForm';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Badge from '../../components/Badge';
import Skeleton from '../../components/Skeleton';
import ErrorState from '../../components/ErrorState';
import FeedbackModal from '../../components/FeedbackModal';
import { colors, radius, spacing, typography, iconSizes, shadows } from '../../theme';

const FIELD_LABELS = {
  jenis_layanan: 'Jenis Layanan',
  kategori: 'Kategori Kasus',
  judul: 'Judul Permohonan / Kasus',
  kronologi: 'Kronologi Kasus',
  nama: 'Nama Lengkap',
  nama_lengkap: 'Nama Lengkap',
  email: 'Alamat Email',
  telepon: 'Nomor Telepon / WhatsApp',
  no_hp: 'Nomor Telepon / WhatsApp',
  alamat: 'Alamat Domisili',
  ktp: 'Foto / Pindaian KTP',
  sktm: 'Surat Keterangan Tidak Mampu (SKTM)',
  dokumen_pendukung: 'Dokumen Pendukung Perkara',
};

function formatValidationError(serverErrors, defaultMsg) {
  if (!serverErrors || typeof serverErrors !== 'object') {
    return defaultMsg || 'Terdapat kolom wajib yang belum diisi.';
  }

  const missingList = [];
  const otherList = [];

  Object.entries(serverErrors).forEach(([key, msgs]) => {
    const rawMsg = Array.isArray(msgs) ? msgs[0] : String(msgs);
    const cleanKey = key.replace(/^(jawaban\.|berkas\.)/, '');
    const label = FIELD_LABELS[cleanKey] || cleanKey.replace(/_/g, ' ');

    if (
      rawMsg.toLowerCase().includes('required') ||
      rawMsg.toLowerCase().includes('wajib') ||
      rawMsg === 'validation.required'
    ) {
      missingList.push(label);
    } else if (rawMsg.includes('file') || rawMsg === 'validation.file') {
      otherList.push(`${label}: Berkas yang diunggah harus berupa file yang sah (JPG, PNG, atau PDF maksimal 5 MB).`);
    } else if (rawMsg.includes('mimes') || rawMsg === 'validation.mimes') {
      otherList.push(`${label}: Format file harus berupa JPG, PNG, atau PDF.`);
    } else if (rawMsg.includes('max') || rawMsg === 'validation.max.file') {
      otherList.push(`${label}: Ukuran file melebihi batas maksimal 5 MB.`);
    } else {
      otherList.push(`${label}: ${rawMsg}`);
    }
  });

  if (missingList.length > 0) {
    let text = `Kolom berikut wajib diisi:\n• ${missingList.join('\n• ')}`;
    if (otherList.length > 0) {
      text += `\n\nCatatan:\n• ${otherList.join('\n• ')}`;
    }
    return text;
  }

  if (otherList.length > 0) {
    return otherList.join('\n');
  }

  return defaultMsg || 'Terdapat data formulir yang tidak sesuai ketentuan.';
}

export default function AdminFormOfflineScreen({ navigation }) {
  const insets = useSafeAreaInsets();
  const scrollViewRef = useRef(null);
  const fieldPositions = useRef({});

  // Step 1: Pemohon & Layanan, Step 2: Pengisian Formulir, Step 3: Sukses
  const [currentStep, setCurrentStep] = useState(1);

  // Data Konfigurasi Formulir
  const [formConfig, setFormConfig] = useState(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [errorConfig, setErrorConfig] = useState(null);

  // State Pemohon
  // 'sudah_punya' | 'pemohon_baru'
  const [tipePemohon, setTipePemohon] = useState('pemohon_baru');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [selectedPelapor, setSelectedPelapor] = useState(null);

  // State Layanan
  const [selectedLayanan, setSelectedLayanan] = useState('konsultasi');

  // State Isian Formulir
  const [formValues, setFormValues] = useState({});
  const [formFiles, setFormFiles] = useState({});
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [successResult, setSuccessResult] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [feedbackModal, setFeedbackModal] = useState({
    visible: false,
    title: '',
    message: '',
    type: 'warning',
  });

  const showNotice = (title, message, type = 'warning') => {
    setSubmitError(message);
    setFeedbackModal({ visible: true, title, message, type });
  };

  const handleUnduhFormulirOfflinePdf = async () => {
    if (!successResult) return;
    setDownloadingPdf(true);
    try {
      await unduhFormulirPdfPelapor({
        ...successResult,
        pengaturan: formConfig?.pengaturan || null,
        fields: formConfig?.fields || [],
        formValues,
        localFiles: formFiles,
        sumber: 'offline',
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  // Muat konfigurasi formulir
  const loadConfig = useCallback(async () => {
    try {
      setLoadingConfig(true);
      setErrorConfig(null);
      const data = await getFormPengajuan();
      if (data && Array.isArray(data.fields)) {
        setFormConfig(data);
      } else {
        setErrorConfig('Gagal memuat konfigurasi kolom formulir.');
      }
    } catch (err) {
      setErrorConfig(err.message || 'Gagal terhubung ke server formulir.');
    } finally {
      setLoadingConfig(false);
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  // Cari Pelapor saat searchQuery berubah
  useEffect(() => {
    if (tipePemohon !== 'sudah_punya') {
      setSearchResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setSearching(true);
        const results = await cariPelaporAdmin(searchQuery);
        setSearchResults(results || []);
      } catch (e) {
        setSearchResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [searchQuery, tipePemohon]);

  // Tangani pemilihan pelapor
  const handleSelectPelapor = (pelapor) => {
    setSelectedPelapor(pelapor);

    // Jika pemohon dipilih dari pencarian, isi awal kolom nama_lengkap dan email dari datanya (kecuali akun_offline)
    if (!pelapor.akun_offline) {
      setFormValues((prev) => ({
        ...prev,
        nama_lengkap: pelapor.nama || prev.nama_lengkap || '',
        email: pelapor.email || prev.email || '',
      }));
    }
  };

  const handleFieldChange = (kunci, val) => {
    setSubmitError(null);
    setFormValues((prev) => ({ ...prev, [kunci]: val }));
    if (formErrors[kunci] || formErrors[`jawaban.${kunci}`]) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next[kunci];
        delete next[`jawaban.${kunci}`];
        return next;
      });
    }
  };

  const handleFilesChange = (kunci, files) => {
    setSubmitError(null);
    setFormFiles((prev) => ({ ...prev, [kunci]: files }));
    if (formErrors[kunci] || formErrors[`berkas.${kunci}`]) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next[kunci];
        delete next[`berkas.${kunci}`];
        return next;
      });
    }
  };

  const handleFieldLayout = (kunci, y) => {
    if (typeof y === 'number') {
      fieldPositions.current[kunci] = y;
    }
  };

  // Validasi lokal sebelum kirim
  const validateFormLocally = (fields) => {
    const errs = {};
    fields.forEach((f) => {
      const val = formValues[f.kunci];
      const trimmedVal = val !== undefined && val !== null ? String(val).trim() : '';

      if (f.wajib) {
        if (f.tipe === 'berkas') {
          const fileData = formFiles[f.kunci];
          if (!fileData || (Array.isArray(fileData) && fileData.length === 0)) {
            errs[f.kunci] = `${f.label} wajib dilampirkan.`;
          }
        } else {
          if (!trimmedVal) {
            errs[f.kunci] = `${f.label} wajib diisi.`;
          }
        }
      }

      if (f.tipe === 'email' && trimmedVal) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(trimmedVal)) {
          errs[f.kunci] = 'Format alamat email tidak valid.';
        }
      }

      if (f.tipe === 'telepon' && trimmedVal) {
        const cleanDigits = trimmedVal.replace(/[\s\-]/g, '');
        if (
          trimmedVal.length < 9 ||
          trimmedVal.length > 20 ||
          !/^(08\d{7,15}|\+62\d{8,15})$/.test(cleanDigits)
        ) {
          errs[f.kunci] = 'Nomor telepon harus berformat Indonesia (diawali 08 atau +62, minimal 9 digit angka).';
        }
      }

      if (f.tipe === 'angka' && trimmedVal) {
        if (!/^\d+$/.test(trimmedVal) || parseInt(trimmedVal, 10) < 0) {
          errs[f.kunci] = `${f.label} harus berupa angka bulat positif.`;
        }
      }

      if (f.tipe === 'tanggal' && trimmedVal) {
        const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
        if (!dateRegex.test(trimmedVal)) {
          errs[f.kunci] = 'Format tanggal harus YYYY-MM-DD (contoh: 2026-10-15).';
        }
      }
    });
    return errs;
  };

  const scrollToFirstError = (errObj, fields) => {
    const firstInvalidKey = Object.keys(errObj)[0];
    if (!firstInvalidKey) return;
    const cleanKey = firstInvalidKey.replace(/^jawaban\./, '').replace(/^berkas\./, '').replace(/\.\d+$/, '');
    if (fieldPositions.current[cleanKey] !== undefined) {
      const targetY = Math.max(0, fieldPositions.current[cleanKey] - 60);
      scrollViewRef.current?.scrollTo({ y: targetY, animated: true });
    }
  };

  // Kirim formulir offline
  const handleKirimFormulir = async () => {
    if (submitting || !formConfig || !formConfig.fields) return;

    const localErrors = validateFormLocally(formConfig.fields);
    if (Object.keys(localErrors).length > 0) {
      setFormErrors(localErrors);
      scrollToFirstError(localErrors, formConfig.fields);
      const firstMsg = Object.values(localErrors)[0];
      showNotice(
        'Periksa Formulir',
        firstMsg || 'Mohon lengkapi seluruh kolom wajib bertanda bintang (*) sebelum mengirim.',
        'warning'
      );
      return;
    }

    try {
      setSubmitting(true);
      setFormErrors({});
      setSubmitError(null);

      const fallbackKategori =
        (formValues.kategori && String(formValues.kategori).trim()) || 'Perdata';
      const fallbackKronologi =
        (formValues.kronologi && String(formValues.kronologi).trim()) ||
        (formValues.saran_diminta && String(formValues.saran_diminta).trim()) ||
        'Permohonan bantuan hukum diinput oleh petugas loket PKBH UINSSC.';

      const namaVal = (
        formValues.nama_lengkap ||
        selectedPelapor?.nama ||
        'Pemohon Offline'
      ).trim();
      const emailVal = (formValues.email || selectedPelapor?.email || '').trim();
      const teleponVal = (
        formValues.no_telepon ||
        formValues.telepon ||
        selectedPelapor?.no_telepon ||
        selectedPelapor?.telepon ||
        ''
      ).trim();
      const alamatVal = (formValues.alamat || '').trim();

      const formData = new FormData();
      formData.append('jenis_layanan', selectedLayanan);

      if (tipePemohon === 'sudah_punya' && selectedPelapor?.id) {
        formData.append('pelapor_id', String(selectedPelapor.id));
      }

      // Tambahkan seluruh kolom formulir dinamis secara async (tanpa duplikasi berkas)
      for (const f of formConfig.fields) {
        if (f.tipe !== 'berkas') {
          let val = '';
          if (f.kunci === 'kategori') val = fallbackKategori;
          else if (f.kunci === 'kronologi') val = fallbackKronologi;
          else if (formValues[f.kunci] !== undefined && formValues[f.kunci] !== null) {
            val = String(formValues[f.kunci]).trim();
          }

          formData.append(`jawaban[${f.kunci}]`, val);
        } else {
          // Berkas (kompatibel Web & Mobile Native via appendFileToFormData)
          const fileData = formFiles[f.kunci];
          if (f.banyak && Array.isArray(fileData)) {
            for (const item of fileData) {
              if (item?.uri) {
                await appendFileToFormData(formData, `berkas[${f.kunci}][]`, item);
              }
            }
          } else if (fileData && fileData.uri) {
            await appendFileToFormData(formData, `berkas[${f.kunci}]`, fileData);
          }
        }
      }

      const rawData = {
        jenis_layanan: selectedLayanan,
        pelapor_id: selectedPelapor?.id || null,
        kategori: fallbackKategori,
        kronologi: fallbackKronologi,
        jawaban: {
          ...formValues,
          kategori: fallbackKategori,
          kronologi: fallbackKronologi,
        },
        berkas: formFiles,
        fields: formConfig.fields,
        nama_lengkap: namaVal,
        email: emailVal,
        no_telepon: teleponVal,
        telepon: teleponVal,
        alamat: alamatVal,
        nim_nip: selectedPelapor?.nim_nip || null,
        sumber: 'offline',
      };

      const result = await kirimPengajuanOfflineAdmin(formData, rawData);
      setSubmitError(null);
      setSuccessResult(result);
      setCurrentStep(3); // Tampilan sukses
    } catch (err) {
      if (err.response && err.response.status === 422) {
        const serverErrors = err.response.data?.errors || {};
        setFormErrors(serverErrors);
        scrollToFirstError(serverErrors, formConfig.fields);
        const specificErrorMsg = formatValidationError(
          serverErrors,
          err.response.data?.message || err.friendlyMessage
        );
        showNotice('Periksa Kolom Wajib', specificErrorMsg, 'warning');
      } else {
        showNotice('Gagal Mengirim', err.friendlyMessage || err.message || 'Terjadi kesalahan sistem.', 'error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // =========================================================================
  // TAMPILAN LANGKAH 3: SUKSES
  // =========================================================================
  if (currentStep === 3 && successResult) {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.headerBar}>
          <Text style={styles.headerTitle}>Formulir Offline Tersimpan</Text>
        </View>

        <ScrollView contentContainerStyle={styles.successScrollContent}>
          <View style={styles.successCard}>
            <View style={styles.successIconWrapper}>
              <Ionicons name="checkmark" size={iconSizes.xl} color={colors.white} />
            </View>

            <Text style={styles.successTitle}>Pengajuan Offline Berhasil</Text>
            <Text style={styles.successSubtitle}>
              Data permohonan bantuan hukum telah berhasil diinput ke sistem PKBH UINSSC dan siap diproses oleh tim advokat.
            </Text>

            <View style={styles.ticketCard}>
              <Text style={styles.ticketLabel}>Nomor Tiket Perkara</Text>
              <Text style={styles.ticketValue}>
                {successResult.no_tiket || 'PKBH-OFFLINE-NEW'}
              </Text>
              <View style={styles.offlinePill}>
                <Ionicons name="document-text" size={iconSizes.xxs} color={colors.primary} />
                <Text style={styles.offlinePillText}>Sumber: Formulir Kertas / Offline</Text>
              </View>
            </View>

            <View style={styles.successActionButtons}>
              <Button
                title="Unduh Salinan Formulir (PDF)"
                variant="secondary"
                size="md"
                loading={downloadingPdf}
                disabled={downloadingPdf}
                onPress={handleUnduhFormulirOfflinePdf}
                style={styles.actionBtn}
              />

              <Button
                title="Lihat Detail Perkara"
                variant="primary"
                size="lg"
                onPress={() => {
                  navigation.replace('AdminDetailPengajuan', { id: successResult.id });
                }}
                style={styles.actionBtn}
              />

              <Button
                title="Input Formulir Baru"
                variant="outline"
                size="md"
                onPress={() => {
                  setFormValues({});
                  setFormFiles({});
                  setFormErrors({});
                  setSubmitError(null);
                  setSelectedPelapor(null);
                  setSuccessResult(null);
                  setCurrentStep(1);
                }}
                style={styles.actionBtn}
              />

              <TouchableOpacity
                style={styles.kembaliLink}
                onPress={() => navigation.goBack()}
                activeOpacity={0.7}
              >
                <Text style={styles.kembaliLinkText}>Kembali ke Daftar Pengajuan</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </View>
    );
  }

  // =========================================================================
  // TAMPILAN FORMULIR (LANGKAH 1 & 2)
  // =========================================================================
  return (
    <KeyboardAvoidingView
      style={styles.keyboardAvoid}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {/* Header Bar */}
        <View style={styles.headerBar}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={iconSizes.md} color={colors.text} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Input Formulir Offline</Text>
          <View style={styles.headerRightSpacer} />
        </View>

        {/* Spanduk Peringatan Admin Formulir Kertas */}
        <View style={styles.offlineNoticeBanner}>
          <Ionicons name="information-circle" size={iconSizes.sm} color={colors.primary} />
          <Text style={styles.offlineNoticeBannerText}>
            Isi sesuai formulir kertas. Unggah foto atau scan KTP, SKTM, dan dokumen bila ada.
          </Text>
        </View>

        {loadingConfig ? (
          <View style={styles.loadingWrapper}>
            <Skeleton width="100%" height={90} style={{ marginBottom: spacing.md }} />
            <Skeleton width="100%" height={140} style={{ marginBottom: spacing.md }} />
            <Skeleton width="100%" height={200} />
          </View>
        ) : errorConfig ? (
          <View style={styles.errorWrapper}>
            <ErrorState message={errorConfig} onRetry={loadConfig} />
          </View>
        ) : (
          <ScrollView
            ref={scrollViewRef}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* ======================================================== */}
            {/* BAGIAN 1: IDENTIFIKASI PEMOHON                           */}
            {/* ======================================================== */}
            <Card>
              <Text style={styles.sectionTitle}>1. Status Akun Pemohon</Text>
              <Text style={styles.sectionSubtitle}>
                Tentukan apakah pemohon telah memiliki akun terdaftar di sistem atau pemohon baru offline.
              </Text>

              {/* Segmented Choice */}
              <View style={styles.segmentContainer}>
                <TouchableOpacity
                  style={[
                    styles.segmentButton,
                    tipePemohon === 'pemohon_baru' ? styles.segmentButtonActive : null,
                  ]}
                  onPress={() => {
                    setTipePemohon('pemohon_baru');
                    setSelectedPelapor(null);
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="person-add-outline"
                    size={iconSizes.xs}
                    color={tipePemohon === 'pemohon_baru' ? colors.white : colors.text}
                  />
                  <Text
                    style={[
                      styles.segmentButtonText,
                      tipePemohon === 'pemohon_baru' ? styles.segmentButtonTextActive : null,
                    ]}
                  >
                    Pemohon Baru (Tanpa Akun)
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.segmentButton,
                    tipePemohon === 'sudah_punya' ? styles.segmentButtonActive : null,
                  ]}
                  onPress={() => setTipePemohon('sudah_punya')}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name="search-outline"
                    size={iconSizes.xs}
                    color={tipePemohon === 'sudah_punya' ? colors.white : colors.text}
                  />
                  <Text
                    style={[
                      styles.segmentButtonText,
                      tipePemohon === 'sudah_punya' ? styles.segmentButtonTextActive : null,
                    ]}
                  >
                    Sudah Punya Akun
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Jika Sudah Punya Akun: Kotak Pencarian */}
              {tipePemohon === 'sudah_punya' && (
                <View style={styles.searchSection}>
                  <Text style={styles.searchPrompt}>Cari Akun Pemohon:</Text>
                  <View style={styles.searchBox}>
                    <Ionicons name="search" size={iconSizes.xs} color={colors.muted} />
                    <TextInput
                      style={styles.searchInput}
                      placeholder="Ketik nama, email, atau NIM/NIP..."
                      placeholderTextColor={colors.muted}
                      value={searchQuery}
                      onChangeText={setSearchQuery}
                    />
                    {searching ? (
                      <ActivityIndicator size="small" color={colors.primary} />
                    ) : searchQuery ? (
                      <TouchableOpacity onPress={() => setSearchQuery('')}>
                        <Ionicons name="close-circle" size={iconSizes.xs} color={colors.muted} />
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  {/* Pemohon yang terpilih */}
                  {selectedPelapor ? (
                    <View style={styles.selectedPelaporCard}>
                      <View style={styles.selectedPelaporHeader}>
                        <Ionicons name="checkmark-circle" size={iconSizes.sm} color={colors.primary} />
                        <Text style={styles.selectedPelaporTitle}>Pemohon Terpilih</Text>
                      </View>
                      <Text style={styles.selectedPelaporNama}>{selectedPelapor.nama}</Text>
                      <Text style={styles.selectedPelaporMeta}>
                        {selectedPelapor.email} | {selectedPelapor.nim_nip || 'Masyarakat'} ({selectedPelapor.tipe_pelapor || 'Umum'})
                      </Text>
                      <TouchableOpacity
                        style={styles.changePelaporBtn}
                        onPress={() => setSelectedPelapor(null)}
                      >
                        <Text style={styles.changePelaporBtnText}>Ganti Pemohon</Text>
                      </TouchableOpacity>
                    </View>
                  ) : (
                    /* Hasil Pencarian */
                    <View style={styles.resultsList}>
                      {searchResults.length === 0 ? (
                        <Text style={styles.emptyResultsText}>
                          {searchQuery
                            ? 'Tidak ada akun yang sesuai dengan kata kunci pencarian.'
                            : 'Ketik nama atau email pemohon untuk mencari.'}
                        </Text>
                      ) : (
                        searchResults.map((item) => (
                          <TouchableOpacity
                            key={item.id}
                            style={styles.resultItem}
                            onPress={() => handleSelectPelapor(item)}
                            activeOpacity={0.7}
                          >
                            <View style={styles.resultItemLeft}>
                              <Text style={styles.resultItemNama}>{item.nama}</Text>
                              <Text style={styles.resultItemMeta}>
                                {item.email} {item.nim_nip ? `(${item.nim_nip})` : ''}
                              </Text>
                            </View>
                            <View style={styles.resultItemBadge}>
                              <Text style={styles.resultItemBadgeText}>
                                {item.tipe_pelapor || 'Akun'}
                              </Text>
                            </View>
                          </TouchableOpacity>
                        ))
                      )}
                    </View>
                  )}
                </View>
              )}
            </Card>

            {/* ======================================================== */}
            {/* BAGIAN 2: PILIHAN JENIS LAYANAN                          */}
            {/* ======================================================== */}
            <Card>
              <Text style={styles.sectionTitle}>2. Jenis Layanan Bantuan Hukum</Text>
              <Text style={styles.sectionSubtitle}>
                Pilih jenis layanan permohonan yang tertera pada formulir fisik.
              </Text>

              <View style={styles.layananCardsContainer}>
                {LAYANAN_OPTIONS.map((opt) => {
                  const isSelected = selectedLayanan === opt.kode;
                  return (
                    <TouchableOpacity
                      key={opt.kode}
                      style={[
                        styles.layananCard,
                        isSelected ? styles.layananCardSelected : null,
                      ]}
                      onPress={() => setSelectedLayanan(opt.kode)}
                      activeOpacity={0.8}
                    >
                      <View style={styles.layananCardTop}>
                        <View
                          style={[
                            styles.layananIconWrapper,
                            isSelected ? styles.layananIconWrapperSelected : null,
                          ]}
                        >
                          <Ionicons
                            name={opt.icon}
                            size={iconSizes.sm}
                            color={isSelected ? colors.white : colors.primary}
                          />
                        </View>
                        <View style={styles.layananRadioCircle}>
                          {isSelected && <View style={styles.layananRadioInner} />}
                        </View>
                      </View>
                      <Text
                        style={[
                          styles.layananCardTitle,
                          isSelected ? styles.layananCardTitleSelected : null,
                        ]}
                      >
                        {opt.judul}
                      </Text>
                      <Text style={styles.layananCardDesc} numberOfLines={2}>
                        {opt.deskripsi}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </Card>

            {/* ======================================================== */}
            {/* BAGIAN 3: PENGISIAN FORMULIR DINAMIS                     */}
            {/* ======================================================== */}
            <Card>
              <Text style={styles.sectionTitle}>3. Isian Data Pokok & Berkas Perkara</Text>
              <Text style={styles.sectionSubtitle}>
                Salin seluruh isian kolom sesuai berkas permohonan kertas yang diajukan pemohon.
              </Text>

              {formConfig && formConfig.fields ? (
                <DynamicForm
                  fields={formConfig.fields}
                  values={formValues}
                  onChange={handleFieldChange}
                  errors={formErrors}
                  files={formFiles}
                  onFilesChange={handleFilesChange}
                  disabled={submitting}
                  onFieldLayout={handleFieldLayout}
                />
              ) : null}
            </Card>

            {/* Pesan Error Pengiriman (tampil di Web & Mobile) */}
            {submitError ? (
              <View style={styles.submitErrorBox}>
                <Ionicons name="alert-circle" size={iconSizes.sm} color={colors.danger} />
                <Text style={styles.submitErrorText}>{submitError}</Text>
              </View>
            ) : null}

            {/* Tombol Simpan Formulir Offline */}
            <View style={styles.footerAction}>
              <Button
                title={submitting ? 'Menyimpan Formulir...' : 'Kirim Formulir Offline'}
                variant="primary"
                size="lg"
                loading={submitting}
                disabled={submitting}
                onPress={handleKirimFormulir}
                style={styles.submitButton}
              />
            </View>
          </ScrollView>
        )}

        <FeedbackModal
          visible={feedbackModal.visible}
          title={feedbackModal.title}
          message={feedbackModal.message}
          type={feedbackModal.type}
          onClose={() => setFeedbackModal((prev) => ({ ...prev, visible: false }))}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardAvoid: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    backgroundColor: colors.background,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  headerTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    flex: 1,
    textAlign: 'center',
    marginHorizontal: spacing.xs,
  },
  headerRightSpacer: {
    width: 40,
  },
  offlineNoticeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  offlineNoticeBannerText: {
    fontSize: typography.size.xs,
    color: colors.primaryDark,
    fontWeight: typography.weight.medium,
    flex: 1,
    lineHeight: 18,
  },
  loadingWrapper: {
    padding: spacing.base,
  },
  errorWrapper: {
    flex: 1,
    padding: spacing.base,
    justifyContent: 'center',
  },
  scrollContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxl,
  },
  sectionTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    marginBottom: 2,
  },
  sectionSubtitle: {
    fontSize: typography.size.xs,
    color: colors.muted,
    lineHeight: typography.lineHeight.normal,
    marginBottom: spacing.md,
  },
  segmentContainer: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: 3,
    marginBottom: spacing.sm,
  },
  segmentButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.xs,
    borderRadius: radius.sm,
    gap: 4,
  },
  segmentButtonActive: {
    backgroundColor: colors.primary,
  },
  segmentButtonText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.medium,
    color: colors.text,
  },
  segmentButtonTextActive: {
    color: colors.white,
    fontWeight: typography.weight.bold,
  },
  searchSection: {
    marginTop: spacing.xs,
  },
  searchPrompt: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.text,
    marginBottom: spacing.xxs,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    height: 42,
    gap: spacing.xs,
  },
  searchInput: {
    flex: 1,
    fontSize: typography.size.xs,
    color: colors.text,
  },
  resultsList: {
    marginTop: spacing.xs,
    maxHeight: 180,
  },
  emptyResultsText: {
    fontSize: typography.size.xs,
    color: colors.muted,
    textAlign: 'center',
    paddingVertical: spacing.sm,
    fontStyle: 'italic',
  },
  resultItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: radius.md,
    padding: spacing.sm,
    marginBottom: spacing.xs,
  },
  resultItemLeft: {
    flex: 1,
    marginRight: spacing.sm,
  },
  resultItemNama: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  resultItemMeta: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    marginTop: 2,
  },
  resultItemBadge: {
    backgroundColor: colors.surfaceAlt,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  resultItemBadgeText: {
    fontSize: typography.size.xxs,
    color: colors.primary,
    fontWeight: typography.weight.semibold,
  },
  selectedPelaporCard: {
    backgroundColor: colors.surfaceAlt,
    borderColor: colors.primary,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.sm,
    marginTop: spacing.xs,
  },
  selectedPelaporHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 2,
  },
  selectedPelaporTitle: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  selectedPelaporNama: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  selectedPelaporMeta: {
    fontSize: typography.size.xs,
    color: colors.muted,
    marginTop: 2,
  },
  changePelaporBtn: {
    alignSelf: 'flex-start',
    marginTop: spacing.xs,
  },
  changePelaporBtnText: {
    fontSize: typography.size.xs,
    color: colors.primary,
    fontWeight: typography.weight.semibold,
    textDecorationLine: 'underline',
  },
  layananCardsContainer: {
    gap: spacing.xs,
  },
  layananCard: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.borderLight,
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  layananCardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.surfaceAlt,
  },
  layananCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  layananIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  layananIconWrapperSelected: {
    backgroundColor: colors.primary,
  },
  layananRadioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  layananRadioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  layananCardTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
    marginBottom: 2,
  },
  layananCardTitleSelected: {
    color: colors.primaryDark,
  },
  layananCardDesc: {
    fontSize: typography.size.xs,
    color: colors.muted,
    lineHeight: 16,
  },
  footerAction: {
    marginTop: spacing.md,
  },
  submitButton: {
    width: '100%',
  },
  successScrollContent: {
    padding: spacing.base,
    flexGrow: 1,
    justifyContent: 'center',
  },
  successCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.md,
  },
  successIconWrapper: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  successTitle: {
    fontSize: typography.size.lg,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  successSubtitle: {
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: typography.lineHeight.normal,
    marginBottom: spacing.lg,
  },
  ticketCard: {
    width: '100%',
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: radius.lg,
    padding: spacing.md,
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  ticketLabel: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  ticketValue: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.extrabold,
    color: colors.primaryDark,
    marginBottom: spacing.xs,
  },
  offlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.borderLight,
    gap: 4,
  },
  offlinePillText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.semibold,
    color: colors.primaryDark,
  },
  successActionButtons: {
    width: '100%',
    gap: spacing.sm,
  },
  actionBtn: {
    width: '100%',
  },
  kembaliLink: {
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  kembaliLinkText: {
    fontSize: typography.size.xs,
    color: colors.muted,
    fontWeight: typography.weight.medium,
  },
  submitErrorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.dangerLight,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    gap: spacing.xs,
  },
  submitErrorText: {
    flex: 1,
    fontSize: typography.size.xs,
    color: colors.danger,
    lineHeight: typography.lineHeight.normal,
  },
});

