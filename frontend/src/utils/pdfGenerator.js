import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import { Alert, Platform } from 'react-native';
import { resolveImageUrl } from './imageUrl';
import { formatTanggal } from './dateFormatter';

/**
 * Menghasilkan dan mengunduh berkas bundel PDF lengkap untuk satu kasus perkara (KHUSUS ADMIN),
 * mulai dari pengisian formulir awal, identitas (KTP, dll), uraian perkara,
 * riwayat alur 5 tahapan perkembangan, catatan advokat, hingga foto dokumentasi penyelesaian.
 * 
 * @param {object} detail Data perkara lengkap
 * @returns {Promise<boolean>}
 */
export async function unduhBundelPdfPerkara(detail) {
  if (!detail) {
    Alert.alert('Perhatian', 'Data perkara tidak valid untuk dicetak.');
    return false;
  }

  const cleanTiket = String(detail.no_tiket || detail.id || 'PKBH').replace(/[^a-zA-Z0-9_-]/g, '_');
  let htmlContent = '';

  try {
    htmlContent = buildPerkaraHtml(detail);

    if (Platform.OS === 'web') {
      await Print.printAsync({ html: htmlContent });
      return true;
    }

    // Buat file PDF
    const { uri } = await Print.printToFileAsync({
      html: htmlContent,
      base64: false,
    });

    let targetUri = uri;
    try {
      const cleanPath = `${FileSystem.cacheDirectory}Berkas_Perkara_${cleanTiket}.pdf`;
      await FileSystem.copyAsync({ from: uri, to: cleanPath });
      targetUri = cleanPath;
    } catch (_) {
      targetUri = uri;
    }

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(targetUri, {
        mimeType: 'application/pdf',
        dialogTitle: `Unduh Berkas Lengkap #${cleanTiket}`,
      });
      return true;
    } else {
      await Print.printAsync({ html: htmlContent });
      return true;
    }
  } catch (error) {
    // Fallback andal: Buka via dialog Print / Save as PDF bawaan sistem
    try {
      if (htmlContent) {
        await Print.printAsync({ html: htmlContent });
        return true;
      }
    } catch (fallbackError) {
      Alert.alert('Gagal Mengunduh PDF', fallbackError?.message || error?.message || 'Terjadi kesalahan saat memproses dokumen.');
      return false;
    }
    Alert.alert('Gagal Mengunduh PDF', error?.message || 'Terjadi kesalahan saat memproses dokumen.');
    return false;
  }
}

/**
 * Menghasilkan dan mengunduh salinan formulir pendaftaran & tanda terima berkas perkara (KHUSUS PELAPOR).
 * Berisi identitas pemohon, rincian permohonan, isian formulir, dan lampiran berkas (KTP, SKTM, dll),
 * tanpa menyertakan riwayat alur tahapan internal advokat dan foto dokumentasi penutupan perkara.
 * 
 * @param {object} detail Data perkara
 * @returns {Promise<boolean>}
 */
export async function unduhFormulirPdfPelapor(detail) {
  if (!detail) {
    Alert.alert('Perhatian', 'Data perkara tidak valid untuk dicetak.');
    return false;
  }

  const cleanTiket = String(detail.no_tiket || detail.id || 'PKBH').replace(/[^a-zA-Z0-9_-]/g, '_');
  let htmlContent = '';

  try {
    htmlContent = buildFormulirPelaporHtml(detail);

    if (Platform.OS === 'web') {
      await Print.printAsync({ html: htmlContent });
      return true;
    }

    // 1. Buat berkas PDF fisik
    const { uri } = await Print.printToFileAsync({
      html: htmlContent,
      base64: false,
    });

    // 2. Salin dengan penamaan resmi agar mudah ditemukan di Downloads/WhatsApp
    let targetUri = uri;
    try {
      const cleanPath = `${FileSystem.cacheDirectory}Formulir_PKBH_${cleanTiket}.pdf`;
      await FileSystem.copyAsync({ from: uri, to: cleanPath });
      targetUri = cleanPath;
    } catch (_) {
      targetUri = uri;
    }

    // 3. Buka menu simpan/bagikan
    const canShare = await Sharing.isAvailableAsync();
    if (canShare) {
      await Sharing.shareAsync(targetUri, {
        mimeType: 'application/pdf',
        dialogTitle: `Unduh Salinan Formulir #${cleanTiket}`,
      });
      return true;
    } else {
      // Jika sharing tidak tersedia (misal di beberapa emulator), cetak / simpan langsung
      await Print.printAsync({ html: htmlContent });
      return true;
    }
  } catch (error) {
    // Fallback otomatis jika sharing/file system terkendala: langsung buka pratinjau cetak PDF sistem
    try {
      if (htmlContent) {
        await Print.printAsync({ html: htmlContent });
        return true;
      }
    } catch (fallbackError) {
      Alert.alert(
        'Gagal Mengunduh PDF',
        fallbackError?.message || error?.message || 'Terjadi kesalahan saat memproses formulir PDF.'
      );
      return false;
    }
    Alert.alert('Gagal Mengunduh PDF', error?.message || 'Terjadi kesalahan saat membuat formulir PDF.');
    return false;
  }
}

/**
 * Membangun template HTML cetak PDF resmi PKBH UINSSC
 */
function buildPerkaraHtml(detail) {
  const noTiket = detail.no_tiket || 'PKBH-' + (detail.id || '001');
  const tglPengajuan = formatTanggal(detail.created_at || new Date().toISOString());
  const tglCetak = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const namaPemohon =
    detail.nama_lengkap ||
    detail.user?.nama ||
    detail.user?.name ||
    detail.nama_pemohon ||
    '-';

  const emailPemohon = detail.email || detail.user?.email || '-';
  const noHpPemohon = detail.no_telepon || detail.no_hp || detail.user?.no_hp || detail.user?.telepon || '-';
  const tipePelapor = detail.tipe_pelapor || detail.user?.tipe_pelapor || (detail.sumber === 'offline' ? 'Offline' : 'Masyarakat Umum');
  const advokatPendamping = detail.advokat_pendamping || detail.advokat?.nama || 'Tim Advokat & Relawan PKBH UINSSC';

  // Kumpulkan jawaban dan berkas lampiran
  const jawabanItems = Array.isArray(detail.jawaban) ? detail.jawaban : [];
  const berkasLampiran = [];

  jawabanItems.forEach((item) => {
    if (item.tipe === 'berkas' || item.berkas_url || item.nama_berkas) {
      berkasLampiran.push({
        label: item.label || item.kunci || 'Dokumen Lampiran',
        nama: item.nama_berkas || 'Berkas Terunggah',
        url: resolveImageUrl(item.berkas_url),
      });
    }
  });

  // Dokumentasi foto akhir
  const dokumentasiList = Array.isArray(detail.dokumentasi) ? detail.dokumentasi : [];
  if (detail.foto_dokumentasi_url) {
    dokumentasiList.push({
      judul: 'Foto Penyelesaian Kasus',
      gambar_url: detail.foto_dokumentasi_url,
      keterangan: detail.catatan_admin || 'Dokumentasi penutupan perkara',
    });
  }

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Rekapitulasi Berkas Perkara #${noTiket}</title>
  <style>
    body {
      font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
      margin: 20px 30px;
      color: #1a202c;
      font-size: 12px;
      line-height: 1.5;
    }
    .kop-container {
      text-align: center;
      border-bottom: 3px double #002082;
      padding-bottom: 12px;
      margin-bottom: 20px;
    }
    .kop-title-instansi {
      font-size: 13px;
      font-weight: bold;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: #002082;
      margin: 0;
    }
    .kop-title-nama {
      font-size: 18px;
      font-weight: 800;
      color: #001452;
      margin: 2px 0;
      text-transform: uppercase;
    }
    .kop-sub {
      font-size: 10px;
      color: #4a5568;
      margin: 2px 0;
    }
    .doc-header {
      text-align: center;
      margin-bottom: 22px;
    }
    .doc-title {
      font-size: 15px;
      font-weight: bold;
      text-transform: uppercase;
      text-decoration: underline;
      color: #002082;
      margin-bottom: 4px;
    }
    .doc-subtitle {
      font-size: 11px;
      color: #4a5568;
    }
    .badge {
      display: inline-block;
      padding: 3px 8px;
      border-radius: 12px;
      font-size: 10px;
      font-weight: bold;
      text-transform: uppercase;
    }
    .badge-success { background: #dcfce7; color: #15803d; }
    .badge-process { background: #e0f2fe; color: #0369a1; }
    .badge-pending { background: #fef3c7; color: #b45309; }

    .section-title {
      font-size: 12px;
      font-weight: bold;
      background: #f1f5f9;
      padding: 6px 10px;
      border-left: 4px solid #002082;
      margin-top: 18px;
      margin-bottom: 10px;
      text-transform: uppercase;
      color: #002082;
    }
    table.data-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12px;
    }
    table.data-table td {
      padding: 5px 8px;
      vertical-align: top;
      font-size: 11px;
    }
    table.data-table td.label-col {
      width: 28%;
      color: #4a5568;
      font-weight: 600;
      border-bottom: 1px solid #edf2f7;
    }
    table.data-table td.val-col {
      width: 72%;
      color: #1a202c;
      border-bottom: 1px solid #edf2f7;
    }

    .tahapan-list {
      margin: 10px 0;
      padding-left: 0;
      list-style: none;
    }
    .tahapan-item {
      display: flex;
      align-items: flex-start;
      margin-bottom: 8px;
      padding-bottom: 8px;
      border-bottom: 1px dashed #e2e8f0;
    }
    .tahapan-num {
      width: 22px;
      height: 22px;
      border-radius: 50%;
      background: #002082;
      color: #fff;
      font-weight: bold;
      font-size: 10px;
      text-align: center;
      line-height: 22px;
      margin-right: 10px;
      flex-shrink: 0;
    }
    .tahapan-content {
      flex: 1;
    }
    .tahapan-title {
      font-weight: bold;
      font-size: 11px;
      color: #1a202c;
    }
    .tahapan-desc {
      font-size: 10px;
      color: #64748b;
      margin-top: 2px;
    }

    .doc-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 15px;
      margin-top: 10px;
    }
    .doc-card {
      width: 47%;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 8px;
      text-align: center;
      background: #f8fafc;
    }
    .doc-card img {
      max-width: 100%;
      max-height: 180px;
      border-radius: 4px;
      object-fit: contain;
    }
    .doc-card-title {
      font-size: 10px;
      font-weight: bold;
      margin-top: 6px;
      color: #334155;
    }

    .ttd-container {
      margin-top: 35px;
      display: flex;
      justify-content: space-between;
      page-break-inside: avoid;
    }
    .ttd-box {
      width: 42%;
      text-align: center;
      font-size: 11px;
    }
    .ttd-space {
      height: 60px;
    }
    .ttd-name {
      font-weight: bold;
      text-decoration: underline;
      color: #002082;
    }
    .footer-note {
      margin-top: 25px;
      border-top: 1px solid #e2e8f0;
      padding-top: 8px;
      font-size: 9px;
      color: #94a3b8;
      text-align: center;
    }
  </style>
</head>
<body>
  <!-- KOP SURAT RESMI PKBH -->
  <div class="kop-container">
    <div class="kop-title-instansi">Pusat Konsultasi dan Bantuan Hukum (PKBH)</div>
    <div class="kop-title-nama">UIN Siber Syekh Nurjati Cirebon</div>
    <div class="kop-sub">Jl. Perjuangan By Pass Sunyaragi, Kec. Kesambi, Kota Cirebon, Jawa Barat 45131</div>
    <div class="kop-sub">Email: pkbh@uinssc.ac.id | Website: https://bridge.uinssc.ac.id | Telp/WA: 0822-3014-4449</div>
  </div>

  <!-- JUDUL DOKUMEN -->
  <div class="doc-header">
    <div class="doc-title">BERKAS BUNDEL REKAPITULASI & DOKUMENTASI PERKARA HUKUM</div>
    <div class="doc-subtitle">Nomor Registrasi Tiket: <strong>#${noTiket}</strong> | Tanggal: ${tglPengajuan}</div>
  </div>

  <!-- BAGIAN I: DATA REGISTRASI & IDENTITAS PEMOHON -->
  <div class="section-title">I. Identitas Lengkap Pemohon (Pelapor)</div>
  <table class="data-table">
    <tr>
      <td class="label-col">Nomor Tiket Perkara</td>
      <td class="val-col"><strong>#${noTiket}</strong></td>
    </tr>
    <tr>
      <td class="label-col">Nama Lengkap Pemohon</td>
      <td class="val-col"><strong>${namaPemohon}</strong></td>
    </tr>
    <tr>
      <td class="label-col">Status Pemohon</td>
      <td class="val-col">${tipePelapor}</td>
    </tr>
    <tr>
      <td class="label-col">Nomor WhatsApp / Telepon</td>
      <td class="val-col">${noHpPemohon}</td>
    </tr>
    <tr>
      <td class="label-col">Alamat Email</td>
      <td class="val-col">${emailPemohon}</td>
    </tr>
    <tr>
      <td class="label-col">Jenis Layanan Hukum</td>
      <td class="val-col"><strong>${detail.jenis_layanan || 'Bantuan Hukum'}</strong></td>
    </tr>
    <tr>
      <td class="label-col">Status Penanganan Terakhir</td>
      <td class="val-col">
        <span class="badge ${detail.status === 'selesai' ? 'badge-success' : detail.status === 'penanganan' ? 'badge-process' : 'badge-pending'}">
          ${String(detail.status || 'Diajukan').toUpperCase()}
        </span>
      </td>
    </tr>
  </table>

  <!-- BAGIAN II: POKOK PERKARA & KRONOLOGI -->
  <div class="section-title">II. Pokok Perkara & Kronologi Kejadian</div>
  <table class="data-table">
    <tr>
      <td class="label-col">Judul Perkara</td>
      <td class="val-col"><strong>${detail.judul || detail.kategori || 'Pengaduan Masalah Hukum'}</strong></td>
    </tr>
    <tr>
      <td class="label-col">Kategori Hukum</td>
      <td class="val-col">${detail.kategori || detail.jenis_layanan || '-'}</td>
    </tr>
    <tr>
      <td class="label-col">Uraian Kronologi Kasus</td>
      <td class="val-col" style="white-space: pre-wrap; line-height: 1.6;">${detail.kronologi || detail.uraian || detail.ringkasan || 'Tidak ada uraian kronologi tercatat.'}</td>
    </tr>
  </table>

  <!-- BAGIAN III: BERKAS LAMPIRAN DOKUMEN PENDUKUNG (KTP, DLL) -->
  <div class="section-title">III. Berkas Dokumen Pendukung & Lampiran (KTP, SKTM, dll)</div>
  <table class="data-table">
    ${berkasLampiran.length > 0 ? berkasLampiran.map((b, idx) => `
      <tr>
        <td class="label-col">Lampiran ${idx + 1} (${b.label})</td>
        <td class="val-col">
          <strong>${b.nama}</strong><br/>
          <small style="color: #64748b;">Tautan Arsip: ${b.url}</small>
        </td>
      </tr>
    `).join('') : `
      <tr>
        <td colspan="2" style="color: #64748b; font-style: italic; padding: 6px 8px;">
          Tidak ada berkas digital lampiran tambahan yang disertakan pada saat pendaftaran.
        </td>
      </tr>
    `}
  </table>

  <!-- BAGIAN IV: PERKEMBANGAN 5 TAHAP ALUR PERKARA -->
  <div class="section-title">IV. Riwayat Perkembangan 5 Tahap Alur Perkara</div>
  <div class="tahapan-list">
    <div class="tahapan-item">
      <div class="tahapan-num">1</div>
      <div class="tahapan-content">
        <div class="tahapan-title">Tahap 01: Pengisian Formulir Pengaduan</div>
        <div class="tahapan-desc">Formulir pendaftaran dan uraian kasus telah berhasil terekam dalam sistem PKBH UINSSC.</div>
      </div>
    </div>
    <div class="tahapan-item">
      <div class="tahapan-num">2</div>
      <div class="tahapan-content">
        <div class="tahapan-title">Tahap 02: Verifikasi Kelengkapan Berkas & Identitas</div>
        <div class="tahapan-desc">Pemeriksaan keabsahan kartu identitas (KTP), SKTM, dan bukti awal oleh Tim Admin Relawan PKBH.</div>
      </div>
    </div>
    <div class="tahapan-item">
      <div class="tahapan-num">3</div>
      <div class="tahapan-content">
        <div class="tahapan-title">Tahap 03: Analisis Kasus & Rekomendasi Penanganan</div>
        <div class="tahapan-desc">Kajian konstruksi hukum perkara dan penentuan arah bantuan (Litigasi Pengadilan / Non-Litigasi Mediasi).</div>
      </div>
    </div>
    <div class="tahapan-item">
      <div class="tahapan-num">4</div>
      <div class="tahapan-content">
        <div class="tahapan-title">Tahap 04: Pemberian Bantuan Hukum & Pendampingan</div>
        <div class="tahapan-desc">Penugasan Advokat Pendamping: <strong>${advokatPendamping}</strong>. Pelaksanaan pendampingan resmi.</div>
      </div>
    </div>
    <div class="tahapan-item">
      <div class="tahapan-num">5</div>
      <div class="tahapan-content">
        <div class="tahapan-title">Tahap 05: Evaluasi & Penutupan Perkara Selesai</div>
        <div class="tahapan-desc">Pemberian laporan evaluasi bantuan hukum kepada pemohon dan pengarsipan dokumentasi perkara.</div>
      </div>
    </div>
  </div>

  <!-- BAGIAN V: TINDAK LANJUT ADVOKAT & DOKUMENTASI AKHIR -->
  <div class="section-title">V. Catatan Tindak Lanjut & Dokumentasi Foto Penyelesaian</div>
  <table class="data-table">
    <tr>
      <td class="label-col">Advokat / Konselor Pendamping</td>
      <td class="val-col"><strong>${advokatPendamping}</strong></td>
    </tr>
    <tr>
      <td class="label-col">Catatan Perkembangan Tim</td>
      <td class="val-col" style="white-space: pre-wrap;">${detail.catatan_admin || 'Penanganan perkara berjalan sesuai dengan prosedur operasional standar PKBH UINSSC.'}</td>
    </tr>
  </table>

  ${dokumentasiList.length > 0 ? `
    <div class="doc-grid">
      ${dokumentasiList.map((d) => `
        <div class="doc-card">
          <img src="${resolveImageUrl(d.gambar_url || d.foto_url)}" alt="${d.judul || 'Dokumentasi'}" onerror="this.style.display='none'" />
          <div class="doc-card-title">${d.judul || 'Foto Penyelesaian Perkara'}</div>
          <small style="color: #64748b; font-size: 9px;">${d.keterangan || ''}</small>
        </div>
      `).join('')}
    </div>
  ` : ''}

  <!-- TANDA TANGAN PENGESAHAN -->
  <div class="ttd-container">
    <div class="ttd-box">
      <div>Pemohon / Pelapor</div>
      <div class="ttd-space"></div>
      <div class="ttd-name">${namaPemohon}</div>
      <small style="color: #64748b;">(Tanda Tangan)</small>
    </div>

    <div class="ttd-box">
      <div>Cirebon, ${tglCetak}</div>
      <div>Pusat Bantuan Hukum (PKBH) UINSSC</div>
      <div class="ttd-space"></div>
      <div class="ttd-name">Tim Advokat & Relawan PKBH</div>
      <small style="color: #64748b;">NIP / NIA Resmi PKBH UINSSC</small>
    </div>
  </div>

  <div class="footer-note">
    Dokumen ini dicetak secara otomatis melalui Sistem Informasi Sigap Hukum PKBH UIN Siber Syekh Nurjati Cirebon.<br/>
    Segala data yang tercantum dilindungi kerahasiaannya sesuai ketentuan kode etik advokat dan peraturan perundang-undangan.
  </div>
</body>
</html>
  `;
}

/**
 * Membangun template HTML Salinan Formulir Pendaftaran (Khusus Pelapor)
 */
function buildFormulirPelaporHtml(detail) {
  const noTiket = detail.no_tiket || 'PKBH-' + (detail.id || '001');
  const tglPengajuan = formatTanggal(detail.created_at || new Date().toISOString());
  const tglCetak = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const namaPemohon =
    detail.nama_lengkap ||
    detail.user?.nama ||
    detail.user?.name ||
    detail.nama_pemohon ||
    detail.nama ||
    (detail.jawaban && typeof detail.jawaban === 'object' && !Array.isArray(detail.jawaban)
      ? detail.jawaban.nama_lengkap || detail.jawaban.nama
      : null) ||
    '-';

  const emailPemohon =
    detail.email ||
    detail.user?.email ||
    (detail.jawaban && typeof detail.jawaban === 'object' && !Array.isArray(detail.jawaban)
      ? detail.jawaban.email
      : null) ||
    '-';

  const noHpPemohon =
    detail.no_telepon ||
    detail.no_hp ||
    detail.telepon ||
    detail.user?.no_hp ||
    detail.user?.telepon ||
    (detail.jawaban && typeof detail.jawaban === 'object' && !Array.isArray(detail.jawaban)
      ? detail.jawaban.telepon || detail.jawaban.no_telepon || detail.jawaban.no_hp
      : null) ||
    '-';

  const nikPemohon =
    detail.nik ||
    detail.user?.nik ||
    (detail.jawaban && typeof detail.jawaban === 'object' && !Array.isArray(detail.jawaban)
      ? detail.jawaban.nik
      : null) ||
    (Array.isArray(detail.jawaban)
      ? detail.jawaban.find((j) => j.kunci === 'nik')?.nilai
      : null) ||
    '-';

  const tipePelapor =
    detail.tipe_pelapor ||
    detail.user?.tipe_pelapor ||
    (detail.sumber === 'offline' ? 'Offline' : 'Masyarakat Umum');

  const jenisLayananLabel =
    detail.jenis_layanan === 'konsultasi'
      ? 'Konsultasi Hukum'
      : detail.jenis_layanan === 'pengaduan'
      ? 'Pengaduan Hukum'
      : detail.jenis_layanan === 'bantuan_hukum'
      ? 'Bantuan Hukum Litigasi & Non-Litigasi'
      : detail.jenis_layanan || 'Bantuan Hukum';

  const kategoriLabel =
    detail.kategori ||
    (detail.jawaban && typeof detail.jawaban === 'object' && !Array.isArray(detail.jawaban)
      ? detail.jawaban.kategori
      : null) ||
    (Array.isArray(detail.jawaban)
      ? detail.jawaban.find((j) => j.kunci === 'kategori')?.nilai
      : null) ||
    'Umum';

  // Normalisasi jawaban formulir
  let jawabanItems = [];
  if (Array.isArray(detail.jawaban)) {
    jawabanItems = detail.jawaban;
  } else if (typeof detail.jawaban === 'string') {
    try {
      const parsed = JSON.parse(detail.jawaban);
      if (Array.isArray(parsed)) jawabanItems = parsed;
      else if (parsed && typeof parsed === 'object') {
        jawabanItems = Object.entries(parsed).map(([k, v]) => ({
          kunci: k,
          label: k.replace(/_/g, ' ').toUpperCase(),
          nilai: typeof v === 'object' ? v?.name || v?.nama || JSON.stringify(v) : String(v),
        }));
      }
    } catch (_) {}
  } else if (detail.jawaban && typeof detail.jawaban === 'object') {
    jawabanItems = Object.entries(detail.jawaban).map(([k, v]) => ({
      kunci: k,
      label: k.replace(/_/g, ' ').toUpperCase(),
      nilai: typeof v === 'object' ? v?.name || v?.nama || JSON.stringify(v) : String(v),
    }));
  }

  // Jika jawabanItems kosong, ambil dari top-level detail
  if (jawabanItems.length === 0) {
    if (detail.judul) jawabanItems.push({ label: 'Judul Permohonan', nilai: detail.judul });
    if (detail.kronologi) jawabanItems.push({ label: 'Uraian Kasus', nilai: detail.kronologi });
    if (detail.alamat) jawabanItems.push({ label: 'Alamat Pemohon', nilai: detail.alamat });
  }

  // Kumpulkan berkas lampiran
  const berkasLampiran = [];
  jawabanItems.forEach((item) => {
    if (item.tipe === 'berkas' || item.berkas_url || item.nama_berkas) {
      berkasLampiran.push({
        label: item.label || item.kunci || 'Dokumen Lampiran',
        nama: item.nama_berkas || 'Berkas Terunggah',
        url: resolveImageUrl(item.berkas_url),
      });
    }
  });

  // Ekstrak juga dari detail.berkas jika dikirim sebagai objek berkas
  if (detail.berkas && typeof detail.berkas === 'object') {
    Object.entries(detail.berkas).forEach(([k, fileObj]) => {
      if (fileObj) {
        if (Array.isArray(fileObj)) {
          fileObj.forEach((f, idx) => {
            berkasLampiran.push({
              label: `${k.toUpperCase()} (${idx + 1})`,
              nama: f?.name || f?.nama || `Berkas ${idx + 1}`,
              url: resolveImageUrl(f?.uri || f?.url),
            });
          });
        } else {
          berkasLampiran.push({
            label: k.toUpperCase(),
            nama: fileObj?.name || fileObj?.nama || 'Berkas Terlampir',
            url: resolveImageUrl(fileObj?.uri || fileObj?.url),
          });
        }
      }
    });
  }

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Salinan Formulir Perkara #${noTiket}</title>
  <style>
    body {
      font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
      margin: 20px 30px;
      color: #1a202c;
      font-size: 12px;
      line-height: 1.5;
    }
    .kop-container {
      text-align: center;
      border-bottom: 3px double #002082;
      padding-bottom: 12px;
      margin-bottom: 18px;
    }
    .kop-title-instansi {
      font-size: 13px;
      font-weight: bold;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: #002082;
      margin: 0;
    }
    .kop-title-nama {
      font-size: 18px;
      font-weight: 800;
      color: #001452;
      margin: 2px 0;
      text-transform: uppercase;
    }
    .kop-sub {
      font-size: 10px;
      color: #4a5568;
      margin: 2px 0;
    }
    .doc-header {
      text-align: center;
      margin-bottom: 20px;
    }
    .doc-title {
      font-size: 14px;
      font-weight: bold;
      text-transform: uppercase;
      text-decoration: underline;
      color: #002082;
      margin-bottom: 4px;
    }
    .doc-subtitle {
      font-size: 11px;
      color: #4a5568;
    }
    .section-title {
      font-size: 11.5px;
      font-weight: bold;
      background: #f1f5f9;
      padding: 6px 10px;
      border-left: 4px solid #002082;
      margin-top: 16px;
      margin-bottom: 10px;
      text-transform: uppercase;
      color: #002082;
    }
    table.data-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 10px;
    }
    table.data-table td {
      padding: 5px 8px;
      vertical-align: top;
      font-size: 11px;
    }
    table.data-table td.label-col {
      width: 28%;
      color: #4a5568;
      font-weight: 600;
      border-bottom: 1px solid #edf2f7;
    }
    table.data-table td.val-col {
      width: 72%;
      color: #1a202c;
      border-bottom: 1px solid #edf2f7;
    }
    .badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 12px;
      font-size: 10px;
      font-weight: bold;
      background: #e0f2fe;
      color: #0369a1;
    }
    .ttd-container {
      margin-top: 30px;
      display: flex;
      justify-content: space-between;
      page-break-inside: avoid;
    }
    .ttd-box {
      width: 44%;
      text-align: center;
      font-size: 11px;
    }
    .ttd-space {
      height: 60px;
    }
    .ttd-name {
      font-weight: bold;
      text-decoration: underline;
    }
    .footer-note {
      margin-top: 30px;
      padding-top: 10px;
      border-top: 1px dashed #cbd5e1;
      font-size: 9.5px;
      color: #64748b;
      text-align: center;
      line-height: 1.4;
    }
  </style>
</head>
<body>
  <div class="kop-container">
    <div class="kop-title-instansi">KEMENTERIAN AGAMA REPUBLIK INDONESIA</div>
    <div class="kop-title-nama">PUSAT KONSULTASI DAN BANTUAN HUKUM (PKBH)</div>
    <div class="kop-sub">UNIVERSITAS ISLAM NEGERI SIBER SYEKH NURJATI CIREBON</div>
    <div class="kop-sub">Jl. Perjuangan By Pass Sunyaragi, Kec. Kesambi, Kota Cirebon, Jawa Barat 45132</div>
    <div class="kop-sub">Layanan Pro Bono: pkbh@uinssc.ac.id | WhatsApp Call Center: 0822-3014-4449</div>
  </div>

  <div class="doc-header">
    <div class="doc-title">TANDA TERIMA & SALINAN FORMULIR PENGAJUAN PERKARA</div>
    <div class="doc-subtitle">Nomor Bukti Registrasi: <strong>#${noTiket}</strong></div>
  </div>

  <div class="section-title">I. INFORMASI REGISTRASI PERKARA</div>
  <table class="data-table">
    <tr>
      <td class="label-col">Nomor Tiket:</td>
      <td class="val-col"><strong>#${noTiket}</strong></td>
    </tr>
    <tr>
      <td class="label-col">Waktu Pengajuan:</td>
      <td class="val-col">${tglPengajuan}</td>
    </tr>
    <tr>
      <td class="label-col">Layanan Dipilih:</td>
      <td class="val-col"><strong>${jenisLayananLabel}</strong></td>
    </tr>
    <tr>
      <td class="label-col">Kategori Perkara:</td>
      <td class="val-col">${kategoriLabel}</td>
    </tr>
    <tr>
      <td class="label-col">Status Permohonan:</td>
      <td class="val-col"><span class="badge">Terdaftar di Sistem</span></td>
    </tr>
  </table>

  <div class="section-title">II. IDENTITAS PEMOHON / PELAPOR</div>
  <table class="data-table">
    <tr>
      <td class="label-col">Nama Lengkap:</td>
      <td class="val-col"><strong>${namaPemohon}</strong></td>
    </tr>
    <tr>
      <td class="label-col">NIK (Nomor KTP):</td>
      <td class="val-col">${nikPemohon}</td>
    </tr>
    <tr>
      <td class="label-col">Nomor WhatsApp / HP:</td>
      <td class="val-col">${noHpPemohon}</td>
    </tr>
    <tr>
      <td class="label-col">Alamat Email:</td>
      <td class="val-col">${emailPemohon}</td>
    </tr>
    <tr>
      <td class="label-col">Kategori Pengaju:</td>
      <td class="val-col">${tipePelapor}</td>
    </tr>
  </table>

  <div class="section-title">III. URAIAN KRONOLOGI / POKOK PERKARA</div>
  <table class="data-table">
    <tr>
      <td class="label-col">Pokok Permasalahan:</td>
      <td class="val-col" style="line-height: 1.6;">
        ${detail.kronologi || detail.uraian || detail.kasus || 'Kronologi dan uraian duduk perkara telah tersimpan resmi pada sistem pengaduan Sigap Hukum PKBH UINSSC.'}
      </td>
    </tr>
  </table>

  ${jawabanItems.length > 0 ? `
    <div class="section-title">IV. ISIAN FORMULIR & LAMPIRAN DOKUMEN</div>
    <table class="data-table">
      ${jawabanItems.map((j) => `
        <tr>
          <td class="label-col">${j.label || j.kunci || 'Pertanyaan'}:</td>
          <td class="val-col">
            ${j.tipe === 'berkas' ? `
              <strong>[Dokumen Terlampir]:</strong> ${j.nama_berkas || 'Berkas Dokumen'}
            ` : (j.nilai || '-')}
          </td>
        </tr>
      `).join('')}
    </table>
  ` : ''}

  ${berkasLampiran.length > 0 ? `
    <div class="section-title">V. DAFTAR DOKUMEN PENDUKUNG TERLAMPIR</div>
    <table class="data-table">
      ${berkasLampiran.map((b, i) => `
        <tr>
          <td class="label-col">Berkas 0${i + 1}:</td>
          <td class="val-col">
            <strong>${b.label}</strong>: ${b.nama}
          </td>
        </tr>
      `).join('')}
    </table>
  ` : ''}

  <div class="ttd-container">
    <div class="ttd-box">
      <div>Pemohon / Pelapor,</div>
      <div class="ttd-space"></div>
      <div class="ttd-name">${namaPemohon}</div>
      <small style="color: #64748b;">(Tanda Tangan Pemohon)</small>
    </div>

    <div class="ttd-box">
      <div>Cirebon, ${tglCetak}</div>
      <div>Petugas Penerima Berkas PKBH,</div>
      <div class="ttd-space"></div>
      <div class="ttd-name">Admin / Relawan PKBH</div>
      <small style="color: #64748b;">UIN Siber Syekh Nurjati Cirebon</small>
    </div>
  </div>

  <div class="footer-note">
    Tanda terima ini merupakan bukti sah pendaftaran formulir bantuan hukum pada Pusat Konsultasi dan Bantuan Hukum (PKBH) UIN Siber Syekh Nurjati Cirebon.<br/>
    Simpan nomor tiket <strong>#${noTiket}</strong> untuk memantau perkembangan penanganan perkara Anda secara berkala melalui aplikasi Sigap Hukum PKBH.
  </div>
</body>
</html>
  `;
}

