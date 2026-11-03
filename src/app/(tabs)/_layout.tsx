import { Tabs } from 'expo-router';
export default function TabsLayout() {
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarActiveTintColor: '#2D7A5E' }}>
      <Tabs.Screen name="murid" options={{ title: 'Murid' }} />
      <Tabs.Screen name="jadwal" options={{ title: 'Jadwal' }} />
    </Tabs>
  );
}