import '@/lib/alertWeb';
import NetInfo from '@react-native-community/netinfo';
import { Stack } from 'expo-router';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { siapkanDb } from '@/lib/db';
import { sinkronkan } from '@/lib/sinkron';

export default function RootLayout() {
  // Di web, cache SQLite harus siap dulu sebelum layar mana pun membacanya.
  // Render pertama di server dan di browser sama-sama kosong, jadi tidak ada beda hasil render.
  const [siap, setSiap] = useState(false);

  useEffect(() => {
    let berhenti: (() => void) | undefined;
    siapkanDb().then(() => {
      setSiap(true);
      sinkronkan();
      berhenti = NetInfo.addEventListener((s) => {
        if (s.isConnected && s.isInternetReachable !== false) sinkronkan();
      });
    });
    return () => berhenti?.();
  }, []);

  if (!siap) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false }} />
    </GestureHandlerRootView>
  );
}
