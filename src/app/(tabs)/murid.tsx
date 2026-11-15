import { hapusPengingat } from '@/lib/pengingat';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { warna } from '@/constants/warna';
import { bacaAntrean, bacaMurid, hapusSemuaLokal, simpanMurid, type Murid } from '@/lib/db';
import { sinkronkan } from '@/lib/sinkron';
import { supabase } from '@/lib/supabase';

export default function DaftarMurid() {
  const [murid, setMurid] = useState<Murid[]>([]);
  const [cari, setCari] = useState('');
  const [offline, setOffline] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setMurid(bacaMurid()); // tampil dulu dari penyimpanan HP
      supabase
        .from('students')
        .select('id, nama, kelas, mapel, target')
        .order('nama')
        .then(({ data, error }) => {
          if (error) {
            setOffline(true);
          } else {
            setOffline(false);
            simpanMurid(data ?? []);
            setMurid(data ?? []);
          }
        });
    }, [])
  );

  async function keluarSekarang() {
    try {
      await supabase.auth.signOut({ scope: 'local' });
    } catch {}
    hapusSemuaLokal(); // data lokal dihapus saat logout
    hapusPengingat(); // pengingat dihapus saat logout
    router.replace('/login');
  }

  async function keluar() {
    await sinkronkan(); // coba kirim dulu catatan yang tertunda
    const sisa = bacaAntrean().length;
    if (sisa > 0) {
      Alert.alert(
        'Catatan belum tersinkron',
        `Ada ${sisa} catatan yang belum terkirim. Kalau keluar sekarang, catatan itu akan hilang.`,
        [
          { text: 'Batal', style: 'cancel' },
          { text: 'Tetap keluar', style: 'destructive', onPress: keluarSekarang },
        ]
      );
    } else {
      keluarSekarang();
    }
  }

  const tampil = murid.filter((m) => m.nama.toLowerCase().includes(cari.toLowerCase()));

  return (
    <SafeAreaView style={s.wrap}>
      <View style={s.atas}>
        <Text style={s.judul}>Murid</Text>
        <Pressable onPress={keluar} hitSlop={12}>
          <Text style={s.keluar}>Keluar</Text>
        </Pressable>
      </View>

      <TextInput
        style={s.cari}
        placeholder="Cari murid..."
        value={cari}
        onChangeText={setCari}
      />
      <Text style={s.jumlah}>{murid.length} murid terdaftar</Text>
      {offline ? (
        <Text style={s.offline}>Mode offline: menampilkan data tersimpan di HP.</Text>
      ) : null}

      <FlatList
        data={tampil}
        keyExtractor={(m) => m.id}
        contentContainerStyle={{ gap: 12, paddingBottom: 16 }}
        ListEmptyComponent={<Text style={s.kosong}>Belum ada murid.</Text>}
        renderItem={({ item }) => (
          <Pressable
            style={s.kartu}
            onPress={() => router.push({ pathname: '/murid/[id]', params: { id: item.id } })}
          >
            <View style={s.avatar}>
              <Text style={s.huruf}>{item.nama.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.nama}>{item.nama}</Text>
              <Text style={s.info}>{item.mapel} - Kelas {item.kelas}</Text>
            </View>
          </Pressable>
        )}
      />

      <Pressable style={s.tombol} onPress={() => router.push('/murid/tambah')}>
        <Text style={s.teksTombol}>+ Tambah Murid</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: warna.latar, paddingHorizontal: 16 },
  atas: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginVertical: 12,
  },
  judul: { fontSize: 20, fontWeight: '600', color: warna.teks },
  keluar: { fontSize: 14, fontWeight: '600', color: warna.utama },
  cari: {
    height: 48, backgroundColor: warna.lembut, borderRadius: 24,
    paddingHorizontal: 16, marginBottom: 12,
  },
  jumlah: { color: warna.teksRedup, marginBottom: 12 },
  offline: { color: warna.teksRedup, fontStyle: 'italic', marginBottom: 8 },
  kosong: { textAlign: 'center', color: warna.teksRedup, marginTop: 32 },
  kartu: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12,
    backgroundColor: warna.permukaan, borderRadius: 12,
    borderWidth: 1, borderColor: warna.garis,
  },
  avatar: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: warna.lembut,
    alignItems: 'center', justifyContent: 'center',
  },
  huruf: { color: warna.utama, fontWeight: '700' },
  nama: { fontSize: 16, fontWeight: '600', color: warna.teks },
  info: { fontSize: 14, color: warna.teksRedup },
  tombol: {
    height: 52, backgroundColor: warna.utama, borderRadius: 26,
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  teksTombol: { color: '#fff', fontWeight: '600', fontSize: 16 },
});