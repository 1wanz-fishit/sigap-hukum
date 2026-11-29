import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { fetchDetailPengajuan, batalkanPengajuanPelapor } from '../../api/pengajuan';
import { ALUR_TAHAPAN } from '../../data/pengajuanStore';
import { getAlurTahapanPerkara } from '../../data/kontenLayananStore';
import { downloadAndOpenFile } from '../../utils/fileDownloader';
import { unduhFormulirPdfPelapor } from '../../utils/pdfGenerator';
import { formatFileSize } from '../../utils/filePicker';
import { formatTanggal } from '../../utils/dateFormatter';
import Card from '../../components/Card';
import Badge from '../../components/Badge';
import Button from '../../components/Button';
import Skeleton from '../../components/Skeleton';
import { colors, radius, spacing, typography, iconSizes, shadows } from '../../theme';

export default function DetailPengajuanPelaporScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const { id } = route.params || {};

  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [openingFileUrl, setOpeningFileUrl] = useState(null);
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [tahapanList, setTahapanList] = useState(ALUR_TAHAPAN);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [data, customTahap] = await Promise.all([
        fetchDetailPengajuan(id),
        getAlurTahapanPerkara().catch(() => ALUR_TAHAPAN),
      ]);
      setDetail(data);
      if (customTahap && customTahap.length > 0) {
        setTahapanList(customTahap);
      }
    } catch (e) {
      Alert.alert('Kesalahan', 'Gagal memuat rincian pengajuan.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handler Buka Berkas dengan Header Bearer
  const handleBukaBerkas = async (berkasUrl, namaBerkas) => {
    if (!berkasUrl) {
      Alert.alert('Perhatian', 'Tautan berkas tidak tersedia.');
      return;
    }
    try {
      setOpeningFileUrl(berkasUrl);
      await downloadAndOpenFile(berkasUrl, namaBerkas || 'dokumen_pkbh');
    } finally {
      setOpeningFileUrl(null);
    }
  };

  const [cancelling, setCancelling] = useState(false);

  const handleBatalkan = () => {
    Alert.alert(
      'Batalkan Permohonan',
      'Apakah Anda yakin ingin membatalkan permohonan bantuan hukum ini?',
      [
        { text: 'Tidak', style: 'cancel' },
        {
          text: 'Ya, Batalkan',
          style: 'destructive',
          onPress: async () => {
            try {
              setCancelling(true);
              await batalkanPengajuanPelapor(id, 'Dibatalkan oleh pemohon.');
              Alert.alert('Sukses', 'Permohonan bantuan hukum telah dibatalkan.');
              loadData();
            } catch (err) {
              Alert.alert(
                'Gagal',
                err?.friendlyMessage || err?.message || 'Tidak dapat membatalkan permohonan.'
              );
            } finally {
              setCancelling(false);
            }
          },
        },
      ]
    );
  };

  // Cari index tahapan saat ini berdasarkan status code
  const getCurrentStepIndex = () => {
    if (!detail) return 1;
    const s = String(detail.status || 'diajukan').toLowerCase();
    const idx = ALUR_TAHAPAN.findIndex((item) => item.code === s);
    return idx !== -1 ? idx + 1 : 1;
  };

  const currentStep = getCurrentStepIndex();

  const handleUnduhPdf = async () => {
    if (!detail) return;
    setDownloadingPdf(true);
    try {
      await unduhFormulirPdfPelapor(detail);
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleHubungiAdvokatWa = () => {
    let phone = detail?.advokat?.telepon || detail?.advokat?.no_hp || detail?.advokat_telepon || '082230144449';
    let cleanPhone = String(phone).replace(/[^0-9]/g, '');
    if (cleanPhone.startsWith('0')) {
      cleanPhone = '62' + cleanPhone.slice(1);
    }
    const namaAdvokat = detail?.advokat_pendamping || detail?.advokat?.nama || 'Bpk/Ibu Advokat';
    const pesan = encodeURIComponent(
      `Halo ${namaAdvokat}, saya pemohon perkara #${detail.no_tiket} atas nama ${namaPemohon} di PKBH UINSSC. Saya ingin berkoordinasi terkait penanganan perkara saya.`
    );
    Linking.openURL(`https://wa.me/${cleanPhone}?text=${pesan}`).catch(() => {
      Alert.alert('Gagal Membuka WhatsApp', 'Pastikan aplikasi WhatsApp telah terpasang di perangkat Anda.');
    });
  };

  const handleHubungiAdvokatTelp = () => {
    let phone = detail?.advokat?.telepon || detail?.advokat?.no_hp || detail?.advokat_telepon || '082230144449';
    Linking.openURL(`tel:${phone}`).catch(() => {
      Alert.alert('Gagal Memanggil', 'Tidak dapat membuka panggilan telepon di perangkat ini.');
    });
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

  return (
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
        <Text style={styles.headerTitle}>Detail & Tracking Alur Perkara</Text>
        <View style={styles.headerRightSpacer} />
      </View>

      {loading ? (
        <View style={styles.loadingWrapper}>
          <Skeleton width="100%" height={100} style={{ marginBottom: spacing.md }} />
          <Skeleton width="100%" height={260} style={{ marginBottom: spacing.md }} />
          <Skeleton width="100%" height={160} />
        </View>
      ) : !detail ? (
        <View style={styles.notFoundContainer}>
          <Text style={styles.notFoundText}>Data perkara tidak ditemukan.</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* ======================================================== */}
          {/* KARTU NOMOR TIKET & STATUS                               */}
          {/* ======================================================== */}
          <Card style={styles.ticketCard}>
            <View style={styles.ticketHeaderRow}>
              <View>
                <Text style={styles.ticketLabel}>Nomor Tiket Perkara</Text>
                <View style={styles.ticketNumberRow}>
                  <Text style={styles.ticketNumber}>{detail.no_tiket}</Text>
                  {(detail.sumber === 'offline' || detail.is_offline) && (
                    <View style={styles.offlineDetailPill}>
                      <Text style={styles.offlineDetailPillText}>Offline</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.ticketDate}>Diajukan: {formatTanggal(detail.created_at)}</Text>
              </View>
              <Badge
                label={
                  detail.status === 'selesai'
                    ? 'Selesai'
                    : detail.status === 'penanganan'
                    ? 'Dalam Penanganan'
                    : detail.status === 'dianalisis'
                    ? 'Analisis Kasus'
                    : detail.status === 'terverifikasi'
                    ? 'Terverifikasi'
                    : detail.status === 'ditolak'
                    ? 'Ditolak'
                    : 'Menunggu Verifikasi'
                }
                status={detail.status}
              />
            </View>

            <View style={styles.ticketDivider} />

            <View style={styles.ticketInfoRow}>
              <Text style={styles.ticketInfoKey}>Jenis Layanan:</Text>
              <Text style={styles.ticketInfoVal}>
                {formatLayananLabel(detail.jenis_layanan)}
              </Text>
            </View>
          </Card>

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
                  Unduh salinan resmi formulir permohonan bantuan hukum & tanda terima registrasi perkara Anda.
                </Text>
              </View>
            </View>
            <TouchableOpacity
              style={styles.pdfDownloadButton}
              onPress={handleUnduhPdf}
              disabled={downloadingPdf}
              activeOpacity={0.8}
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
          <Card>
            <View style={styles.sectionHeaderRow}>
              <Ionicons name="git-network-outline" size={iconSizes.sm} color={colors.primary} />
              <Text style={styles.sectionTitle}>Perkembangan 5 Tahap Alur Perkara</Text>
            </View>

            <View style={styles.timelineContainer}>
              {(tahapanList || ALUR_TAHAPAN).map((stage, index) => {
                const isPassed = stage.step < currentStep;
                const isCurrent = stage.step === currentStep;

                return (
                  <View key={stage.step} style={styles.timelineItem}>
                    {/* Lingkaran Indikator */}
                    <View style={styles.indicatorColumn}>
                      <View
                        style={[
                          styles.stepCircle,
                          isPassed
                            ? styles.stepCirclePassed
                            : isCurrent
                            ? styles.stepCircleCurrent
                            : styles.stepCircleUpcoming,
                        ]}
                      >
                        {isPassed ? (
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

                    {/* Konten Tahapan */}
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
          {/* HUBUNGI ADVOKAT PENDAMPING (KHUSUS TAHAP 4 & 5)           */}
          {/* ======================================================== */}
          {currentStep >= 4 && (
            <Card style={styles.advokatContactCard}>
              <View style={styles.advokatContactHeader}>
                <View style={styles.advokatAvatarCircle}>
                  <Ionicons name="shield-checkmark" size={24} color={colors.primary} />
                </View>
                <View style={{ flex: 1, marginLeft: spacing.sm }}>
                  <View style={styles.tahap4Badge}>
                    <Text style={styles.tahap4BadgeText}>Tahap 04: Dalam Penanganan</Text>
                  </View>
                  <Text style={styles.advokatNamaText}>
                    {detail.advokat_pendamping || detail.advokat?.nama || 'Advokat Pendamping PKBH'}
                  </Text>
                  <Text style={styles.advokatSpecialtyText}>
                    Advokat Pendamping Resmi Kasus #{detail.no_tiket}
                  </Text>
                </View>
              </View>

              <Text style={styles.advokatContactNote}>
                Perkara Anda saat ini berada dalam tahap penanganan aktif. Anda dapat langsung berkonsultasi dan berkoordinasi dengan advokat pendamping melalui kontak resmi di bawah ini:
              </Text>

              <View style={styles.advokatButtonRow}>
                <TouchableOpacity
                  style={[styles.btnAdvokatAction, styles.btnAdvokatWa]}
                  onPress={handleHubungiAdvokatWa}
                  activeOpacity={0.8}
                >
                  <Ionicons name="logo-whatsapp" size={18} color={colors.white} style={{ marginRight: 6 }} />
                  <Text style={styles.btnAdvokatText}>Hubungi via WhatsApp</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.btnAdvokatAction, styles.btnAdvokatTel]}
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
            <View style={styles.sectionHeaderRow}>
              <Ionicons name="chatbubbles-outline" size={iconSizes.sm} color={colors.primary} />
              <Text style={styles.sectionTitle}>Tindak Lanjut Tim PKBH UINSSC</Text>
            </View>

            <View style={styles.catatanBody}>
              <Text style={styles.catatanSubTitle}>Catatan Perkembangan:</Text>
              <Text style={styles.catatanText}>
                {detail.catatan_admin || 'Belum ada catatan tindak lanjut khusus dari tim PKBH.'}
              </Text>

              {detail.advokat_pendamping ? (
                <View style={styles.advokatInfoRow}>
                  <Text style={styles.advokatInfoLabel}>Advokat / Konselor Pendamping:</Text>
                  <Text style={styles.advokatInfoValue}>{detail.advokat_pendamping}</Text>
                </View>
              ) : null}
            </View>
          </Card>

          {/* ======================================================== */}
          {/* KARTU IDENTITAS PEMOHON                                   */}
          {/* ======================================================== */}
          <Card>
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
          <Card>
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
              <View style={styles.jawabanItem}>
                <Text style={styles.jawabanLabel}>Uraian Kronologi Kasus</Text>
                <Text style={styles.jawabanValue}>{detail.kronologi}</Text>
              </View>
            ) : null}

            {Array.isArray(detail.jawaban) &&
              detail.jawaban
                .filter(
                  (item) =>
                    !['nama', 'nama_lengkap', 'nama_pemohon', 'email', 'telepon', 'no_telepon', 'no_hp', 'judul', 'kategori', 'kronologi'].includes(
                      item.kunci
                    )
                )
                .map((item, idx) => {
                  const isBerkas = item.tipe === 'berkas' || Boolean(item.berkas_url) || Boolean(item.nama_berkas);

                  if (isBerkas) {
                    const isOpening = openingFileUrl === item.berkas_url;

                    return (
                      <View key={item.id || idx} style={styles.jawabanItem}>
                        <Text style={styles.jawabanLabel}>{item.label || item.kunci}</Text>
                        <View style={styles.berkasDownloadRow}>
                          <View style={styles.berkasFileMeta}>
                            <Ionicons
                              name="document-attach"
                              size={iconSizes.sm}
                              color={colors.primary}
                            />
                            <View style={styles.berkasFileNameContainer}>
                              <Text style={styles.berkasFileName} numberOfLines={1}>
                                {item.nama_berkas || 'Berkas Lampiran'}
                              </Text>
                              {item.ukuran ? (
                                <Text style={styles.berkasFileSize}>
                                  {formatFileSize(item.ukuran)}
                                </Text>
                              ) : null}
                            </View>
                          </View>

                          {item.berkas_url ? (
                            <TouchableOpacity
                              style={styles.lihatBerkasBtn}
                              onPress={() => handleBukaBerkas(item.berkas_url, item.nama_berkas)}
                              disabled={isOpening}
                              activeOpacity={0.7}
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
                    <View key={item.id || idx} style={styles.jawabanItem}>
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
                  activeOpacity={0.7}
                >
                  <Ionicons name="document-text-outline" size={iconSizes.sm} color={colors.primary} />
                  <Text style={styles.buktiLamaBtnText}>Lihat Dokumen Bukti Lampiran</Text>
                </TouchableOpacity>
              </View>
            )}
            {/* Tombol Batalkan Pengajuan (jika masih diajukan / perlu_dilengkapi) */}
            {['diajukan', 'perlu_dilengkapi'].includes(
              String(detail.status || '').toLowerCase()
            ) && (
              <TouchableOpacity
                style={styles.batalkanBtn}
                onPress={handleBatalkan}
                disabled={cancelling}
                activeOpacity={0.8}
              >
                {cancelling ? (
                  <ActivityIndicator size="small" color={colors.statusDitolak} />
                ) : (
                  <>
                    <Ionicons name="close-circle-outline" size={iconSizes.sm} color={colors.statusDitolak} />
                    <Text style={styles.batalkanBtnText}>Batalkan Permohonan Ini</Text>
                  </>
                )}
              </TouchableOpacity>
            )}
          </Card>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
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
  },
  headerRightSpacer: {
    width: 40,
  },
  loadingWrapper: {
    padding: spacing.base,
  },
  notFoundContainer: {
    padding: spacing.xl,
    alignItems: 'center',
  },
  notFoundText: {
    fontSize: typography.size.sm,
    color: colors.muted,
  },
  scrollContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxxl,
  },
  ticketCard: {
    backgroundColor: colors.surfaceCard,
    borderWidth: 1.5,
    borderColor: colors.border,
    marginBottom: spacing.base,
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
    letterSpacing: 0.5,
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
    borderColor: colors.borderLight,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radius.xs,
  },
  offlineDetailPillText: {
    fontSize: typography.size.xxs,
    fontWeight: typography.weight.bold,
    color: colors.primary,
  },
  ticketDate: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    marginTop: 2,
  },
  ticketDivider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginVertical: spacing.sm,
  },
  ticketInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
  stageDesc: {
    fontSize: typography.size.xs,
    color: colors.textSecondary,
    marginTop: 2,
    lineHeight: typography.lineHeight.tight,
  },
  catatanCard: {
    backgroundColor: colors.surfaceCard,
    borderColor: colors.borderLight,
    borderWidth: 1.5,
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

  // Data Formulir Jawaban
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
  },
  buktiLamaBtnText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
  },
  batalkanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.base,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.base,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.statusDitolak,
    backgroundColor: colors.badgeDitolakBg,
    gap: spacing.xs,
  },
  batalkanBtnText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.statusDitolak,
  },
  // PDF Banner Styles
  pdfBannerCard: {
    backgroundColor: '#fff',
    borderWidth: 1.5,
    borderColor: '#e2e8f0',
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  pdfBannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pdfIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#fef2f2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pdfBannerTitle: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  pdfBannerSubtitle: {
    fontSize: typography.size.xxs,
    color: colors.muted,
    marginTop: 2,
    lineHeight: 16,
  },
  pdfDownloadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: 10,
    borderRadius: radius.md,
    marginTop: spacing.md,
  },
  pdfDownloadButtonText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
  // Hubungi Advokat Tahap 4 Styles
  advokatContactCard: {
    backgroundColor: '#f8fafc',
    borderWidth: 1.5,
    borderColor: 'rgba(0, 32, 130, 0.25)',
    borderRadius: radius.lg,
    padding: spacing.md,
  },
  advokatContactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  advokatAvatarCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(0, 32, 130, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tahap4Badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#dbeafe',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
    marginBottom: 2,
  },
  tahap4BadgeText: {
    fontSize: 10,
    fontWeight: typography.weight.bold,
    color: '#1d4ed8',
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
  },
  btnAdvokatWa: {
    backgroundColor: '#25D366',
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
});
