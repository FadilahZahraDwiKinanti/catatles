import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';

import { warna } from '@/constants/warna';

// Tampilan khusus admin tempat les
export default function AdminLayout() {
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
        name="dasbor"
        options={{
          title: 'Dasbor',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'stats-chart' : 'stats-chart-outline'} size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="tutor"
        options={{
          title: 'Tutor',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'school' : 'school-outline'} size={size} color={color as string} />
          ),
        }}
      />
      <Tabs.Screen
        name="akun"
        options={{
          title: 'Akun',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? 'settings' : 'settings-outline'} size={size} color={color as string} />
          ),
        }}
      />
    </Tabs>
  );
}
