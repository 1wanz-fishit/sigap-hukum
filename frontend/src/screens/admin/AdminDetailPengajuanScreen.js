import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Linking,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Modal,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../context/AuthContext';
import {
  fetchDetailPengajuan,
  updatePengajuanAdmin,
  mintaDilengkapiAdmin,
  tolakPengajuanAdmin,
  verifikasiBerkasAdmin,
} from '../../api/pengajuan';
import { getDaftarAdvokat, updateAdvokat as updateAdvokatApi } from '../../api/advokat';
import { ALUR_TAHAPAN } from '../../data/pengajuanStore';
import { downloadAndOpenFile } from '../../utils/fileDownloader';
import { formatFileSize } from '../../utils/filePicker';
import { formatTanggal } from '../../utils/dateFormatter';
import { resolveImageUrl } from '../../utils/imageUrl';
import { getAuthToken } from '../../api/storage';
import Button from '../../components/Button';
import Input from '../../components/Input';
import Skeleton from '../../components/Skeleton';
import FeedbackModal from '../../components/FeedbackModal';
import { unduhBundelPdfPerkara } from '../../utils/pdfGenerator';
import ImagePreviewModal from '../../components/ImagePreviewModal';
import { LOGO_UINSSC } from '../../config';
import { colors, radius, spacing, typography, iconSizes } from '../../theme';

const formatLayananTitle = (jenis) => {
  if (!jenis) return '-';
  if (jenis === 'konsultasi') return 'Konsultasi Hukum';
  if (jenis === 'pengaduan') return 'Pengaduan Hukum';
  if (jenis === 'bantuan_hukum') return 'Bantuan Hukum';
  return jenis;
};

const STATUS_OPTIONS = [
  { key: 'diajukan', no: '01', title: 'Menunggu Verifikasi', desc: 'Pemeriksaan kelengkapan berkas fisik & digital' },
  { key: 'terverifikasi', no: '02', title: 'Berkas Terverifikasi', desc: 'Seluruh berkas lengkap dan dinyatakan sah' },
  { key: 'dianalisis', no: '03', title: 'Analisis Kasus', desc: 'Telaah yuridis dan perumusan fakta hukum perkara' },
  { key: 'penanganan', no: '04', title: 'Dalam Penanganan', desc: 'Pendampingan mediasi, litigasi, atau non-litigasi' },
  { key: 'selesai', no: '05', title: 'Selesai & Evaluasi', desc: 'Perkara tuntas dan laporan penanganan diarsipkan' },
  { key: 'ditolak', no: 'X', title: 'Permohonan Ditolak', desc: 'Perkara tidak memenuhi syarat kriteria PKBH' },
];

const getStatusBadgeConfig = (status) => {
  switch (status) {
    case 'diajukan':
      return { label: 'Menunggu Verifikasi', bg: '#FEF3C7', text: '#92400E', border: '#FDE68A', icon: 'time-outline' };
    case 'terverifikasi':
      return { label: 'Berkas Terverifikasi', bg: '#E0F2FE', text: '#0369A1', border: '#BAE6FD', icon: 'shield-checkmark-outline' };
    case 'dianalisis':
      return { label: 'Analisis Kasus', bg: '#EDE9FE', text: '#6D28D9', border: '#DDD6FE', icon: 'search-outline' };
    case 'penanganan':
      return { label: 'Dalam Penanganan', bg: '#FEF9C3', text: '#854D0E', border: '#FEF08A', icon: 'briefcase-outline' };
    case 'selesai':
      return { label: 'Selesai & Evaluasi', bg: '#DCFCE7', text: '#15803D', border: '#BBF7D0', icon: 'checkmark-circle-outline' };
    case 'perlu_dilengkapi':
      return { label: 'Perlu Dilengkapi', bg: '#FFF7ED', text: '#C2410C', border: '#FFEDD5', icon: 'alert-circle-outline' };
    case 'ditolak':
      return { label: 'Permohonan Ditolak', bg: '#FEE2E2', text: '#B91C1C', border: '#FECACA', icon: 'close-circle-outline' };
    default:
      return { label: status || 'Diajukan', bg: '#F1F5F9', text: '#475569', border: '#E2E8F0', icon: 'information-circle-outline' };
  }
};

const extractAdvokatPhone = (adv) => {
  if (!adv) return '';
  const tel = String(adv.telepon || adv.no_hp || '').trim();
  if (tel) return tel;
  const kontak = String(adv.kontak || '').trim();
  if (kontak && !kontak.includes('@')) return kontak;
  return '';
};

export default function AdminDetailPengajuanScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { id } = route.params || {};
  const isReadOnly = user?.role === 'super_admin';

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);

  // Form State Admin
  const [selectedStatus, setSelectedStatus] = useState('diajukan');
  const [catatanAdmin, setCatatanAdmin] = useState('');
  const [advokatList, setAdvokatList] = useState([]);
  const [advokatId, setAdvokatId] = useState(null);
  const [advokatPendamping, setAdvokatPendamping] = useState('');
  const [advokatTelepon, setAdvokatTelepon] = useState('');
  const [savingAdvokatTel, setSavingAdvokatTel] = useState(false);
  const [saving, setSaving] = useState(false);
  const [openingFileKey, setOpeningFileKey] = useState(null);

  // State Modal Minta Dilengkapi
  const [modalMintaVisible, setModalMintaVisible] = useState(false);
  const [catatanMinta, setCatatanMinta] = useState('');
  const [selectedKolomList, setSelectedKolomList] = useState([]);
  const [submittingMinta, setSubmittingMinta] = useState(false);

  // State Modal Tolak
  const [modalTolakVisible, setModalTolakVisible] = useState(false);
  const [alasanTolak, setAlasanTolak] = useState('');
  const [submittingTolak, setSubmittingTolak] = useState(false);

  // State FeedbackModal
  const [feedbackModal, setFeedbackModal] = useState({
    visible: false,
    title: '',
    message: '',
    type: 'info',
    confirmText: 'Mengerti',
    cancelText: 'Batal',
    onConfirm: null,
    isDestructive: false,
  });

  // State ImagePreviewModal
  const [previewImage, setPreviewImage] = useState({
    visible: false,
    url: null,
    fileName: '',
    rawUrl: null,
  });

  const showFeedback = (title, message, type = 'info') => {
    let resolvedType = type;
    const lowerTitle = (title || '').toLowerCase();
    if (type === 'info') {
      if (lowerTitle.includes('sukses') || lowerTitle.includes('berhasil')) {
        resolvedType = 'success';
      } else if (
        lowerTitle.includes('gagal') ||
        lowerTitle.includes('kesalahan') ||
        lowerTitle.includes('error')
      ) {
        resolvedType = 'error';
      } else if (
        lowerTitle.includes('perhatian') ||
        lowerTitle.includes('peringatan')
      ) {
        resolvedType = 'warning';
      }
    }

    setFeedbackModal({
      visible: true,
      title,
      message,
      type: resolvedType,
      confirmText: 'Mengerti',
      cancelText: 'Batal',
      onConfirm: null,
      isDestructive: false,
    });
  };

  const confirmAction = (title, message, onConfirm, isDestructive = false) => {
    setFeedbackModal({
      visible: true,
      title,
      message,
      type: 'confirm',
      confirmText: isDestructive ? 'Ya, Tolak' : 'Lanjutkan',
      cancelText: 'Batal',
      onConfirm: () => {
        setFeedbackModal((prev) => ({ ...prev, visible: false }));
        if (typeof onConfirm === 'function') {
          onConfirm();
        }
      },
      isDestructive,
    });
  };

  // Kolom pilihan untuk modal minta dilengkapi (dideduplikasi per kunci)
  const kolomPilihan = useMemo(() => {
    if (!detail?.jawaban || !Array.isArray(detail.jawaban)) return [];
    const seen = new Set();
    const list = [];
    detail.jawaban.forEach((j) => {
      if (j.kunci && j.label && !seen.has(j.kunci)) {
        seen.add(j.kunci);
        list.push({ kunci: j.kunci, label: j.label });
      }
    });
    return list;
  }, [detail?.jawaban]);

  const toggleKolomChip = (kunci) => {
    setSelectedKolomList((prev) =>
      prev.includes(kunci) ? prev.filter((k) => k !== kunci) : [...prev, kunci]
    );
  };

  const detailRef = useRef(detail);
  useEffect(() => {
    detailRef.current = detail;
  }, [detail]);

  // Ekstraksi data pemohon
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
    'Pemohon';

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
    '';

  const loadData = useCallback(async (forcedId) => {
    const targetId = forcedId || detailRef.current?.id || detailRef.current?.no_tiket || id;
    try {
      setLoading(true);
      const [detailRes, advokatRes] = await Promise.allSettled([
        fetchDetailPengajuan(targetId),
        getDaftarAdvokat(),
      ]);

      const advList =
        advokatRes.status === 'fulfilled' && Array.isArray(advokatRes.value)
          ? advokatRes.value
          : [];
      setAdvokatList(advList);

      if (detailRes.status === 'rejected') {
        throw detailRes.reason;
      }

      const data = detailRes.value;
      if (data) {
        setDetail(data);
        const normStatus =
          data.status === 'diverifikasi'
            ? 'terverifikasi'
            : data.status === 'ditangani'
              ? 'penanganan'
              : data.status || 'diajukan';
        setSelectedStatus(normStatus);
        setCatatanAdmin(data.catatan_admin || '');

        const resolvedId = data.advokat_id || data.advokat?.id || data.penugasan?.advokat_id || null;
        const resolvedName =
          data.advokat_pendamping || data.advokat?.nama || data.penugasan?.advokat?.nama || '';
        const matchedAdv = advList.find(
          (a) =>
            (resolvedId && Number(a.id) === Number(resolvedId)) ||
            (resolvedName && a.nama?.toLowerCase() === resolvedName.toLowerCase())
        );
        const resolvedTel =
          String(data.advokat_telepon || '').trim() ||
          extractAdvokatPhone(data.advokat) ||
          extractAdvokatPhone(data.penugasan?.advokat) ||
          extractAdvokatPhone(matchedAdv);

        setAdvokatId(resolvedId || matchedAdv?.id || null);
        setAdvokatPendamping(resolvedName);
        setAdvokatTelepon(resolvedTel);
      }
    } catch (e) {
      showFeedback('Kesalahan', 'Gagal memuat detail pengajuan perkara.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getDaftarAdvokat()
        .then((list) => {
          if (!active || !Array.isArray(list)) return;
          setAdvokatList(list);
          if (advokatId) {
            const matched = list.find((a) => Number(a.id) === Number(advokatId));
            if (matched) {
              const latestTel = extractAdvokatPhone(matched);
              if (latestTel && !advokatTelepon.trim()) {
                setAdvokatTelepon(latestTel);
              }
            }
          }
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [advokatId, advokatTelepon])
  );

  const selectedAdvokatObj = useMemo(() => {
    if (!advokatId) return null;
    return advokatList.find((a) => Number(a.id) === Number(advokatId)) || null;
  }, [advokatId, advokatList]);

  const handleSelectAdvokat = (adv) => {
    if (Number(advokatId) === Number(adv.id)) {
      setAdvokatId(null);
      setAdvokatPendamping('');
      setAdvokatTelepon('');
      return;
    }
    setAdvokatId(adv.id);
    setAdvokatPendamping(adv.nama || '');
    setAdvokatTelepon(extractAdvokatPhone(adv));
  };

  const handleSimpanTeleponAdvokat = async () => {
    if (!advokatId) return;
    const cleanTel = advokatTelepon.trim().replace(/[\s-]/g, '');
    if (!cleanTel || !/^(08|\+62)[0-9]{8,13}$/.test(cleanTel)) {
      showFeedback(
        'Format Nomor Tidak Valid',
        'Nomor telepon / WhatsApp harus diawali 08 atau +62 (10–15 digit).'
      );
      return;
    }
    try {
      setSavingAdvokatTel(true);
      const fd = new FormData();
      fd.append('telepon', cleanTel);
      fd.append('kontak', cleanTel);
      await updateAdvokatApi(advokatId, fd);
      setAdvokatTelepon(cleanTel);
      setAdvokatList((prev) =>
        prev.map((a) =>
          Number(a.id) === Number(advokatId) ? { ...a, telepon: cleanTel, kontak: cleanTel } : a
        )
      );
      showFeedback(
        'Tersimpan ke Profil Advokat',
        `Nomor WhatsApp ${selectedAdvokatObj?.nama || 'advokat'} berhasil disimpan ke sistem dan akan terisi otomatis.`
      );
    } catch (err) {
      showFeedback(
        'Gagal',
        err?.friendlyMessage || err?.message || 'Gagal menyimpan nomor WhatsApp ke profil advokat.'
      );
    } finally {
      setSavingAdvokatTel(false);
    }
  };

  // Handler Verifikasi Berkas
  const handleVerifikasiBerkas = () => {
    const targetId = detail?.id || detail?.no_tiket || id;
    confirmAction(
      'Verifikasi Berkas',
      'Konfirmasi bahwa seluruh berkas identitas dan dokumen perkara pemohon telah diperiksa dan dinyatakan sah?',
      async () => {
        try {
          setSaving(true);
          await verifikasiBerkasAdmin(targetId, {
            catatan:
              catatanAdmin ||
              'Berkas permohonan telah diperiksa dan dinyatakan lengkap oleh staf PKBH UINSSC.',
            id: detail?.id,
            no_tiket: detail?.no_tiket,
          });
          setSelectedStatus('terverifikasi');
          setDetail((prev) => (prev ? { ...prev, status: 'terverifikasi' } : prev));
          showFeedback('Sukses', 'Berkas permohonan telah berhasil diverifikasi.');
          await loadData(targetId);
        } catch (err) {
          showFeedback(
            'Gagal',
            err?.friendlyMessage || err?.message || 'Gagal memverifikasi berkas permohonan.'
          );
        } finally {
          setSaving(false);
        }
      }
    );
  };

  const handleKirimMintaDilengkapi = async () => {
    if (catatanMinta.trim().length < 5) {
      showFeedback('Perhatian', 'Catatan revisi wajib diisi minimal 5 karakter.');
      return;
    }
    const targetId = detail?.id || detail?.no_tiket || id;
    try {
      setSubmittingMinta(true);
      await mintaDilengkapiAdmin(targetId, {
        catatan: catatanMinta.trim(),
        kolom: selectedKolomList,
      });
      setModalMintaVisible(false);
      setCatatanMinta('');
      setSelectedKolomList([]);
      showFeedback('Sukses', 'Permintaan melengkapi berkas telah dikirimkan ke pelapor.');
      await loadData(targetId);
    } catch (err) {
      const msg =
        err?.friendlyMessage ||
        err?.response?.data?.message ||
        err?.message ||
        'Gagal mengirim permintaan perbaikan.';
      showFeedback('Gagal', msg);
    } finally {
      setSubmittingMinta(false);
    }
  };

  const handleKirimTolak = () => {
    if (alasanTolak.trim().length < 5) {
      showFeedback('Perhatian', 'Alasan penolakan wajib diisi minimal 5 karakter.');
      return;
    }
    const targetId = detail?.id || detail?.no_tiket || id;
    confirmAction(
      'Konfirmasi Penolakan',
      'Apakah Anda yakin ingin menolak permohonan perkara ini? Penolakan bersifat permanen.',
      async () => {
        try {
          setSubmittingTolak(true);
          await tolakPengajuanAdmin(targetId, { alasan: alasanTolak.trim() });
          setModalTolakVisible(false);
          setAlasanTolak('');
          showFeedback('Permohonan Ditolak', 'Permohonan bantuan hukum telah resmi ditolak.');
          await loadData(targetId);
        } catch (err) {
          showFeedback('Gagal', err.friendlyMessage || err.message || 'Gagal menolak permohonan.');
        } finally {
          setSubmittingTolak(false);
        }
      },
      true
    );
  };

  const isImageFile = (fileName = '', url = '') => {
    const combined = `${fileName} ${url}`.toLowerCase();
    return /\.(png|jpe?g|webp|gif|bmp)(\?.*)?$/i.test(combined) || combined.includes('image');
  };

  const handleBukaBerkas = async (berkasUrl, namaBerkas, key) => {
    if (!berkasUrl) {
      showFeedback('Info', 'Tautan berkas tidak tersedia.');
      return;
    }
    try {
      setOpeningFileKey(key);
      const token = await getAuthToken();

      let resolved = resolveImageUrl(berkasUrl) || berkasUrl;
      if (token && resolved && !resolved.includes('token=')) {
        const separator = resolved.includes('?') ? '&' : '?';
        resolved = `${resolved}${separator}token=${encodeURIComponent(token)}`;
      }

      if (isImageFile(namaBerkas, berkasUrl)) {
        setPreviewImage({
          visible: true,
          url: resolved,
          fileName: namaBerkas || 'Foto Dokumen',
          rawUrl: berkasUrl,
        });
      } else {
        if (Platform.OS === 'web' && typeof window !== 'undefined') {
          window.open(resolved, '_blank');
        } else {
          await downloadAndOpenFile(resolved, namaBerkas);
        }
      }
    } catch (err) {
      showFeedback('Gagal Membuka Berkas', err.message || 'Tidak dapat memuat berkas dokumen.');
    } finally {
      setOpeningFileKey(null);
    }
  };

  const handleHubungiWhatsApp = () => {
    if (!noHpPemohon) {
      showFeedback('Info', 'Nomor telepon pemohon tidak tersedia.');
      return;
    }
    const cleanPhone = String(noHpPemohon).replace(/[^0-9]/g, '');
    const formattedPhone = cleanPhone.startsWith('0') ? `62${cleanPhone.slice(1)}` : cleanPhone;
    const msg = `Halo Bapak/Ibu ${namaPemohon}, kami dari Tim PKBH UIN Siber Syekh Nurjati Cirebon terkait permohonan perkara #${detail?.no_tiket || ''}.`;
    const url = `https://wa.me/${formattedPhone}?text=${encodeURIComponent(msg)}`;
    Linking.openURL(url).catch(() => {
      showFeedback('Gagal', 'Tidak dapat membuka aplikasi WhatsApp.');
    });
  };

  const handleTelepon = () => {
    if (!noHpPemohon) {
      showFeedback('Info', 'Nomor telepon pemohon tidak tersedia.');
      return;
    }
    Linking.openURL(`tel:${noHpPemohon}`).catch(() => { });
  };

  const handleSimpanStatus = async () => {
    const targetId = detail?.id || detail?.no_tiket || id;
    const cleanTel = advokatTelepon.trim().replace(/[\s-]/g, '');
    if (cleanTel && !/^(08|\+62)[0-9]{8,13}$/.test(cleanTel)) {
      showFeedback(
        'Format Nomor Tidak Valid',
        'Nomor telepon / WhatsApp advokat harus diawali 08 atau +62 (10–15 digit).'
      );
      return;
    }

    try {
      setSaving(true);
      await updatePengajuanAdmin(targetId, {
        status: selectedStatus,
        catatan_admin: catatanAdmin || null,
        advokat_id: advokatId || null,
        advokat_pendamping: advokatPendamping.trim() || null,
        advokat_telepon: cleanTel || null,
        id: detail?.id,
        no_tiket: detail?.no_tiket,
      });
      setDetail((prev) =>
        prev
          ? {
            ...prev,
            status: selectedStatus,
            catatan_admin: catatanAdmin,
            advokat_id: advokatId || null,
            advokat_pendamping: advokatPendamping.trim(),
            advokat_telepon: cleanTel || null,
          }
          : prev
      );
      showFeedback('Berhasil', 'Status tahapan dan catatan penanganan perkara berhasil disimpan.');
      await loadData(targetId);
    } catch (err) {
      showFeedback(
        'Gagal',
        err?.friendlyMessage || err?.message || 'Gagal menyimpan pembaruan status perkara.'
      );
    } finally {
      setSaving(false);
    }
  };

  const statusBadge = getStatusBadgeConfig(detail?.status);

  // Pisahkan jawaban form non-berkas dan berkas lampiran
  const { jawabanTeks, jawabanBerkas } = useMemo(() => {
    if (!detail?.jawaban || !Array.isArray(detail.jawaban)) {
      return { jawabanTeks: [], jawabanBerkas: [] };
    }
    const teks = [];
    const berkas = [];
    detail.jawaban.forEach((item, idx) => {
      if (item.tipe === 'berkas' || item.berkas_url) {
        berkas.push({ ...item, _idx: idx });
      } else {
        teks.push({ ...item, _idx: idx });
      }
    });
    return { jawabanTeks: teks, jawabanBerkas: berkas };
  }, [detail?.jawaban]);

  return (
    <KeyboardAvoidingView
      style={styles.keyboardAvoid}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {/* ========================================================== */}
        {/* TOP BAR / APPBAR                                           */}
        {/* ========================================================== */}
        <View style={styles.headerBar}>
          <View style={styles.headerInner}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => navigation.goBack()}
              activeOpacity={0.7}
              accessibilityLabel="Kembali ke Daftar Perkara"
            >
              <Ionicons name="arrow-back" size={20} color={colors.primaryDark} />
            </TouchableOpacity>

            <View style={styles.headerTitleContainer}>
              <View style={styles.headerTitleRow}>
                <Image
                  source={LOGO_UINSSC}
                  style={styles.headerUinLogo}
                  resizeMode="contain"
                />
                <View style={styles.headerTextCol}>
                  <Text style={styles.headerBreadcrumb}>PKBH UIN SIBER SYEKH NURJATI</Text>
                  <Text style={styles.headerTitle} numberOfLines={1}>
                    Detail #{detail?.no_tiket || id || ''}
                  </Text>
                </View>
              </View>
            </View>

            <TouchableOpacity
              style={styles.pdfHeaderBtn}
              onPress={() => unduhBundelPdfPerkara(detail)}
              activeOpacity={0.7}
              disabled={loading || !detail}
              accessibilityLabel="Unduh Berkas Kasus Lengkap PDF"
            >
              <Ionicons name="document-text-outline" size={20} color={colors.danger} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.refreshHeaderBtn}
              onPress={() => loadData()}
              activeOpacity={0.7}
              disabled={loading}
              accessibilityLabel="Segarkan Data"
            >
              {loading ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <Ionicons name="refresh-outline" size={20} color={colors.primaryDark} />
              )}
            </TouchableOpacity>
          </View>
        </View>

        {loading ? (
          <ScrollView contentContainerStyle={styles.scrollContent}>
            <View style={styles.contentMaxWidthWrapper}>
              <Skeleton width="100%" height={160} style={{ borderRadius: 16 }} />
              <Skeleton width="100%" height={260} style={{ borderRadius: 16 }} />
              <Skeleton width="100%" height={200} style={{ borderRadius: 16 }} />
            </View>
          </ScrollView>
        ) : !detail ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconBox}>
              <Ionicons name="document-text-outline" size={48} color={colors.muted} />
            </View>
            <Text style={styles.emptyTitle}>Data Tidak Ditemukan</Text>
            <Text style={styles.emptyText}>
              Perkara bantuan hukum ini tidak tersedia atau telah dihapus dari sistem.
            </Text>
            <Button
              title="Kembali ke Daftar Perkara"
              variant="primary"
              size="md"
              onPress={() => navigation.goBack()}
              style={{ marginTop: spacing.base }}
            />
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.contentMaxWidthWrapper}>
              {/* ==================================================== */}
              {/* KARTU 1: HEADER & IDENTITAS PEMOHON                  */}
              {/* ==================================================== */}
              <View style={styles.modernCard}>
                {/* Banner Kampus Resmi UINSSC */}
                <View style={styles.institutionBanner}>
                  <Image
                    source={LOGO_UINSSC}
                    style={styles.institutionLogo}
                    resizeMode="contain"
                  />
                  <View style={styles.institutionTextCol}>
                    <Text style={styles.institutionName}>UIN SIBER SYEKH NURJATI CIREBON</Text>
                    <Text style={styles.institutionSub}>
                      Pusat Konsultasi & Bantuan Hukum (PKBH) • Fakultas Syariah
                    </Text>
                  </View>
                </View>

                <View style={styles.pemohonHeaderTop}>
                  <View style={styles.ticketSection}>
                    <View style={styles.ticketBadgeContainer}>
                      <Ionicons name="receipt-outline" size={16} color={colors.primary} />
                      <Text style={styles.ticketNumber}>
                        {detail.no_tiket || `ID #${detail.id}`}
                      </Text>
                    </View>
                    {(detail.sumber === 'offline' || detail.is_offline) && (
                      <View style={styles.offlinePill}>
                        <Ionicons name="business" size={12} color="#0369A1" />
                        <Text style={styles.offlinePillText}>Layanan Meja PKBH (Offline)</Text>
                      </View>
                    )}
                  </View>

                  <View
                    style={[
                      styles.statusPill,
                      { backgroundColor: statusBadge.bg, borderColor: statusBadge.border },
                    ]}
                  >
                    <Ionicons name={statusBadge.icon} size={14} color={statusBadge.text} />
                    <Text style={[styles.statusPillText, { color: statusBadge.text }]}>
                      {statusBadge.label}
                    </Text>
                  </View>
                </View>

                {/* Profil Utama Pemohon */}
                <View style={styles.profilMainRow}>
                  <View style={styles.avatarCircle}>
                    <Text style={styles.avatarText}>
                      {namaPemohon.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.namaPemohonTitle}>{namaPemohon}</Text>
                    <View style={styles.metaBadgeList}>
                      <View style={styles.metaItem}>
                        <Ionicons name="person-outline" size={13} color={colors.muted} />
                        <Text style={styles.metaText}>
                          {detail.pekerjaan || 'Masyarakat Umum'}
                        </Text>
                      </View>
                      {detail.jenis_kelamin ? (
                        <View style={styles.metaItem}>
                          <Ionicons name="transgender-outline" size={13} color={colors.muted} />
                          <Text style={styles.metaText}>
                            {detail.jenis_kelamin}
                            {detail.umur ? `, ${detail.umur} Thn` : ''}
                          </Text>
                        </View>
                      ) : null}
                      {detail.created_at ? (
                        <View style={styles.metaItem}>
                          <Ionicons name="calendar-outline" size={13} color={colors.muted} />
                          <Text style={styles.metaText}>
                            Diajukan: {formatTanggal(detail.created_at)}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  </View>
                </View>

                {/* Detail Identitas Tambahan */}
                <View style={styles.identitasGrid}>
                  {detail.nim_nip ? (
                    <View style={styles.identitasItem}>
                      <Text style={styles.identitasLabel}>NIM / NIP Civitas</Text>
                      <Text style={styles.identitasValuePrimary}>{detail.nim_nip}</Text>
                    </View>
                  ) : null}
                  <View style={styles.identitasItem}>
                    <Text style={styles.identitasLabel}>Alamat Domisili</Text>
                    <Text style={styles.identitasValue}>
                      {detail.alamat || 'Alamat domisili tidak dicantumkan.'}
                    </Text>
                  </View>
                  <View style={styles.identitasItem}>
                    <Text style={styles.identitasLabel}>Alamat Email</Text>
                    <Text style={styles.identitasValue}>{emailPemohon}</Text>
                  </View>
                  {Boolean(noHpPemohon) && (
                    <View style={styles.identitasItem}>
                      <Text style={styles.identitasLabel}>No. WhatsApp / HP</Text>
                      <Text style={styles.identitasValue}>{noHpPemohon}</Text>
                    </View>
                  )}
                </View>

                {/* Baris Tombol Aksi Cepat Hubungi */}
                <View style={styles.quickContactSection}>
                  <Text style={styles.quickContactLabel}>Komunikasi Cepat dengan Pemohon:</Text>
                  <View style={styles.quickContactRow}>
                    <TouchableOpacity
                      style={styles.waQuickBtn}
                      onPress={handleHubungiWhatsApp}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="logo-whatsapp" size={18} color="#FFFFFF" />
                      <Text style={styles.waQuickBtnText}>Chat WhatsApp</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.phoneQuickBtn}
                      onPress={handleTelepon}
                      activeOpacity={0.85}
                    >
                      <Ionicons name="call" size={16} color={colors.primary} />
                      <Text style={styles.phoneQuickBtnText}>Panggilan Telepon</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </View>

              {/* ==================================================== */}
              {/* KARTU 2: RINCIAN POKOK PERKARA & DATA FORMULIR       */}
              {/* ==================================================== */}
              <View style={styles.modernCard}>
                <View style={styles.cardHeaderAccent}>
                  <View style={styles.accentBar} />
                  <Text style={styles.cardHeaderTitle}>Rincian Pokok Perkara</Text>
                </View>

                <View style={styles.servicePillRow}>
                  <View style={styles.servicePillItem}>
                    <Text style={styles.servicePillLabel}>Jenis Layanan</Text>
                    <Text style={styles.servicePillValue}>
                      {formatLayananTitle(detail.jenis_layanan)}
                    </Text>
                  </View>
                  <View style={styles.servicePillItem}>
                    <Text style={styles.servicePillLabel}>Kategori Kasus</Text>
                    <Text style={styles.servicePillValue}>
                      {detail.kategori ||
                        detail.jawaban?.find((j) => j.kunci === 'kategori')?.nilai ||
                        'Hukum Umum'}
                    </Text>
                  </View>
                </View>

                {/* Form Data Teks */}
                {jawabanTeks.length > 0 ? (
                  <View style={styles.jawabanTable}>
                    {jawabanTeks.map((item) => (
                      <View key={item.id || item._idx} style={styles.jawabanTableRow}>
                        <Text style={styles.jawabanTableLabel}>
                          {item.label || item.kunci}
                        </Text>
                        <Text style={styles.jawabanTableValue}>
                          {item.nilai || '-'}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <>
                    <View style={styles.kronologiBox}>
                      <View style={styles.kronologiHeader}>
                        <Ionicons name="document-text" size={16} color={colors.primary} />
                        <Text style={styles.kronologiHeaderTitle}>Kronologi Kejadian Perkara:</Text>
                      </View>
                      <Text style={styles.kronologiContentText}>
                        {detail.kronologi || 'Kronologi perkara belum diisi.'}
                      </Text>
                    </View>

                    {detail.saran_diminta ? (
                      <View style={styles.saranDimintaBox}>
                        <View style={styles.saranDimintaHeader}>
                          <Ionicons name="bulb" size={16} color={colors.goldDark} />
                          <Text style={styles.saranDimintaTitle}>Petunjuk / Saran yang Diminta:</Text>
                        </View>
                        <Text style={styles.saranDimintaContent}>
                          {detail.saran_diminta}
                        </Text>
                      </View>
                    ) : null}
                  </>
                )}

                {/* ==================================================== */}
                {/* SEKSI BERKAS & DOKUMEN BUKTI LAMPIRAN                */}
                {/* ==================================================== */}
                <View style={styles.attachmentSection}>
                  <View style={styles.attachmentSectionHeader}>
                    <Ionicons name="folder-open" size={18} color={colors.primaryDark} />
                    <Text style={styles.attachmentSectionTitle}>
                      Berkas & Dokumen Lampiran Perkara
                    </Text>
                  </View>

                  {jawabanBerkas.length > 0 ? (
                    <View style={styles.attachmentList}>
                      {jawabanBerkas.map((item) => {
                        const isPdf = (item.nama_berkas || item.berkas_url || '')
                          .toLowerCase()
                          .endsWith('.pdf');
                        const isOpening = openingFileKey === (item.id || item.kunci || item._idx);

                        return (
                          <View key={item.id || item._idx} style={styles.attachmentCard}>
                            <View style={styles.attachmentCardLeft}>
                              <View
                                style={[
                                  styles.attachmentIconBox,
                                  isPdf ? styles.iconPdf : styles.iconImage,
                                ]}
                              >
                                <Ionicons
                                  name={isPdf ? 'document-text' : 'image'}
                                  size={22}
                                  color={isPdf ? '#DC2626' : '#0284C7'}
                                />
                              </View>
                              <View style={styles.attachmentMetaCol}>
                                <Text style={styles.attachmentLabelText}>
                                  {item.label || 'Dokumen Lampiran'}
                                </Text>
                                <Text style={styles.attachmentFileName} numberOfLines={1}>
                                  {item.nama_berkas || 'Berkas Dokumen'}
                                </Text>
                                {item.ukuran ? (
                                  <Text style={styles.attachmentSizeText}>
                                    {formatFileSize(item.ukuran)}
                                  </Text>
                                ) : null}
                              </View>
                            </View>

                            {item.berkas_url ? (
                              <TouchableOpacity
                                style={styles.lihatBerkasButton}
                                onPress={() =>
                                  handleBukaBerkas(
                                    item.berkas_url,
                                    item.nama_berkas,
                                    item.id || item.kunci || item._idx
                                  )
                                }
                                disabled={isOpening}
                                activeOpacity={0.8}
                              >
                                {isOpening ? (
                                  <ActivityIndicator size="small" color={colors.primary} />
                                ) : (
                                  <>
                                    <Ionicons name="eye-outline" size={16} color={colors.primary} />
                                    <Text style={styles.lihatBerkasButtonText}>Lihat Berkas</Text>
                                  </>
                                )}
                              </TouchableOpacity>
                            ) : (
                              <View style={styles.emptyFileBadge}>
                                <Text style={styles.emptyFileBadgeText}>Belum Ada</Text>
                              </View>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  ) : (
                    /* Fallback berkas legacy */
                    <View style={styles.attachmentList}>
                      <View style={styles.attachmentCard}>
                        <View style={styles.attachmentCardLeft}>
                          <View style={[styles.attachmentIconBox, styles.iconImage]}>
                            <Ionicons name="card" size={22} color="#0284C7" />
                          </View>
                          <View style={styles.attachmentMetaCol}>
                            <Text style={styles.attachmentLabelText}>KTP Pemohon</Text>
                            <Text style={styles.attachmentFileName}>
                              {detail.file_ktp ? 'Foto KTP Terlampir' : 'KTP Belum Diunggah'}
                            </Text>
                          </View>
                        </View>
                        {detail.file_ktp ? (
                          <TouchableOpacity
                            style={styles.lihatBerkasButton}
                            onPress={() => handleBukaBerkas(detail.file_ktp, 'KTP.jpg', 'ktp')}
                            activeOpacity={0.8}
                          >
                            <Ionicons name="eye-outline" size={16} color={colors.primary} />
                            <Text style={styles.lihatBerkasButtonText}>Lihat</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>

                      <View style={styles.attachmentCard}>
                        <View style={styles.attachmentCardLeft}>
                          <View style={[styles.attachmentIconBox, styles.iconPdf]}>
                            <Ionicons name="document-attach" size={22} color="#D97706" />
                          </View>
                          <View style={styles.attachmentMetaCol}>
                            <Text style={styles.attachmentLabelText}>SKTM (Jika Ada)</Text>
                            <Text style={styles.attachmentFileName}>
                              {detail.file_sktm ? 'SKTM Terlampir' : 'SKTM Tidak Dilampirkan'}
                            </Text>
                          </View>
                        </View>
                        {detail.file_sktm ? (
                          <TouchableOpacity
                            style={styles.lihatBerkasButton}
                            onPress={() => handleBukaBerkas(detail.file_sktm, 'SKTM.pdf', 'sktm')}
                            activeOpacity={0.8}
                          >
                            <Ionicons name="eye-outline" size={16} color={colors.primary} />
                            <Text style={styles.lihatBerkasButtonText}>Lihat</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>

                      <View style={styles.attachmentCard}>
                        <View style={styles.attachmentCardLeft}>
                          <View style={[styles.attachmentIconBox, styles.iconImage]}>
                            <Ionicons name="folder" size={22} color="#475569" />
                          </View>
                          <View style={styles.attachmentMetaCol}>
                            <Text style={styles.attachmentLabelText}>Dokumen Bukti Tambahan</Text>
                            <Text style={styles.attachmentFileName}>
                              {detail.file_dokumen || 'Tidak Ada Dokumen Tambahan'}
                            </Text>
                          </View>
                        </View>
                        {detail.file_dokumen ? (
                          <TouchableOpacity
                            style={styles.lihatBerkasButton}
                            onPress={() =>
                              handleBukaBerkas(detail.file_dokumen, 'Dokumen_Bukti', 'dokumen')
                            }
                            activeOpacity={0.8}
                          >
                            <Ionicons name="eye-outline" size={16} color={colors.primary} />
                            <Text style={styles.lihatBerkasButtonText}>Lihat</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    </View>
                  )}
                </View>
              </View>

              {/* ==================================================== */}
              {/* KARTU 3: BLOK AKSI VERIFIKASI & TAHAPAN PERKARA      */}
              {/* ==================================================== */}

              {/* TAHAP 1: MENUNGGU VERIFIKASI AWAL */}
              {detail.status === 'diajukan' && (
                <View style={[styles.modernCard, styles.cardCtaVerifikasi]}>
                  <View style={styles.ctaHeaderRow}>
                    <View style={styles.ctaTitleGroup}>
                      <View style={styles.ctaIconBadge}>
                        <Ionicons name="shield-checkmark" size={22} color={colors.primary} />
                      </View>
                      <View>
                        <Text style={styles.ctaCardTitle}>
                          {isReadOnly ? 'Status Permohonan' : 'Verifikasi Permohonan Perkara'}
                        </Text>
                        <Text style={styles.ctaCardSubtitle}>
                          Pemeriksaan keabsahan identitas dan kelengkapan berkas fisik/digital
                        </Text>
                      </View>
                    </View>
                  </View>

                  {isReadOnly ? (
                    <View style={styles.readOnlyBox}>
                      <Ionicons name="lock-closed-outline" size={18} color={colors.muted} />
                      <Text style={styles.readOnlyText}>
                        Mode Hanya-Baca: Permohonan sedang menunggu verifikasi oleh Staf/Admin PKBH.
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.verifikasiButtonGroup}>
                      {/* Tombol Utama Verifikasi */}
                      <TouchableOpacity
                        style={styles.btnVerifikasiSolid}
                        onPress={handleVerifikasiBerkas}
                        disabled={saving}
                        activeOpacity={0.85}
                      >
                        {saving ? (
                          <ActivityIndicator size="small" color="#FFFFFF" />
                        ) : (
                          <>
                            <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
                            <Text style={styles.btnVerifikasiSolidText}>
                              Verifikasi Berkas & Lanjutkan
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>

                      {/* Tombol Sekunder Minta Dilengkapi & Tolak */}
                      <View style={styles.secondaryActionRow}>
                        <TouchableOpacity
                          style={styles.btnMintaDilengkapiSoft}
                          onPress={() => setModalMintaVisible(true)}
                          activeOpacity={0.85}
                        >
                          <Ionicons name="create-outline" size={17} color="#92400E" />
                          <Text style={styles.btnMintaDilengkapiSoftText}>Minta Dilengkapi</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={styles.btnTolakSoft}
                          onPress={() => setModalTolakVisible(true)}
                          activeOpacity={0.85}
                        >
                          <Ionicons name="close-circle-outline" size={17} color="#B91C1C" />
                          <Text style={styles.btnTolakSoftText}>Tolak Permohonan</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  )}
                </View>
              )}

              {/* TAHAP 2: PERLU DILENGKAPI */}
              {detail.status === 'perlu_dilengkapi' && (
                <View style={[styles.modernCard, styles.cardPerluDilengkapi]}>
                  <View style={styles.statusBannerHeader}>
                    <View style={styles.statusBannerIconAmber}>
                      <Ionicons name="alert-circle" size={24} color="#D97706" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.statusBannerTitleAmber}>
                        Menunggu Pelapor Melengkapi Berkas
                      </Text>
                      <Text style={styles.statusBannerSubtitle}>
                        Permintaan revisi telah dikirimkan ke aplikasi pelapor
                      </Text>
                    </View>
                  </View>

                  <View style={styles.catatanRevisiContentBox}>
                    <Text style={styles.catatanRevisiHeader}>Catatan Permintaan Perbaikan:</Text>
                    <Text style={styles.catatanRevisiBody}>
                      {detail.catatan_revisi || 'Harap melengkapi dokumen persyaratan yang diminta.'}
                    </Text>
                  </View>

                  {Boolean(
                    detail.kolom_revisi &&
                    (Array.isArray(detail.kolom_revisi)
                      ? detail.kolom_revisi.length > 0
                      : String(detail.kolom_revisi).trim().length > 0)
                  ) && (
                      <View style={styles.kolomRevisiSection}>
                        <Text style={styles.kolomRevisiSectionTitle}>
                          Kolom formulir yang wajib diperbaiki pelapor:
                        </Text>
                        <View style={styles.chipWrapper}>
                          {(Array.isArray(detail.kolom_revisi)
                            ? detail.kolom_revisi
                            : String(detail.kolom_revisi).split(',')
                          ).map((kunci) => {
                            const cleanKunci = String(kunci).trim();
                            if (!cleanKunci) return null;
                            const labelItem =
                              kolomPilihan.find((k) => k.kunci === cleanKunci)?.label || cleanKunci;
                            return (
                              <View key={cleanKunci} style={styles.revisiChipItem}>
                                <Ionicons name="pencil" size={12} color="#B45309" />
                                <Text style={styles.revisiChipText}>{labelItem}</Text>
                              </View>
                            );
                          })}
                        </View>
                      </View>
                    )}

                  {!isReadOnly && (
                    <View style={styles.actionRowEnd}>
                      <TouchableOpacity
                        style={styles.btnTolakSoft}
                        onPress={() => setModalTolakVisible(true)}
                        activeOpacity={0.85}
                      >
                        <Ionicons name="close-circle-outline" size={16} color="#B91C1C" />
                        <Text style={styles.btnTolakSoftText}>Tolak Permohonan</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )}

              {/* TAHAP 3: PERMOHONAN DITOLAK */}
              {detail.status === 'ditolak' && (
                <View style={[styles.modernCard, styles.cardDitolak]}>
                  <View style={styles.statusBannerHeader}>
                    <View style={styles.statusBannerIconRed}>
                      <Ionicons name="close-circle" size={24} color="#DC2626" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.statusBannerTitleRed}>Permohonan Ditolak</Text>
                      <Text style={styles.statusBannerSubtitle}>
                        Permohonan ini telah ditutup dan tidak dapat diproses lebih lanjut
                      </Text>
                    </View>
                  </View>

                  <View style={styles.alasanTolakContentBox}>
                    <Text style={styles.alasanTolakHeader}>Alasan Penolakan Resmi:</Text>
                    <Text style={styles.alasanTolakBody}>
                      {detail.alasan_tolak ||
                        'Permohonan bantuan hukum tidak memenuhi kriteria dan persyaratan PKBH.'}
                    </Text>
                  </View>
                </View>
              )}

              {/* TAHAP 4: STATUS AKTIF (TERVERIFIKASI, DIANALISIS, PENANGANAN, SELESAI) */}
              {detail.status !== 'diajukan' &&
                detail.status !== 'perlu_dilengkapi' &&
                detail.status !== 'ditolak' && (
                  <View style={styles.modernCard}>
                    <View style={styles.cardHeaderAccent}>
                      <View style={styles.accentBar} />
                      <Text style={styles.cardHeaderTitle}>
                        {isReadOnly ? 'Status & Perkembangan Perkara' : 'Kelola Tahapan Status & Disposisi'}
                      </Text>
                    </View>

                    {isReadOnly ? (
                      <View style={styles.readOnlyContainer}>
                        <View style={styles.readOnlyItem}>
                          <Text style={styles.readOnlyLabel}>Status Alur Perkara Saat Ini:</Text>
                          <View
                            style={[
                              styles.statusPill,
                              { backgroundColor: statusBadge.bg, borderColor: statusBadge.border },
                            ]}
                          >
                            <Ionicons name={statusBadge.icon} size={14} color={statusBadge.text} />
                            <Text style={[styles.statusPillText, { color: statusBadge.text }]}>
                              {statusBadge.label}
                            </Text>
                          </View>
                        </View>

                        <View style={styles.readOnlyItem}>
                          <Text style={styles.readOnlyLabel}>Advokat / Konselor Pendamping:</Text>
                          <Text style={styles.readOnlyValueBold}>
                            {advokatPendamping || 'Belum ditugaskan'}
                          </Text>
                          {advokatTelepon ? (
                            <Text style={styles.readOnlyAdvokatPhone}>
                              No. WA / Telepon: {advokatTelepon}
                            </Text>
                          ) : null}
                        </View>

                        <View style={styles.readOnlyCatatanSection}>
                          <Text style={styles.readOnlyLabel}>Catatan Tindak Lanjut:</Text>
                          <View style={styles.readOnlyCatatanBox}>
                            <Text style={styles.readOnlyCatatanText}>
                              {catatanAdmin || 'Belum ada catatan tindak lanjut dari admin.'}
                            </Text>
                          </View>
                        </View>
                      </View>
                    ) : (
                      <>
                        <Text style={styles.fieldSectionSubtitle}>
                          Pilih tahapan alur perkara untuk memperbarui progress yang dapat dipantau oleh pelapor:
                        </Text>

                        {/* Kartu Seleksi Bertingkat (Selectable Cards) */}
                        <View style={styles.statusCardGrid}>
                          {STATUS_OPTIONS.map((opt) => {
                            const isSelected = selectedStatus === opt.key;
                            return (
                              <TouchableOpacity
                                key={opt.key}
                                style={[
                                  styles.statusSelectableCard,
                                  isSelected && styles.statusSelectableCardActive,
                                ]}
                                onPress={() => setSelectedStatus(opt.key)}
                                activeOpacity={0.8}
                              >
                                <View style={styles.statusCardTop}>
                                  <View
                                    style={[
                                      styles.statusNoBadge,
                                      isSelected && styles.statusNoBadgeActive,
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.statusNoText,
                                        isSelected && styles.statusNoTextActive,
                                      ]}
                                    >
                                      {opt.no}
                                    </Text>
                                  </View>
                                  <View style={styles.statusRadioCircle}>
                                    {isSelected ? (
                                      <View style={styles.statusRadioCircleInner} />
                                    ) : null}
                                  </View>
                                </View>

                                <Text
                                  style={[
                                    styles.statusCardTitle,
                                    isSelected && styles.statusCardTitleActive,
                                  ]}
                                >
                                  {opt.title}
                                </Text>
                                <Text style={styles.statusCardDesc}>{opt.desc}</Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>

                        <View style={{ marginTop: spacing.base, gap: spacing.md }}>
                          {/* Pemilih Advokat dari Sistem (Auto-fill Nama & No. WA) */}
                          <View style={styles.advokatPickerBox}>
                            <View style={styles.advokatPickerHeader}>
                              <View style={{ flex: 1 }}>
                                <Text style={styles.advokatPickerTitle}>
                                  Pilih Advokat Pendamping PKBH
                                </Text>
                                <Text style={styles.advokatPickerSub}>
                                  Pilih dari daftar agar nama dan nomor WhatsApp terisi otomatis.
                                </Text>
                              </View>
                              <TouchableOpacity
                                style={styles.manageAdvokatBtn}
                                onPress={() => navigation.navigate('Advokat')}
                                activeOpacity={0.75}
                              >
                                <Ionicons name="settings-outline" size={14} color={colors.primary} />
                                <Text style={styles.manageAdvokatBtnText}>Kelola Advokat</Text>
                              </TouchableOpacity>
                            </View>

                            {advokatList.length > 0 ? (
                              <View style={styles.advokatPickerGrid}>
                                {advokatList.map((adv) => {
                                  const isPicked = Number(advokatId) === Number(adv.id);
                                  const tel = extractAdvokatPhone(adv);
                                  return (
                                    <TouchableOpacity
                                      key={adv.id}
                                      style={[
                                        styles.advokatChipCard,
                                        isPicked && styles.advokatChipCardActive,
                                      ]}
                                      onPress={() => handleSelectAdvokat(adv)}
                                      activeOpacity={0.8}
                                    >
                                      <View style={styles.advokatChipTop}>
                                        <Text
                                          style={[
                                            styles.advokatChipName,
                                            isPicked && styles.advokatChipNameActive,
                                          ]}
                                          numberOfLines={1}
                                        >
                                          {adv.nama}
                                        </Text>
                                        {isPicked ? (
                                          <Ionicons
                                            name="checkmark-circle"
                                            size={16}
                                            color={colors.primary}
                                          />
                                        ) : null}
                                      </View>
                                      <Text style={styles.advokatChipSpec} numberOfLines={1}>
                                        {adv.spesialisasi || 'Advokat PKBH'}
                                      </Text>
                                      <View
                                        style={[
                                          styles.advokatChipPhoneBadge,
                                          !tel && styles.advokatChipPhoneEmpty,
                                        ]}
                                      >
                                        <Ionicons
                                          name={tel ? 'logo-whatsapp' : 'alert-circle-outline'}
                                          size={12}
                                          color={tel ? '#15803D' : '#B45309'}
                                        />
                                        <Text
                                          style={[
                                            styles.advokatChipPhoneText,
                                            !tel && styles.advokatChipPhoneTextEmpty,
                                          ]}
                                        >
                                          {tel || 'No. WA belum diatur'}
                                        </Text>
                                      </View>
                                    </TouchableOpacity>
                                  );
                                })}
                              </View>
                            ) : (
                              <Text style={styles.noKolomPlaceholder}>
                                Belum ada data advokat aktif di sistem. Klik "Kelola Advokat" untuk menambahkan.
                              </Text>
                            )}
                          </View>

                          <Input
                            label="Advokat / Konselor Pendamping yang Ditugaskan"
                            placeholder="Contoh: Ahmad Dzuizzin, M.H. / Novi Fitriani, M.H."
                            value={advokatPendamping}
                            onChangeText={(val) => {
                              setAdvokatPendamping(val);
                              if (
                                selectedAdvokatObj &&
                                val.trim().toLowerCase() !==
                                  String(selectedAdvokatObj.nama || '').trim().toLowerCase()
                              ) {
                                setAdvokatId(null);
                              }
                            }}
                            leftIcon={
                              <Ionicons
                                name="person-outline"
                                size={iconSizes.sm}
                                color={colors.muted}
                              />
                            }
                          />

                          <View>
                            <Input
                              label="Nomor WhatsApp / Telepon Advokat"
                              placeholder="Otomatis terisi saat memilih advokat (08xxx / +628xxx)"
                              value={advokatTelepon}
                              onChangeText={setAdvokatTelepon}
                              keyboardType="phone-pad"
                              leftIcon={
                                <Ionicons
                                  name="logo-whatsapp"
                                  size={iconSizes.sm}
                                  color={advokatTelepon ? '#15803D' : colors.muted}
                                />
                              }
                              helperText="Nomor ini langsung digunakan pelapor saat menekan tombol Hubungi via WhatsApp / Telepon."
                            />
                            {advokatId &&
                            advokatTelepon.trim() &&
                            advokatTelepon.trim() !== extractAdvokatPhone(selectedAdvokatObj) ? (
                              <TouchableOpacity
                                style={styles.syncPhoneBtn}
                                onPress={handleSimpanTeleponAdvokat}
                                disabled={savingAdvokatTel}
                                activeOpacity={0.8}
                              >
                                <Ionicons name="cloud-upload-outline" size={14} color={colors.primary} />
                                <Text style={styles.syncPhoneBtnText}>
                                  {savingAdvokatTel
                                    ? 'Menyimpan ke profil advokat...'
                                    : `Simpan nomor ini ke profil ${selectedAdvokatObj?.nama || 'advokat'}`}
                                </Text>
                              </TouchableOpacity>
                            ) : null}
                          </View>

                          <Input
                            label="Catatan Perkembangan & Tindak Lanjut Perkara"
                            placeholder="Tuliskan catatan tindak lanjut, jadwal mediasi, atau advis hukum untuk pemohon..."
                            value={catatanAdmin}
                            onChangeText={setCatatanAdmin}
                            multiline
                            numberOfLines={4}
                            helperText="Catatan ini akan langsung tampil secara transparan pada alur pelacakan pemohon."
                          />

                          <Button
                            title="Simpan Pembaruan Perkara"
                            variant="primary"
                            size="lg"
                            loading={saving}
                            onPress={handleSimpanStatus}
                            icon={
                              <Ionicons
                                name="save-outline"
                                size={iconSizes.sm}
                                color={colors.white}
                              />
                            }
                            style={styles.saveSubmitBtn}
                          />
                        </View>
                      </>
                    )}
                  </View>
                )}
            </View>
          </ScrollView>
        )}

        {/* ========================================================== */}
        {/* MODAL MINTA DILENGKAPI                                     */}
        {/* ========================================================== */}
        <Modal
          visible={modalMintaVisible}
          animationType="fade"
          transparent
          onRequestClose={() => {
            if (!submittingMinta) setModalMintaVisible(false);
          }}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.modalOverlay}
          >
            <View style={styles.modalCardContainer}>
              <View style={styles.modalHeaderRow}>
                <View style={styles.modalHeaderIconTitle}>
                  <View style={styles.modalIconBadgeAmber}>
                    <Ionicons name="create-outline" size={20} color="#D97706" />
                  </View>
                  <Text style={styles.modalHeadingText}>Minta Pelapor Melengkapi</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setModalMintaVisible(false)}
                  disabled={submittingMinta}
                  style={styles.modalCloseButton}
                >
                  <Ionicons name="close" size={20} color={colors.muted} />
                </TouchableOpacity>
              </View>

              <ScrollView style={styles.modalBodyScroll} showsVerticalScrollIndicator={false}>
                <Text style={styles.modalDescription}>
                  Tuliskan petunjuk jelas mengenai berkas atau data yang kurang agar pelapor dapat memperbaiki permohonannya.
                </Text>

                <Input
                  label="Catatan Revisi / Hal yang Harus Dilengkapi *"
                  placeholder="Contoh: Lampirkan scan KTP asli yang jelas dan foto bukti kwitansi sewa kos..."
                  value={catatanMinta}
                  onChangeText={setCatatanMinta}
                  multiline
                  numberOfLines={4}
                />

                <Text style={styles.modalSubheadingLabel}>
                  Pilih Kolom Formulir yang Perlu Diperbaiki (Opsional):
                </Text>
                {kolomPilihan.length === 0 ? (
                  <Text style={styles.noKolomPlaceholder}>
                    Tidak ada data kolom formulir khusus.
                  </Text>
                ) : (
                  <View style={styles.chipSelectionGrid}>
                    {kolomPilihan.map((col) => {
                      const isSelected = selectedKolomList.includes(col.kunci);
                      return (
                        <TouchableOpacity
                          key={col.kunci}
                          style={[
                            styles.chipSelectionItem,
                            isSelected && styles.chipSelectionItemActive,
                          ]}
                          onPress={() => toggleKolomChip(col.kunci)}
                          activeOpacity={0.7}
                        >
                          <Ionicons
                            name={isSelected ? 'checkbox' : 'square-outline'}
                            size={16}
                            color={isSelected ? colors.primary : colors.muted}
                          />
                          <Text
                            style={[
                              styles.chipSelectionText,
                              isSelected && styles.chipSelectionTextActive,
                            ]}
                          >
                            {col.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </ScrollView>

              <View style={styles.modalFooterActions}>
                <Button
                  title="Batal"
                  variant="secondary"
                  size="md"
                  onPress={() => setModalMintaVisible(false)}
                  disabled={submittingMinta}
                  style={{ flex: 1 }}
                />
                <Button
                  title="Kirim Permintaan"
                  variant="primary"
                  size="md"
                  loading={submittingMinta}
                  onPress={handleKirimMintaDilengkapi}
                  style={{ flex: 1.2 }}
                />
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* ========================================================== */}
        {/* MODAL TOLAK PERMOHONAN                                     */}
        {/* ========================================================== */}
        <Modal
          visible={modalTolakVisible}
          animationType="fade"
          transparent
          onRequestClose={() => {
            if (!submittingTolak) setModalTolakVisible(false);
          }}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={styles.modalOverlay}
          >
            <View style={styles.modalCardContainer}>
              <View style={styles.modalHeaderRow}>
                <View style={styles.modalHeaderIconTitle}>
                  <View style={styles.modalIconBadgeRed}>
                    <Ionicons name="close-circle-outline" size={20} color="#DC2626" />
                  </View>
                  <Text style={styles.modalHeadingTextDanger}>Tolak Permohonan</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setModalTolakVisible(false)}
                  disabled={submittingTolak}
                  style={styles.modalCloseButton}
                >
                  <Ionicons name="close" size={20} color={colors.muted} />
                </TouchableOpacity>
              </View>

              <View style={styles.modalNoticeAlertBox}>
                <Ionicons name="warning" size={18} color="#B91C1C" />
                <Text style={styles.modalNoticeAlertText}>
                  Penolakan tidak dapat dibatalkan. Pastikan permohonan benar-benar tidak memenuhi syarat administrasi PKBH.
                </Text>
              </View>

              <View style={styles.modalBodyScroll}>
                <Input
                  label="Alasan Penolakan Resmi *"
                  placeholder="Tuliskan alasan penolakan secara jelas dan formal (minimal 5 karakter)..."
                  value={alasanTolak}
                  onChangeText={setAlasanTolak}
                  multiline
                  numberOfLines={4}
                />
              </View>

              <View style={styles.modalFooterActions}>
                <Button
                  title="Batal"
                  variant="secondary"
                  size="md"
                  onPress={() => setModalTolakVisible(false)}
                  disabled={submittingTolak}
                  style={{ flex: 1 }}
                />
                <Button
                  title="Tolak Permohonan"
                  variant="danger"
                  size="md"
                  loading={submittingTolak}
                  onPress={handleKirimTolak}
                  style={{ flex: 1.2 }}
                />
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* FEEDBACK & CONFIRMATION MODAL */}
        <FeedbackModal
          visible={feedbackModal.visible}
          title={feedbackModal.title}
          message={feedbackModal.message}
          type={feedbackModal.type}
          confirmText={feedbackModal.confirmText}
          cancelText={feedbackModal.cancelText}
          onConfirm={feedbackModal.onConfirm}
          onClose={() => setFeedbackModal((prev) => ({ ...prev, visible: false }))}
          isDestructive={feedbackModal.isDestructive}
        />

        {/* IMAGE PREVIEW MODAL */}
        <ImagePreviewModal
          visible={previewImage.visible}
          imageUrl={previewImage.url}
          fileName={previewImage.fileName}
          onClose={() => setPreviewImage((prev) => ({ ...prev, visible: false }))}
          onDownload={async () => {
            if (previewImage.url) {
              if (Platform.OS === 'web' && typeof window !== 'undefined') {
                window.open(`${previewImage.url}&download=1`, '_blank');
              } else {
                await downloadAndOpenFile(previewImage.url, previewImage.fileName);
              }
            }
          }}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboardAvoid: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },

  /* HEADER BAR */
  headerBar: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    ...Platform.select({
      web: {
        boxShadow: '0 1px 3px rgba(15, 23, 42, 0.05)',
      },
      default: {
        elevation: 1,
      },
    }),
  },
  headerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    maxWidth: 1000,
    width: '100%',
    alignSelf: 'center',
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  headerTitleContainer: {
    flex: 1,
    alignItems: 'center',
    marginHorizontal: spacing.sm,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  headerUinLogo: {
    width: 34,
    height: 34,
  },
  headerTextCol: {
    alignItems: 'flex-start',
  },
  headerBreadcrumb: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  headerTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginTop: 1,
  },
  pdfHeaderBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    marginRight: 6,
  },
  refreshHeaderBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },

  /* LAYOUT WRAPPER */
  scrollContent: {
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.lg,
    paddingBottom: spacing.xxxl * 1.5,
  },
  contentMaxWidthWrapper: {
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
    gap: 16,
  },

  /* INSTITUTION BANNER */
  institutionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    gap: 12,
    marginBottom: 16,
  },
  institutionLogo: {
    width: 44,
    height: 44,
  },
  institutionTextCol: {
    flex: 1,
  },
  institutionName: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: 0.3,
  },
  institutionSub: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
    marginTop: 2,
  },

  /* EMPTY STATE */
  emptyContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    marginTop: 60,
  },
  emptyIconBox: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.base,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
  },
  emptyText: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    maxWidth: 320,
    lineHeight: 20,
  },

  /* MODERN CARD CANVAS */
  modernCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 20,
    ...Platform.select({
      web: {
        boxShadow: '0 4px 16px -2px rgba(15, 23, 42, 0.05), 0 2px 6px -1px rgba(15, 23, 42, 0.03)',
      },
      default: {
        elevation: 2,
        shadowColor: '#0F172A',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
      },
    }),
  },

  /* CARD 1: IDENTITAS PEMOHON */
  pemohonHeaderTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 10,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 16,
  },
  ticketSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  ticketBadgeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EEF2FF',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 8,
    gap: 6,
  },
  ticketNumber: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
    letterSpacing: 0.3,
  },
  offlinePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E0F2FE',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
    gap: 4,
  },
  offlinePillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#0369A1',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    paddingHorizontal: 11,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '700',
  },

  /* PROFIL ROW */
  profilMainRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    marginBottom: 16,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#0F2B75',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  namaPemohonTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  metaBadgeList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },

  /* IDENTITAS GRID */
  identitasGrid: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 10,
    marginBottom: 16,
  },
  identitasItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  identitasLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
    minWidth: 100,
  },
  identitasValue: {
    fontSize: 12,
    color: '#1E293B',
    fontWeight: '600',
    flex: 1,
    textAlign: 'right',
  },
  identitasValuePrimary: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: '700',
    flex: 1,
    textAlign: 'right',
  },

  /* QUICK CONTACT */
  quickContactSection: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 14,
  },
  quickContactLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 10,
  },
  quickContactRow: {
    flexDirection: 'row',
    gap: 10,
  },
  waQuickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#10B981',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    gap: 8,
    ...Platform.select({
      web: {
        boxShadow: '0 2px 6px rgba(16, 185, 129, 0.25)',
      },
    }),
  },
  waQuickBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  phoneQuickBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0F4FF',
    borderWidth: 1,
    borderColor: colors.primary,
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    gap: 8,
  },
  phoneQuickBtnText: {
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },

  /* CARD 2: RINCIAN POKOK PERKARA */
  cardHeaderAccent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  accentBar: {
    width: 4,
    height: 18,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
  cardHeaderTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  servicePillRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 14,
  },
  servicePillItem: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 12,
  },
  servicePillLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    marginBottom: 3,
  },
  servicePillValue: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  jawabanTable: {
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    marginBottom: 16,
  },
  jawabanTableRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    backgroundColor: '#FFFFFF',
    gap: 12,
  },
  jawabanTableLabel: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
    flex: 1,
  },
  jawabanTableValue: {
    fontSize: 12,
    color: '#1E293B',
    fontWeight: '500',
    flex: 1.5,
    textAlign: 'right',
  },

  /* KRONOLOGI FALLBACK */
  kronologiBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    marginBottom: 12,
  },
  kronologiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  kronologiHeaderTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  kronologiContentText: {
    fontSize: 13,
    color: '#334155',
    lineHeight: 20,
  },
  saranDimintaBox: {
    backgroundColor: '#FEFCE8',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FEF08A',
    padding: 14,
    marginBottom: 14,
  },
  saranDimintaHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  saranDimintaTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#854D0E',
  },
  saranDimintaContent: {
    fontSize: 13,
    color: '#713F12',
    lineHeight: 20,
  },

  /* ATTACHMENT SECTION */
  attachmentSection: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 16,
  },
  attachmentSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  attachmentSectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  attachmentList: {
    gap: 10,
  },
  attachmentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    gap: 12,
  },
  attachmentCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  attachmentIconBox: {
    width: 42,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPdf: {
    backgroundColor: '#FEE2E2',
  },
  iconImage: {
    backgroundColor: '#E0F2FE',
  },
  attachmentMetaCol: {
    flex: 1,
  },
  attachmentLabelText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  attachmentFileName: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1E293B',
    marginTop: 1,
  },
  attachmentSizeText: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 2,
  },
  lihatBerkasButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: colors.primary,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 8,
    gap: 5,
  },
  lihatBerkasButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
  emptyFileBadge: {
    backgroundColor: '#E2E8F0',
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  emptyFileBadgeText: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },

  /* CARD 3: CALL TO ACTION VERIFIKASI (STATUS: DIAJUKAN) */
  cardCtaVerifikasi: {
    borderLeftWidth: 5,
    borderLeftColor: colors.primary,
    backgroundColor: '#FFFFFF',
  },
  ctaHeaderRow: {
    marginBottom: 16,
  },
  ctaTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  ctaIconBadge: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaCardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  ctaCardSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  verifikasiButtonGroup: {
    gap: 10,
  },
  btnVerifikasiSolid: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#002082',
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 10,
    gap: 8,
    ...Platform.select({
      web: {
        boxShadow: '0 2px 8px rgba(0, 32, 130, 0.3)',
      },
    }),
  },
  btnVerifikasiSolidText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryActionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  btnMintaDilengkapiSoft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    gap: 6,
  },
  btnMintaDilengkapiSoftText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#92400E',
  },
  btnTolakSoft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEE2E2',
    borderWidth: 1,
    borderColor: '#EF4444',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    gap: 6,
  },
  btnTolakSoftText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#B91C1C',
  },

  /* STATUS PERLU DILENGKAPI BANNER */
  cardPerluDilengkapi: {
    borderLeftWidth: 5,
    borderLeftColor: '#D97706',
    backgroundColor: '#FFFDF5',
  },
  statusBannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 14,
  },
  statusBannerIconAmber: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBannerTitleAmber: {
    fontSize: 16,
    fontWeight: '700',
    color: '#92400E',
  },
  statusBannerSubtitle: {
    fontSize: 12,
    color: '#78350F',
    marginTop: 2,
  },
  catatanRevisiContentBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FDE68A',
    padding: 14,
    marginBottom: 12,
  },
  catatanRevisiHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: '#92400E',
    marginBottom: 4,
  },
  catatanRevisiBody: {
    fontSize: 13,
    color: '#451A03',
    lineHeight: 20,
  },
  kolomRevisiSection: {
    marginBottom: 12,
  },
  kolomRevisiSectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#78350F',
    marginBottom: 6,
  },
  chipWrapper: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  revisiChipItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 20,
    gap: 5,
  },
  revisiChipText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#92400E',
  },
  actionRowEnd: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginTop: 8,
  },

  /* STATUS DITOLAK BANNER */
  cardDitolak: {
    borderLeftWidth: 5,
    borderLeftColor: '#DC2626',
    backgroundColor: '#FFF8F8',
  },
  statusBannerIconRed: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusBannerTitleRed: {
    fontSize: 16,
    fontWeight: '700',
    color: '#991B1B',
  },
  alasanTolakContentBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#FECACA',
    padding: 14,
  },
  alasanTolakHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: '#991B1B',
    marginBottom: 4,
  },
  alasanTolakBody: {
    fontSize: 13,
    color: '#7F1D1D',
    lineHeight: 20,
  },

  /* READ ONLY BOX */
  readOnlyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  readOnlyText: {
    fontSize: 12,
    color: '#475569',
    flex: 1,
  },
  readOnlyContainer: {
    gap: 12,
  },
  readOnlyItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  readOnlyLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  readOnlyValueBold: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  readOnlyCatatanSection: {
    marginTop: 6,
  },
  readOnlyCatatanBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    padding: 12,
    marginTop: 6,
  },
  readOnlyCatatanText: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 18,
  },

  /* KELOLA TAHAPAN PERKARA (SELECTABLE CARDS) */
  fieldSectionSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginBottom: 14,
  },
  statusCardGrid: {
    gap: 8,
  },
  statusSelectableCard: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
  },
  statusSelectableCardActive: {
    backgroundColor: '#F0F4FF',
    borderColor: colors.primary,
    ...Platform.select({
      web: {
        boxShadow: '0 2px 8px rgba(0, 32, 130, 0.08)',
      },
    }),
  },
  statusCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  statusNoBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  statusNoBadgeActive: {
    backgroundColor: colors.primary,
  },
  statusNoText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  statusNoTextActive: {
    color: '#FFFFFF',
  },
  statusRadioCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: '#94A3B8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusRadioCircleInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.primary,
  },
  statusCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 2,
  },
  statusCardTitleActive: {
    color: colors.primary,
  },
  statusCardDesc: {
    fontSize: 11,
    color: '#64748B',
    lineHeight: 16,
  },
  saveSubmitBtn: {
    marginTop: spacing.sm,
  },

  /* MODALS STYLES */
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.base,
  },
  modalCardContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    width: '100%',
    maxWidth: 540,
    maxHeight: '90%',
    padding: 20,
    ...Platform.select({
      web: {
        boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.2)',
      },
      default: {
        elevation: 8,
      },
    }),
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalHeaderIconTitle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modalIconBadgeAmber: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalIconBadgeRed: {
    width: 34,
    height: 34,
    borderRadius: 8,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalHeadingText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  modalHeadingTextDanger: {
    fontSize: 16,
    fontWeight: '700',
    color: '#DC2626',
  },
  modalCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F1F5F9',
  },
  modalBodyScroll: {
    marginTop: 12,
  },
  modalDescription: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
    marginBottom: 12,
  },
  modalSubheadingLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 10,
    marginBottom: 8,
  },
  noKolomPlaceholder: {
    fontSize: 12,
    fontStyle: 'italic',
    color: '#94A3B8',
    marginBottom: 10,
  },
  chipSelectionGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  chipSelectionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    gap: 6,
  },
  chipSelectionItemActive: {
    backgroundColor: '#EEF2FF',
    borderColor: colors.primary,
  },
  chipSelectionText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '500',
  },
  chipSelectionTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  modalNoticeAlertBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 12,
    gap: 8,
    marginTop: 12,
  },
  modalNoticeAlertText: {
    fontSize: 12,
    color: '#991B1B',
    lineHeight: 18,
    flex: 1,
  },
  modalFooterActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  readOnlyAdvokatPhone: {
    fontSize: 12,
    color: '#15803D',
    fontWeight: '600',
    marginTop: 4,
  },
  advokatPickerBox: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    gap: 10,
  },
  advokatPickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  advokatPickerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  advokatPickerSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  manageAdvokatBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  manageAdvokatBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  advokatPickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  advokatChipCard: {
    minWidth: 155,
    flexGrow: 1,
    flexBasis: '47%',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  advokatChipCardActive: {
    backgroundColor: '#EFF6FF',
    borderColor: colors.primary,
    borderWidth: 1.5,
  },
  advokatChipTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  advokatChipName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: '#1E293B',
  },
  advokatChipNameActive: {
    color: colors.primaryDark,
  },
  advokatChipSpec: {
    fontSize: 11,
    color: '#64748B',
  },
  advokatChipPhoneBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    marginTop: 2,
  },
  advokatChipPhoneEmpty: {
    backgroundColor: '#FEF3C7',
  },
  advokatChipPhoneText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#15803D',
  },
  advokatChipPhoneTextEmpty: {
    color: '#B45309',
  },
  syncPhoneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    marginTop: 6,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  syncPhoneBtnText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: colors.primary,
  },
});
