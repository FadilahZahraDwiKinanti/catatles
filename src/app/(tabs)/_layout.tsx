import { Ionicons } from '@expo/vector-icons';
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
      <Tabs.Screen
        name="murid"
        options={{
          title: 'Murid',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'people' : 'people-outline'} size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="jadwal"
        options={{
          title: 'Jadwal',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'calendar' : 'calendar-outline'} size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="pengaturan"
        options={{
          title: 'Pengaturan',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'settings' : 'settings-outline'} size={size} color={color as string} />
          ),
        }}
      />
    </Tabs>
  );
}