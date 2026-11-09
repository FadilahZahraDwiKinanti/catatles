import { Tabs } from 'expo-router';

import { warna } from '@/constants/warna';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: warna.utama,
        tabBarInactiveTintColor: warna.teksRedup,
        tabBarStyle: { backgroundColor: warna.permukaan, borderTopColor: warna.garis },
      }}
    >
      <Tabs.Screen name="murid" options={{ title: 'Murid' }} />
      <Tabs.Screen name="jadwal" options={{ title: 'Jadwal' }} />
    </Tabs>
  );
}