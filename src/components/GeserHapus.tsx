import { useRef, type ReactNode } from 'react';
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import ReanimatedSwipeable, {
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';

import { warna } from '@/constants/warna';

type Props = {
  children: ReactNode;
  judul: string;
  pesan: string;
  onHapus: () => void;
  jarak?: number; // jarak bawah antar kartu
  labelHapus?: string; // tulisan tombol hapus utama di popup
  aksiLain?: { teks: string; onPress: () => void }; // tombol hapus tambahan (opsional)
};

export default function GeserHapus({
  children, judul, pesan, onHapus, jarak = 0, labelHapus = 'Hapus', aksiLain,
}: Props) {
  const ref = useRef<SwipeableMethods>(null);

  function minta() {
    Alert.alert(
      judul,
      pesan,
      [
        { text: 'Batal', style: 'cancel', onPress: () => ref.current?.close() },
        ...(aksiLain
          ? [{ text: aksiLain.teks, style: 'destructive' as const, onPress: aksiLain.onPress }]
          : []),
        { text: labelHapus, style: 'destructive', onPress: onHapus },
      ],
      { onDismiss: () => ref.current?.close() }
    );
  }

  return (
    <View style={{ marginBottom: jarak }}>
      <ReanimatedSwipeable
        ref={ref}
        overshootRight={false}
        rightThreshold={40}
        renderRightActions={() => (
          <Pressable style={s.aksi} onPress={minta}>
            <Text style={s.teks}>Hapus</Text>
          </Pressable>
        )}
      >
        {children}
      </ReanimatedSwipeable>
    </View>
  );
}

const s = StyleSheet.create({
  aksi: {
    width: 84, backgroundColor: warna.error, borderTopRightRadius: 12,
    borderBottomRightRadius: 12, alignItems: 'center', justifyContent: 'center',
  },
  teks: { color: '#fff', fontWeight: '700' },
});
