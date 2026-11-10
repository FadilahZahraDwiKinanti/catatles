import NetInfo from '@react-native-community/netinfo';
import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { punyaDataLokal } from '@/lib/db';
import { supabase } from '@/lib/supabase';

export default function Index() {
  const [siap, setSiap] = useState(false);
  const [masuk, setMasuk] = useState(false);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        setMasuk(true);
      } else {
        // tanpa internet sesi tidak bisa diperbarui; izinkan masuk bila HP ini sudah pernah login
        const net = await NetInfo.fetch();
        const offline = !net.isConnected || net.isInternetReachable === false;
        setMasuk(offline && punyaDataLokal());
      }
      setSiap(true);
    })();
  }, []);

  if (!siap) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }
  return <Redirect href={masuk ? '/murid' : '/login'} />;
}