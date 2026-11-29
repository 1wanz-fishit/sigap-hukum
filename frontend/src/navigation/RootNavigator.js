import React from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';

// Auth Screens
import WelcomeScreen from '../screens/auth/WelcomeScreen';
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import LupaPasswordScreen from '../screens/auth/LupaPasswordScreen';

// Umum Screens
import PublicHomeScreen from '../screens/umum/PublicHomeScreen';
import SambutanScreen from '../screens/umum/SambutanScreen';
import GambarPenuhScreen from '../screens/umum/GambarPenuhScreen';
import NotifikasiScreen from '../screens/umum/NotifikasiScreen';

// Admin Kelola Konten Screens (Khusus admin_pengurus)
import AdminKelolaProfilScreen from '../screens/admin/AdminKelolaProfilScreen';
import AdminKelolaStrukturScreen from '../screens/admin/AdminKelolaStrukturScreen';
import AdminFormStrukturScreen from '../screens/admin/AdminFormStrukturScreen';
import AdminKelolaFormulirScreen from '../screens/admin/AdminKelolaFormulirScreen';
import AdminEditFieldScreen from '../screens/admin/AdminEditFieldScreen';
import AdminPengaturanFormScreen from '../screens/admin/AdminPengaturanFormScreen';
import AdminPratinjauFormScreen from '../screens/admin/AdminPratinjauFormScreen';
import AdminFormOfflineScreen from '../screens/admin/AdminFormOfflineScreen';
import AdminKelolaLayananScreen from '../screens/admin/AdminKelolaLayananScreen';
import AdminKelolaTahapanScreen from '../screens/admin/AdminKelolaTahapanScreen';

// Layar Detail & Manajemen Pengajuan Kasus
import DetailPengajuanPelaporScreen from '../screens/pelapor/DetailPengajuanPelaporScreen';
import AdminDetailPengajuanScreen from '../screens/admin/AdminDetailPengajuanScreen';
import LaporanScreen from '../screens/admin/LaporanScreen';
import DokumentasiScreen from '../screens/common/DokumentasiScreen';
import AdvokatScreen from '../screens/common/AdvokatScreen';
import LogAktivitasScreen from '../screens/superadmin/LogAktivitasScreen';

// Role Tab Navigators
import PelaporTabs from './PelaporTabs';
import AdminTabs from './AdminTabs';
import SuperAdminTabs from './SuperAdminTabs';

// Theme & Components
import Logo from '../components/Logo';
import { colors, spacing, typography, layout } from '../theme';

const Stack = createNativeStackNavigator();

function SplashScreen() {
  return (
    <View style={styles.splashContainer}>
      <Logo size={layout.logoSizeXl} style={styles.splashLogo} />
      <Text style={styles.splashTitle}>Sigap Hukum PKBH</Text>
      <Text style={styles.splashSubtitle}>PKBH UINSSC</Text>
      <ActivityIndicator size="large" color={colors.primary} style={styles.splashLoader} />
      <Text style={styles.splashLoadingText}>Memeriksa sesi pengguna...</Text>
    </View>
  );
}

export default function RootNavigator() {
  const { user, isLoading } = useAuth();

  // Saat aplikasi dibuka: tampilkan layar pemuatan sambil memeriksa token
  if (isLoading) {
    return <SplashScreen />;
  }

  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    >
      {user ? (
        // Sesudah login: Navigasi sesuai user.role
        <>
          {user.role === 'pelapor' && (
            <Stack.Screen name="PelaporRoot" component={PelaporTabs} />
          )}

          {(user.role === 'admin_pengurus' || user.role === 'admin_relawan') && (
            <Stack.Screen name="AdminRoot" component={AdminTabs} />
          )}

          {user.role === 'super_admin' && (
            <Stack.Screen name="SuperAdminRoot" component={SuperAdminTabs} />
          )}

          {/* Layar umum yang dapat diakses sesudah login */}
          <Stack.Screen
            name="Notifikasi"
            component={NotifikasiScreen}
          />
          <Stack.Screen
            name="Sambutan"
            component={SambutanScreen}
            options={{ presentation: 'card' }}
          />
          <Stack.Screen
            name="GambarPenuh"
            component={GambarPenuhScreen}
            options={{ presentation: 'fullScreenModal' }}
          />

          {/* Layar Kelola Konten PKBH (Khusus admin_pengurus) */}
          <Stack.Screen
            name="AdminKelolaProfil"
            component={AdminKelolaProfilScreen}
          />
          <Stack.Screen
            name="AdminKelolaStruktur"
            component={AdminKelolaStrukturScreen}
          />
          <Stack.Screen
            name="AdminFormStruktur"
            component={AdminFormStrukturScreen}
          />
          <Stack.Screen
            name="AdminKelolaFormulir"
            component={AdminKelolaFormulirScreen}
          />
          <Stack.Screen
            name="AdminEditField"
            component={AdminEditFieldScreen}
          />
          <Stack.Screen
            name="AdminPengaturanForm"
            component={AdminPengaturanFormScreen}
          />
          <Stack.Screen
            name="AdminPratinjauForm"
            component={AdminPratinjauFormScreen}
          />
          <Stack.Screen
            name="AdminFormOffline"
            component={AdminFormOfflineScreen}
          />
          <Stack.Screen
            name="AdminKelolaLayanan"
            component={AdminKelolaLayananScreen}
          />
          <Stack.Screen
            name="AdminKelolaTahapan"
            component={AdminKelolaTahapanScreen}
          />

          {/* Layar Detail Pengajuan & Tracking Alur Perkara */}
          <Stack.Screen
            name="DetailPengajuanPelapor"
            component={DetailPengajuanPelaporScreen}
          />
          <Stack.Screen
            name="AdminDetailPengajuan"
            component={AdminDetailPengajuanScreen}
          />
          <Stack.Screen
            name="Laporan"
            component={LaporanScreen}
          />
          <Stack.Screen
            name="Dokumentasi"
            component={DokumentasiScreen}
          />
          <Stack.Screen
            name="Advokat"
            component={AdvokatScreen}
          />
          <Stack.Screen
            name="LogAktivitas"
            component={LogAktivitasScreen}
          />
        </>
      ) : (
        // Belum login (Auth Stack)
        <>
          <Stack.Screen name="Welcome" component={WelcomeScreen} />
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
          <Stack.Screen name="LupaPassword" component={LupaPasswordScreen} />
          <Stack.Screen name="PublicHome" component={PublicHomeScreen} />
          {/* Layar umum yang dapat diakses sebelum login */}
          <Stack.Screen
            name="Sambutan"
            component={SambutanScreen}
            options={{ presentation: 'card' }}
          />
          <Stack.Screen
            name="GambarPenuh"
            component={GambarPenuhScreen}
            options={{ presentation: 'fullScreenModal' }}
          />
        </>
      )}
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
  },
  splashLogo: {
    marginBottom: spacing.lg,
  },
  splashTitle: {
    fontSize: typography.size.title,
    fontWeight: typography.weight.extrabold,
    color: colors.primary,
    marginBottom: spacing.xxs,
  },
  splashSubtitle: {
    fontSize: typography.size.base,
    color: colors.muted,
    marginBottom: spacing.xxl,
  },
  splashLoader: {
    marginBottom: spacing.md,
  },
  splashLoadingText: {
    fontSize: typography.size.sm,
    color: colors.muted,
  },
});

