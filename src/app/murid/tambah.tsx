import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { warna } from '@/constants/warna';
import { supabase } from '@/lib/supabase';

export default function TambahMurid() {
  const [nama, setNama] = useState('');
  const [kelas, setKelas] = useState('');
  const [mapel, setMapel] = useState('');
  const [tempat, setTempat] = useState('');
  const [target, setTarget] = useState('');
  const [setuju, setSetuju] = useState(false);
  const [pesan, setPesan] = useState('');
  const [loading, setLoading] = useState(false);

  async function simpan() {
    setPesan('');
    if (!nama.trim() || !kelas.trim() || !mapel.trim()) {
      setPesan('Nama, kelas, dan mata pelajaran wajib diisi.');
      return;
    }
    if (!setuju) {
      setPesan('Persetujuan orang tua wajib dicentang.');
      return;
    }
    setLoading(true);
    const { error } = await supabase.from('students').insert({
      nama: nama.trim(),
      kelas: kelas.trim(),
      mapel: mapel.trim(),
      tempat_les: tempat.trim() || null,
      target: target.trim() || null,
      persetujuan_ortu: true,
    });
    setLoading(false);
    if (error) {
      setPesan('Gagal menyimpan. Coba lagi.');
      return;
    }
    router.back();
  }

  return (
    <SafeAreaView style={s.wrap}>
      <View style={s.bar}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={s.kembali}>←</Text>
        </Pressable>
        <Text style={s.judul}>Tambah Murid</Text>
      </View>

      <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 16 }}>
        <TextInput style={s.input} placeholder="Nama murid" value={nama} onChangeText={setNama} />
        <TextInput style={s.input} placeholder="Kelas" value={kelas} onChangeText={setKelas} />
        <TextInput style={s.input} placeholder="Mata pelajaran" value={mapel} onChangeText={setMapel} />
        <TextInput style={s.input} placeholder="Tempat les" value={tempat} onChangeText={setTempat} />
        <TextInput
          style={[s.input, { height: 96, textAlignVertical: 'top', paddingTop: 12 }]}
          placeholder="Target belajar"
          multiline
          value={target}
          onChangeText={setTarget}
        />

        <Pressable style={s.cek} onPress={() => setSetuju(!setuju)}>
          <View style={[s.kotak, setuju && s.kotakAktif]}>
            {setuju ? <Text style={{ color: '#fff' }}>✓</Text> : null}
          </View>
          <Text style={s.teksCek}>
            Orang tua/wali murid sudah menyetujui data anak dicatat di aplikasi ini.
          </Text>
        </Pressable>

        {pesan ? <Text style={s.error}>{pesan}</Text> : null}
      </ScrollView>

      <Pressable style={s.tombol} onPress={simpan} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.teksTombol}>Simpan</Text>}
      </Pressable>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: warna.latar, paddingHorizontal: 16 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 12 },
  kembali: { fontSize: 24, color: warna.teks },
  judul: { fontSize: 20, fontWeight: '600', color: warna.teks },
  input: {
    height: 56, backgroundColor: warna.permukaan, borderWidth: 1,
    borderColor: warna.garis, borderRadius: 12, paddingHorizontal: 16, fontSize: 14,
  },
  cek: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  kotak: {
    width: 24, height: 24, borderRadius: 6, borderWidth: 2,
    borderColor: warna.utama, alignItems: 'center', justifyContent: 'center',
  },
  kotakAktif: { backgroundColor: warna.utama },
  teksCek: { flex: 1, color: warna.teks, fontSize: 14 },
  error: { color: warna.error },
  tombol: {
    height: 52, backgroundColor: warna.utama, borderRadius: 26,
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  teksTombol: { color: '#fff', fontWeight: '600', fontSize: 16 },
});