import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
  fetchDetailPengajuan,
  batalkanPengajuanPelapor,
  getFormPengajuan,
  lengkapiPengajuanPelapor,
} from '../../api/pengajuan';
import { ALUR_TAHAPAN } from '../../data/pengajuanStore';
import { DEFAULT_FORM_PENGAJUAN } from '../../data/defaultFormPengajuan';
import { getAlurTahapanPerkara } from '../../data/kontenLayananStore';
import { downloadAndOpenFile } from '../../utils/fileDownloader';
import { unduhFormulirPdfPelapor } from '../../utils/pdfGenerator';
import { appendFileToFormData, formatFileSize } from '../../utils/filePicker';
import { formatTanggal } from '../../utils/dateFormatter';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import DynamicForm from '../../components/DynamicForm';
import Skeleton from '../../components/Skeleton';
import FeedbackModal from '../../components/FeedbackModal';
import { colors, radius, spacing, typography, iconSizes, shadows } from '../../theme';

const ALASAN_PEMBATALAN_CEPAT = [
  'Sudah selesai secara kekeluargaan',
  'Ingin memperbaiki data atau berkas',
  'Salah memilih jenis layanan',
  'Tidak jadi melanjutkan permohonan',
];

const WEB_POINTER = Platform.select({
  web: { cursor: 'pointer', transition: 'all 0.16s ease' },
  default: {},
});

const WEB_BLUR_OVERLAY = Platform.select({
  web: { backdropFilter: 'blur(6px)' },
  default: {},
});

const WEB_INPUT_FOCUS = Platform.select({
  web: { outlineStyle: 'none' },
  default: {},
});

export default function DetailPengajuanPelaporScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const { id } = route.params || {};

  const [detail, setDetail] = useState(null);
  const [formMeta, setFormMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [openingFileUrl, setOpeningFileUrl] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [tahapanList, setTahapanList] = useState(ALUR_TAHAPAN);

  // State Modal Batalkan Pengajuan
  const [cancelModalVisible, setCancelModalVisible] = useState(false);
  const [alasanBatal, setAlasanBatal] = useState('');
  const [alasanError, setAlasanError] = useState('');
  const [alasanFocused, setAlasanFocused] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  // State Modal Pop-up Catatan Perkembangan & Rekomendasi Advokat dari Admin
  const [adminUpdateModalVisible, setAdminUpdateModalVisible] = useState(false);

  // State Modal Lengkapi Data & Berkas oleh Pelapor
  const [lengkapiModalVisible, setLengkapiModalVisible] = useState(false);
  const [revisiValues, setRevisiValues] = useState({});
  const [revisiFiles, setRevisiFiles] = useState({});
  const [revisiErrors, setRevisiErrors] = useState({});
  const [showAllFieldsInRevisi, setShowAllFieldsInRevisi] = useState(false);
  const [submittingLengkapi, setSubmittingLengkapi] = useState(false);

  // State FeedbackModal
  const [feedback, setFeedback] = useState({
    visible: false,
    title: '',
    message: '',
    type: 'info',
  });

  const showFeedback = useCallback((title, message, type = 'info') => {
    setFeedback({ visible: true, title, message, type });
  }, []);

  const closeFeedback = useCallback(() => {
    setFeedback((prev) => ({ ...prev, visible: false }));
  }, []);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [data, customTahap, formCfg] = await Promise.all([
        fetchDetailPengajuan(id),
        getAlurTahapanPerkara().catch(() => ALUR_TAHAPAN),
        getFormPengajuan().catch(() => null),
      ]);
      setDetail(data);
      const hasAdminNote = Boolean(data?.catatan_admin && String(data.catatan_admin).trim());
      const hasAdvokatRec = Boolean(
        (data?.advokat_pendamping && String(data.advokat_pendamping).trim()) ||
        data?.penugasan?.advokat?.nama ||
        data?.analisis?.rekomendasi
      );
      const isRevisi = String(data?.status || '').toLowerCase() === 'perlu_dilengkapi';
      if (hasAdminNote || hasAdvokatRec || isRevisi) {
        setAdminUpdateModalVisible(true);
      }
      if (formCfg) {
        setFormMeta(formCfg);
      }
      if (customTahap && customTahap.length > 0) {
        setTahapanList(customTahap);
      }
    } catch (e) {
      showFeedback('Gagal Memuat', 'Gagal memuat rincian pengajuan perkara.', 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showFeedback]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handler Buka Berkas dengan Header Bearer
  const handleBukaBerkas = async (berkasUrl, namaBerkas) => {
    if (!berkasUrl) {
      showFeedback('Perhatian', 'Tautan berkas tidak tersedia.', 'warning');
      return;
    }
    try {
      setOpeningFileUrl(berkasUrl);
      await downloadAndOpenFile(berkasUrl, namaBerkas || 'dokumen_pkbh');
    } finally {
      setOpeningFileUrl(null);
    }
  };

  // Buka Modal Konfirmasi Pembatalan
  const handleBatalkan = () => {
    setAlasanBatal('Dibatalkan oleh pemohon.');
    setAlasanError('');
    setCancelModalVisible(true);
  };

  const handleCloseCancelModal = () => {
    if (cancelling) return;
    setCancelModalVisible(false);
    setAlasanError('');
  };

  const handleConfirmBatalkan = async () => {
    const cleanReason = String(alasanBatal || '').trim();
    if (cleanReason.length < 5) {
      setAlasanError('Alasan pembatalan wajib diisi minimal 5 karakter.');
      return;
    }

    try {
      setCancelling(true);
      setAlasanError('');
      await batalkanPengajuanPelapor(id, cleanReason);
      setCancelModalVisible(false);
      await loadData();
      showFeedback(
        'Permohonan Dibatalkan',
        `Permohonan dengan tiket #${detail?.no_tiket || id} telah berhasil dibatalkan.`,
        'success'
      );
    } catch (err) {
      const msg =
        err?.friendlyMessage ||
        err?.response?.data?.message ||
        err?.message ||
        'Tidak dapat membatalkan permohonan.';
      setCancelModalVisible(false);
      showFeedback('Gagal Membatalkan', msg, 'error');
    } finally {
      setCancelling(false);
    }
  };

  const statusLower = String(detail?.status || 'diajukan').toLowerCase();
  const isDiajukan = statusLower === 'diajukan';
  const isCompletedAll = statusLower === 'selesai';
  const isCancelled = statusLower === 'dibatalkan';
  const isRejected = statusLower === 'ditolak';
  const isNeedsRevision = statusLower === 'perlu_dilengkapi';
  const isTerminated = isCancelled || isRejected;

  const catatanAdminTeks = String(detail?.catatan_admin || detail?.catatan_revisi || '').trim();
  const resolveAdvokatPhone = (adv) => {
    if (!adv) return '';
    const p = String(adv.telepon || adv.no_hp || '').trim();
    if (p) return p;
    const k = String(adv.kontak || '').trim();
    return k && !k.includes('@') ? k : '';
  };
  const rekomendasiAdvokatTeks = String(
    detail?.advokat_pendamping || detail?.advokat?.nama || detail?.penugasan?.advokat?.nama || ''
  ).trim();
  const advokatPhone = String(
    detail?.advokat_telepon ||
    resolveAdvokatPhone(detail?.advokat) ||
    resolveAdvokatPhone(detail?.penugasan?.advokat) ||
    ''
  ).trim();
  const rekomendasiAnalisisTeks = String(detail?.analisis?.rekomendasi || '').trim();
  const hasAdminMessageOrAdvokat = Boolean(
    catatanAdminTeks || rekomendasiAdvokatTeks || rekomendasiAnalisisTeks || advokatPhone
  );

  const requestedRevisionKeys = useMemo(() => {
    if (!detail?.kolom_revisi) return [];
    if (Array.isArray(detail.kolom_revisi)) {
      return detail.kolom_revisi.map((k) => String(k).trim()).filter(Boolean);
    }
    return String(detail.kolom_revisi)
      .split(',')
      .map((k) => k.trim())
      .filter(Boolean);
  }, [detail?.kolom_revisi]);

  const activeFormFields = useMemo(() => {
    const raw =
      Array.isArray(formMeta?.fields) && formMeta.fields.length > 0
        ? formMeta.fields
        : DEFAULT_FORM_PENGAJUAN.fields;
    return raw
      .filter((f) => f.aktif !== false)
      .sort((a, b) => (Number(a.urutan) || 0) - (Number(b.urutan) || 0));
  }, [formMeta?.fields]);

  const existingFilesByKey = useMemo(() => {
    const map = {};
    if (Array.isArray(detail?.jawaban)) {
      detail.jawaban.forEach((j) => {
        if ((j.tipe === 'berkas' || j.berkas_url || j.nama_berkas) && j.kunci) {
          if (!map[j.kunci]) map[j.kunci] = [];
          map[j.kunci].push(j);
        }
      });
    }
    return map;
  }, [detail?.jawaban]);

  const resolveFieldLabel = useCallback(
    (kunci) => {
      const fromJawaban = Array.isArray(detail?.jawaban)
        ? detail.jawaban.find((j) => j.kunci === kunci)?.label
        : null;
      if (fromJawaban) return fromJawaban;
      const fromForm = activeFormFields.find((f) => f.kunci === kunci)?.label;
      return fromForm || String(kunci).replace(/_/g, ' ');
    },
    [detail?.jawaban, activeFormFields]
  );

  const handleOpenLengkapiModal = () => {
    const initialVals = {};
    if (Array.isArray(detail?.jawaban)) {
      detail.jawaban.forEach((j) => {
        if (j.kunci && j.tipe !== 'berkas' && !j.berkas_url && j.nilai !== null && j.nilai !== undefined) {
          initialVals[j.kunci] = String(j.nilai);
        }
      });
    }
    if (!initialVals.kategori && detail?.kategori) {
      initialVals.kategori = detail.kategori;
    }
    if (!initialVals.kronologi && detail?.kronologi) {
      initialVals.kronologi = detail.kronologi;
    }

    setRevisiValues(initialVals);
    setRevisiFiles({});
    setRevisiErrors({});
    setShowAllFieldsInRevisi(requestedRevisionKeys.length === 0);
    setAdminUpdateModalVisible(false);
    setLengkapiModalVisible(true);
  };

  const fieldsForLengkapiModal = useMemo(() => {
    if (showAllFieldsInRevisi || requestedRevisionKeys.length === 0) {
      return activeFormFields;
    }
    const matched = activeFormFields.filter((f) => requestedRevisionKeys.includes(f.kunci));
    return matched.length > 0 ? matched : activeFormFields;
  }, [activeFormFields, requestedRevisionKeys, showAllFieldsInRevisi]);

  const handleSubmitLengkapi = async () => {
    if (!detail || submittingLengkapi) return;

    const errs = {};
    fieldsForLengkapiModal.forEach((f) => {
      const rawVal = revisiValues[f.kunci];
      const trimmedVal = rawVal !== undefined && rawVal !== null ? String(rawVal).trim() : '';

      if (f.tipe === 'berkas') {
        const picked = revisiFiles[f.kunci];
        const hasPicked = f.banyak
          ? Array.isArray(picked) && picked.length > 0
          : Boolean(picked && picked.uri);
        const hasExisting =
          Array.isArray(existingFilesByKey[f.kunci]) && existingFilesByKey[f.kunci].length > 0;

        if (f.wajib && !hasPicked && !hasExisting) {
          errs[f.kunci] = `${f.label} wajib dilampirkan.`;
        }
      } else {
        if (f.wajib && !trimmedVal) {
          errs[f.kunci] = `${f.label} wajib diisi.`;
        }
        if (f.kunci === 'kronologi' && (f.wajib || trimmedVal) && trimmedVal.length < 10) {
          errs[f.kunci] = 'Uraian kronologi minimal 10 karakter.';
        }
        if (f.tipe === 'email' && trimmedVal && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedVal)) {
          errs[f.kunci] = 'Format alamat email tidak valid.';
        }
        if (f.tipe === 'telepon' && trimmedVal) {
          const cleanDigits = trimmedVal.replace(/[\s\-]/g, '');
          if (
            trimmedVal.length < 9 ||
            trimmedVal.length > 20 ||
            !/^(08\d{7,15}|\+62\d{8,15})$/.test(cleanDigits)
          ) {
            errs[f.kunci] =
              'Nomor telepon harus berformat Indonesia (diawali 08 atau +62, minimal 9 digit angka).';
          }
        }
        if (f.tipe === 'angka' && trimmedVal && (!/^\d+$/.test(trimmedVal) || parseInt(trimmedVal, 10) < 0)) {
          errs[f.kunci] = `${f.label} harus berupa angka bulat positif.`;
        }
      }
    });

    if (Object.keys(errs).length > 0) {
      setRevisiErrors(errs);
      return;
    }

    try {
      setSubmittingLengkapi(true);
      setRevisiErrors({});
      const formData = new FormData();

      for (const f of fieldsForLengkapiModal) {
        if (f.tipe === 'berkas') {
          const fileData = revisiFiles[f.kunci];
          if (f.banyak && Array.isArray(fileData)) {
            for (const item of fileData) {
              if (item?.uri) {
                await appendFileToFormData(formData, `berkas[${f.kunci}][]`, item);
              }
            }
          } else if (fileData && fileData.uri) {
            await appendFileToFormData(formData, `berkas[${f.kunci}]`, fileData);
          }
        } else {
          const val =
            revisiValues[f.kunci] !== undefined && revisiValues[f.kunci] !== null
              ? String(revisiValues[f.kunci]).trim()
              : '';
          formData.append(`jawaban[${f.kunci}]`, val);
        }
      }

      await lengkapiPengajuanPelapor(detail.id || id, formData);
      setLengkapiModalVisible(false);
      await loadData();
      showFeedback(
        'Data Berhasil Dilengkapi',
        'Perbaikan data dan berkas Anda telah dikirim ke admin PKBH untuk diverifikasi ulang.',
        'success'
      );
    } catch (err) {
      if (err.response?.status === 422 && err.response?.data?.errors) {
        setRevisiErrors(err.response.data.errors);
      } else {
        showFeedback(
          'Gagal Mengirim Perbaikan',
          err?.friendlyMessage ||
          err?.response?.data?.message ||
          err?.message ||
          'Terjadi kesalahan saat mengirim perbaikan data.',
          'error'
        );
      }
    } finally {
      setSubmittingLengkapi(false);
    }
  };

  // Cari index tahapan saat ini berdasarkan status code
  const getCurrentStepIndex = () => {
    if (!detail) return 1;
    let s = statusLower;
    if (s === 'diverifikasi') s = 'terverifikasi';
    if (s === 'ditangani') s = 'penanganan';
    if (isTerminated) return 0;
    const idx = ALUR_TAHAPAN.findIndex((item) => item.code === s);
    return idx !== -1 ? idx + 1 : 1;
  };

  const currentStep = getCurrentStepIndex();

  const handleUnduhPdf = async () => {
    if (!detail) return;
    setDownloadingPdf(true);
    try {
      await unduhFormulirPdfPelapor({
        ...detail,
        pengaturan: detail.pengaturan || formMeta?.pengaturan,
        fields: detail.fields || formMeta?.fields,
      });
    } finally {
      setDownloadingPdf(false);
    }
  };

  const formatLayananLabel = (jenis) => {
    const j = String(jenis || '').toLowerCase();
    if (j === 'konsultasi') return 'Konsultasi Hukum';
    if (j === 'pengaduan') return 'Pengaduan Hukum';
    if (j === 'bantuan_hukum') return 'Bantuan Hukum';
    return jenis || '-';
  };

  const namaPemohon =
    detail?.nama_lengkap ||
    detail?.user?.nama ||
    detail?.user?.name ||
    detail?.nama_pemohon ||
    (detail?.jawaban && typeof detail?.jawaban === 'object' && !Array.isArray(detail?.jawaban)
      ? detail.jawaban.nama || detail.jawaban.nama_lengkap
      : null) ||
    (Array.isArray(detail?.jawaban)
      ? detail.jawaban.find((j) => ['nama', 'nama_lengkap', 'nama_pemohon'].includes(j.kunci))?.nilai
      : null) ||
    '-';

  const emailPemohon =
    detail?.email ||
    detail?.user?.email ||
    (detail?.jawaban && typeof detail?.jawaban === 'object' && !Array.isArray(detail?.jawaban)
      ? detail.jawaban.email
      : null) ||
    (Array.isArray(detail?.jawaban) ? detail.jawaban.find((j) => j.kunci === 'email')?.nilai : null) ||
    '-';

  const noHpPemohon =
    (detail?.jawaban && typeof detail?.jawaban === 'object' && !Array.isArray(detail?.jawaban)
      ? detail.jawaban.telepon || detail.jawaban.no_telepon || detail.jawaban.no_hp
      : null) ||
    detail?.no_telepon ||
    detail?.no_hp ||
    detail?.user?.no_hp ||
    detail?.user?.no_telepon ||
    detail?.user?.telepon ||
    (Array.isArray(detail?.jawaban)
      ? detail.jawaban.find((j) => ['telepon', 'no_telepon', 'no_hp'].includes(j.kunci))?.nilai
      : null) ||
    '-';

  const handleHubungiAdvokatWa = () => {
    if (!advokatPhone) {
      showFeedback(
        'Nomor Kontak Belum Tersedia',
        'Admin PKBH belum mengatur nomor WhatsApp / telepon untuk advokat pendamping pada perkara ini.',
        'info'
      );
      return;
    }
    let cleanPhone = String(advokatPhone).replace(/[^0-9]/g, '');
    if (cleanPhone.startsWith('0')) {
      cleanPhone = '62' + cleanPhone.slice(1);
    }
    const namaAdvokat = rekomendasiAdvokatTeks || 'Bpk/Ibu Advokat';
    const pesan = encodeURIComponent(
      `Halo ${namaAdvokat}, saya pemohon perkara #${detail.no_tiket} atas nama ${namaPemohon} di PKBH UINSSC. Saya ingin berkoordinasi terkait penanganan perkara saya.`
    );
    Linking.openURL(`https://wa.me/${cleanPhone}?text=${pesan}`).catch(() => {
      showFeedback(
        'Gagal Membuka WhatsApp',
        'Pastikan aplikasi WhatsApp telah terpasang di perangkat Anda.',
        'warning'
      );
    });
  };

  const handleHubungiAdvokatTelp = () => {
    if (!advokatPhone) {
      showFeedback(
        'Nomor Kontak Belum Tersedia',
        'Admin PKBH belum mengatur nomor telepon untuk advokat pendamping pada perkara ini.',
        'info'
      );
      return;
    }
    Linking.openURL(`tel:${advokatPhone}`).catch(() => {
      showFeedback(
        'Gagal Memanggil',
        'Tidak dapat membuka panggilan telepon di perangkat ini.',
        'warning'
      );
    });
  };

  const statusBadgeLabel =
    statusLower === 'selesai'
      ? 'Selesai'
      : statusLower === 'penanganan' || statusLower === 'ditangani'
        ? 'Dalam Penanganan'
        : statusLower === 'dianalisis'
          ? 'Analisis Kasus'
          : statusLower === 'terverifikasi' || statusLower === 'diverifikasi'
            ? 'Terverifikasi'
            : isNeedsRevision
              ? 'Perlu Dilengkapi'
              : isCancelled
                ? 'Dibatalkan'
                : isRejected
                  ? 'Ditolak'
                  : 'Menunggu Verifikasi';

  const extraJawabanItems = Array.isArray(detail?.jawaban)
    ? detail.jawaban.filter(
      (item) =>
        ![
          'nama',
          'nama_lengkap',
          'nama_pemohon',
          'email',
          'telepon',
          'no_telepon',
          'no_hp',
          'judul',
          'kategori',
          'kronologi',
        ].includes(item.kunci)
    )
    : [];

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header Bar */}
      <View style={styles.headerBar}>
        <View style={styles.headerInner}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={iconSizes.md} color={colors.primaryDark} />
          </TouchableOpacity>
          <View style={styles.headerTitleGroup}>
            <Text style={styles.headerTitle}>Detail & Tracking Perkara</Text>
            {detail?.no_tiket ? (
              <Text style={styles.headerSubTitle}>Tiket #{detail.no_tiket}</Text>
            ) : null}
          </View>
          <View style={styles.headerRightSpacer} />
        </View>
      </View>

      {loading ? (
        <View style={styles.loadingWrapper}>
          <Skeleton width="100%" height={116} style={{ marginBottom: spacing.md, borderRadius: radius.lg }} />
          <Skeleton width="100%" height={120} style={{ marginBottom: spacing.md, borderRadius: radius.lg }} />
          <Skeleton width="100%" height={260} style={{ marginBottom: spacing.md, borderRadius: radius.lg }} />
          <Skeleton width="100%" height={180} style={{ borderRadius: radius.lg }} />
        </View>
      ) : !detail ? (
        <View style={styles.notFoundContainer}>
          <View style={styles.notFoundIconBox}>
            <Ionicons name="document-text-outline" size={32} color={colors.muted} />
          </View>
          <Text style={styles.notFoundTitle}>Data Perkara Tidak Ditemukan</Text>
          <Text style={styles.notFoundText}>
            Pengajuan mungkin sudah dihapus atau Anda tidak memiliki akses ke tiket ini.
          </Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.contentWrapper}>
            {/* ======================================================== */}
            {/* KARTU NOMOR TIKET & STATUS                               */}
            {/* ======================================================== */}
            <Card style={styles.ticketCard}>
              <View style={styles.ticketTopAccent} />
              <View style={styles.ticketHeaderRow}>
                <View style={{ flex: 1, paddingRight: spacing.sm }}>
                  <Text style={styles.ticketLabel}>Nomor Tiket Perkara</Text>
                  <View style={styles.ticketNumberRow}>
                    <Text style={styles.ticketNumber}>{detail.no_tiket}</Text>
                    {(detail.sumber === 'offline' || detail.is_offline) && (
                      <View style={styles.offlineDetailPill}>
                        <Text style={styles.offlineDetailPillText}>Offline</Text>
                      </View>
                    )}
                  </View>
                  <View style={styles.ticketDateRow}>
                    <Ionicons name="calendar-outline" size={13} color={colors.muted} />
                    <Text style={styles.ticketDate}>Diajukan: {formatTanggal(detail.created_at)}</Text>
                  </View>
                </View>
                <Badge label={statusBadgeLabel} status={detail.status} />
              </View>

              <View style={styles.ticketDivider} />

              <View style={styles.ticketInfoRow}>
                <View style={styles.ticketServicePill}>
                  <Ionicons name="briefcase-outline" size={14} color={colors.primary} />
                  <Text style={styles.ticketInfoKey}>Jenis Layanan</Text>
                </View>
                <Text style={styles.ticketInfoVal}>{formatLayananLabel(detail.jenis_layanan)}</Text>
              </View>
            </Card>

            {/* ======================================================== */}
            {/* BANNER INFORMASI STATUS TAHAPAN (DIAJUKAN / SELESAI / DLL)*/}
            {/* ======================================================== */}
            {isDiajukan && (
              <Card style={styles.statusNoticeInfo}>
                <View style={styles.statusNoticeRow}>
                  <View style={styles.statusNoticeIconInfo}>
                    <Ionicons name="hourglass-outline" size={22} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.statusNoticeTitleInfo}>
                      Tahap Pengisian Formulir Selesai
                    </Text>
                    <Text style={styles.statusNoticeDesc}>
                      Berkas permohonan Anda telah diterima sistem dan saat ini tinggal menunggu verifikasi serta konfirmasi dari tim admin PKBH UINSSC.
                    </Text>
                  </View>
                </View>
              </Card>
            )}

            {isCompletedAll && (
              <Card style={styles.statusNoticeSuccess}>
                <View style={styles.statusNoticeRow}>
                  <View style={styles.statusNoticeIconSuccess}>
                    <Ionicons name="ribbon" size={22} color={colors.badgeSuccessText} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.statusNoticeTitleSuccess}>
                      Seluruh Tahapan Penanganan Telah Selesai
                    </Text>
                    <Text style={styles.statusNoticeDesc}>
                      Permohonan layanan hukum Anda telah selesai ditangani oleh tim PKBH UINSSC.
                    </Text>
                  </View>
                </View>
              </Card>
            )}

            {isCancelled && (
              <Card style={styles.statusNoticeDanger}>
                <View style={styles.statusNoticeRow}>
                  <View style={styles.statusNoticeIconDanger}>
                    <Ionicons name="close-circle" size={24} color={colors.danger} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.statusNoticeTitleDanger}>Permohonan Telah Dibatalkan</Text>
                    <Text style={styles.statusNoticeDesc}>
                      {detail.alasan_batal
                        ? `Alasan pembatalan: "${detail.alasan_batal}"`
                        : 'Permohonan ini telah dibatalkan oleh pemohon dan tidak diproses lebih lanjut.'}
                    </Text>
                  </View>
                </View>
              </Card>
            )}

            {isRejected && (
              <Card style={styles.statusNoticeDanger}>
                <View style={styles.statusNoticeRow}>
                  <View style={styles.statusNoticeIconDanger}>
                    <Ionicons name="alert-circle" size={24} color={colors.danger} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.statusNoticeTitleDanger}>Permohonan Ditolak</Text>
                    <Text style={styles.statusNoticeDesc}>
                      {detail.alasan_tolak || 'Permohonan tidak dapat dilanjutkan sesuai hasil verifikasi tim PKBH.'}
                    </Text>
                  </View>
                </View>
              </Card>
            )}

            {isNeedsRevision && (
              <Card style={styles.statusNoticeWarning}>
                <View style={styles.statusNoticeRow}>
                  <View style={styles.statusNoticeIconWarning}>
                    <Ionicons name="construct-outline" size={22} color={colors.goldDark} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.statusNoticeTitleWarning}>Permohonan Perlu Dilengkapi</Text>
                    <Text style={styles.statusNoticeDesc}>
                      {detail.catatan_revisi || 'Tim PKBH meminta Anda melengkapi data atau dokumen persyaratan.'}
                    </Text>

                    {requestedRevisionKeys.length > 0 && (
                      <View style={styles.revisiChipWrap}>
                        {requestedRevisionKeys.map((kunci) => (
                          <View key={kunci} style={styles.revisiChipItem}>
                            <Ionicons name="pencil" size={11} color={colors.goldDark} />
                            <Text style={styles.revisiChipText}>{resolveFieldLabel(kunci)}</Text>
                          </View>
                        ))}
                      </View>
                    )}

                    <TouchableOpacity
                      style={styles.lengkapiNowBtn}
                      onPress={handleOpenLengkapiModal}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="cloud-upload-outline" size={16} color={colors.white} />
                      <Text style={styles.lengkapiNowBtnText}>Lengkapi Data & Berkas Sekarang</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </Card>
            )}

            {/* ======================================================== */}
            {/* BANNER UNDUH SALINAN FORMULIR (PDF KHUSUS PELAPOR)       */}
            {/* ======================================================== */}
            <Card style={styles.pdfBannerCard}>
              <View style={styles.pdfBannerHeader}>
                <View style={styles.pdfIconWrap}>
                  <Ionicons name="document-text" size={24} color={colors.primary} />
                </View>
                <View style={{ flex: 1, marginLeft: spacing.sm }}>
                  <Text style={styles.pdfBannerTitle}>Salinan Formulir Pendaftaran (PDF)</Text>
                  <Text style={styles.pdfBannerSubtitle}>
                    Unduh salinan resmi data identitas, rincian pokok perkara & dokumen unggahan Anda.
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                style={styles.pdfDownloadButton}
                onPress={handleUnduhPdf}
                disabled={downloadingPdf}
                activeOpacity={0.82}
              >
                {downloadingPdf ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <>
                    <Ionicons name="download-outline" size={17} color={colors.white} style={{ marginRight: 6 }} />
                    <Text style={styles.pdfDownloadButtonText}>Unduh Salinan Formulir (PDF)</Text>
                  </>
                )}
              </TouchableOpacity>
            </Card>

            {/* ======================================================== */}
            {/* TRACKING 5 TAHAPAN ALUR PENGADUAN PERKARA RESMI          */}
            {/* ======================================================== */}
            <Card style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="git-network-outline" size={iconSizes.sm} color={colors.primary} />
                <Text style={styles.sectionTitle}>Perkembangan 5 Tahap Alur Perkara</Text>
              </View>

              <View style={styles.timelineContainer}>
                {(tahapanList || ALUR_TAHAPAN).map((stage, index) => {
                  const isPassed = !isTerminated && stage.step < currentStep;
                  const isCurrent = !isTerminated && stage.step === currentStep;
                  const isHaltedFirst = isTerminated && index === 0;

                  return (
                    <View key={stage.step} style={styles.timelineItem}>
                      <View style={styles.indicatorColumn}>
                        <View
                          style={[
                            styles.stepCircle,
                            isHaltedFirst
                              ? styles.stepCircleStopped
                              : isPassed
                                ? styles.stepCirclePassed
                                : isCurrent
                                  ? styles.stepCircleCurrent
                                  : styles.stepCircleUpcoming,
                          ]}
                        >
                          {isHaltedFirst ? (
                            <Ionicons name="close" size={iconSizes.xs} color={colors.white} />
                          ) : isPassed ? (
                            <Ionicons name="checkmark" size={iconSizes.xs} color={colors.white} />
                          ) : (
                            <Text
                              style={[
                                styles.stepNumberText,
                                isCurrent ? styles.stepNumberTextCurrent : styles.stepNumberTextUpcoming,
                              ]}
                            >
                              {stage.step}
                            </Text>
                          )}
                        </View>
                        {index < ALUR_TAHAPAN.length - 1 && (
                          <View
                            style={[
                              styles.connectingLine,
                              isPassed ? styles.connectingLinePassed : styles.connectingLineUpcoming,
                            ]}
                          />
                        )}
                      </View>

                      <View style={styles.stageContent}>
                        <View style={styles.stageTitleRow}>
                          <Text
                            style={[
                              styles.stageTitle,
                              isCurrent ? styles.stageTitleCurrent : isPassed ? styles.stageTitlePassed : null,
                            ]}
                          >
                            {stage.title}
                          </Text>
                          {isHaltedFirst && (
                            <View style={styles.stoppedBadge}>
                              <Text style={styles.stoppedBadgeText}>
                                {isCancelled ? 'Dibatalkan' : 'Ditolak'}
                              </Text>
                            </View>
                          )}
                          {isCurrent && (
                            <View style={styles.activeBadge}>
                              <Text style={styles.activeBadgeText}>Saat Ini</Text>
                            </View>
                          )}
                        </View>
                        <Text style={styles.stageDesc}>{stage.desc}</Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            </Card>

            {/* ======================================================== */}
            {/* HUBUNGI ADVOKAT PENDAMPING                               */}
            {/* ======================================================== */}
            {!isTerminated && (currentStep >= 4 || Boolean(rekomendasiAdvokatTeks) || Boolean(advokatPhone)) && (
              <Card style={styles.advokatContactCard}>
                <View style={styles.advokatContactHeader}>
                  <View style={styles.advokatAvatarCircle}>
                    <Ionicons name="shield-checkmark" size={24} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1, marginLeft: spacing.sm }}>
                    <View style={styles.tahap4Badge}>
                      <Text style={styles.tahap4BadgeText}>
                        {currentStep >= 4 ? `Tahap ${String(currentStep).padStart(2, '0')}: ${statusBadgeLabel}` : 'Rekomendasi Advokat PKBH'}
                      </Text>
                    </View>
                    <Text style={styles.advokatNamaText}>
                      {rekomendasiAdvokatTeks || 'Advokat Pendamping PKBH'}
                    </Text>
                    <Text style={styles.advokatSpecialtyText}>
                      Advokat Pendamping Resmi Kasus #{detail.no_tiket}
                    </Text>
                    {advokatPhone ? (
                      <View style={styles.advokatPhonePill}>
                        <Ionicons name="logo-whatsapp" size={12} color="#15803D" />
                        <Text style={styles.advokatPhonePillText}>{advokatPhone}</Text>
                      </View>
                    ) : null}
                  </View>
                </View>

                <Text style={styles.advokatContactNote}>
                  {advokatPhone
                    ? 'Anda dapat langsung berkonsultasi dan berkoordinasi dengan advokat pendamping melalui nomor WhatsApp / telepon resmi yang telah disediakan oleh admin PKBH:'
                    : 'Advokat pendamping telah ditugaskan. Nomor WhatsApp / telepon akan muncul di sini setelah dilengkapi oleh admin PKBH.'}
                </Text>

                <View style={styles.advokatButtonRow}>
                  <TouchableOpacity
                    style={[
                      styles.btnAdvokatAction,
                      styles.btnAdvokatWa,
                      !advokatPhone && styles.btnAdvokatDisabled,
                    ]}
                    onPress={handleHubungiAdvokatWa}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="logo-whatsapp" size={18} color={colors.white} style={{ marginRight: 6 }} />
                    <Text style={styles.btnAdvokatText}>Hubungi via WhatsApp</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.btnAdvokatAction,
                      styles.btnAdvokatTel,
                      !advokatPhone && styles.btnAdvokatDisabled,
                    ]}
                    onPress={handleHubungiAdvokatTelp}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="call-outline" size={17} color={colors.primary} style={{ marginRight: 6 }} />
                    <Text style={[styles.btnAdvokatText, { color: colors.primary }]}>Telepon</Text>
                  </TouchableOpacity>
                </View>
              </Card>
            )}

            {/* ======================================================== */}
            {/* TANGGAPAN & CATATAN TIM PKBH                             */}
            {/* ======================================================== */}
            <Card style={styles.catatanCard}>
              <View style={styles.catatanHeaderBetween}>
                <View style={styles.catatanHeaderLeft}>
                  <Ionicons name="chatbubbles-outline" size={iconSizes.sm} color={colors.primary} />
                  <Text style={styles.sectionTitle}>Tindak Lanjut Tim PKBH UINSSC</Text>
                </View>
                {hasAdminMessageOrAdvokat && (
                  <TouchableOpacity
                    style={styles.popupTriggerChip}
                    onPress={() => setAdminUpdateModalVisible(true)}
                    activeOpacity={0.75}
                  >
                    <Ionicons name="notifications-outline" size={13} color={colors.primary} />
                    <Text style={styles.popupTriggerChipText}>Buka Pop-up</Text>
                  </TouchableOpacity>
                )}
              </View>

              <View style={styles.catatanBody}>
                <Text style={styles.catatanSubTitle}>Catatan Perkembangan:</Text>
                <Text style={styles.catatanText}>
                  {catatanAdminTeks || 'Belum ada catatan tindak lanjut khusus dari tim PKBH.'}
                </Text>

                {(rekomendasiAdvokatTeks || advokatPhone) ? (
                  <View style={styles.advokatInfoRow}>
                    <Text style={styles.advokatInfoLabel}>Rekomendasi / Advokat Pendamping:</Text>
                    {rekomendasiAdvokatTeks ? (
                      <Text style={styles.advokatInfoValue}>{rekomendasiAdvokatTeks}</Text>
                    ) : null}
                    {advokatPhone ? (
                      <Text style={styles.advokatPhoneInlineText}>No. WA / Telp: {advokatPhone}</Text>
                    ) : null}
                  </View>
                ) : null}

                {rekomendasiAnalisisTeks ? (
                  <View style={styles.advokatInfoRow}>
                    <Text style={styles.advokatInfoLabel}>Rekomendasi Analisis Kasus:</Text>
                    <Text style={styles.catatanText}>{rekomendasiAnalisisTeks}</Text>
                  </View>
                ) : null}
              </View>
            </Card>

            {/* ======================================================== */}
            {/* KARTU IDENTITAS PEMOHON                                   */}
            {/* ======================================================== */}
            <Card style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="person-circle-outline" size={iconSizes.sm} color={colors.primary} />
                <Text style={styles.sectionTitle}>Data Identitas Pemohon</Text>
              </View>

              <View style={styles.jawabanItem}>
                <Text style={styles.jawabanLabel}>Nama Pemohon</Text>
                <Text style={styles.jawabanValue}>{namaPemohon}</Text>
              </View>
              <View style={styles.jawabanItem}>
                <Text style={styles.jawabanLabel}>Email</Text>
                <Text style={styles.jawabanValue}>{emailPemohon}</Text>
              </View>
              <View style={[styles.jawabanItem, { borderBottomWidth: 0 }]}>
                <Text style={styles.jawabanLabel}>Nomor Telepon / WhatsApp</Text>
                <Text style={styles.jawabanValue}>{noHpPemohon}</Text>
              </View>
            </Card>

            {/* ======================================================== */}
            {/* BAGIAN DATA FORMULIR POKOK PERKARA                      */}
            {/* ======================================================== */}
            <Card style={styles.sectionCard}>
              <View style={styles.sectionHeaderRow}>
                <Ionicons name="receipt-outline" size={iconSizes.sm} color={colors.primary} />
                <Text style={styles.sectionTitle}>Rincian Pokok Perkara</Text>
              </View>

              {detail.judul ? (
                <View style={styles.jawabanItem}>
                  <Text style={styles.jawabanLabel}>Judul Kasus / Permohonan</Text>
                  <Text style={styles.jawabanValue}>{detail.judul}</Text>
                </View>
              ) : null}

              {detail.kategori ? (
                <View style={styles.jawabanItem}>
                  <Text style={styles.jawabanLabel}>Kategori Kasus</Text>
                  <Text style={styles.jawabanValue}>{detail.kategori}</Text>
                </View>
              ) : null}

              {detail.kronologi ? (
                <View
                  style={[
                    styles.jawabanItem,
                    extraJawabanItems.length === 0 && !detail.dokumen_bukti_url
                      ? { borderBottomWidth: 0 }
                      : null,
                  ]}
                >
                  <Text style={styles.jawabanLabel}>Uraian Kronologi Kasus</Text>
                  <Text style={styles.jawabanValue}>{detail.kronologi}</Text>
                </View>
              ) : null}

              {extraJawabanItems.map((item, idx) => {
                const isLast = idx === extraJawabanItems.length - 1 && !detail.dokumen_bukti_url;
                const isBerkas =
                  item.tipe === 'berkas' || Boolean(item.berkas_url) || Boolean(item.nama_berkas);

                if (isBerkas) {
                  const isOpening = openingFileUrl === item.berkas_url;

                  return (
                    <View
                      key={item.id || idx}
                      style={[styles.jawabanItem, isLast ? { borderBottomWidth: 0 } : null]}
                    >
                      <Text style={styles.jawabanLabel}>{item.label || item.kunci}</Text>
                      <View style={styles.berkasDownloadRow}>
                        <View style={styles.berkasFileMeta}>
                          <Ionicons name="document-attach" size={iconSizes.sm} color={colors.primary} />
                          <View style={styles.berkasFileNameContainer}>
                            <Text style={styles.berkasFileName} numberOfLines={1}>
                              {item.nama_berkas || 'Berkas Lampiran'}
                            </Text>
                            {item.ukuran ? (
                              <Text style={styles.berkasFileSize}>{formatFileSize(item.ukuran)}</Text>
                            ) : null}
                          </View>
                        </View>

                        {item.berkas_url ? (
                          <TouchableOpacity
                            style={styles.lihatBerkasBtn}
                            onPress={() => handleBukaBerkas(item.berkas_url, item.nama_berkas)}
                            disabled={isOpening}
                            activeOpacity={0.75}
                          >
                            {isOpening ? (
                              <ActivityIndicator size="small" color={colors.primary} />
                            ) : (
                              <>
                                <Ionicons name="eye-outline" size={iconSizes.xs} color={colors.primary} />
                                <Text style={styles.lihatBerkasBtnText}>Lihat</Text>
                              </>
                            )}
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    </View>
                  );
                }

                return (
                  <View
                    key={item.id || idx}
                    style={[styles.jawabanItem, isLast ? { borderBottomWidth: 0 } : null]}
                  >
                    <Text style={styles.jawabanLabel}>{item.label || item.kunci}</Text>
                    <Text style={styles.jawabanValue}>{item.nilai || '-'}</Text>
                  </View>
                );
              })}

              {/* Bagian Bukti Lama / dokumen_bukti_url tetap tampil bila ada */}
              {detail.dokumen_bukti_url && (
                <View style={[styles.jawabanItem, { borderBottomWidth: 0, marginTop: spacing.xs }]}>
                  <Text style={styles.jawabanLabel}>Dokumen Bukti Lampiran</Text>
                  <TouchableOpacity
                    style={styles.buktiLamaBtn}
                    onPress={() => handleBukaBerkas(detail.dokumen_bukti_url, 'dokumen_bukti')}
                    activeOpacity={0.75}
                  >
                    <Ionicons name="document-text-outline" size={iconSizes.sm} color={colors.primary} />
                    <Text style={styles.buktiLamaBtnText}>Lihat Dokumen Bukti Lampiran</Text>
                  </TouchableOpacity>
                </View>
              )}
            </Card>

            {/* ======================================================== */}
            {/* KARTU AKSI PEMBATALAN (JIKA DIAJUKAN / PERLU DILENGKAPI) */}
            {/* ======================================================== */}
            {['diajukan', 'perlu_dilengkapi'].includes(statusLower) && (
              <Card style={styles.cancelActionCard}>
                <View style={styles.cancelActionHeader}>
                  <View style={styles.cancelActionIconWrap}>
                    <Ionicons name="alert-circle-outline" size={22} color={colors.danger} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cancelActionTitle}>Perlu Membatalkan Permohonan?</Text>
                    <Text style={styles.cancelActionSubtitle}>
                      Anda dapat membatalkan permohonan ini sebelum masuk ke tahap penanganan advokat.
                    </Text>
                  </View>
                </View>
                <TouchableOpacity
                  style={styles.batalkanBtn}
                  onPress={handleBatalkan}
                  disabled={cancelling}
                  activeOpacity={0.82}
                >
                  {cancelling ? (
                    <ActivityIndicator size="small" color={colors.danger} />
                  ) : (
                    <>
                      <Ionicons name="close-circle-outline" size={iconSizes.sm} color={colors.danger} />
                      <Text style={styles.batalkanBtnText}>Batalkan Permohonan Ini</Text>
                    </>
                  )}
                </TouchableOpacity>
              </Card>
            )}
          </View>
        </ScrollView>
      )}

      {/* ============================================================ */}
      {/* MODAL KONFIRMASI PEMBATALAN PENGAJUAN (DESAIN MODERN)         */}
      {/* ============================================================ */}
      <Modal
        visible={cancelModalVisible}
        transparent
        animationType="fade"
        onRequestClose={handleCloseCancelModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <TouchableOpacity
            style={styles.modalBackdropTouch}
            activeOpacity={1}
            onPress={handleCloseCancelModal}
          >
            <TouchableOpacity
              activeOpacity={1}
              style={styles.cancelModalCard}
              onPress={(e) => {
                if (e && e.stopPropagation) e.stopPropagation();
              }}
            >
              {/* Strip aksen atas modal */}
              <View style={styles.cancelModalTopStrip} />

              {/* Tombol tutup X */}
              <TouchableOpacity
                style={styles.cancelModalCloseBtn}
                onPress={handleCloseCancelModal}
                disabled={cancelling}
                activeOpacity={0.7}
              >
                <Ionicons name="close" size={20} color={colors.muted} />
              </TouchableOpacity>

              {/* Ikon & Judul */}
              <View style={styles.cancelModalHero}>
                <View style={styles.cancelModalIconOuter}>
                  <View style={styles.cancelModalIconInner}>
                    <Ionicons name="alert-circle" size={34} color={colors.danger} />
                  </View>
                </View>

                <Text style={styles.cancelModalTitle}>Batalkan Permohonan Ini?</Text>

                {detail?.no_tiket ? (
                  <View style={styles.cancelModalTicketChip}>
                    <Ionicons name="ticket-outline" size={13} color={colors.primary} />
                    <Text style={styles.cancelModalTicketText}>
                      #{detail.no_tiket} • {formatLayananLabel(detail.jenis_layanan)}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Kotak Peringatan */}
              <View style={styles.cancelWarningBox}>
                <Ionicons name="information-circle-outline" size={18} color={colors.goldDark} />
                <Text style={styles.cancelWarningText}>
                  Permohonan yang dibatalkan tidak dapat diaktifkan kembali. Jika masih membutuhkan layanan, Anda dapat membuat pengajuan baru.
                </Text>
              </View>

              {/* Pilihan Alasan Cepat */}
              <Text style={styles.cancelFieldLabel}>Pilih Alasan Cepat</Text>
              <View style={styles.quickReasonWrap}>
                {ALASAN_PEMBATALAN_CEPAT.map((chip) => {
                  const selected = alasanBatal.trim() === chip;
                  return (
                    <TouchableOpacity
                      key={chip}
                      style={[
                        styles.quickReasonChip,
                        selected && styles.quickReasonChipSelected,
                      ]}
                      onPress={() => {
                        setAlasanBatal(chip);
                        setAlasanError('');
                      }}
                      disabled={cancelling}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={[
                          styles.quickReasonChipText,
                          selected && styles.quickReasonChipTextSelected,
                        ]}
                      >
                        {chip}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Input Alasan Pembatalan */}
              <View style={styles.cancelInputHeader}>
                <Text style={styles.cancelFieldLabel}>
                  Alasan Pembatalan <Text style={{ color: colors.danger }}>*</Text>
                </Text>
                <Text style={styles.cancelCharCount}>{alasanBatal.trim().length}/300</Text>
              </View>

              <TextInput
                style={[
                  styles.cancelTextArea,
                  alasanFocused && styles.cancelTextAreaFocused,
                  alasanError ? styles.cancelTextAreaError : null,
                ]}
                value={alasanBatal}
                onChangeText={(txt) => {
                  setAlasanBatal(txt.slice(0, 300));
                  if (alasanError && txt.trim().length >= 5) {
                    setAlasanError('');
                  }
                }}
                onFocus={() => setAlasanFocused(true)}
                onBlur={() => setAlasanFocused(false)}
                placeholder="Tuliskan alasan singkat mengapa permohonan dibatalkan (min. 5 karakter)..."
                placeholderTextColor={colors.muted}
                multiline
                numberOfLines={3}
                textAlignVertical="top"
                editable={!cancelling}
              />

              {alasanError ? (
                <View style={styles.cancelErrorRow}>
                  <Ionicons name="warning-outline" size={14} color={colors.danger} />
                  <Text style={styles.cancelErrorText}>{alasanError}</Text>
                </View>
              ) : null}

              {/* Tombol Aksi Modal */}
              <View style={styles.cancelModalActions}>
                <TouchableOpacity
                  style={styles.cancelModalSecondaryBtn}
                  onPress={handleCloseCancelModal}
                  disabled={cancelling}
                  activeOpacity={0.75}
                >
                  <Text style={styles.cancelModalSecondaryText}>Kembali</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.cancelModalDangerBtn,
                    cancelling && styles.cancelModalDangerBtnDisabled,
                  ]}
                  onPress={handleConfirmBatalkan}
                  disabled={cancelling}
                  activeOpacity={0.85}
                >
                  {cancelling ? (
                    <>
                      <ActivityIndicator size="small" color={colors.white} />
                      <Text style={styles.cancelModalDangerText}>Membatalkan...</Text>
                    </>
                  ) : (
                    <>
                      <Ionicons name="trash-outline" size={16} color={colors.white} />
                      <Text style={styles.cancelModalDangerText}>Ya, Batalkan</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </TouchableOpacity>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      </Modal>

      {/* ============================================================ */}
      {/* MODAL POP-UP CATATAN ADMIN & REKOMENDASI ADVOKAT             */}
      {/* ============================================================ */}
      <Modal
        visible={adminUpdateModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setAdminUpdateModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdropTouch}
          activeOpacity={1}
          onPress={() => setAdminUpdateModalVisible(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={styles.adminPopupCard}
            onPress={(e) => {
              if (e && e.stopPropagation) e.stopPropagation();
            }}
          >
            <View style={styles.adminPopupTopStrip} />

            <TouchableOpacity
              style={styles.cancelModalCloseBtn}
              onPress={() => setAdminUpdateModalVisible(false)}
              activeOpacity={0.7}
            >
              <Ionicons name="close" size={20} color={colors.muted} />
            </TouchableOpacity>

            <View style={styles.adminPopupHeader}>
              <View style={styles.adminPopupIconOuter}>
                <Ionicons name="notifications" size={28} color={colors.primary} />
              </View>
              <View style={styles.adminPopupTitleCol}>
                <Text style={styles.adminPopupTag}>PESAN RESMI TIM PKBH UINSSC</Text>
                <Text style={styles.adminPopupTitle}>Pembaruan & Tindak Lanjut Perkara</Text>
                <View style={styles.adminPopupTicketRow}>
                  <Text style={styles.adminPopupTicket}>Tiket #{detail?.no_tiket || '-'}</Text>
                  <Badge label={statusBadgeLabel} status={detail?.status} />
                </View>
              </View>
            </View>

            <ScrollView style={styles.adminPopupScroll} showsVerticalScrollIndicator={false}>
              {(rekomendasiAdvokatTeks || advokatPhone) ? (
                <View style={styles.adminPopupAdvokatBox}>
                  <View style={styles.adminPopupBoxHeader}>
                    <Ionicons name="shield-checkmark" size={16} color={colors.primary} />
                    <Text style={styles.adminPopupBoxLabel}>Rekomendasi / Advokat Pendamping</Text>
                  </View>
                  {rekomendasiAdvokatTeks ? (
                    <Text style={styles.adminPopupAdvokatName}>{rekomendasiAdvokatTeks}</Text>
                  ) : null}
                  {advokatPhone ? (
                    <View style={styles.advokatPhonePill}>
                      <Ionicons name="logo-whatsapp" size={13} color="#15803D" />
                      <Text style={styles.advokatPhonePillText}>{advokatPhone}</Text>
                    </View>
                  ) : null}
                </View>
              ) : null}

              {catatanAdminTeks ? (
                <View style={styles.adminPopupNoteBox}>
                  <View style={styles.adminPopupBoxHeader}>
                    <Ionicons name="chatbox-ellipses" size={16} color={colors.primaryDark} />
                    <Text style={styles.adminPopupBoxLabel}>
                      Catatan Perkembangan & Tindak Lanjut Perkara
                    </Text>
                  </View>
                  <Text style={styles.adminPopupNoteBody}>{catatanAdminTeks}</Text>
                </View>
              ) : null}

              {rekomendasiAnalisisTeks ? (
                <View style={styles.adminPopupNoteBox}>
                  <View style={styles.adminPopupBoxHeader}>
                    <Ionicons name="analytics-outline" size={16} color={colors.goldDark} />
                    <Text style={styles.adminPopupBoxLabel}>Rekomendasi Penanganan</Text>
                  </View>
                  <Text style={styles.adminPopupNoteBody}>{rekomendasiAnalisisTeks}</Text>
                </View>
              ) : null}
            </ScrollView>

            <View style={styles.adminPopupFooter}>
              {isNeedsRevision ? (
                <TouchableOpacity
                  style={styles.adminPopupReviseBtn}
                  onPress={handleOpenLengkapiModal}
                  activeOpacity={0.85}
                >
                  <Ionicons name="create-outline" size={17} color={colors.white} />
                  <Text style={styles.adminPopupWaText}>Lengkapi Sekarang</Text>
                </TouchableOpacity>
              ) : Boolean(advokatPhone) && (
                <TouchableOpacity
                  style={styles.adminPopupWaBtn}
                  onPress={() => {
                    setAdminUpdateModalVisible(false);
                    handleHubungiAdvokatWa();
                  }}
                  activeOpacity={0.85}
                >
                  <Ionicons name="logo-whatsapp" size={17} color={colors.white} />
                  <Text style={styles.adminPopupWaText}>Hubungi Advokat</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity
                style={styles.adminPopupCloseBtn}
                onPress={() => setAdminUpdateModalVisible(false)}
                activeOpacity={0.85}
              >
                <Text style={styles.adminPopupCloseBtnText}>Mengerti</Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* ============================================================ */}
      {/* MODAL LENGKAPI DATA & BERKAS PERMOHONAN PELAPOR              */}
      {/* ============================================================ */}
      <Modal
        visible={lengkapiModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!submittingLengkapi) setLengkapiModalVisible(false);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalBackdropTouch}>
            <View style={styles.lengkapiModalCard}>
              <View style={styles.lengkapiModalTopStrip} />

              <View style={styles.lengkapiModalHeader}>
                <View style={styles.lengkapiModalTitleRow}>
                  <View style={styles.lengkapiModalIconBox}>
                    <Ionicons name="construct" size={20} color={colors.goldDark} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.lengkapiModalTitle}>Lengkapi Data & Berkas</Text>
                    <Text style={styles.lengkapiModalSubtitle}>
                      Perbarui kolom yang diminta admin lalu kirim kembali
                    </Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.lengkapiModalCloseBtn}
                  onPress={() => {
                    if (!submittingLengkapi) setLengkapiModalVisible(false);
                  }}
                  disabled={submittingLengkapi}
                >
                  <Ionicons name="close" size={20} color={colors.muted} />
                </TouchableOpacity>
              </View>

              <ScrollView
                style={styles.lengkapiModalScroll}
                contentContainerStyle={styles.lengkapiModalScrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {/* Catatan Permintaan Revisi Admin */}
                <View style={styles.lengkapiNoteBox}>
                  <Text style={styles.lengkapiNoteLabel}>Catatan dari Admin PKBH:</Text>
                  <Text style={styles.lengkapiNoteText}>
                    {detail?.catatan_revisi || 'Silakan periksa dan lengkapi data formulir Anda.'}
                  </Text>
                </View>

                {/* Tombol Toggle Kolom Diminta vs Semua Kolom */}
                {requestedRevisionKeys.length > 0 && (
                  <View style={styles.lengkapiToggleRow}>
                    <Text style={styles.lengkapiToggleHint}>
                      {showAllFieldsInRevisi
                        ? `Menampilkan seluruh ${activeFormFields.length} kolom formulir`
                        : `Fokus pada ${fieldsForLengkapiModal.length} kolom yang diminta admin`}
                    </Text>
                    <TouchableOpacity
                      style={styles.lengkapiToggleBtn}
                      onPress={() => setShowAllFieldsInRevisi((v) => !v)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.lengkapiToggleBtnText}>
                        {showAllFieldsInRevisi
                          ? 'Hanya Kolom Diminta'
                          : `Lihat Semua (${activeFormFields.length})`}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}

                {/* Info berkas terunggah sebelumnya */}
                {fieldsForLengkapiModal.some(
                  (f) => f.tipe === 'berkas' && existingFilesByKey[f.kunci]?.length > 0
                ) && (
                    <View style={styles.existingFilesHintBox}>
                      <Ionicons name="information-circle-outline" size={16} color={colors.primary} />
                      <Text style={styles.existingFilesHintText}>
                        Untuk kolom berkas, unggah file baru jika ingin mengganti berkas sebelumnya. Berkas lama yang tidak diganti akan tetap tersimpan.
                      </Text>
                    </View>
                  )}

                <DynamicForm
                  fields={fieldsForLengkapiModal}
                  values={revisiValues}
                  onChange={(kunci, val) => {
                    setRevisiValues((prev) => ({ ...prev, [kunci]: val }));
                    if (revisiErrors[kunci] || revisiErrors[`jawaban.${kunci}`]) {
                      setRevisiErrors((prev) => {
                        const copy = { ...prev };
                        delete copy[kunci];
                        delete copy[`jawaban.${kunci}`];
                        return copy;
                      });
                    }
                  }}
                  errors={revisiErrors}
                  files={revisiFiles}
                  onFilesChange={(kunci, fileVal) => {
                    setRevisiFiles((prev) => ({ ...prev, [kunci]: fileVal }));
                    if (revisiErrors[kunci] || revisiErrors[`berkas.${kunci}`]) {
                      setRevisiErrors((prev) => {
                        const copy = { ...prev };
                        delete copy[kunci];
                        delete copy[`berkas.${kunci}`];
                        return copy;
                      });
                    }
                  }}
                  disabled={submittingLengkapi}
                />
              </ScrollView>

              <View style={styles.lengkapiModalFooter}>
                <TouchableOpacity
                  style={styles.cancelModalSecondaryBtn}
                  onPress={() => {
                    if (!submittingLengkapi) setLengkapiModalVisible(false);
                  }}
                  disabled={submittingLengkapi}
                >
                  <Text style={styles.cancelModalSecondaryText}>Batal</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.lengkapiSubmitBtn,
                    submittingLengkapi && styles.cancelModalDangerBtnDisabled,
                  ]}
                  onPress={handleSubmitLengkapi}
                  disabled={submittingLengkapi}
                  activeOpacity={0.85}
                >
                  {submittingLengkapi ? (
                    <>
                      <ActivityIndicator size="small" color={colors.white} />
                      <Text style={styles.lengkapiSubmitBtnText}>Mengirim...</Text>
                    </>
                  ) : (
                    <>
                      <Ionicons name="send" size={15} color={colors.white} />
                      <Text style={styles.lengkapiSubmitBtnText}>Kirim Perbaikan</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ============================================================ */}
      {/* MODAL FEEDBACK SUKSES / GAGAL                                */}
      {/* ============================================================ */}
      <FeedbackModal
        visible={feedback.visible}
        title={feedback.title}
        message={feedback.message}
        type={feedback.type}
        onClose={closeFeedback}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  headerBar: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    backgroundColor: colors.background,
    ...shadows.xs,
  },
  headerInner: {
    maxWidth: 820,
    width: '100%',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...WEB_POINTER,
  },
  headerTitleGroup: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  headerSubTitle: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.semibold,
    color: colors.muted,
    marginTop: 1,
  },
  headerRightSpacer: {
    width: 40,
  },
  loadingWrapper: {
    padding: spacing.base,
    maxWidth: 820,
    width: '100%',
    alignSelf: 'center',
  },
  notFoundContainer: {
    padding: spacing.xxl,
    alignItems: 'center',
    maxWidth: 460,
    alignSelf: 'center',
  },
  notFoundIconBox: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  notFoundTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  notFoundText: {
    fontSize: typography.size.sm,
    color: colors.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
  scrollContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxxl,
  },
  contentWrapper: {
    maxWidth: 820,
    width: '100%',
    alignSelf: 'center',
  },
  ticketCard: {
    backgroundColor: colors.surfaceCard,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    marginBottom: spacing.md,
    overflow: 'hidden',
    ...shadows.sm,
  },
  ticketTopAccent: {
    height: 4,
    backgroundColor: colors.primary,
    marginHorizontal: -spacing.base,
    marginTop: -spacing.base,
    marginBottom: spacing.md,
  },
  ticketHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  ticketLabel: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    fontWeight: typography.weight.semibold,
  },
  ticketNumber: {
    fontSize: typography.size.xl,
    fontWeight: typography.weight.extrabold,
    color: colors.primary,
    marginTop: 2,
  },
  ticketNumberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  offlineDetailPill: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: radius.xs,
  },
  offlineDetailPillText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  ticketDateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 4,
  },
  ticketDate: {
    fontSize: typography.size.xs,
    color: colors.muted,
  },
  ticketDivider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginVertical: spacing.md,
  },
  ticketInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ticketServicePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  ticketInfoKey: {
    fontSize: typography.size.xs,
    color: colors.muted,
    fontWeight: typography.weight.medium,
  },
  ticketInfoVal: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  statusNoticeDanger: {
    backgroundColor: colors.dangerLight,
    borderWidth: 1,
    borderColor: colors.badgeRejectBg,
    borderLeftWidth: 4,
    borderLeftColor: colors.danger,
    borderRadius: radius.lg,
    marginBottom: spacing.md,
  },
  statusNoticeWarning: {
    backgroundColor: colors.goldLight,
    borderWidth: 1,
    borderColor: colors.goldBorder,
    borderLeftWidth: 4,
    borderLeftColor: colors.goldDark,
    borderRadius: radius.lg,
    marginBottom: spacing.md,
  },
  statusNoticeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  statusNoticeIconDanger: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusNoticeIconWarning: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusNoticeTitleDanger: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.danger,
    marginBottom: 3,
  },
  statusNoticeTitleWarning: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.goldDark,
    marginBottom: 3,
  },
  statusNoticeDesc: {
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  sectionCard: {
    backgroundColor: colors.surfaceCard,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: radius.lg,
    marginBottom: spacing.md,
    ...shadows.xs,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    paddingBottom: spacing.xs,
  },
  sectionTitle: {
    fontSize: typography.size.base,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
  },
  timelineContainer: {
    paddingVertical: spacing.xs,
  },
  timelineItem: {
    flexDirection: 'row',
    minHeight: 64,
  },
  indicatorColumn: {
    alignItems: 'center',
    width: 32,
    marginRight: spacing.sm,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  stepCirclePassed: {
    backgroundColor: colors.badgeSuccessText,
  },
  stepCircleCurrent: {
    backgroundColor: colors.primary,
    borderWidth: 3,
    borderColor: colors.surfaceAlt,
  },
  stepCircleStopped: {
    backgroundColor: colors.danger,
  },
  stepCircleUpcoming: {
    backgroundColor: colors.border,
  },
  stepNumberText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
  },
  stepNumberTextCurrent: {
    color: colors.white,
  },
  stepNumberTextUpcoming: {
    color: colors.muted,
  },
  connectingLine: {
    width: 2,
    flex: 1,
    marginVertical: 2,
  },
  connectingLinePassed: {
    backgroundColor: colors.badgeSuccessText,
  },
  connectingLineUpcoming: {
    backgroundColor: colors.borderLight,
  },
  stageContent: {
    flex: 1,
    paddingBottom: spacing.base,
  },
  stageTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
  },
  stageTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.semibold,
    color: colors.muted,
  },
  stageTitleCurrent: {
    color: colors.primary,
    fontWeight: typography.weight.bold,
  },
  stageTitlePassed: {
    color: colors.text,
    fontWeight: typography.weight.semibold,
  },
  activeBadge: {
    backgroundColor: colors.badgeProcessBg,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  activeBadgeText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  stoppedBadge: {
    backgroundColor: colors.dangerLight,
    paddingHorizontal: spacing.xs,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  stoppedBadgeText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.danger,
  },
  stageDesc: {
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: typography.lineHeight.tight,
  },
  catatanCard: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.borderLight,
    borderWidth: 1,
    borderRadius: radius.lg,
    marginBottom: spacing.md,
    ...shadows.xs,
  },
  catatanBody: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  catatanSubTitle: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  catatanText: {
    fontSize: typography.size.sm,
    color: colors.textSecondary,
    lineHeight: typography.lineHeight.normal,
  },
  advokatInfoRow: {
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  advokatInfoLabel: {
    fontSize: typography.size.xs,
    color: colors.muted,
  },
  advokatInfoValue: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primary,
    marginTop: 2,
  },
  jawabanItem: {
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  jawabanLabel: {
    fontSize: typography.size.xs,
    color: colors.muted,
    fontWeight: typography.weight.medium,
  },
  jawabanValue: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.semibold,
    color: colors.text,
    marginTop: 3,
    lineHeight: typography.lineHeight.tight,
  },
  berkasDownloadRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    padding: spacing.sm,
    borderRadius: radius.md,
    marginTop: spacing.xs,
    borderWidth: 1,
    borderColor: colors.borderLight,
  },
  berkasFileMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: spacing.sm,
    gap: spacing.xs,
  },
  berkasFileNameContainer: {
    flex: 1,
  },
  berkasFileName: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  berkasFileSize: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    marginTop: 1,
  },
  lihatBerkasBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    gap: 4,
    ...WEB_POINTER,
  },
  lihatBerkasBtnText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  buktiLamaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    padding: spacing.sm,
    borderRadius: radius.md,
    marginTop: spacing.xs,
    gap: spacing.xs,
    ...WEB_POINTER,
  },
  buktiLamaBtnText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
  },
  pdfBannerCard: {
    backgroundColor: colors.surfaceCard,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    ...shadows.xs,
  },
  pdfBannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pdfIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfBannerTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  pdfBannerSubtitle: {
    fontSize: typography.size.xs,
    color: colors.muted,
    marginTop: 2,
    lineHeight: 17,
  },
  pdfDownloadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 11,
    borderRadius: radius.md,
    marginTop: spacing.md,
    ...shadows.xs,
    ...WEB_POINTER,
  },
  pdfDownloadButtonText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  advokatContactCard: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  advokatContactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  advokatAvatarCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tahap4Badge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.badgeProcessBg,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
    marginBottom: 2,
  },
  tahap4BadgeText: {
    fontSize: 10,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  advokatNamaText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  advokatSpecialtyText: {
    fontSize: typography.size.xxs,
    color: colors.muted,
  },
  advokatContactNote: {
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    lineHeight: 18,
    marginTop: spacing.sm,
  },
  advokatButtonRow: {
    flexDirection: 'row',
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  btnAdvokatAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 42,
    borderRadius: radius.md,
    ...WEB_POINTER,
  },
  btnAdvokatWa: {
    backgroundColor: colors.badgeSuccessText,
  },
  btnAdvokatTel: {
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  btnAdvokatText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },

  // Kartu Aksi Batalkan Permohonan
  cancelActionCard: {
    backgroundColor: colors.surfaceCard,
    borderWidth: 1,
    borderColor: colors.badgeRejectBg,
    borderRadius: radius.lg,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
    ...shadows.xs,
  },
  cancelActionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  cancelActionIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.dangerLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelActionTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  cancelActionSubtitle: {
    fontSize: typography.size.xs,
    color: colors.muted,
    marginTop: 2,
    lineHeight: 17,
  },
  batalkanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.base,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.danger,
    backgroundColor: colors.dangerLight,
    gap: spacing.xs,
    ...WEB_POINTER,
  },
  batalkanBtnText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.danger,
  },

  // Modal Batalkan Pengajuan (Desain Modern + CSS Web)
  modalOverlay: {
    flex: 1,
  },
  modalBackdropTouch: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.base,
    ...WEB_BLUR_OVERLAY,
  },
  cancelModalCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: colors.white,
    borderRadius: radius.xxl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    overflow: 'hidden',
    ...shadows.lg,
    elevation: 24,
  },
  cancelModalTopStrip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 5,
    backgroundColor: colors.danger,
  },
  cancelModalCloseBtn: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 5,
    ...WEB_POINTER,
  },
  cancelModalHero: {
    alignItems: 'center',
    marginTop: spacing.xs,
    marginBottom: spacing.md,
  },
  cancelModalIconOuter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.dangerLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  cancelModalIconInner: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.white,
    borderWidth: 2,
    borderColor: colors.badgeRejectBg,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.xs,
  },
  cancelModalTitle: {
    fontSize: typography.size.lg,
    fontWeight: typography.weight.extrabold,
    color: colors.text,
    textAlign: 'center',
  },
  cancelModalTicketChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
    marginTop: spacing.xs,
  },
  cancelModalTicketText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  cancelWarningBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    backgroundColor: colors.goldLight,
    borderWidth: 1,
    borderColor: colors.goldBorder,
    borderRadius: radius.md,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  cancelWarningText: {
    flex: 1,
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  cancelFieldLabel: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  quickReasonWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  quickReasonChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 6,
    ...WEB_POINTER,
  },
  quickReasonChipSelected: {
    backgroundColor: colors.dangerLight,
    borderColor: colors.danger,
  },
  quickReasonChipText: {
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    fontWeight: typography.weight.medium,
  },
  quickReasonChipTextSelected: {
    color: colors.danger,
    fontWeight: typography.weight.bold,
  },
  cancelInputHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cancelCharCount: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    marginBottom: spacing.xs,
  },
  cancelTextArea: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 84,
    fontSize: typography.size.sm,
    color: colors.text,
    lineHeight: 20,
    ...WEB_INPUT_FOCUS,
  },
  cancelTextAreaFocused: {
    borderColor: colors.primary,
    backgroundColor: colors.white,
  },
  cancelTextAreaError: {
    borderColor: colors.danger,
    backgroundColor: colors.dangerLight,
  },
  cancelErrorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: spacing.xs,
  },
  cancelErrorText: {
    fontSize: typography.size.xs,
    color: colors.danger,
    fontWeight: typography.weight.semibold,
  },
  cancelModalActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  cancelModalSecondaryBtn: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    ...WEB_POINTER,
  },
  cancelModalSecondaryText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.textSecondary,
  },
  cancelModalDangerBtn: {
    flex: 1.3,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.sm,
    ...WEB_POINTER,
  },
  cancelModalDangerBtnDisabled: {
    opacity: 0.7,
  },
  cancelModalDangerText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  statusNoticeInfo: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    borderRadius: radius.lg,
    marginBottom: spacing.md,
  },
  statusNoticeSuccess: {
    backgroundColor: colors.badgeSuccessBg,
    borderWidth: 1,
    borderColor: '#A3D9B5',
    borderLeftWidth: 4,
    borderLeftColor: colors.badgeSuccessText,
    borderRadius: radius.lg,
    marginBottom: spacing.md,
  },
  statusNoticeIconInfo: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusNoticeIconSuccess: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusNoticeTitleInfo: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primaryDark,
    marginBottom: 3,
  },
  statusNoticeTitleSuccess: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.badgeSuccessText,
    marginBottom: 3,
  },
  catatanHeaderBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    marginBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    paddingBottom: spacing.xs,
  },
  catatanHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flex: 1,
  },
  popupTriggerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
    ...WEB_POINTER,
  },
  popupTriggerChipText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  adminPopupCard: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '85%',
    backgroundColor: colors.white,
    borderRadius: radius.xxl,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.borderLight,
    overflow: 'hidden',
    ...shadows.lg,
    elevation: 24,
  },
  adminPopupTopStrip: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 5,
    backgroundColor: colors.primary,
  },
  adminPopupHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginTop: spacing.xs,
    marginBottom: spacing.md,
    paddingRight: spacing.xl,
  },
  adminPopupIconOuter: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  adminPopupTitleCol: {
    flex: 1,
  },
  adminPopupTag: {
    fontSize: 10,
    fontWeight: typography.weight.extrabold,
    color: colors.goldDark,
    letterSpacing: 0.6,
    marginBottom: 2,
  },
  adminPopupTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.extrabold,
    color: colors.primaryDark,
    marginBottom: 4,
  },
  adminPopupTicketRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
  adminPopupTicket: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  adminPopupScroll: {
    maxHeight: 280,
  },
  adminPopupAdvokatBox: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  adminPopupNoteBox: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderLeftWidth: 3.5,
    borderLeftColor: colors.primary,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  adminPopupBoxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  adminPopupBoxLabel: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.textSecondary,
  },
  adminPopupAdvokatName: {
    fontSize: typography.size.base,
    fontWeight: typography.weight.extrabold,
    color: colors.primaryDark,
  },
  adminPopupNoteBody: {
    fontSize: typography.size.sm,
    color: colors.text,
    lineHeight: 21,
  },
  adminPopupFooter: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  adminPopupWaBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.badgeSuccessText,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    ...WEB_POINTER,
  },
  adminPopupWaText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  adminPopupCloseBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    ...WEB_POINTER,
  },
  adminPopupCloseBtnText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  revisiChipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: spacing.xs,
  },
  revisiChipItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.goldBorder,
    borderRadius: radius.full,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  revisiChipText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.goldDark,
  },
  lengkapiNowBtn: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.goldDark,
    paddingVertical: 10,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    ...shadows.xs,
    ...WEB_POINTER,
  },
  lengkapiNowBtnText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  adminPopupReviseBtn: {
    flex: 1.3,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.goldDark,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    ...WEB_POINTER,
  },
  lengkapiModalCard: {
    width: '100%',
    maxWidth: 580,
    maxHeight: '90%',
    backgroundColor: colors.white,
    borderRadius: radius.xxl,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.borderLight,
    ...shadows.lg,
    elevation: 24,
  },
  lengkapiModalTopStrip: {
    height: 5,
    backgroundColor: colors.goldDark,
  },
  lengkapiModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  lengkapiModalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    flex: 1,
    marginRight: spacing.sm,
  },
  lengkapiModalIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.goldLight,
    borderWidth: 1,
    borderColor: colors.goldBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lengkapiModalTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.extrabold,
    color: colors.text,
  },
  lengkapiModalSubtitle: {
    fontSize: typography.size.xs,
    color: colors.muted,
    marginTop: 1,
  },
  lengkapiModalCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    ...WEB_POINTER,
  },
  lengkapiModalScroll: {
    maxHeight: 500,
  },
  lengkapiModalScrollContent: {
    padding: spacing.lg,
  },
  lengkapiNoteBox: {
    backgroundColor: colors.goldLight,
    borderWidth: 1,
    borderColor: colors.goldBorder,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  lengkapiNoteLabel: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.goldDark,
    marginBottom: 3,
  },
  lengkapiNoteText: {
    fontSize: typography.size.sm,
    color: colors.text,
    lineHeight: 20,
  },
  lengkapiToggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  lengkapiToggleHint: {
    flex: 1,
    fontSize: typography.size.xs,
    color: colors.muted,
    fontWeight: typography.weight.medium,
  },
  lengkapiToggleBtn: {
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.full,
    ...WEB_POINTER,
  },
  lengkapiToggleBtnText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  existingFilesHintBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    backgroundColor: colors.surfaceAlt,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  existingFilesHintText: {
    flex: 1,
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    lineHeight: 17,
  },
  lengkapiModalFooter: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    backgroundColor: colors.surface,
  },
  lengkapiSubmitBtn: {
    flex: 1.4,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    ...shadows.sm,
    ...WEB_POINTER,
  },
  lengkapiSubmitBtnText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  advokatPhonePill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginTop: 5,
  },
  advokatPhonePillText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: '#15803D',
  },
  advokatPhoneInlineText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: '#15803D',
    marginTop: 3,
  },
  btnAdvokatDisabled: {
    opacity: 0.55,
  },
});
