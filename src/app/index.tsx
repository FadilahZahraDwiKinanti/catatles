import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { supabase } from '@/lib/supabase';

export default function Index() {
  const [siap, setSiap] = useState(false);
  const [login, setLogin] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setLogin(!!data.session);
      setSiap(true);
    });
  }, []);

  if (!siap) {
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        <ActivityIndicator />
      </View>
    );
  }
  return <Redirect href={login ? '/murid' : '/login'} />;
}