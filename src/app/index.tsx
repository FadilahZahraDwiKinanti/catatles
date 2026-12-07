import NetInfo from '@react-native-community/netinfo';
import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { punyaDataLokal } from '@/lib/db';
import { akunTersimpan, berandaUntuk, muatAkun } from '@/lib/lembaga';
import { supabase } from '@/lib/supabase';

type Tujuan = '/login' | '/murid' | '/dasbor';

export default function Index() {
  const [tujuan, setTujuan] = useState<Tujuan | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getSession();
      if (data.session) {
        setTujuan(berandaUntuk(await muatAkun()));
        return;
      }
      // tanpa internet sesi tidak bisa diperbarui; izinkan masuk bila HP ini sudah pernah login
      const net = await NetInfo.fetch();
      const offline = !net.isConnected || net.isInternetReachable === false;
      const akun = akunTersimpan();
      setTujuan(offline && (punyaDataLokal() || akun) ? (akun ? berandaUntuk(akun) : '/murid') : '/login');
    })();
  }, []);

  if (!tujuan) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }
  return <Redirect href={tujuan} />;
}
