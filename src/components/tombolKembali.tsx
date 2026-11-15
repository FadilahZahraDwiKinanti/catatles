import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { warna } from '@/constants/warna';

export default function TombolKembali() {
  return (
    <Pressable
      onPress={() => router.back()}
      hitSlop={8}
      style={s.tombol}
      accessibilityRole="button"
      accessibilityLabel="Kembali"
    >
      <Ionicons name="arrow-back" size={26} color={warna.teks} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  tombol: {
    width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center',
    backgroundColor: warna.permukaan, borderWidth: 1, borderColor: warna.garis,
  },
});