import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { warna } from '@/constants/warna';

type Pilihan = { id: string; label: string };

export default function Dropdown({
  nilai, pilihan, onPilih, placeholder,
}: {
  nilai: string;
  pilihan: Pilihan[];
  onPilih: (id: string) => void;
  placeholder: string;
}) {
  const [buka, setBuka] = useState(false);
  const terpilih = pilihan.find((p) => p.id === nilai);

  return (
    <>
      <Pressable style={s.kotak} onPress={() => setBuka(true)}>
        <Text style={terpilih ? s.teks : s.placeholder}>
          {terpilih ? terpilih.label : placeholder}
        </Text>
        <Ionicons name="chevron-down" size={20} color={warna.teksRedup} />
      </Pressable>

      <Modal visible={buka} transparent animationType="fade" onRequestClose={() => setBuka(false)}>
        <Pressable style={s.latar} onPress={() => setBuka(false)}>
          <View style={s.panel}>
            <FlatList
              data={pilihan}
              keyExtractor={(p) => p.id}
              ListEmptyComponent={<Text style={s.kosong}>Belum ada pilihan.</Text>}
              renderItem={({ item }) => (
                <Pressable
                  style={s.baris}
                  onPress={() => {
                    onPilih(item.id);
                    setBuka(false);
                  }}
                >
                  <Text style={[s.teks, item.id === nilai && s.aktif]}>{item.label}</Text>
                  {item.id === nilai ? (
                    <Ionicons name="checkmark" size={20} color={warna.utama} />
                  ) : null}
                </Pressable>
              )}
            />
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const s = StyleSheet.create({
  kotak: {
    height: 56, backgroundColor: warna.permukaan, borderWidth: 1, borderColor: warna.garis,
    borderRadius: 12, paddingHorizontal: 16, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'space-between',
  },
  teks: { fontSize: 14, color: warna.teks },
  placeholder: { fontSize: 14, color: warna.teksRedup },
  aktif: { fontWeight: '700', color: warna.utama },
  latar: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  panel: { backgroundColor: warna.permukaan, borderRadius: 16, maxHeight: 360 },
  baris: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    padding: 16, borderBottomWidth: 1, borderBottomColor: warna.garis,
  },
  kosong: { padding: 16, color: warna.teksRedup },
});