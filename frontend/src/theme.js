/**
 * Tema Visual Aplikasi Sigap Hukum (PKBH UINSSC)
 * Sesuai identitas visual resmi Logo PKBH UINSSC:
 * - Warna Utama: Navy Blue (#002082) & Navy Gelap (#001452)
 * - Warna Aksen: Emas / Gold (#E5A100, #C28500) dari lambang timbangan & pena
 * - Aksen Pendukung: Biru Royal / Soft Blue (#264AA8, #EAF0FA)
 * - Latar Belakang: Bersih (#FFFFFF) & Surface Halus (#F4F7FB)
 * Dilarang menulis warna atau ukuran hardcoded langsung di komponen/layar.
 */

export const colors = {
  // Warna Utama (Navy Logo PKBH UINSSC)
  primary: '#002082',
  primaryDark: '#001452',
  primaryLight: '#1E3E9E',
  navy: '#002082',
  navyDark: '#001452',

  // Aksen Emas / Gold Logo (Timbangan & Pena Keadilan)
  gold: '#E5A100',
  goldDark: '#C28500',
  goldLight: '#FEF8E7',
  goldBorder: '#F9DF98',

  // Warna Netral & Permukaan
  background: '#FFFFFF',
  surface: '#F4F7FB',
  surfaceAlt: '#E8EEF8',
  surfaceCard: '#FFFFFF',

  // Teks
  text: '#0D1B2A',
  textSecondary: '#2E435E',
  muted: '#5A6E85',

  // Garis Tepi
  border: '#D0DCED',
  borderLight: '#E8EFF7',
  borderFocus: '#002082',

  // Aksen Status & Fungsional
  danger: '#B3261E',
  dangerLight: '#FDE8E8',
  white: '#FFFFFF',
  black: '#000000',
  card: '#FFFFFF',
  skeleton: '#E0E7F3',
  skeletonHighlight: '#EDF3FB',

  // Lencana Status
  badgeSuccessBg: '#E6F4EA',
  badgeSuccessText: '#0B6B3A',
  badgePendingBg: '#FEF7E0',
  badgePendingText: '#9A6B00',
  badgeProcessBg: '#E8F0FE',
  badgeProcessText: '#002082',
  badgeRejectBg: '#FCE8E6',
  badgeRejectText: '#C5221F',
  badgeAmberBg: '#FFF8E1',
  badgeAmberText: '#B78103',
  badgeDitolakBg: '#FBE9E7',
  badgeDitolakText: '#8E0000',
  statusAmber: '#E5A100',
  statusDitolak: '#8E0000',
  statusBatal: '#78909C',
  badgeDefaultBg: '#EDF2EE',
  badgeDefaultText: '#5A6E85',

  // Pelapis & Tab Bar
  overlay: 'rgba(0, 20, 82, 0.75)',
  overlayLight: 'rgba(0, 0, 0, 0.4)',
  tint: '#002082',
  tabBarInactive: '#627D98',
  tabBarActive: '#002082',
  sage: '#264AA8', // Warna pendukung selaras navy
};

export const radius = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 14,
  xl: 16,
  xxl: 24,
  full: 9999,
};

export const spacing = {
  none: 0,
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
  xxxl: 40,
};

export const typography = {
  size: {
    xxs: 10,
    xs: 12,
    sm: 13,
    base: 15,
    md: 16,
    lg: 18,
    xl: 20,
    xxl: 24,
    title: 28,
    hero: 34,
  },
  weight: {
    regular: '400',
    normal: '400',
    medium: '500',
    semibold: '600',
    semiBold: '600',
    bold: '700',
    extrabold: '800',
  },
  fontFamily: {
    regular: undefined,
    medium: undefined,
    semibold: undefined,
    bold: undefined,
  },
  lineHeight: {
    tight: 18,
    normal: 22,
    relaxed: 26,
    loose: 32,
  },
};

export const iconSizes = {
  xs: 14,
  sm: 18,
  md: 22,
  lg: 26,
  xl: 32,
  xxl: 44,
  hero: 64,
};

export const layout = {
  buttonHeightSm: 36,
  buttonHeightMd: 48,
  buttonHeightLg: 54,
  inputHeight: 48,
  headerHeight: 56,
  logoSizeSm: 38,
  logoSizeMd: 52,
  logoSizeLg: 80,
  logoSizeXl: 110,
};

export const shadows = {
  none: {
    elevation: 0,
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
  },
  light: {
    elevation: 1,
    shadowColor: '#002082',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
  },
  subtle: {
    elevation: 2,
    shadowColor: '#002082',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
  },
};

export default {
  colors,
  radius,
  spacing,
  typography,
  iconSizes,
  layout,
  shadows,
};
