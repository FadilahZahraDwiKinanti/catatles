import NetInfo from '@react-native-community/netinfo';
import { Stack } from 'expo-router';
import { useEffect } from 'react';

import { sinkronkan } from '@/lib/sinkron';

export default function RootLayout() {
  useEffect(() => {
    sinkronkan();
    const berhenti = NetInfo.addEventListener((s) => {
      if (s.isConnected && s.isInternetReachable !== false) sinkronkan();
    });
    return () => berhenti();
  }, []);

  return <Stack screenOptions={{ headerShown: false }} />;
}