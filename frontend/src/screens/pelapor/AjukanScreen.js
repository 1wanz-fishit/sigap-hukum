import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import { getFormPengajuan, kirimPengajuan } from '../../api/pengajuan';
import { unduhFormulirPdfPelapor } from '../../utils/pdfGenerator';
import { appendFileToFormData } from '../../utils/filePicker';
import { LAYANAN_OPTIONS } from '../../data/pengajuanStore';
import DynamicForm from '../../components/DynamicForm';
import Card from '../../components/Card';
import Button from '../../components/Button';
import Badge from '../../components/Badge';
import Skeleton from '../../components/Skeleton';
import ErrorState from '../../components/ErrorState';
import EmptyState from '../../components/EmptyState';
import FeedbackModal from '../../components/FeedbackModal';
import { colors, radius, spacing, typography, iconSizes, shadows } from '../../theme';

const FIELD_LABELS = {
  jenis_layanan: 'Jenis Layanan',
  kategori: 'Kasus / Kategori',
  judul: 'Judul Permohonan / Kasus',
  kronologi: 'Kronologi singkat',
  nama: 'Nama Lengkap',
  nama_lengkap: 'Nama lengkap',
  umur: 'Umur',
  jenis_kelamin: 'Jenis kelamin',
  pekerjaan: 'Pekerjaan / status',
  email: 'Email',
  no_telepon: 'No. telepon',
  telepon: 'No. telepon',
  no_hp: 'No. telepon',
  alamat: 'Alamat',
  tanggal_kejadian: 'Tanggal Kejadian / Perkara',
  saran_diminta: 'Saran yang diminta',
  bantuan_hukum: 'Bantuan hukum yang dibutuhkan',
  ktp: 'Upload KTP',
  sktm: 'Upload SKTM',
  dokumen_pendukung: 'Dokumen pendukung',
};

function formatValidationError(serverErrors, defaultMsg, fields = []) {
  if (!serverErrors || typeof serverErrors !== 'object') {
    return defaultMsg || 'Terdapat kolom wajib yang belum diisi.';
  }

  const fieldLabelMap = { ...FIELD_LABELS };
  (fields || []).forEach((f) => {
    if (f?.kunci && f?.label) {
      fieldLabelMap[f.kunci] = f.label;
    }
  });

  const missingList = [];
  const otherList = [];

  Object.entries(serverErrors).forEach(([key, msgs]) => {
    const rawMsg = Array.isArray(msgs) ? msgs[0] : String(msgs);
    const cleanKey = key.replace(/^(jawaban\.|berkas\.)/, '').replace(/\.\d+$/, '');
    const label = fieldLabelMap[cleanKey] || cleanKey.replace(/_/g, ' ');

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
    let text = `Kolom berikut wajib diisi / diunggah:\n• ${missingList.join('\n• ')}`;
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

function buildInitialValues(userObj, kategori = 'Perdata') {
  return {
    kategori: kategori || 'Perdata',
    email: userObj?.email || '',
    nama_lengkap: userObj?.nama || '',
    ...(userObj?.no_telepon || userObj?.telepon
      ? { no_telepon: userObj.no_telepon || userObj.telepon }
      : {}),
  };
}

export default function AjukanScreen({ route }) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const { user } = useAuth();
  const scrollViewRef = useRef(null);

  // Layout positions untuk setiap field (untuk auto-scroll ke error pertama)
  const fieldPositions = useRef({});

  // Step 1: Pilih Layanan | Step 2: Isi Formulir Dinamis | Step 3: Sukses Terkirim
  const [currentStep, setCurrentStep] = useState(1);
  const [selectedLayanan, setSelectedLayanan] = useState('pengaduan');
  const [selectedKategori, setSelectedKategori] = useState('Perdata');
  const [jenisBantuan, setJenisBantuan] = useState('non_litigasi');

  // Form Configuration dari API GET /form-pengajuan
  const [formConfig, setFormConfig] = useState(null);
  const formConfigRef = useRef(null);
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [configError, setConfigError] = useState(null);

  // Form Values & Files State (Tidak boleh hilang bila gagal)
  const [formValues, setFormValues] = useState(() => buildInitialValues(user, 'Perdata'));
  const [formFiles, setFormFiles] = useState({});
  const [formErrors, setFormErrors] = useState({});
  const [submitError, setSubmitError] = useState(null);

  // Modal Feedback agar notifikasi error tampil di Web & Mobile
  const [feedbackModal, setFeedbackModal] = useState({
    visible: false,
    title: '',
    message: '',
    type: 'warning',
  });

  const showNotice = (title, message, type = 'warning') => {
    setSubmitError(message);
    setFeedbackModal({
      visible: true,
      title,
      message,
      type,
    });
  };

  // Honeypot anti-bot protection state
  const [hpField, setHpField] = useState('');

  // Submission State
  const [submitting, setSubmitting] = useState(false);
  const [successData, setSuccessData] = useState(null);
  const [submissionOverlayVisible, setSubmissionOverlayVisible] = useState(false);
  const [downloadingSuccessPdf, setDownloadingSuccessPdf] = useState(false);

  const handleUnduhFormulirSukses = async () => {
    if (!successData) return;
    setDownloadingSuccessPdf(true);
    try {
      const mergedData = {
        ...successData,
        pengaturan: formConfig?.pengaturan || null,
        fields: formConfig?.fields || [],
        formValues,
        localFiles: formFiles,
        user,
        nama_lengkap: formValues.nama_lengkap || user?.nama,
        email: formValues.email || user?.email,
        no_telepon: formValues.no_telepon || formValues.telepon || user?.no_telepon || user?.telepon,
        alamat: formValues.alamat,
        jenis_layanan: successData.jenis_layanan || selectedLayanan,
        jenis_bantuan:
          successData.jenis_bantuan ||
          (selectedLayanan === 'bantuan_hukum' ? jenisBantuan : null),
        kategori: successData.kategori || selectedKategori || formValues.kategori || 'Perdata',
        kronologi: successData.kronologi || formValues.kronologi,
      };
      await unduhFormulirPdfPelapor(mergedData);
    } finally {
      setDownloadingSuccessPdf(false);
    }
  };

  // Muat konfigurasi form tanpa mereset tampilan bila sudah dimuat sebelumnya
  const loadFormConfig = useCallback(async () => {
    try {
      if (!formConfigRef.current) {
        setLoadingConfig(true);
      }
      setConfigError(null);
      const data = await getFormPengajuan();
      if (data && Array.isArray(data.fields) && data.fields.length > 0) {
        formConfigRef.current = data;
        setFormConfig(data);
      } else {
        const emptyCfg = { pengaturan: {}, fields: [] };
        formConfigRef.current = emptyCfg;
        setFormConfig(emptyCfg);
      }
    } catch (err) {
      if (!formConfigRef.current) {
        setConfigError(err.friendlyMessage || 'Gagal memuat konfigurasi formulir.');
      }
    } finally {
      setLoadingConfig(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadFormConfig();
    }, [loadFormConfig])
  );

  // Pre-select layanan bila ada param dari Beranda (misal 'Konsultasi Hukum')
  useEffect(() => {
    if (route?.params?.jenis) {
      const paramJenis = String(route.params.jenis).toLowerCase();
      if (paramJenis.includes('konsultasi')) {
        setSelectedLayanan('konsultasi');
      } else if (paramJenis.includes('pengaduan')) {
        setSelectedLayanan('pengaduan');
      } else if (paramJenis.includes('bantuan')) {
        setSelectedLayanan('bantuan_hukum');
      }
      setSuccessData(null);
      setFormErrors({});
      setSubmitError(null);
      setCurrentStep(2);
      navigation.setParams({ jenis: undefined });
    }
  }, [route?.params?.jenis, navigation]);

  // Isi nilai awal (default) untuk email, nama_lengkap, dan kategori dari user
  useEffect(() => {
    setFormValues((prev) => ({
      ...prev,
      kategori: prev.kategori || selectedKategori || 'Perdata',
      email: prev.email !== undefined && prev.email !== '' ? prev.email : user?.email || '',
      nama_lengkap:
        prev.nama_lengkap !== undefined && prev.nama_lengkap !== ''
          ? prev.nama_lengkap
          : user?.nama || '',
      ...(user?.no_telepon || user?.telepon
        ? {
            no_telepon:
              prev.no_telepon !== undefined && prev.no_telepon !== ''
                ? prev.no_telepon
                : user.no_telepon || user.telepon,
          }
        : {}),
    }));
  }, [user, selectedKategori]);

  // Handler Nilai Teks
  const handleValueChange = (kunci, val) => {
    if (kunci === 'kategori') {
      setSelectedKategori(val || 'Perdata');
    }
    setSubmitError(null);
    setFormValues((prev) => ({ ...prev, [kunci]: val }));
    // Hapus error kolom yang bersangkutan jika ada
    if (formErrors[kunci] || formErrors[`jawaban.${kunci}`]) {
      setFormErrors((prev) => {
        const copy = { ...prev };
        delete copy[kunci];
        delete copy[`jawaban.${kunci}`];
        return copy;
      });
    }
  };

  // Handler Berkas
  const handleFilesChange = (kunci, filesResult) => {
    setSubmitError(null);
    setFormFiles((prev) => ({ ...prev, [kunci]: filesResult }));
    if (formErrors[kunci] || formErrors[`berkas.${kunci}`]) {
      setFormErrors((prev) => {
        const copy = { ...prev };
        delete copy[kunci];
        delete copy[`berkas.${kunci}`];
        return copy;
      });
    }
  };

  // Handler Layout Field untuk auto-scroll
  const handleFieldLayout = (kunci, y) => {
    if (typeof y === 'number') {
      fieldPositions.current[kunci] = y;
    }
  };

  // Validasi Lokal Sebelum Mengirim
  const validateFormLocally = (fields) => {
    const errors = {};

    fields.forEach((field) => {
      let val = formValues[field.kunci];
      if (field.kunci === 'kategori') {
        val = val || selectedKategori || 'Perdata';
      }

      const fl = formFiles[field.kunci];
      const trimmedVal = val !== undefined && val !== null ? String(val).trim() : '';

      // Validasi wajib
      if (field.wajib) {
        if (field.tipe === 'berkas') {
          if (field.banyak) {
            if (!Array.isArray(fl) || fl.length === 0) {
              errors[field.kunci] = `${field.label} wajib dilampirkan.`;
            }
          } else {
            if (!fl || !fl.uri) {
              errors[field.kunci] = `${field.label} wajib dilampirkan.`;
            }
          }
        } else {
          if (!trimmedVal) {
            errors[field.kunci] = `${field.label} wajib diisi.`;
          }
        }
      }

      // Validasi minimal 10 karakter untuk kronologi kasus
      if (field.kunci === 'kronologi' && (field.wajib || trimmedVal)) {
        if (!trimmedVal || trimmedVal.length < 10) {
          errors[field.kunci] = 'Uraian kronologi minimal 10 karakter.';
        }
      }

      // Validasi format email
      if (field.tipe === 'email' && trimmedVal) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(trimmedVal)) {
          errors[field.kunci] = 'Format alamat email tidak valid.';
        }
      }

      // Validasi nomor telepon format Indonesia (diawali 08 atau +62, minimal 9 digit)
      if (field.tipe === 'telepon' && trimmedVal) {
        const cleanDigits = trimmedVal.replace(/[\s\-]/g, '');
        if (
          trimmedVal.length < 9 ||
          trimmedVal.length > 20 ||
          !/^(08\d{7,15}|\+62\d{8,15})$/.test(cleanDigits)
        ) {
          errors[field.kunci] = 'Nomor telepon harus berformat Indonesia (diawali 08 atau +62, minimal 9 digit angka).';
        }
      }

      // Validasi angka
      if (field.tipe === 'angka' && trimmedVal) {
        if (!/^\d+$/.test(trimmedVal) || parseInt(trimmedVal, 10) < 0) {
          errors[field.kunci] = `${field.label} harus berupa angka bulat positif.`;
        }
      }

      // Validasi format tanggal YYYY-MM-DD
      if (field.tipe === 'tanggal' && trimmedVal) {
        const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
        if (!dateRegex.test(trimmedVal)) {
          errors[field.kunci] = 'Format tanggal harus YYYY-MM-DD (contoh: 2026-10-25).';
        } else {
          const parsed = Date.parse(trimmedVal);
          if (isNaN(parsed)) {
            errors[field.kunci] = 'Tanggal tidak valid.';
          }
        }
      }
    });

    return errors;
  };

  // Gulir ke field pertama yang bermasalah
  const scrollToFirstError = (errorsMap, fields) => {
    const errorKeys = Object.keys(errorsMap);
    if (errorKeys.length === 0) return;

    // Cari field pertama sesuai urutan tampilan yang ada error
    const firstField = fields.find((f) =>
      errorKeys.some(
        (ek) =>
          ek === f.kunci ||
          ek.startsWith(`jawaban.${f.kunci}`) ||
          ek.startsWith(`berkas.${f.kunci}`)
      )
    );

    if (firstField && fieldPositions.current[firstField.kunci] !== undefined) {
      const targetY = Math.max(0, fieldPositions.current[firstField.kunci] - 80);
      scrollViewRef.current?.scrollTo({ y: targetY, animated: true });
    }
  };

  // Kirim Pengajuan
  const handleKirimPengajuan = async () => {
    if (submitting || !formConfig || !formConfig.fields) return;

    // 1. Validasi lokal
    const localErrors = validateFormLocally(formConfig.fields);
    if (Object.keys(localErrors).length > 0) {
      setFormErrors(localErrors);
      scrollToFirstError(localErrors, formConfig.fields);
      const firstErrMsg = Object.values(localErrors)[0];
      showNotice(
        'Periksa Formulir',
        localErrors.kronologi || firstErrMsg || 'Mohon lengkapi seluruh kolom wajib bertanda bintang (*) sebelum mengirim.',
        'warning'
      );
      return;
    }

    // Validasi eksplisit kronologi minimal 10 karakter sebelum HTTP request
    const kronologiTeks = String(formValues.kronologi || '').trim();
    if (!kronologiTeks || kronologiTeks.length < 10) {
      setFormErrors((prev) => ({
        ...prev,
        kronologi: 'Uraian kronologi minimal 10 karakter.',
      }));
      if (fieldPositions.current['kronologi'] !== undefined) {
        scrollViewRef.current?.scrollTo({
          y: Math.max(0, fieldPositions.current['kronologi'] - 80),
          animated: true,
        });
      }
      showNotice('Periksa Formulir', 'Uraian kronologi minimal 10 karakter.', 'warning');
      return;
    }

    try {
      setSubmitting(true);
      setFormErrors({});
      setSubmitError(null);

      // 2. Susun data dengan fallback cerdas
      const VALID_LAYANAN = ['konsultasi', 'pengaduan', 'bantuan_hukum'];
      const rawJenisLayanan = String(selectedLayanan || 'pengaduan').toLowerCase().trim();
      const cleanJenisLayanan = VALID_LAYANAN.includes(rawJenisLayanan) ? rawJenisLayanan : 'pengaduan';

      const finalKategori = String(selectedKategori || formValues.kategori || 'Perdata').trim();
      const finalKronologi = kronologiTeks;

      const namaVal = (formValues.nama_lengkap || user?.nama || '').trim();
      const emailVal = (formValues.email || user?.email || '').trim();
      const teleponVal = (formValues.no_telepon || formValues.telepon || formValues.no_hp || '').trim();
      const alamatVal = (formValues.alamat || '').trim();

      // 3. Susun FormData sesuai spesifikasi API Laravel PengajuanController
      const formData = new FormData();

      // Honeypot field (selalu string kosong "" untuk pengisian oleh manusia)
      formData.append('hp_field', hpField);

      // Field wajib utama
      formData.append('jenis_layanan', cleanJenisLayanan);
      if (cleanJenisLayanan === 'bantuan_hukum') {
        const cleanJenisBantuan = String(jenisBantuan || 'non_litigasi').toLowerCase().trim();
        formData.append(
          'jenis_bantuan',
          ['litigasi', 'non_litigasi'].includes(cleanJenisBantuan) ? cleanJenisBantuan : 'non_litigasi'
        );
      }

      // Loop seluruh kolom konfigurasi form dinamis secara async (tanpa duplikasi berkas)
      for (const f of formConfig.fields) {
        if (f.tipe !== 'berkas') {
          let val = '';
          if (f.kunci === 'kategori') val = finalKategori;
          else if (f.kunci === 'kronologi') val = finalKronologi;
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

      // Raw data untuk fallback offline & salinan lokal
      const rawData = {
        jenis_layanan: cleanJenisLayanan,
        jenis_bantuan: cleanJenisLayanan === 'bantuan_hukum' ? String(jenisBantuan || 'non_litigasi').toLowerCase() : null,
        kategori: finalKategori,
        kronologi: finalKronologi,
        hp_field: hpField,
        jawaban: {
          ...formValues,
          kategori: finalKategori,
          kronologi: finalKronologi,
        },
        berkas: formFiles,
        fields: formConfig.fields,
        email: emailVal,
        nama_lengkap: namaVal,
        no_telepon: teleponVal,
        telepon: teleponVal,
        alamat: alamatVal,
        nim_nip: user?.nim_nip || null,
      };

      const result = await kirimPengajuan(formData, rawData);

      // Tampilkan layar sukses & overlay konfirmasi menunggu admin
      setSubmitError(null);
      setSuccessData(result);
      setCurrentStep(3);
      setSubmissionOverlayVisible(true);
    } catch (err) {
      if (err.response && err.response.status === 422) {
        const serverErrors = err.response.data?.errors || {};
        setFormErrors(serverErrors);
        scrollToFirstError(serverErrors, formConfig.fields);
        const specificErrorMsg = formatValidationError(
          serverErrors,
          err.friendlyMessage || err.response.data?.message,
          formConfig.fields
        );
        showNotice('Periksa Kolom Wajib', specificErrorMsg, 'warning');
      } else {
        showNotice(
          'Gagal Mengirim',
          err.friendlyMessage || err.message || 'Terjadi gangguan saat mengirim formulir.',
          'error'
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  const getLayananInfo = (kode) => {
    return (
      LAYANAN_OPTIONS.find((l) => l.kode === kode) || {
        judul: 'Layanan Hukum',
        deskripsi: '',
      }
    );
  };

  // ==========================================================
  // STEP 3: LAYAR SUKSES "PENGAJUAN TERKIRIM"
  // ==========================================================
  if (currentStep === 3 && successData) {
    const layananInfo = getLayananInfo(selectedLayanan);

    return (
      <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <ScrollView
          contentContainerStyle={styles.successScrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.successIconCircle}>
            <Ionicons name="checkmark-done" size={iconSizes.hero} color={colors.white} />
          </View>

          <Text style={styles.successTitle}>Pengajuan Terkirim!</Text>
          <Text style={styles.successDesc}>
            Permohonan layanan hukum Anda telah berhasil didaftarkan ke sistem PKBH UINSSC.
          </Text>

          <Card style={styles.ticketCard}>
            <Text style={styles.ticketCardLabel}>NOMOR TIKET PERKARA</Text>
            <Text style={styles.ticketCardNumber}>
              {successData.no_tiket || 'PKBH-TERDAFTAR'}
            </Text>
            <View style={styles.ticketDivider} />

            <View style={styles.ticketInfoRow}>
              <Text style={styles.ticketInfoKey}>Jenis Layanan:</Text>
              <Text style={styles.ticketInfoVal}>{layananInfo.judul}</Text>
            </View>

            <View style={styles.ticketInfoRow}>
              <Text style={styles.ticketInfoKey}>Status Permohonan:</Text>
              <Badge label="Menunggu Verifikasi" status="diajukan" />
            </View>
          </Card>

          {/* Kartu Salinan Formulir PDF Otomatis Dibuat */}
          <Card style={styles.pdfSuccessCard}>
            <View style={styles.pdfSuccessHeader}>
              <View style={styles.pdfSuccessIconCircle}>
                <Ionicons name="document-text" size={26} color={colors.primary} />
              </View>
              <View style={{ flex: 1, marginLeft: spacing.sm }}>
                <Text style={styles.pdfSuccessTitle}>Salinan Formulir PDF Dibuat!</Text>
                <Text style={styles.pdfSuccessSubtitle}>
                  Berkas bukti pendaftaran dan salinan seluruh isian formulir Anda siap diunduh dan disimpan.
                </Text>
              </View>
            </View>

            <Button
              title="Unduh Salinan Formulir (PDF)"
              variant="primary"
              size="md"
              loading={downloadingSuccessPdf}
              disabled={downloadingSuccessPdf}
              icon={
                !downloadingSuccessPdf ? (
                  <Ionicons name="download-outline" size={iconSizes.sm} color={colors.white} />
                ) : null
              }
              onPress={handleUnduhFormulirSukses}
              style={styles.pdfSuccessButton}
            />
          </Card>

          <View style={styles.infoCatatanBox}>
            <Ionicons name="shield-checkmark-outline" size={iconSizes.sm} color={colors.primary} />
            <Text style={styles.infoCatatanText}>
              Tim verifikator dan konselor hukum PKBH UINSSC akan menelaah berkas perkara Anda. Anda dapat memantau perkembangannya secara berkala di menu Riwayat.
            </Text>
          </View>

          <Button
            title="Lihat Riwayat Pengajuan"
            variant="primary"
            size="lg"
            icon={<Ionicons name="time-outline" size={iconSizes.sm} color={colors.white} />}
            onPress={() => {
              setSubmissionOverlayVisible(false);
              setCurrentStep(1);
              setSuccessData(null);
              navigation.navigate('Riwayat');
            }}
            style={styles.successBtnPrimary}
          />

          <Button
            title="Ajukan Permohonan Lain"
            variant="secondary"
            size="md"
            onPress={() => {
              setSubmissionOverlayVisible(false);
              setCurrentStep(1);
              setSuccessData(null);
              setSubmitError(null);
              setFormValues(buildInitialValues(user, 'Perdata'));
              setFormFiles({});
              setFormErrors({});
            }}
            style={styles.successBtnSecondary}
          />
        </ScrollView>

        {/* Overlay Notifikasi Selesai Pengisian & Menunggu Konfirmasi Admin */}
        <Modal
          visible={submissionOverlayVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setSubmissionOverlayVisible(false)}
        >
          <View style={styles.completionOverlay}>
            <View style={styles.completionCard}>
              <View style={styles.completionTopStrip} />

              <View style={styles.completionHeroIconOuter}>
                <View style={styles.completionHeroIconInner}>
                  <Ionicons name="checkmark-done-circle" size={44} color={colors.badgeSuccessText} />
                </View>
              </View>

              <View style={styles.completionStageBadge}>
                <Ionicons name="hourglass-outline" size={13} color={colors.primary} />
                <Text style={styles.completionStageBadgeText}>
                  TAHAP PENGISIAN SELESAI • MENUNGGU ADMIN
                </Text>
              </View>

              <Text style={styles.completionTitle}>Permohonan Berhasil Dikirim!</Text>

              <Text style={styles.completionMessage}>
                Seluruh tahapan pengisian formulir telah selesai. Sekarang tinggal menunggu verifikasi dan konfirmasi dari tim admin PKBH UINSSC.
              </Text>

              <View style={styles.completionTicketBox}>
                <Text style={styles.completionTicketLabel}>Nomor Tiket Perkara Anda</Text>
                <Text style={styles.completionTicketNumber}>
                  #{successData.no_tiket || 'PKBH-TERDAFTAR'}
                </Text>
              </View>

              <View style={styles.completionActions}>
                <TouchableOpacity
                  style={styles.completionBtnPrimary}
                  onPress={() => setSubmissionOverlayVisible(false)}
                  activeOpacity={0.85}
                >
                  <Ionicons name="checkmark-circle-outline" size={18} color={colors.white} />
                  <Text style={styles.completionBtnPrimaryText}>Mengerti & Lihat Ringkasan</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.keyboardAvoid}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {/* Header Bar */}
        <View style={styles.headerBar}>
          {currentStep === 2 ? (
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => setCurrentStep(1)}
              activeOpacity={0.7}
            >
              <Ionicons name="arrow-back" size={iconSizes.md} color={colors.text} />
            </TouchableOpacity>
          ) : null}
          <Text style={styles.headerTitle}>
            {currentStep === 1 ? 'Pilih Layanan Bantuan Hukum' : 'Formulir Permohonan'}
          </Text>
          {currentStep === 2 ? <View style={styles.headerRightSpacer} /> : null}
        </View>

        {loadingConfig ? (
          <View style={styles.loadingWrapper}>
            <Skeleton width="100%" height={100} style={{ marginBottom: spacing.md }} />
            <Skeleton width="100%" height={100} style={{ marginBottom: spacing.md }} />
            <Skeleton width="100%" height={100} />
          </View>
        ) : configError ? (
          <View style={styles.errorWrapper}>
            <ErrorState message={configError} onRetry={loadFormConfig} />
          </View>
        ) : (
          <ScrollView
            ref={scrollViewRef}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* ========================================================== */}
            {/* LANGKAH 1: PILIH LAYANAN (3 KARTU)                         */}
            {/* ========================================================== */}
            {currentStep === 1 && (
              <View>
                <Text style={styles.stepTitle}>Langkah 1 dari 2</Text>
                <Text style={styles.stepSubtitle}>
                  Pilih salah satu layanan hukum yang Anda butuhkan dari PKBH UINSSC:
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
                        <View
                          style={[
                            styles.layananIconCircle,
                            isSelected ? styles.layananIconCircleSelected : null,
                          ]}
                        >
                          <Ionicons
                            name={opt.icon}
                            size={iconSizes.lg}
                            color={isSelected ? colors.white : colors.primary}
                          />
                        </View>
                        <View style={styles.layananCardContent}>
                          <Text
                            style={[
                              styles.layananCardTitle,
                              isSelected ? styles.layananCardTitleSelected : null,
                            ]}
                          >
                            {opt.judul}
                          </Text>
                          <Text style={styles.layananCardDesc}>
                            {opt.deskripsi}
                          </Text>
                        </View>
                        <Ionicons
                          name={isSelected ? 'checkmark-circle' : 'chevron-forward'}
                          size={iconSizes.md}
                          color={isSelected ? colors.primary : colors.muted}
                        />
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Button
                  title="Lanjutkan ke Formulir"
                  variant="primary"
                  size="lg"
                  icon={<Ionicons name="arrow-forward" size={iconSizes.sm} color={colors.white} />}
                  onPress={() => setCurrentStep(2)}
                  style={styles.lanjutButton}
                />
              </View>
            )}

            {/* ========================================================== */}
            {/* LANGKAH 2: FORMULIR DINAMIS                                */}
            {/* ========================================================== */}
            {currentStep === 2 && (
              <View>
                {/* Honeypot field tersembunyi untuk bot trap */}
                <View style={{ position: 'absolute', opacity: 0, height: 0, width: 0, zIndex: -1 }} pointerEvents="none">
                  <TextInput
                    value={hpField}
                    onChangeText={setHpField}
                    tabIndex={-1}
                    autoComplete="off"
                  />
                </View>

                {/* Info Layanan Terpilih & Tombol Ubah */}
                <View style={styles.selectedLayananBar}>
                  <View style={styles.selectedLayananLeft}>
                    <Text style={styles.selectedLayananBadgeLabel}>Layanan:</Text>
                    <Text style={styles.selectedLayananName}>
                      {getLayananInfo(selectedLayanan).judul}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setCurrentStep(1)}
                    style={styles.changeLayananBtn}
                  >
                    <Text style={styles.changeLayananBtnText}>Ganti</Text>
                  </TouchableOpacity>
                </View>

                {/* Pemilih Bentuk Bantuan Hukum (Khusus Layanan Bantuan Hukum) */}
                {selectedLayanan === 'bantuan_hukum' && (
                  <View style={styles.jenisBantuanBox}>
                    <Text style={styles.jenisBantuanLabel}>
                      Bentuk Bantuan Hukum <Text style={{ color: colors.danger }}>*</Text>:
                    </Text>
                    <View style={styles.jenisBantuanRow}>
                      <TouchableOpacity
                        style={[
                          styles.jenisBantuanChip,
                          jenisBantuan === 'non_litigasi' && styles.jenisBantuanChipActive,
                        ]}
                        onPress={() => setJenisBantuan('non_litigasi')}
                        activeOpacity={0.7}
                      >
                        <Ionicons
                          name={
                            jenisBantuan === 'non_litigasi'
                              ? 'checkmark-circle'
                              : 'ellipse-outline'
                          }
                          size={iconSizes.xs}
                          color={
                            jenisBantuan === 'non_litigasi'
                              ? colors.primary
                              : colors.muted
                          }
                        />
                        <Text
                          style={[
                            styles.jenisBantuanChipText,
                            jenisBantuan === 'non_litigasi' &&
                              styles.jenisBantuanChipTextActive,
                          ]}
                        >
                          Non-Litigasi (Luar Pengadilan / Mediasi)
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[
                          styles.jenisBantuanChip,
                          jenisBantuan === 'litigasi' && styles.jenisBantuanChipActive,
                        ]}
                        onPress={() => setJenisBantuan('litigasi')}
                        activeOpacity={0.7}
                      >
                        <Ionicons
                          name={
                            jenisBantuan === 'litigasi'
                              ? 'checkmark-circle'
                              : 'ellipse-outline'
                          }
                          size={iconSizes.xs}
                          color={
                            jenisBantuan === 'litigasi' ? colors.primary : colors.muted
                          }
                        />
                        <Text
                          style={[
                            styles.jenisBantuanChipText,
                            jenisBantuan === 'litigasi' &&
                              styles.jenisBantuanChipTextActive,
                          ]}
                        >
                          Litigasi (Pendampingan Sidang Pengadilan)
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                )}

                {/* Kartu Catatan Pengaturan dari Server */}
                {formConfig?.pengaturan && (
                  <View style={styles.catatanPengaturanCard}>
                    <View style={styles.catatanPengaturanHeader}>
                      <Ionicons
                        name="information-circle"
                        size={iconSizes.sm}
                        color={colors.primary}
                      />
                      <Text style={styles.catatanPengaturanTitle}>
                        {formConfig.pengaturan.judul || 'Formulir Permohonan Bantuan Hukum'}
                      </Text>
                    </View>
                    {formConfig.pengaturan.catatan ? (
                      <Text style={styles.catatanPengaturanText}>
                        {formConfig.pengaturan.catatan}
                      </Text>
                    ) : null}
                  </View>
                )}

                {/* Komponen DynamicForm */}
                {!formConfig?.fields || formConfig.fields.length === 0 ? (
                  <EmptyState message="Formulir belum memiliki kolom isian." />
                ) : (
                  <Card>
                    <DynamicForm
                      fields={formConfig.fields}
                      values={formValues}
                      onChange={handleValueChange}
                      files={formFiles}
                      onFilesChange={handleFilesChange}
                      errors={formErrors}
                      disabled={submitting}
                      onFieldLayout={handleFieldLayout}
                    />
                  </Card>
                )}

                {/* Pesan Error Pengiriman (tampil di Web & Mobile) */}
                {submitError ? (
                  <View style={styles.submitErrorBox}>
                    <Ionicons name="alert-circle" size={iconSizes.sm} color={colors.danger} />
                    <Text style={styles.submitErrorText}>{submitError}</Text>
                  </View>
                ) : null}

                {/* Tombol Kirim Pengajuan */}
                <Button
                  title="Kirim Pengajuan"
                  variant="primary"
                  size="lg"
                  loading={submitting}
                  disabled={submitting}
                  icon={
                    !submitting ? (
                      <Ionicons
                        name="paper-plane-outline"
                        size={iconSizes.sm}
                        color={colors.white}
                      />
                    ) : null
                  }
                  onPress={handleKirimPengajuan}
                  style={styles.submitButton}
                />
              </View>
            )}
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
  headerTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    flex: 1,
    textAlign: 'center',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  headerRightSpacer: {
    width: 40,
  },
  loadingWrapper: {
    padding: spacing.base,
  },
  errorWrapper: {
    padding: spacing.base,
  },
  scrollContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxxl,
  },

  // Step 1
  stepTitle: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.gold,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  stepSubtitle: {
    fontSize: typography.size.sm,
    color: colors.muted,
    marginBottom: spacing.base,
    lineHeight: typography.lineHeight.normal,
  },
  layananCardsContainer: {
    gap: spacing.md,
    marginBottom: spacing.xl,
  },
  layananCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceCard,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.base,
    ...shadows.light,
  },
  layananCardSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.surfaceAlt,
  },
  layananIconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  layananIconCircleSelected: {
    backgroundColor: colors.primary,
  },
  layananCardContent: {
    flex: 1,
    marginRight: spacing.sm,
  },
  layananCardTitle: {
    fontSize: typography.size.base,
    fontWeight: typography.weight.bold,
    color: colors.text,
    marginBottom: 2,
  },
  layananCardTitleSelected: {
    color: colors.primary,
  },
  layananCardDesc: {
    fontSize: typography.size.xs,
    color: colors.muted,
    lineHeight: typography.lineHeight.tight,
  },
  lanjutButton: {
    marginTop: spacing.sm,
  },

  // Step 2
  selectedLayananBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceCard,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    marginBottom: spacing.md,
  },
  selectedLayananLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  selectedLayananBadgeLabel: {
    fontSize: typography.size.xs,
    color: colors.muted,
  },
  selectedLayananName: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  changeLayananBtn: {
    paddingVertical: 2,
    paddingHorizontal: spacing.sm,
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.sm,
  },
  changeLayananBtnText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  catatanPengaturanCard: {
    backgroundColor: colors.surfaceAlt,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.base,
  },
  catatanPengaturanHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  catatanPengaturanTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  catatanPengaturanText: {
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    lineHeight: typography.lineHeight.normal,
  },
  submitButton: {
    marginVertical: spacing.base,
  },
  submitErrorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: colors.dangerLight,
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.md,
    gap: spacing.xs,
  },
  submitErrorText: {
    flex: 1,
    fontSize: typography.size.xs,
    color: colors.danger,
    lineHeight: typography.lineHeight.normal,
  },

  // Step 3 (Sukses)
  successScrollContent: {
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xxl,
    alignItems: 'center',
  },
  successIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: colors.badgeSuccessText,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.base,
    ...shadows.subtle,
  },
  successTitle: {
    fontSize: typography.size.xl,
    fontWeight: typography.weight.extrabold,
    color: colors.primaryDark,
    marginBottom: spacing.xs,
  },
  successDesc: {
    fontSize: typography.size.sm,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: typography.lineHeight.normal,
    marginBottom: spacing.xl,
  },
  ticketCard: {
    width: '100%',
    alignItems: 'center',
    paddingVertical: spacing.lg,
    borderWidth: 1.5,
    borderColor: colors.goldBorder,
    backgroundColor: colors.surfaceCard,
    marginBottom: spacing.base,
  },
  ticketCardLabel: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.gold,
    letterSpacing: 1,
    marginBottom: 2,
  },
  ticketCardNumber: {
    fontSize: typography.size.xxl,
    fontWeight: typography.weight.extrabold,
    color: colors.primary,
  },
  ticketDivider: {
    width: '100%',
    height: 1,
    backgroundColor: colors.borderLight,
    marginVertical: spacing.md,
  },
  ticketInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  ticketInfoKey: {
    fontSize: typography.size.xs,
    color: colors.muted,
  },
  ticketInfoVal: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  pdfSuccessCard: {
    width: '100%',
    padding: spacing.base,
    backgroundColor: '#F0F9FF',
    borderColor: '#BAE6FD',
    borderWidth: 1.5,
    borderRadius: 16,
    marginBottom: spacing.base,
  },
  pdfSuccessHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  pdfSuccessIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#E0F2FE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfSuccessTitle: {
    fontSize: 14.5,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  pdfSuccessSubtitle: {
    fontSize: 12,
    color: '#0369A1',
    lineHeight: 17,
    marginTop: 2,
  },
  pdfSuccessButton: {
    width: '100%',
  },
  infoCatatanBox: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.xl,
    gap: spacing.sm,
    width: '100%',
  },
  infoCatatanText: {
    flex: 1,
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    lineHeight: typography.lineHeight.tight,
  },
  successBtnPrimary: {
    width: '100%',
    marginBottom: spacing.sm,
  },
  successBtnSecondary: {
    width: '100%',
  },
  jenisBantuanBox: {
    backgroundColor: colors.surfaceCard,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: radius.md,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  jenisBantuanLabel: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  jenisBantuanRow: {
    gap: spacing.xs,
  },
  jenisBantuanChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.md,
    gap: spacing.xs,
  },
  jenisBantuanChipActive: {
    borderColor: colors.primary,
    backgroundColor: colors.badgeProcessBg,
  },
  jenisBantuanChipText: {
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    fontWeight: typography.weight.medium,
  },
  jenisBantuanChipTextActive: {
    color: colors.primary,
    fontWeight: typography.weight.bold,
  },
  completionOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.base,
    ...Platform.select({
      web: { backdropFilter: 'blur(6px)' },
      default: {},
    }),
  },
  completionCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.white,
    borderRadius: radius.xxl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    alignItems: 'center',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.lg,
    elevation: 22,
  },
  completionTopStrip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 5,
    backgroundColor: colors.badgeSuccessText,
  },
  completionHeroIconOuter: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: colors.badgeSuccessBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  completionHeroIconInner: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.xs,
  },
  completionStageBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
    marginBottom: spacing.sm,
  },
  completionStageBadgeText: {
    fontSize: 10.5,
    fontWeight: typography.weight.extrabold,
    color: colors.primary,
    letterSpacing: 0.4,
  },
  completionTitle: {
    fontSize: typography.size.xl,
    fontWeight: typography.weight.extrabold,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  completionMessage: {
    fontSize: typography.size.sm,
    color: colors.textSecondary,
    textAlign: 'center',
    lineHeight: 21,
    marginBottom: spacing.md,
  },
  completionTicketBox: {
    width: '100%',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: radius.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  completionTicketLabel: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  completionTicketNumber: {
    fontSize: typography.size.lg,
    fontWeight: typography.weight.extrabold,
    color: colors.primary,
    marginTop: 2,
  },
  completionActions: {
    width: '100%',
  },
  completionBtnPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    ...shadows.sm,
  },
  completionBtnPrimaryText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
});
