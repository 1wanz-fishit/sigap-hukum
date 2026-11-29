import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { AppState } from 'react-native';
import { useAuth } from './AuthContext';
import { fetchJumlahBelumDibaca } from '../api/notifikasi';

const NotifContext = createContext({
  unreadCount: 0,
  refreshUnreadCount: async () => {},
  setUnreadCount: () => {},
});

export function NotifProvider({ children }) {
  const { user } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const intervalRef = useRef(null);
  const appStateRef = useRef(AppState.currentState);

  const refreshUnreadCount = useCallback(async () => {
    if (!user) {
      setUnreadCount(0);
      return;
    }
    try {
      const count = await fetchJumlahBelumDibaca();
      setUnreadCount(typeof count === 'number' ? count : 0);
    } catch (err) {
      // ignore
    }
  }, [user]);

  // Hentikan interval
  const stopInterval = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  };

  // Mulai interval tiap 60 detik selama di latar depan
  const startInterval = () => {
    stopInterval();
    intervalRef.current = setInterval(() => {
      if (appStateRef.current === 'active') {
        refreshUnreadCount();
      }
    }, 60000); // 60 detik
  };

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      stopInterval();
      return;
    }

    // Segarkan saat login / mount
    refreshUnreadCount();
    startInterval();

    // Pantau perubahan AppState (aktif kembali / latar belakang)
    const subscription = AppState.addEventListener('change', (nextAppState) => {
      const isComingToForeground =
        appStateRef.current.match(/inactive|background/) && nextAppState === 'active';

      appStateRef.current = nextAppState;

      if (isComingToForeground) {
        // Segarkan jumlah saat aplikasi aktif kembali
        refreshUnreadCount();
        startInterval();
      } else if (nextAppState.match(/inactive|background/)) {
        // Hentikan polling saat di latar belakang
        stopInterval();
      }
    });

    return () => {
      stopInterval();
      subscription.remove();
    };
  }, [user, refreshUnreadCount]);

  return (
    <NotifContext.Provider value={{ unreadCount, refreshUnreadCount, setUnreadCount }}>
      {children}
    </NotifContext.Provider>
  );
}

export function useNotif() {
  const context = useContext(NotifContext);
  if (!context) {
    throw new Error('useNotif must be used within a NotifProvider');
  }
  return context;
}

