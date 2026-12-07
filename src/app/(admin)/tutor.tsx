import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import GeserHapus from '@/components/GeserHapus';
import { warna } from '@/constants/warna';
import { daftarAnggota, keluarkanTutor, type Anggota } from '@/lib/lembaga';
import { supabase } from '@/lib/supabase';

export default function KelolaTutor() {
  const [tutor, setTutor] = useState<Anggota[]>([]);
  const [jumlahMurid, setJumlahMurid] = useState<Record<string, number>>({});
  const [gagal, setGagal] = useState(false);

  const muat = useCallback(async () => {
    const [a, m] = await Promise.all([
      daftarAnggota(),
      supabase.from('students').select('tutor_id'),
    ]);
    setGagal(a.error);
    if (a.error) return;
    setTutor(a.data.filter((x) => x.peran === 'tutor'));
    const hitung: Record<string, number> = {};
    for (const r of (m.data ?? []) as { tutor_id: string }[]) hitung[r.tutor_id] = (hitung[r.tutor_id] ?? 0) + 1;
    setJumlahMurid(hitung);
  }, []);

  useFocusEffect(useCallback(() => { muat(); }, [muat]));

  async function lepas(t: Anggota) {
    if (await keluarkanTutor(t.user_id)) {
      setTutor((prev) => prev.filter((x) => x.user_id !== t.user_id));
    } else {
      Alert.alert('Gagal melepas tutor', 'Periksa koneksi internet, lalu coba lagi.');
    }
  }

  return (
    <SafeAreaView style={s.wrap}>
      <Text style={s.judul}>Tutor</Text>
      <Text style={s.jumlah}>
        {tutor.length} tutor terdaftar <Text style={s.petunjuk}>· ketuk untuk detail, geser untuk melepas</Text>
      </Text>
      {gagal ? <Text style={s.error}>Gagal memuat. Periksa koneksi internet.</Text> : null}

      <FlatList
        data={tutor}
        keyExtractor={(t) => t.user_id}
        contentContainerStyle={{ gap: 12, paddingBottom: 16 }}
        ListEmptyComponent={
          gagal ? undefined : <Text style={s.kosong}>Belum ada tutor. Buatkan akun untuk tutor pertamamu.</Text>
        }
        renderItem={({ item }) => (
          <GeserHapus
            judul="Lepas tutor dari tempat les?"
            pesan={`Akun dan catatan ${item.nama} tidak dihapus, tetapi tidak lagi terlihat di dasbor dan laporan tempat les.`}
            labelHapus="Lepas"
            onHapus={() => lepas(item)}
          >
            <Pressable
              style={s.kartu}
              onPress={() => router.push({ pathname: '/lembaga/tutor/[id]', params: { id: item.user_id } })}
            >
              <View style={s.avatar}>
                <Text style={s.huruf}>{item.nama.charAt(0).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.nama}>{item.nama}</Text>
                <Text style={s.info}>{item.email}</Text>
              </View>
              <Text style={s.info}>{jumlahMurid[item.user_id] ?? 0} murid</Text>
            </Pressable>
          </GeserHapus>
        )}
      />

      <Pressable style={s.tombol} onPress={() => router.push('/lembaga/tutor-baru')}>
        <Text style={s.teksTombol}>+ Buat Akun Tutor</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: warna.latar, paddingHorizontal: 16 },
  judul: { fontSize: 20, fontWeight: '600', color: warna.teks, marginVertical: 12 },
  jumlah: { color: warna.teksRedup, marginBottom: 12 },
  petunjuk: { fontSize: 12 },
  error: { color: warna.error, marginBottom: 8 },
  kosong: { textAlign: 'center', color: warna.teksRedup, marginTop: 32 },
  kartu: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12,
    backgroundColor: warna.permukaan, borderRadius: 12, borderWidth: 1, borderColor: warna.garis,
  },
  avatar: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: warna.lembut,
    alignItems: 'center', justifyContent: 'center',
  },
  huruf: { color: warna.utama, fontWeight: '700' },
  nama: { fontSize: 16, fontWeight: '600', color: warna.teks },
  info: { fontSize: 13, color: warna.teksRedup },
  tombol: {
    height: 52, backgroundColor: warna.utama, borderRadius: 26,
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  teksTombol: { color: '#fff', fontWeight: '600', fontSize: 16 },
});
