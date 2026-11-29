import React, { createContext, useState, useEffect, useCallback, useContext } from 'react';
import { getAuthToken, saveAuthToken, deleteAuthToken, saveAuthUser, getAuthUser, deleteAuthUser } from '../api/storage';
import { loginUser, registerUser, getMe, logoutUser } from '../api/auth';
import { setUnauthorizedHandler, setWajibGantiPasswordHandler } from '../api/client';

export const DEMO_ACCOUNTS = [];

export const AuthContext = createContext({
  user: null,
  token: null,
  isLoading: true,
  login: async () => {},
  register: async () => {},
  loginWithDemo: async () => {},
  logout: async () => {},
  refreshMe: async () => {},
});

const VALID_ROLES = ['pelapor', 'admin_pengurus', 'admin_relawan', 'super_admin'];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const handleLogout = useCallback(async () => {
    try {
      if (token && !token.startsWith('demo-token-')) {
        await logoutUser();
      }
    } catch (e) {
      // Abaikan error pada logout API
    } finally {
      await deleteAuthUser();
      await deleteAuthToken();
      setToken(null);
      setUser(null);
    }
  }, [token]);

  // Hubungkan callback 401 dan 403 axios ke state auth
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setToken(null);
      setUser(null);
    });
    setWajibGantiPasswordHandler(() => {
      setUser((prev) => (prev ? { ...prev, wajib_ganti_password: true } : prev));
    });
  }, []);

  // Periksa token saat aplikasi pertama kali dibuka
  const bootstrapAuth = useCallback(async () => {
    try {
      setIsLoading(true);
      const savedToken = await getAuthToken();
      if (!savedToken) {
        setUser(null);
        setToken(null);
        return;
      }

      setToken(savedToken);

      // Cek apakah token berasal dari akun uji coba / demo
      if (savedToken.startsWith('demo-token-')) {
        const foundDemo = DEMO_ACCOUNTS.find((acc) => acc.token === savedToken);
        if (foundDemo) {
          setUser(foundDemo.user);
          return;
        }
      }

      // Validasi token nyata ke server
      const currentUser = await getMe();
      if (currentUser && currentUser.role && VALID_ROLES.includes(currentUser.role)) {
        setUser(currentUser);
        await saveAuthUser(currentUser);
      } else {
        await deleteAuthToken();
        setToken(null);
        setUser(null);
      }
    } catch (error) {
      await deleteAuthToken();
      setToken(null);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrapAuth();
  }, [bootstrapAuth]);

  // Login dengan akun demo untuk uji coba langsung
  const loginWithDemo = async (demoAccount) => {
    const target =
      typeof demoAccount === 'string'
        ? DEMO_ACCOUNTS.find((acc) => acc.id === demoAccount || acc.role === demoAccount)
        : demoAccount;

    if (!target) {
      throw new Error('Akun demo tidak ditemukan.');
    }

    // Usahakan login secara langsung ke server API Laravel agar memperoleh Bearer token Sanctum asli
    if (target.backendCreds?.email && target.backendCreds?.password) {
      try {
        const data = await loginUser({
          email: target.backendCreds.email,
          password: target.backendCreds.password,
        });
        const receivedToken = data.token || data.access_token;
        const receivedUser = data.user || data.data || target.user;

        if (receivedToken) {
          await saveAuthToken(receivedToken);
          setToken(receivedToken);
          setUser(receivedUser);
          return receivedUser;
        }
      } catch (err) {
        console.warn('Login backend untuk akun demo dialihkan ke mode lokal:', err.message);
      }
    }

    await saveAuthToken(target.token);
    setToken(target.token);
    setUser(target.user);
    return target.user;
  };

  // Login umum (NIM / NIP / Email)
  const login = async ({ email, password }) => {
    const cleanIdentifier = String(email || '').trim().toLowerCase();

    // Cek apakah identifier dan password cocok dengan akun demo
    const matchDemo = DEMO_ACCOUNTS.find(
      (acc) =>
        acc.user.email.toLowerCase() === cleanIdentifier ||
        (acc.user.nim_nip && acc.user.nim_nip.toLowerCase() === cleanIdentifier) ||
        (acc.backendCreds && acc.backendCreds.email.toLowerCase() === cleanIdentifier)
    );

    if (
      matchDemo &&
      (password === '123456' ||
        password === 'password' ||
        (matchDemo.backendCreds && password === matchDemo.backendCreds.password))
    ) {
      return await loginWithDemo(matchDemo);
    }

    try {
      // Kirim ke server API Laravel
      const data = await loginUser({ email, password });
      const receivedToken = data.token || data.access_token;
      let receivedUser = data.user || data.data;

      if (!receivedToken) {
        throw new Error('Format respon server tidak valid: token tidak ditemukan.');
      }

      await saveAuthToken(receivedToken);
      setToken(receivedToken);

      if (!receivedUser || !receivedUser.role) {
        receivedUser = await getMe();
      }

      if (!receivedUser || !VALID_ROLES.includes(receivedUser.role)) {
        await deleteAuthToken();
        setToken(null);
        setUser(null);
        throw new Error('Peran pengguna tidak dikenali dalam sistem.');
      }

      setUser(receivedUser);
      await saveAuthUser(receivedUser);
      return receivedUser;
    } catch (apiError) {
      // Jika server tidak dapat dihubungi atau belum siap, dan user memasukkan salah satu demo email/NIM
      if (matchDemo) {
        return await loginWithDemo(matchDemo);
      }
      throw apiError;
    }
  };

  const register = async ({ nama, email, password, password_confirmation }) => {
    const data = await registerUser({ nama, email, password, password_confirmation });
    const receivedToken = data.token || data.access_token;
    let receivedUser = data.user || data.data;

    if (!receivedToken) {
      throw new Error('Pendaftaran berhasil tetapi token tidak ditemukan.');
    }

    await saveAuthToken(receivedToken);
    setToken(receivedToken);

    if (!receivedUser || !receivedUser.role) {
      receivedUser = await getMe();
    }

    if (!receivedUser || !VALID_ROLES.includes(receivedUser.role)) {
      await deleteAuthToken();
      setToken(null);
      setUser(null);
      throw new Error('Peran pengguna tidak valid.');
    }

    setUser(receivedUser);
    await saveAuthUser(receivedUser);
    return receivedUser;
  };

  const refreshMe = async () => {
    try {
      if (token && token.startsWith('demo-token-')) {
        return;
      }
      const updatedUser = await getMe();
      if (updatedUser && VALID_ROLES.includes(updatedUser.role)) {
        setUser(updatedUser);
        await saveAuthUser(updatedUser);
      }
    } catch (error) {
      // Biarkan jika gagal refresh sesaat
    }
  };

  const updateUserProfile = (updatedFields) => {
    setUser((prev) => (prev ? { ...prev, ...updatedFields } : updatedFields));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        login,
        register,
        loginWithDemo,
        logout: handleLogout,
        refreshMe,
        updateUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth harus digunakan di dalam AuthProvider');
  }
  return context;
}
