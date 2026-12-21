import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system';
import { Alert, Platform } from 'react-native';
import { resolveFileUrl } from './fileDownloader';
import { formatFileSize } from './filePicker';
import { formatTanggal } from './dateFormatter';
import { getAuthToken } from '../api/storage';
import { PKBH_WATERMARK_DATA_URI, UINSSC_LOGO_DATA_URI } from './pkbhWatermark';

function escapeHtml(value) {
  if (value === null || value === undefined) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isImageFile(name = '', mime = '', url = '') {
  const combined = `${name} ${mime} ${url}`.toLowerCase();
  if (mime && mime.toLowerCase().includes('pdf')) return false;
  if (name && /\.pdf$/i.test(name.trim())) return false;
  return (
    combined.startsWith('data:image/') ||
    /\.(png|jpe?g|webp|gif|bmp)(\?.*)?$/i.test(name) ||
    /\.(png|jpe?g|webp|gif|bmp)(\?.*)?$/i.test(url) ||
    combined.includes('image/')
  );
}

function guessImageMime(name = '', mime = '') {
  const s = `${name} ${mime}`.toLowerCase();
  if (s.includes('png')) return 'image/png';
  if (s.includes('webp')) return 'image/webp';
  if (s.includes('gif')) return 'image/gif';
  return 'image/jpeg';
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    if (typeof FileReader === 'undefined') {
      reject(new Error('FileReader tidak tersedia'));
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
    reader.onerror = () => reject(new Error('Gagal membaca blob'));
    reader.readAsDataURL(blob);
  });
}

async function localFileToDataUrl(fileObj) {
  if (!fileObj) return null;
  const uri = fileObj.uri || fileObj.url;
  const name = fileObj.name || fileObj.nama || '';
  const mime = fileObj.type || fileObj.mimeType || '';

  if (!isImageFile(name, mime, uri)) {
    return null;
  }

  if (typeof uri === 'string' && uri.startsWith('data:image/')) {
    return uri;
  }

  try {
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (fileObj.file instanceof Blob) {
        return await blobToDataUrl(fileObj.file);
      }
      if (uri) {
        const res = await fetch(uri);
        if (res.ok) {
          const blob = await res.blob();
          return await blobToDataUrl(blob);
        }
      }
      return null;
    }

    if (uri) {
      const b64 = await FileSystem.readAsStringAsync(uri, { encoding: 'base64' });
      if (b64) {
        return `data:${guessImageMime(name, mime)};base64,${b64}`;
      }
    }
  } catch (_) {
    return null;
  }
  return null;
}

async function remoteUrlToDataUrl(url, fileName = '') {
  if (!url) return null;
  if (typeof url === 'string' && url.startsWith('data:image/')) {
    return url;
  }

  const resolvedUrl = resolveFileUrl(url);
  if (!resolvedUrl) return null;

  try {
    const token = await getAuthToken();
    const headers = {};
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    const withQueryToken = (rawUrl) => {
      if (!token || rawUrl.includes('token=')) return rawUrl;
      const sep = rawUrl.includes('?') ? '&' : '?';
      return `${rawUrl}${sep}token=${encodeURIComponent(token)}`;
    };

    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      let res = await fetch(resolvedUrl, { headers });
      if ((!res || !res.ok) && token) {
        res = await fetch(withQueryToken(resolvedUrl));
      }
      if (!res || !res.ok) return null;
      const contentType = res.headers.get('content-type') || '';
      const blob = await res.blob();
      const effectiveType = blob.type || contentType;
      if (!isImageFile(fileName, effectiveType, resolvedUrl)) {
        return null;
      }
      return await blobToDataUrl(blob);
    }

    const cleanName = String(fileName || 'lampiran.jpg').replace(/[^a-zA-Z0-9._-]/g, '_');
    const tmpUri = `${FileSystem.cacheDirectory}pdf_img_${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${cleanName}`;
    let dl = await FileSystem.downloadAsync(resolvedUrl, tmpUri, { headers });
    if (dl.status !== 200 && token) {
      dl = await FileSystem.downloadAsync(withQueryToken(resolvedUrl), tmpUri);
    }
    if (dl.status !== 200) return null;

    const dlMime = dl.headers?.['content-type'] || dl.headers?.['Content-Type'] || '';
    if (!isImageFile(fileName, dlMime, resolvedUrl)) {
      return null;
    }

    const b64 = await FileSystem.readAsStringAsync(dl.uri, { encoding: 'base64' });
    if (!b64) return null;
    return `data:${guessImageMime(fileName, dlMime)};base64,${b64}`;
  } catch (_) {
    return null;
  }
}

/**
 * Menormalkan isian formulir & lampiran berkas dari berbagai bentuk detail perkara
 * (hasil response server `jawaban[]`, data `fields + formValues + localFiles`, atau legacy).
 */
async function extractNormalizedFormData(detail) {
  const fieldsMeta = Array.isArray(detail.fields) ? detail.fields : [];
  const fieldsByKey = {};
  fieldsMeta.forEach((f) => {
    if (f?.kunci) fieldsByKey[f.kunci] = f;
  });

  const textEntries = [];
  const attachments = [];
  const seenTextKeys = new Set();

  // 1. Jika detail.jawaban adalah array resmi dari server / store
  if (Array.isArray(detail.jawaban) && detail.jawaban.length > 0) {
    for (const item of detail.jawaban) {
      const kunci = item.kunci || '';
      const label = item.label || fieldsByKey[kunci]?.label || kunci.replace(/_/g, ' ');
      const isBerkas =
        item.tipe === 'berkas' ||
        Boolean(item.berkas_url) ||
        Boolean(item.nama_berkas);

      if (isBerkas) {
        const localMatch = findLocalFileForKey(detail.localFiles || detail.berkas, kunci, item.nama_berkas);
        const fileName = item.nama_berkas || localMatch?.name || 'Berkas Terlampir';
        const fileUrl = item.berkas_url || localMatch?.uri || null;
        const mime = localMatch?.type || '';
        const isImg = isImageFile(fileName, mime, fileUrl || '');

        let previewDataUrl = null;
        if (localMatch) {
          previewDataUrl = await localFileToDataUrl(localMatch);
        }
        if (!previewDataUrl && fileUrl) {
          previewDataUrl = await remoteUrlToDataUrl(fileUrl, fileName);
        }

        attachments.push({
          kunci,
          label,
          nama: fileName,
          ukuran: item.ukuran || localMatch?.size || 0,
          url: fileUrl,
          isImage: isImg || Boolean(previewDataUrl),
          previewDataUrl,
        });
      } else {
        seenTextKeys.add(kunci);
        textEntries.push({
          kunci,
          label,
          tipe: item.tipe || 'teks',
          nilai: item.nilai !== null && item.nilai !== undefined && String(item.nilai).trim() !== ''
            ? String(item.nilai)
            : '-',
        });
      }
    }

    // Urutkan mengikuti fieldsMeta tanpa menambahkan baris kosong untuk kolom opsional yang tidak diisi pelapor
    if (fieldsMeta.length > 0) {
      const orderedText = [];
      const textMap = new Map(textEntries.map((t) => [t.kunci, t]));
      fieldsMeta.forEach((f) => {
        if (f.tipe === 'berkas') return;
        if (textMap.has(f.kunci)) {
          orderedText.push(textMap.get(f.kunci));
          textMap.delete(f.kunci);
        } else {
          const fallbackVal = detail.formValues?.[f.kunci];
          if (fallbackVal !== undefined && fallbackVal !== null && String(fallbackVal).trim() !== '') {
            orderedText.push({
              kunci: f.kunci,
              label: f.label || f.kunci,
              tipe: f.tipe || 'teks',
              nilai: String(fallbackVal).trim(),
            });
          }
        }
      });
      // Tambahkan sisa jawaban snapshot (misal kolom yang sudah diubah/dihapus admin)
      textMap.forEach((val) => orderedText.push(val));
      textEntries.length = 0;
      textEntries.push(...orderedText);
    }
  } else {
    // 2. Bangun dari fieldsMeta + formValues / detail.jawaban object
    const valSource =
      detail.formValues ||
      (detail.jawaban && typeof detail.jawaban === 'object' && !Array.isArray(detail.jawaban)
        ? detail.jawaban
        : {});
    const fileSource = detail.localFiles || detail.berkas || {};

    if (fieldsMeta.length > 0) {
      for (const f of fieldsMeta) {
        if (f.tipe === 'berkas') {
          const fObj = fileSource[f.kunci];
          if (Array.isArray(fObj)) {
            for (let i = 0; i < fObj.length; i++) {
              const item = fObj[i];
              if (!item) continue;
              const name = item.name || item.nama || `Berkas_${i + 1}`;
              const previewDataUrl = await localFileToDataUrl(item);
              attachments.push({
                kunci: f.kunci,
                label: `${f.label} #${i + 1}`,
                nama: name,
                ukuran: item.size || 0,
                url: item.uri || item.url || null,
                isImage: isImageFile(name, item.type || '', item.uri || '') || Boolean(previewDataUrl),
                previewDataUrl,
              });
            }
          } else if (fObj && (fObj.uri || fObj.name)) {
            const name = fObj.name || fObj.nama || 'Berkas Terlampir';
            const previewDataUrl = await localFileToDataUrl(fObj);
            attachments.push({
              kunci: f.kunci,
              label: f.label,
              nama: name,
              ukuran: fObj.size || 0,
              url: fObj.uri || fObj.url || null,
              isImage: isImageFile(name, fObj.type || '', fObj.uri || '') || Boolean(previewDataUrl),
              previewDataUrl,
            });
          }
        } else {
          const rawVal = valSource[f.kunci] ?? detail[f.kunci];
          if (rawVal !== undefined && rawVal !== null && String(rawVal).trim() !== '') {
            seenTextKeys.add(f.kunci);
            textEntries.push({
              kunci: f.kunci,
              label: f.label,
              tipe: f.tipe,
              nilai: String(rawVal).trim(),
            });
          }
        }
      }
    } else if (valSource && typeof valSource === 'object') {
      Object.entries(valSource).forEach(([k, v]) => {
        if (k === 'hp_field' || k === 'secondary_contact') return;
        textEntries.push({
          kunci: k,
          label: k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
          tipe: k === 'kronologi' || k === 'alamat' ? 'teks_panjang' : 'teks',
          nilai: v !== undefined && v !== null && String(v).trim() !== '' ? String(v) : '-',
        });
      });

      if (fileSource && typeof fileSource === 'object') {
        for (const [k, fObj] of Object.entries(fileSource)) {
          if (!fObj) continue;
          const items = Array.isArray(fObj) ? fObj : [fObj];
          for (let i = 0; i < items.length; i++) {
            const item = items[i];
            if (!item) continue;
            const name = item.name || item.nama || `Berkas_${i + 1}`;
            const previewDataUrl = await localFileToDataUrl(item);
            attachments.push({
              kunci: k,
              label: k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
              nama: name,
              ukuran: item.size || 0,
              url: item.uri || item.url || null,
              isImage: isImageFile(name, item.type || '', item.uri || '') || Boolean(previewDataUrl),
              previewDataUrl,
            });
          }
        }
      }
    }
  }

  // Fallback jika dokumen_bukti lama ada dan belum masuk attachments
  if (detail.dokumen_bukti_url && attachments.length === 0) {
    const previewDataUrl = await remoteUrlToDataUrl(detail.dokumen_bukti_url, 'dokumen_bukti');
    attachments.push({
      kunci: 'dokumen_bukti',
      label: 'Dokumen Bukti Lampiran',
      nama: 'Dokumen Bukti Pengajuan',
      ukuran: 0,
      url: detail.dokumen_bukti_url,
      isImage: Boolean(previewDataUrl),
      previewDataUrl,
    });
  }

  // Jika masih tidak ada textEntries sama sekali, isi minimal dari kolom pengajuan top-level
  if (textEntries.length === 0) {
    if (detail.nama_lengkap || detail.user?.nama) {
      textEntries.push({ kunci: 'nama_lengkap', label: 'Nama lengkap', tipe: 'teks', nilai: detail.nama_lengkap || detail.user?.nama });
    }
    if (detail.email || detail.user?.email) {
      textEntries.push({ kunci: 'email', label: 'Email', tipe: 'email', nilai: detail.email || detail.user?.email });
    }
    if (detail.kategori) {
      textEntries.push({ kunci: 'kategori', label: 'Kasus / Kategori', tipe: 'teks', nilai: detail.kategori });
    }
    if (detail.kronologi) {
      textEntries.push({ kunci: 'kronologi', label: 'Kronologi singkat', tipe: 'teks_panjang', nilai: detail.kronologi });
    }
  }

  return { textEntries, attachments };
}

function findLocalFileForKey(localFiles, kunci, targetName) {
  if (!localFiles || !kunci || !localFiles[kunci]) return null;
  const entry = localFiles[kunci];
  if (Array.isArray(entry)) {
    return entry.find((f) => f && (!targetName || f.name === targetName)) || entry[0] || null;
  }
  return entry;
}

function formatStatusLabel(status) {
  const s = String(status || 'diajukan').toLowerCase();
  const map = {
    diajukan: 'Diajukan (Menunggu Verifikasi)',
    perlu_dilengkapi: 'Perlu Dilengkapi',
    terverifikasi: 'Terverifikasi',
    diverifikasi: 'Terverifikasi',
    dianalisis: 'Analisis Kasus',
    penanganan: 'Dalam Penanganan',
    ditangani: 'Dalam Penanganan',
    selesai: 'Selesai',
    ditolak: 'Ditolak',
    dibatalkan: 'Dibatalkan',
  };
  return map[s] || s.toUpperCase();
}

function formatLayananLabel(detail) {
  const j = String(detail.jenis_layanan || '').toLowerCase();
  const base =
    j === 'konsultasi'
      ? 'Konsultasi Hukum'
      : j === 'pengaduan'
      ? 'Pengaduan Hukum'
      : j === 'bantuan_hukum'
      ? 'Bantuan Hukum'
      : detail.jenis_layanan || 'Bantuan Hukum';

  if (j === 'bantuan_hukum' && detail.jenis_bantuan) {
    const sub = detail.jenis_bantuan === 'litigasi' ? 'Litigasi' : 'Non-Litigasi';
    return `${base} (${sub})`;
  }
  return base;
}

function extractApplicantSummary(detail, textEntries) {
  const findVal = (keys) => {
    for (const k of keys) {
      const hit = textEntries.find((t) => t.kunci === k && t.nilai && t.nilai !== '-');
      if (hit) return hit.nilai;
    }
    return null;
  };

  const namaPemohon =
    findVal(['nama_lengkap', 'nama', 'nama_pemohon']) ||
    detail.nama_lengkap ||
    detail.user?.nama ||
    detail.user?.name ||
    '-';

  const emailPemohon =
    findVal(['email']) ||
    detail.email ||
    detail.user?.email ||
    '-';

  const noHpPemohon =
    findVal(['no_telepon', 'telepon', 'no_hp']) ||
    detail.no_telepon ||
    detail.telepon ||
    detail.no_hp ||
    detail.user?.no_telepon ||
    detail.user?.telepon ||
    '-';

  const tipePelapor =
    detail.tipe_pelapor ||
    detail.user?.tipe_pelapor ||
    (detail.sumber === 'offline' ? 'Pemohon Offline' : 'Masyarakat Umum');

  return { namaPemohon, emailPemohon, noHpPemohon, tipePelapor };
}

/**
 * Menghasilkan dan mengunduh berkas bundel PDF lengkap untuk satu kasus perkara (KHUSUS ADMIN),
 * berisi isian formulir lengkap, gambar dokumen yang diunggah pelapor, alur tahapan, catatan advokat,
 * serta foto dokumentasi penyelesaian.
 */
export async function unduhBundelPdfPerkara(detail) {
  if (!detail) {
    Alert.alert('Perhatian', 'Data perkara tidak valid untuk dicetak.');
    return false;
  }

  const cleanTiket = String(detail.no_tiket || detail.id || 'PKBH').replace(/[^a-zA-Z0-9_-]/g, '_');
  let htmlContent = '';

  try {
    const { textEntries, attachments } = await extractNormalizedFormData(detail);

    const rawDok = Array.isArray(detail.dokumentasis)
      ? [...detail.dokumentasis]
      : Array.isArray(detail.dokumentasi)
      ? [...detail.dokumentasi]
      : [];
    if (detail.foto_dokumentasi_url) {
      rawDok.push({
        judul: 'Foto Penyelesaian Kasus',
        gambar_url: detail.foto_dokumentasi_url,
        keterangan: detail.catatan_admin || 'Dokumentasi penutupan perkara',
      });
    }

    const resolvedDok = [];
    for (const d of rawDok) {
      const srcUrl = d.gambar_url || d.foto_url || d.file_url || d.url;
      const preview = srcUrl ? await remoteUrlToDataUrl(srcUrl, d.judul || 'dok.jpg') : null;
      resolvedDok.push({
        judul: d.judul || 'Dokumentasi Perkara',
        keterangan: d.keterangan || '',
        previewDataUrl: preview,
      });
    }

    htmlContent = buildPerkaraHtml(detail, textEntries, attachments, resolvedDok);

    return await exportHtmlToPdf(htmlContent, `Berkas_Perkara_${cleanTiket}.pdf`, `Unduh Berkas Lengkap #${cleanTiket}`);
  } catch (error) {
    try {
      if (htmlContent) {
        return await exportHtmlToPdf(htmlContent, `Berkas_Perkara_${cleanTiket}.pdf`, `Unduh Berkas Lengkap #${cleanTiket}`);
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
 * Menghasilkan dan mengunduh salinan formulir pendaftaran pelapor (Data Identitas Pemohon
 * & Rincian Pokok Perkara beserta berkas/gambar yang diunggah pelapor).
 */
export async function unduhFormulirPdfPelapor(detail) {
  if (!detail) {
    Alert.alert('Perhatian', 'Data perkara tidak valid untuk dicetak.');
    return false;
  }

  const cleanTiket = String(detail.no_tiket || detail.id || 'PKBH').replace(/[^a-zA-Z0-9_-]/g, '_');
  let htmlContent = '';

  try {
    const { textEntries, attachments } = await extractNormalizedFormData(detail);
    htmlContent = buildFormulirPelaporHtml(detail, textEntries, attachments);

    return await exportHtmlToPdf(htmlContent, `Formulir_PKBH_${cleanTiket}.pdf`, `Unduh Salinan Formulir #${cleanTiket}`);
  } catch (error) {
    try {
      if (htmlContent) {
        return await exportHtmlToPdf(htmlContent, `Formulir_PKBH_${cleanTiket}.pdf`, `Unduh Salinan Formulir #${cleanTiket}`);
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

async function printHtmlOnWeb(htmlContent, filename) {
  if (typeof document === 'undefined' || typeof window === 'undefined') {
    await Print.printAsync({ html: htmlContent });
    return true;
  }

  const oldFrame = document.getElementById('pkbh-pdf-print-iframe');
  if (oldFrame && oldFrame.parentNode) {
    oldFrame.parentNode.removeChild(oldFrame);
  }

  const iframe = document.createElement('iframe');
  iframe.id = 'pkbh-pdf-print-iframe';
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.left = '-10000px';
  iframe.style.top = '0';
  iframe.style.width = '794px';
  iframe.style.height = '1123px';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const iframeWin = iframe.contentWindow;
  const iframeDoc = iframeWin?.document;
  if (!iframeWin || !iframeDoc) {
    if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
    const popup = window.open('', '_blank', 'width=860,height=900');
    if (!popup) {
      throw new Error('Browser memblokir jendela cetak PDF. Izinkan pop-up atau gunakan tombol cetak browser.');
    }
    popup.document.open();
    popup.document.write(htmlContent);
    popup.document.close();
    popup.focus();
    setTimeout(() => {
      popup.print();
    }, 350);
    return true;
  }

  iframeDoc.open();
  iframeDoc.write(htmlContent);
  iframeDoc.close();

  // Tunggu semua gambar (termasuk base64 data URI) selesai di-load sebelum print
  const imgs = Array.from(iframeDoc.images || []);
  if (imgs.length > 0) {
    await Promise.race([
      Promise.all(
        imgs.map((img) => {
          if (img.complete) return Promise.resolve();
          return new Promise((resolve) => {
            img.addEventListener('load', resolve, { once: true });
            img.addEventListener('error', resolve, { once: true });
          });
        })
      ),
      new Promise((resolve) => setTimeout(resolve, 4000)),
    ]);
  }

  await new Promise((resolve) => setTimeout(resolve, 150));

  const prevTitle = document.title;
  const cleanTitle = String(filename || 'Formulir_PKBH').replace(/\.pdf$/i, '');
  document.title = cleanTitle;

  const cleanup = () => {
    document.title = prevTitle;
    setTimeout(() => {
      if (iframe.parentNode) {
        iframe.parentNode.removeChild(iframe);
      }
    }, 1000);
  };

  iframeWin.addEventListener('afterprint', cleanup, { once: true });
  iframeWin.focus();
  iframeWin.print();

  // Fallback pembersihan bila browser tidak memicu event afterprint
  setTimeout(() => {
    document.title = prevTitle;
  }, 3000);
  setTimeout(() => {
    if (iframe.parentNode) {
      iframe.parentNode.removeChild(iframe);
    }
  }, 60000);

  return true;
}

async function exportHtmlToPdf(htmlContent, filename, dialogTitle) {
  if (Platform.OS === 'web') {
    return await printHtmlOnWeb(htmlContent, filename);
  }

  const { uri } = await Print.printToFileAsync({
    html: htmlContent,
    base64: false,
  });

  let targetUri = uri;
  try {
    const cleanPath = `${FileSystem.cacheDirectory}${filename}`;
    await FileSystem.copyAsync({ from: uri, to: cleanPath });
    targetUri = cleanPath;
  } catch (_) {
    targetUri = uri;
  }

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(targetUri, {
      mimeType: 'application/pdf',
      dialogTitle,
    });
    return true;
  }

  await Print.printAsync({ html: htmlContent });
  return true;
}

function renderAttachmentsHtmlSection(attachments) {
  if (!attachments || attachments.length === 0) {
    return `
      <div class="section-title">III. LAMPIRAN DOKUMEN PERSYARATAN</div>
      <table class="data-table">
        <tr>
          <td colspan="2" style="color: #64748b; font-style: italic; padding: 8px;">
            Tidak ada dokumen yang diunggah pada formulir ini.
          </td>
        </tr>
      </table>
    `;
  }

  const imageAttachments = attachments.filter((b) => b.previewDataUrl);
  const tableRows = attachments
    .map(
      (b, idx) => `
      <tr>
        <td class="label-col">${idx + 1}. ${escapeHtml(b.label)}</td>
        <td class="val-col">
          <strong>${escapeHtml(b.nama)}</strong>
          ${b.ukuran ? ` <span style="color:#64748b;">(${escapeHtml(formatFileSize(b.ukuran))})</span>` : ''}
          <span class="file-badge">${b.previewDataUrl ? 'Gambar Terlampir di Bawah' : b.isImage ? 'File Gambar Terunggah' : 'Dokumen PDF Terunggah'}</span>
        </td>
      </tr>
    `
    )
    .join('');

  const visualCards = imageAttachments
    .map(
      (b, idx) => `
      <div class="attachment-card">
        <div class="attachment-card-header">
          <strong>Lampiran ${idx + 1}: ${escapeHtml(b.label)}</strong>
          <span>${escapeHtml(b.nama)}${b.ukuran ? ` • ${escapeHtml(formatFileSize(b.ukuran))}` : ''}</span>
        </div>
        <div class="attachment-img-wrap">
          <img src="${b.previewDataUrl}" alt="${escapeHtml(b.label)}" />
        </div>
      </div>
    `
    )
    .join('');

  return `
    <div class="section-title">III. BERKAS / DOKUMEN YANG DIUNGGAH PELAPOR</div>
    <table class="data-table">
      ${tableRows}
    </table>
    ${
      imageAttachments.length > 0
        ? `
      <div class="section-title">IV. SALINAN VISUAL DOKUMEN LAMPIRAN (KTP, SKTM & BUKTI)</div>
      <div class="attachment-grid">
        ${visualCards}
      </div>
    `
        : ''
    }
  `;
}

/**
 * Template HTML Bundel Rekap Perkara (Khusus Admin)
 */
function buildPerkaraHtml(detail, textEntries, attachments, resolvedDok) {
  const noTiket = detail.no_tiket || 'PKBH-' + (detail.id || '001');
  const tglPengajuan = formatTanggal(detail.created_at || new Date().toISOString());
  const tglCetak = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const { namaPemohon, emailPemohon, noHpPemohon, tipePelapor } = extractApplicantSummary(detail, textEntries);
  const advokatPendamping = detail.advokat_pendamping || detail.penugasan?.advokat?.nama || detail.advokat?.nama || 'Tim Advokat & Relawan PKBH UINSSC';

  const statusLower = String(detail.status || 'diajukan').toLowerCase();
  const badgeClass =
    statusLower === 'selesai'
      ? 'badge-success'
      : statusLower === 'ditolak' || statusLower === 'dibatalkan'
      ? 'badge-danger'
      : statusLower === 'penanganan' || statusLower === 'ditangani'
      ? 'badge-process'
      : 'badge-pending';

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Rekapitulasi Berkas Perkara #${escapeHtml(noTiket)}</title>
  <style>
    body {
      font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
      margin: 20px 28px;
      color: #1a202c;
      font-size: 11.5px;
      line-height: 1.48;
    }
    .kop-container {
      text-align: center;
      border-bottom: 3px double #002082;
      padding-bottom: 10px;
      margin-bottom: 16px;
    }
    .kop-title-instansi {
      font-size: 12px;
      font-weight: bold;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: #002082;
    }
    .kop-title-nama {
      font-size: 17px;
      font-weight: 800;
      color: #001452;
      margin: 2px 0;
      text-transform: uppercase;
    }
    .kop-sub {
      font-size: 10px;
      color: #4a5568;
      margin: 1px 0;
    }
    .doc-header {
      text-align: center;
      margin-bottom: 18px;
    }
    .doc-title {
      font-size: 14px;
      font-weight: bold;
      text-transform: uppercase;
      text-decoration: underline;
      color: #002082;
      margin-bottom: 3px;
    }
    .doc-subtitle {
      font-size: 11px;
      color: #4a5568;
    }
    .badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 12px;
      font-size: 10px;
      font-weight: bold;
      text-transform: uppercase;
    }
    .badge-success { background: #dcfce7; color: #15803d; }
    .badge-process { background: #e0f2fe; color: #0369a1; }
    .badge-pending { background: #fef3c7; color: #b45309; }
    .badge-danger { background: #fee2e2; color: #b91c1c; }
    .file-badge {
      display: inline-block;
      margin-left: 6px;
      padding: 1px 6px;
      border-radius: 4px;
      font-size: 9px;
      font-weight: 600;
      background: #e0f2fe;
      color: #0369a1;
    }
    .section-title {
      font-size: 11.5px;
      font-weight: bold;
      background: #f1f5f9;
      padding: 6px 10px;
      border-left: 4px solid #002082;
      margin-top: 16px;
      margin-bottom: 8px;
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
      border-bottom: 1px solid #edf2f7;
    }
    table.data-table td.label-col {
      width: 30%;
      color: #4a5568;
      font-weight: 600;
    }
    table.data-table td.val-col {
      width: 70%;
      color: #1a202c;
    }
    .attachment-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      margin-top: 8px;
    }
    .attachment-card {
      width: 48%;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 8px;
      background: #f8fafc;
      box-sizing: border-box;
      page-break-inside: avoid;
    }
    .attachment-card-header {
      margin-bottom: 6px;
      font-size: 10px;
      color: #1e293b;
    }
    .attachment-card-header span {
      display: block;
      font-size: 9px;
      color: #64748b;
    }
    .attachment-img-wrap {
      text-align: center;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 4px;
      padding: 4px;
    }
    .attachment-img-wrap img {
      max-width: 100%;
      max-height: 210px;
      object-fit: contain;
    }
    .ttd-container {
      margin-top: 30px;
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
      height: 55px;
    }
    .ttd-name {
      font-weight: bold;
      text-decoration: underline;
      color: #002082;
    }
    .footer-note {
      margin-top: 22px;
      border-top: 1px solid #e2e8f0;
      padding-top: 8px;
      font-size: 9px;
      color: #94a3b8;
      text-align: center;
    }
  </style>
</head>
<body>
  <div class="watermark-overlay">
    <img src="${PKBH_WATERMARK_DATA_URI}" alt="Watermark PKBH UINSSC" />
  </div>
  <div class="pdf-content">
  <div class="kop-container">
    <div class="kop-title-instansi">Pusat Konsultasi dan Bantuan Hukum (PKBH)</div>
    <div class="kop-title-nama">UIN Siber Syekh Nurjati Cirebon</div>
    <div class="kop-sub">Jl. Perjuangan By Pass Sunyaragi, Kec. Kesambi, Kota Cirebon, Jawa Barat 45132</div>
    <div class="kop-sub">Email: pkbh@uinssc.ac.id | Telp/WA: 0822-3014-4449</div>
  </div>

  <div class="doc-header">
    <div class="doc-title">BERKAS BUNDEL REKAPITULASI & DOKUMENTASI PERKARA HUKUM</div>
    <div class="doc-subtitle">Nomor Registrasi Tiket: <strong>#${escapeHtml(noTiket)}</strong> | Tanggal: ${escapeHtml(tglPengajuan)}</div>
  </div>

  <div class="section-title">I. RINGKASAN REGISTRASI & STATUS PERKARA</div>
  <table class="data-table">
    <tr>
      <td class="label-col">Nomor Tiket Perkara</td>
      <td class="val-col"><strong>#${escapeHtml(noTiket)}</strong></td>
    </tr>
    <tr>
      <td class="label-col">Sumber Pengajuan</td>
      <td class="val-col">${detail.sumber === 'offline' ? 'Formulir Offline (Loket PKBH)' : 'Online (Aplikasi Sigap Hukum)'}</td>
    </tr>
    <tr>
      <td class="label-col">Jenis Layanan</td>
      <td class="val-col"><strong>${escapeHtml(formatLayananLabel(detail))}</strong></td>
    </tr>
    <tr>
      <td class="label-col">Nama Pemohon</td>
      <td class="val-col"><strong>${escapeHtml(namaPemohon)}</strong> (${escapeHtml(tipePelapor)})</td>
    </tr>
    <tr>
      <td class="label-col">Kontak & Email</td>
      <td class="val-col">${escapeHtml(noHpPemohon)} | ${escapeHtml(emailPemohon)}</td>
    </tr>
    <tr>
      <td class="label-col">Status Penanganan Terakhir</td>
      <td class="val-col"><span class="badge ${badgeClass}">${escapeHtml(formatStatusLabel(detail.status))}</span></td>
    </tr>
  </table>

  <div class="section-title">II. DATA ISIAN FORMULIR PEMOHON</div>
  <table class="data-table">
    ${textEntries
      .map(
        (item) => `
      <tr>
        <td class="label-col">${escapeHtml(item.label)}</td>
        <td class="val-col" style="white-space: pre-wrap;">${escapeHtml(item.nilai)}</td>
      </tr>
    `
      )
      .join('')}
  </table>

  ${renderAttachmentsHtmlSection(attachments)}

  <div class="section-title">V. TINDAK LANJUT ADVOKAT & CATATAN TIM PKBH</div>
  <table class="data-table">
    <tr>
      <td class="label-col">Advokat / Konselor Pendamping</td>
      <td class="val-col"><strong>${escapeHtml(advokatPendamping)}</strong></td>
    </tr>
    <tr>
      <td class="label-col">Catatan Perkembangan Tim</td>
      <td class="val-col" style="white-space: pre-wrap;">${escapeHtml(detail.catatan_admin || 'Penanganan perkara berjalan sesuai prosedur operasional standar PKBH UINSSC.')}</td>
    </tr>
  </table>

  ${
    resolvedDok.length > 0
      ? `
    <div class="section-title">VI. DOKUMENTASI PENANGANAN & PENYELESAIAN</div>
    <div class="attachment-grid">
      ${resolvedDok
        .map(
          (d, i) => `
        <div class="attachment-card">
          <div class="attachment-card-header">
            <strong>${i + 1}. ${escapeHtml(d.judul)}</strong>
            ${d.keterangan ? `<span>${escapeHtml(d.keterangan)}</span>` : ''}
          </div>
          ${
            d.previewDataUrl
              ? `<div class="attachment-img-wrap"><img src="${d.previewDataUrl}" alt="${escapeHtml(d.judul)}" /></div>`
              : `<div style="font-size:10px;color:#64748b;padding:8px;text-align:center;">(Berkas dokumentasi terarsip di server)</div>`
          }
        </div>
      `
        )
        .join('')}
    </div>
  `
      : ''
  }

  <div class="ttd-container">
    <div class="ttd-box">
      <div>Pemohon / Pelapor</div>
      <div class="ttd-space"></div>
      <div class="ttd-name">${escapeHtml(namaPemohon)}</div>
      <small style="color: #64748b;">(Tanda Tangan)</small>
    </div>

    <div class="ttd-box">
      <div>Cirebon, ${escapeHtml(tglCetak)}</div>
      <div>Pusat Konsultasi & Bantuan Hukum (PKBH)</div>
      <div class="ttd-space"></div>
      <div class="ttd-name">Tim Advokat & Relawan PKBH</div>
      <small style="color: #64748b;">UIN Siber Syekh Nurjati Cirebon</small>
    </div>
  </div>

  <div class="footer-note">
    Dokumen ini dicetak secara otomatis melalui Sistem Informasi Sigap Hukum PKBH UIN Siber Syekh Nurjati Cirebon.
  </div>
</body>
</html>
  `;
}

const IDENTITY_FIELD_KEYS = new Set([
  'nama',
  'nama_lengkap',
  'nama_pemohon',
  'email',
  'no_telepon',
  'telepon',
  'no_hp',
  'whatsapp',
  'no_wa',
  'nik',
  'nim',
  'nip',
  'nim_nip',
  'umur',
  'usia',
  'tempat_lahir',
  'tanggal_lahir',
  'jenis_kelamin',
  'pekerjaan',
  'status_pekerjaan',
  'alamat',
  'domisili',
]);

function partitionPelaporInputs(detail, textEntries) {
  const { namaPemohon, emailPemohon, noHpPemohon } = extractApplicantSummary(detail, textEntries);

  const identityEntries = [];
  const caseEntries = [];

  textEntries.forEach((item) => {
    const k = String(item.kunci || '').toLowerCase();
    if (IDENTITY_FIELD_KEYS.has(k)) {
      identityEntries.push(item);
    } else {
      caseEntries.push(item);
    }
  });

  // Pastikan data identitas utama (Nama, Email, Telepon) tetap muncul jika tidak tersimpan sebagai jawaban
  const hasAnyKey = (list, keys) =>
    list.some((item) => keys.includes(String(item.kunci || '').toLowerCase()) && item.nilai && item.nilai !== '-');

  const prependedIdentity = [];
  if (!hasAnyKey(identityEntries, ['nama_lengkap', 'nama', 'nama_pemohon']) && namaPemohon && namaPemohon !== '-') {
    prependedIdentity.push({ kunci: 'nama_lengkap', label: 'Nama Pemohon', nilai: namaPemohon });
  }
  if (!hasAnyKey(identityEntries, ['email']) && emailPemohon && emailPemohon !== '-') {
    prependedIdentity.push({ kunci: 'email', label: 'Email', nilai: emailPemohon });
  }
  if (!hasAnyKey(identityEntries, ['no_telepon', 'telepon', 'no_hp']) && noHpPemohon && noHpPemohon !== '-') {
    prependedIdentity.push({ kunci: 'no_telepon', label: 'Nomor Telepon / WhatsApp', nilai: noHpPemohon });
  }

  const finalIdentityEntries = [...prependedIdentity, ...identityEntries];

  // Pastikan jenis layanan, judul, kategori, dan kronologi muncul di Rincian Pokok Perkara
  const finalCaseEntries = [
    { kunci: 'jenis_layanan', label: 'Jenis Layanan', nilai: formatLayananLabel(detail) },
  ];

  if (detail.judul && !hasAnyKey(caseEntries, ['judul'])) {
    finalCaseEntries.push({ kunci: 'judul', label: 'Judul Kasus / Permohonan', nilai: detail.judul });
  }
  if (detail.kategori && !hasAnyKey(caseEntries, ['kategori'])) {
    finalCaseEntries.push({ kunci: 'kategori', label: 'Kategori Kasus', nilai: detail.kategori });
  }
  if (detail.kronologi && !hasAnyKey(caseEntries, ['kronologi'])) {
    finalCaseEntries.push({ kunci: 'kronologi', label: 'Uraian Kronologi Kasus', nilai: detail.kronologi });
  }

  caseEntries.forEach((item) => {
    finalCaseEntries.push(item);
  });

  return {
    namaPemohon,
    identityEntries: finalIdentityEntries,
    caseEntries: finalCaseEntries,
  };
}

/**
 * Template HTML Formulir Permohonan Resmi (ringkas selayaknya formulir offline PKBH UINSSC):
 * Fokus pada inputan pelapor yaitu poin Data Identitas Pemohon dan Rincian Pokok Perkara
 * beserta dokumen/gambar yang telah diupload oleh pelapor.
 */
function buildFormulirPelaporHtml(detail, textEntries, attachments) {
  const noTiket = detail.no_tiket || 'PKBH-' + (detail.id || '001');
  const tglPengajuan = formatTanggal(detail.created_at || new Date().toISOString());
  const tglCetak = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  const judulFormulir =
    detail.pengaturan?.judul || 'FORMULIR PERMOHONAN BANTUAN HUKUM';

  const { namaPemohon, identityEntries, caseEntries } = partitionPelaporInputs(detail, textEntries);
  const imageAttachments = (attachments || []).filter((b) => b.previewDataUrl || b.isImage);

  const renderRows = (rows) =>
    rows
      .map(
        (item) => `
      <tr>
        <td class="label-col">${escapeHtml(item.label)}</td>
        <td class="val-col" style="white-space: pre-wrap;">${escapeHtml(item.nilai)}</td>
      </tr>
    `
      )
      .join('');

  const attachmentsListHtml =
    attachments && attachments.length > 0
      ? `
      <div class="sub-section-title">Lampiran Dokumen yang Diunggah Pelapor</div>
      <table class="data-table">
        ${attachments
          .map(
            (b, idx) => `
          <tr>
            <td class="label-col">${idx + 1}. ${escapeHtml(b.label)}</td>
            <td class="val-col">
              <strong>${escapeHtml(b.nama)}</strong>
              ${b.ukuran ? ` <span style="color:#64748b;">(${escapeHtml(formatFileSize(b.ukuran))})</span>` : ''}
              <span class="file-badge">${
                b.previewDataUrl ? 'Gambar Terlampir' : b.isImage ? 'File Gambar' : 'Dokumen PDF'
              }</span>
            </td>
          </tr>
        `
          )
          .join('')}
      </table>
      ${
        imageAttachments.length > 0
          ? `
        <div class="attachment-grid">
          ${imageAttachments
            .map(
              (b, idx) => `
            <div class="attachment-card">
              <div class="attachment-card-header">
                <strong>${idx + 1}. ${escapeHtml(b.label)}</strong>
                <span>${escapeHtml(b.nama)}${b.ukuran ? ` • ${escapeHtml(formatFileSize(b.ukuran))}` : ''}</span>
              </div>
              ${
                b.previewDataUrl
                  ? `<div class="attachment-img-wrap"><img src="${b.previewDataUrl}" alt="${escapeHtml(b.label)}" /></div>`
                  : `<div style="font-size:10px;color:#64748b;padding:8px;text-align:center;">(Pratinjau gambar tidak tersedia saat offline/cetak)</div>`
              }
            </div>
          `
            )
            .join('')}
        </div>
      `
          : ''
      }
    `
      : '';

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Formulir Pengajuan #${escapeHtml(noTiket)}</title>
  <style>
    @page {
      size: A4;
      margin: 14mm 16mm;
    }
    body {
      font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif;
      margin: 0;
      padding: 0;
      color: #1a202c;
      font-size: 11px;
      line-height: 1.45;
      background: #ffffff;
      print-color-adjust: exact;
      -webkit-print-color-adjust: exact;
    }
    .watermark-overlay {
      position: fixed;
      top: 52%;
      left: 50%;
      transform: translate(-50%, -50%);
      width: 310px;
      opacity: 0.14;
      pointer-events: none;
      z-index: 0;
    }
    .watermark-overlay img {
      width: 100%;
      height: auto;
      display: block;
    }
    .pdf-content {
      position: relative;
      z-index: 1;
    }
    .kop-container {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      border-bottom: 3px double #002082;
      padding-bottom: 9px;
      margin-bottom: 12px;
    }
    .kop-logo-box {
      width: 66px;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      justify-content: center;
    }
    .kop-logo-box img {
      max-width: 64px;
      max-height: 64px;
      width: auto;
      height: auto;
      object-fit: contain;
      display: block;
    }
    .kop-text-center {
      flex: 1;
      text-align: center;
    }
    .kop-title-instansi {
      font-size: 11px;
      font-weight: bold;
      text-transform: uppercase;
      letter-spacing: 0.7px;
      color: #002082;
    }
    .kop-title-nama {
      font-size: 15.5px;
      font-weight: 800;
      color: #001452;
      margin: 2px 0;
      text-transform: uppercase;
    }
    .kop-sub {
      font-size: 9.5px;
      color: #4a5568;
      margin: 1px 0;
    }
    .doc-header {
      text-align: center;
      margin-bottom: 12px;
    }
    .doc-title {
      font-size: 13.5px;
      font-weight: bold;
      text-transform: uppercase;
      text-decoration: underline;
      color: #002082;
      margin-bottom: 3px;
    }
    .doc-subtitle {
      font-size: 10.5px;
      color: #334155;
    }
    .section-title {
      font-size: 11px;
      font-weight: bold;
      background: rgba(241, 245, 249, 0.78);
      padding: 5px 10px;
      border-left: 4px solid #002082;
      margin-top: 12px;
      margin-bottom: 6px;
      text-transform: uppercase;
      color: #002082;
    }
    .sub-section-title {
      font-size: 10.5px;
      font-weight: bold;
      color: #1e293b;
      margin-top: 10px;
      margin-bottom: 5px;
    }
    table.data-table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 8px;
    }
    table.data-table td {
      padding: 5px 8px;
      vertical-align: top;
      font-size: 10.8px;
      border: 1px solid #cbd5e1;
    }
    table.data-table td.label-col {
      width: 32%;
      color: #334155;
      font-weight: 600;
      background: rgba(248, 250, 252, 0.68);
    }
    table.data-table td.val-col {
      width: 68%;
      color: #0f172a;
      background: transparent;
    }
    .file-badge {
      display: inline-block;
      margin-left: 6px;
      padding: 1px 6px;
      border-radius: 4px;
      font-size: 9px;
      font-weight: 600;
      background: #dcfce7;
      color: #15803d;
    }
    .attachment-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin-top: 8px;
    }
    .attachment-card {
      width: 48%;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 7px;
      background: rgba(248, 250, 252, 0.76);
      box-sizing: border-box;
      page-break-inside: avoid;
    }
    .attachment-card-header {
      margin-bottom: 5px;
      font-size: 10px;
      color: #1e293b;
    }
    .attachment-card-header span {
      display: block;
      font-size: 9px;
      color: #64748b;
    }
    .attachment-img-wrap {
      text-align: center;
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 4px;
      padding: 4px;
    }
    .attachment-img-wrap img {
      max-width: 100%;
      max-height: 220px;
      object-fit: contain;
    }
    .pernyataan-box {
      margin-top: 12px;
      padding: 8px 10px;
      border: 1px solid #cbd5e1;
      background: rgba(248, 250, 252, 0.76);
      border-radius: 4px;
      font-size: 10px;
      color: #334155;
      line-height: 1.45;
      page-break-inside: avoid;
    }
    .ttd-container {
      margin-top: 18px;
      display: flex;
      justify-content: space-between;
      page-break-inside: avoid;
    }
    .ttd-box {
      width: 44%;
      text-align: center;
      font-size: 10.5px;
    }
    .ttd-space {
      height: 46px;
    }
    .ttd-name {
      font-weight: bold;
      text-decoration: underline;
      color: #0f172a;
    }
  </style>
</head>
<body>
  <div class="watermark-overlay">
    <img src="${PKBH_WATERMARK_DATA_URI}" alt="Watermark PKBH UINSSC" />
  </div>
  <div class="pdf-content">
  <div class="kop-container">
    <div class="kop-logo-box">
      <img src="${UINSSC_LOGO_DATA_URI}" alt="Logo UINSSC" />
    </div>
    <div class="kop-text-center">
      <div class="kop-title-instansi">KEMENTERIAN AGAMA REPUBLIK INDONESIA</div>
      <div class="kop-title-nama">PUSAT KONSULTASI DAN BANTUAN HUKUM (PKBH)</div>
      <div class="kop-sub">UNIVERSITAS ISLAM NEGERI SIBER SYEKH NURJATI CIREBON</div>
      <div class="kop-sub">Jl. Perjuangan By Pass Sunyaragi, Kec. Kesambi, Kota Cirebon, Jawa Barat 45132</div>
    </div>
    <div class="kop-logo-box">
      <img src="${PKBH_WATERMARK_DATA_URI}" alt="Logo PKBH UINSSC" />
    </div>
  </div>

  <div class="doc-header">
    <div class="doc-title">${escapeHtml(judulFormulir)}</div>
    <div class="doc-subtitle">Nomor Tiket: <strong>#${escapeHtml(noTiket)}</strong> | Tanggal Pengajuan: ${escapeHtml(tglPengajuan)}</div>
  </div>

  <div class="section-title">1. DATA IDENTITAS PEMOHON</div>
  <table class="data-table">
    ${renderRows(identityEntries)}
  </table>

  <div class="section-title">2. RINCIAN POKOK PERKARA</div>
  <table class="data-table">
    ${renderRows(caseEntries)}
  </table>

  ${attachmentsListHtml}

  <div class="pernyataan-box">
    <strong>PERNYATAAN PEMOHON:</strong> Saya menyatakan bahwa seluruh data identitas, rincian pokok perkara, dan dokumen lampiran pada formulir ini adalah benar dan sesuai dengan keadaan sebenarnya.
  </div>

  <div class="ttd-container">
    <div class="ttd-box">
      <div>Pemohon / Pelapor,</div>
      <div class="ttd-space"></div>
      <div class="ttd-name">${escapeHtml(namaPemohon)}</div>
    </div>

    <div class="ttd-box">
      <div>Cirebon, ${escapeHtml(tglCetak)}</div>
      <div>Petugas Penerima Berkas PKBH,</div>
      <div class="ttd-space"></div>
      <div class="ttd-name">Tim PKBH UINSSC</div>
    </div>
  </div>
  </div>
</body>
</html>
  `;
}
