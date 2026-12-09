/**
 * LaunchGate: Splash -> Start 4 (sekali) -> navigasi utama.
 * Sesi yang sudah login melewati onboarding; Start 1-3 tidak digunakan.
 *
 * @format
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { useCallback, useEffect, useState } from 'react';
import { DisclaimerModal } from '../components/common/DisclaimerModal';
import { OnboardingScreen } from '../screens/launch/OnboardingScreen';
import { SplashScreen } from '../screens/launch/SplashScreen';
import { useAuthStore } from '../store/useAuthStore';
import { RootNavigator } from './RootNavigator';

export const ONBOARDING_SEEN_KEY = 'blume_onboarding_seen_v1';

interface LaunchGateProps {
  /** Dipendekkan hanya untuk test; produksi memakai 1800 ms. */
  splashDurationMs?: number;
}

export const LaunchGate: React.FC<LaunchGateProps> = ({ splashDurationMs = 1800 }) => {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const [splashDone, setSplashDone] = useState(splashDurationMs === 0);
  const [seen, setSeen] = useState<boolean | null>(null);

  useEffect(() => {
    let mounted = true;
    const timer = setTimeout(() => {
      if (mounted) setSplashDone(true);
    }, splashDurationMs);

    AsyncStorage.getItem(ONBOARDING_SEEN_KEY)
      .then((value) => {
        if (mounted) setSeen(value === '1');
      })
      .catch(() => {
        // Kegagalan storage tidak boleh mengunci pengguna di splash.
        if (mounted) setSeen(false);
      });

    return () => {
      mounted = false;
      clearTimeout(timer);
    };
  }, [splashDurationMs]);

  const finishOnboarding = useCallback(async () => {
    try {
      await AsyncStorage.setItem(ONBOARDING_SEEN_KEY, '1');
    } finally {
      // Tetap lanjut ke Login walaupun storage gagal; jangan jebak pengguna.
      setSeen(true);
    }
  }, []);

  if (!splashDone || seen === null) {
    return <SplashScreen />;
  }

  if (!isAuthenticated && !seen) {
    return <OnboardingScreen onFinish={finishOnboarding} />;
  }

  return (
    <>
      <RootNavigator />
      {/* Disclaimer tampil setelah launch flow, bukan menutupi splash/onboarding. */}
      <DisclaimerModal />
    </>
  );
};
