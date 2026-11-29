import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  KeyboardAvoidingView,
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
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [configError, setConfigError] = useState(null);

  // Form Values & Files State (Tidak boleh hilang bila gagal)
  const [formValues, setFormValues] = useState({
    kategori: 'Perdata',
  });
  const [formFiles, setFormFiles] = useState({});
  const [formErrors, setFormErrors] = useState({});

  // Honeypot anti-bot protection state
  const [hpField, setHpField] = useState('');

  // Submission State
  const [submitting, setSubmitting] = useState(false);
  const [successData, setSuccessData] = useState(null);
  const [downloadingSuccessPdf, setDownloadingSuccessPdf] = useState(false);

  const handleUnduhFormulirSukses = async () => {
    if (!successData) return;
    setDownloadingSuccessPdf(true);
    try {
      const mergedData = {
        ...successData,
        nama_lengkap: formValues.nama_lengkap || user?.nama,
        email: formValues.email || user?.email,
        telepon: formValues.telepon || user?.telepon,
        nik: formValues.nik || user?.nik,
        alamat: formValues.alamat,
        jawaban: formValues,
        berkas: formFiles,
        jenis_layanan: selectedLayanan,
        kategori: selectedKategori || formValues.kategori || 'Perdata',
        kronologi: formValues.kronologi,
      };
      await unduhFormulirPdfPelapor(mergedData);
    } finally {
      setDownloadingSuccessPdf(false);
    }
  };

  // Muat konfigurasi form tiap kali layar dibuka
  const loadFormConfig = useCallback(async () => {
    try {
      setLoadingConfig(true);
      setConfigError(null);
      const data = await getFormPengajuan();
      if (data && Array.isArray(data.fields) && data.fields.length > 0) {
        setFormConfig(data);
      } else {
        setFormConfig({ pengaturan: {}, fields: [] });
      }
    } catch (err) {
      setConfigError(err.friendlyMessage || 'Gagal memuat konfigurasi formulir.');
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
        setCurrentStep(2);
      } else if (paramJenis.includes('pengaduan')) {
        setSelectedLayanan('pengaduan');
        setCurrentStep(2);
      } else if (paramJenis.includes('bantuan')) {
        setSelectedLayanan('bantuan_hukum');
        setCurrentStep(2);
      }
    }
  }, [route?.params?.jenis]);

  // Isi nilai awal (default) untuk email, nama_lengkap, dan kategori dari user
  useEffect(() => {
    setFormValues((prev) => ({
      ...prev,
      kategori: prev.kategori || selectedKategori || 'Perdata',
      email: prev.email !== undefined ? prev.email : user?.email || '',
      nama_lengkap: prev.nama_lengkap !== undefined ? prev.nama_lengkap : user?.nama || '',
    }));
  }, [user, selectedKategori]);

  // Handler Nilai Teks
  const handleValueChange = (kunci, val) => {
    if (kunci === 'kategori') {
      setSelectedKategori(val || 'Perdata');
    }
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
      // Pastikan kategori memiliki nilai default dan tidak kosong
      if (field.kunci === 'kategori') {
        val = val || selectedKategori || 'Perdata';
      }

      const fl = formFiles[field.kunci];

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
          if (!val || !String(val).trim()) {
            errors[field.kunci] = `${field.label} wajib diisi.`;
          }
        }
      }

      // Validasi minimal 10 karakter untuk kronologi kasus
      if (field.kunci === 'kronologi') {
        const textKronologi = String(val || '').trim();
        if (!textKronologi || textKronologi.length < 10) {
          errors[field.kunci] = 'Uraian kronologi minimal 10 karakter.';
        }
      }

      // Validasi format email
      if (field.tipe === 'email' && val && String(val).trim()) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(String(val).trim())) {
          errors[field.kunci] = 'Format alamat email tidak valid.';
        }
      }

      // Validasi format tanggal YYYY-MM-DD
      if (field.tipe === 'tanggal' && val && String(val).trim()) {
        const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
        if (!dateRegex.test(String(val).trim())) {
          errors[field.kunci] = 'Format tanggal harus YYYY-MM-DD (contoh: 2026-10-25).';
        } else {
          const parsed = Date.parse(String(val).trim());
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
    if (!formConfig || !formConfig.fields) return;

    // 1. Validasi lokal
    const localErrors = validateFormLocally(formConfig.fields);
    if (Object.keys(localErrors).length > 0) {
      setFormErrors(localErrors);
      scrollToFirstError(localErrors, formConfig.fields);
      if (localErrors.kronologi) {
        Alert.alert('Periksa Formulir', 'Uraian kronologi minimal 10 karakter.');
      } else {
        Alert.alert(
          'Periksa Formulir',
          'Mohon lengkapi seluruh kolom wajib bertanda bintang (*) sebelum mengirim.'
        );
      }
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
      Alert.alert('Periksa Formulir', 'Uraian kronologi minimal 10 karakter.');
      return;
    }

    try {
      setSubmitting(true);
      setFormErrors({});

      // 2. Susun data dengan fallback cerdas agar tidak ada yang undefined / null
      const layananInfo = getLayananInfo(selectedLayanan);
      const VALID_LAYANAN = ['konsultasi', 'pengaduan', 'bantuan_hukum'];
      const rawJenisLayanan = String(selectedLayanan || 'pengaduan').toLowerCase().trim();
      const cleanJenisLayanan = VALID_LAYANAN.includes(rawJenisLayanan) ? rawJenisLayanan : 'pengaduan';

      const finalKategori = String(selectedKategori || formValues.kategori || 'Perdata').trim();
      const fallbackJudul =
        (formValues.judul && String(formValues.judul).trim()) ||
        `Permohonan ${layananInfo.judul} - ${finalKategori}`;
      const finalKronologi = kronologiTeks;

      const namaVal = (formValues.nama_lengkap || user?.nama || '').trim();
      const emailVal = (formValues.email || user?.email || '').trim();
      const teleponVal = (formValues.telepon || '').trim();
      const alamatVal = (formValues.alamat || '').trim();

      // Cari berkas lampiran untuk dokumen_bukti (opsional)
      let fileAttachment = null;
      if (formFiles.dokumen_bukti && formFiles.dokumen_bukti.uri) {
        fileAttachment = formFiles.dokumen_bukti;
      } else if (formFiles.ktp && formFiles.ktp.uri) {
        fileAttachment = formFiles.ktp;
      } else if (formFiles.dokumen_pendukung) {
        if (Array.isArray(formFiles.dokumen_pendukung) && formFiles.dokumen_pendukung.length > 0) {
          fileAttachment = formFiles.dokumen_pendukung[0];
        } else if (formFiles.dokumen_pendukung.uri) {
          fileAttachment = formFiles.dokumen_pendukung;
        }
      } else {
        const anyKey = Object.keys(formFiles).find(
          (k) => formFiles[k]?.uri || (Array.isArray(formFiles[k]) && formFiles[k].length > 0)
        );
        if (anyKey) {
          const it = formFiles[anyKey];
          fileAttachment = Array.isArray(it) ? it[0] : it;
        }
      }

      const dataPayload = {
        jenis_layanan: cleanJenisLayanan,
        kategori: finalKategori,
        judul: fallbackJudul,
        kronologi: finalKronologi,
        nama_lengkap: namaVal,
        email: emailVal,
        hp_field: hpField,
      };
      if (cleanJenisLayanan === 'bantuan_hukum') {
        dataPayload.jenis_bantuan = String(jenisBantuan || 'non_litigasi').toLowerCase().trim();
      }
      if (fileAttachment?.name) {
        dataPayload.dokumen_bukti = fileAttachment.name;
      }
      console.log('Payload Pengajuan:', dataPayload);

      // 3. Susun FormData sesuai spesifikasi API Laravel PengajuanController
      const formData = new FormData();

      // Honeypot field (selalu string kosong "" untuk pengisian oleh manusia)
      formData.append('hp_field', hpField);

      // Field wajib utama (top-level) diekstrak dan di-append secara eksplisit
      formData.append('jenis_layanan', cleanJenisLayanan);
      if (cleanJenisLayanan === 'bantuan_hukum') {
        const cleanJenisBantuan = String(jenisBantuan || 'non_litigasi').toLowerCase().trim();
        formData.append(
          'jenis_bantuan',
          ['litigasi', 'non_litigasi'].includes(cleanJenisBantuan) ? cleanJenisBantuan : 'non_litigasi'
        );
      }
      formData.append('kategori', finalKategori);
      formData.append('judul', fallbackJudul);
      formData.append('kronologi', finalKronologi);

      // dokumen_bukti (file attachment opsional jika ada)
      if (fileAttachment && fileAttachment.uri) {
        await appendFileToFormData(formData, 'dokumen_bukti', fileAttachment);
      }

      if (namaVal) {
        formData.append('nama_lengkap', namaVal);
        formData.append('nama', namaVal);
      }
      if (emailVal) formData.append('email', emailVal);
      if (teleponVal) {
        formData.append('telepon', teleponVal);
        formData.append('no_telepon', teleponVal);
        formData.append('no_hp', teleponVal);
      }
      if (alamatVal) formData.append('alamat', alamatVal);

      // Loop seluruh kolom konfigurasi form dinamis secara async
      for (const f of formConfig.fields) {
        if (f.tipe !== 'berkas') {
          let val = '';
          if (f.kunci === 'judul') val = fallbackJudul;
          else if (f.kunci === 'kategori') val = finalKategori;
          else if (f.kunci === 'kronologi') val = finalKronologi;
          else if (formValues[f.kunci] !== undefined && formValues[f.kunci] !== null) {
            val = String(formValues[f.kunci]).trim();
          }

          // Top-level append
          if (
            ![
              'jenis_layanan',
              'jenis_bantuan',
              'kategori',
              'judul',
              'kronologi',
              'nama_lengkap',
              'nama',
              'email',
              'telepon',
              'alamat',
            ].includes(f.kunci)
          ) {
            formData.append(f.kunci, val);
          }
          // Nested append
          formData.append(`jawaban[${f.kunci}]`, val);
        } else {
          // Berkas (kompatibel Web & Mobile Native via appendFileToFormData)
          const fileData = formFiles[f.kunci];
          if (f.banyak && Array.isArray(fileData)) {
            for (const item of fileData) {
              if (item?.uri) {
                await appendFileToFormData(formData, `berkas[${f.kunci}][]`, item);
                await appendFileToFormData(formData, `${f.kunci}[]`, item);
              }
            }
          } else if (fileData && fileData.uri) {
            await appendFileToFormData(formData, `berkas[${f.kunci}]`, fileData);
            await appendFileToFormData(formData, f.kunci, fileData);
          }
        }
      }

      // Raw data untuk store lokal jika offline
      const rawData = {
        jenis_layanan: cleanJenisLayanan,
        jenis_bantuan: cleanJenisLayanan === 'bantuan_hukum' ? String(jenisBantuan || 'non_litigasi').toLowerCase() : null,
        kategori: finalKategori,
        judul: fallbackJudul,
        kronologi: finalKronologi,
        hp_field: hpField,
        jawaban: {
          ...formValues,
          kategori: finalKategori,
          judul: fallbackJudul,
          kronologi: finalKronologi,
        },
        berkas: formFiles,
        fields: formConfig.fields,
        email: emailVal,
        nama_lengkap: namaVal,
        telepon: teleponVal,
        alamat: alamatVal,
        nim_nip: user?.nim_nip || null,
      };

      const result = await kirimPengajuan(formData, rawData);

      // Tampilkan layar sukses
      setSuccessData(result);
      setCurrentStep(3);
    } catch (err) {
      if (err.response && err.response.status === 422) {
        const serverErrors = err.response.data?.errors || {};
        setFormErrors(serverErrors);
        scrollToFirstError(serverErrors, formConfig.fields);
        const specificErrorMsg = formatValidationError(
          serverErrors,
          err.friendlyMessage || err.response.data?.message
        );
        Alert.alert('Periksa Kolom Wajib', specificErrorMsg);
      } else {
        Alert.alert(
          'Gagal Mengirim',
          err.friendlyMessage || err.message || 'Terjadi gangguan koneksi saat mengirim formulir.'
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
              setCurrentStep(1);
              setSuccessData(null);
              setFormValues({});
              setFormFiles({});
              setFormErrors({});
            }}
            style={styles.successBtnSecondary}
          />
        </ScrollView>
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
});
