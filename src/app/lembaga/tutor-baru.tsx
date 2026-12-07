import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import TombolKembali from '@/components/tombolKembali';
import { warna } from '@/constants/warna';
import { buatAkunTutor, muatAkun } from '@/lib/lembaga';

export default function TutorBaru() {
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [sandi, setSandi] = useState('');
  const [pesan, setPesan] = useState('');
  const [loading, setLoading] = useState(false);

  async function simpan() {
    setPesan('');
    if (!nama.trim()) return setPesan('Nama tutor wajib diisi.');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setPesan('Format email tidak valid.');
    if (sandi.length < 8) return setPesan('Kata sandi minimal 8 karakter.');

    setLoading(true);
    const akun = await muatAkun();
    if (akun.peran !== 'admin' || !akun.lembagaId) {
      setLoading(false);
      return setPesan('Hanya admin tempat les yang bisa membuat akun tutor.');
    }
    const r = await buatAkunTutor({ nama, email, sandi, lembagaId: akun.lembagaId });
    setLoading(false);
    if (r.error) return setPesan(r.error);

    Alert.alert(
      'Akun tutor dibuat',
      r.perluKonfirmasi
        ? `Minta ${nama.trim()} membuka email konfirmasi di ${email.trim()}, lalu masuk dengan kata sandi yang kamu buat.`
        : `${nama.trim()} sudah bisa masuk dengan email ${email.trim()} dan kata sandi yang kamu buat.`,
      [{ text: 'Oke', onPress: () => router.back() }]
    );
  }

  return (
    <SafeAreaView style={s.wrap}>
      <View style={s.bar}>
        <TombolKembali />
        <Text style={s.judul}>Buat Akun Tutor</Text>
      </View>

      <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 16 }} keyboardShouldPersistTaps="handled">
        <TextInput style={s.input} placeholder="Nama tutor" value={nama} onChangeText={setNama} />
        <TextInput
          style={s.input} placeholder="Email tutor" autoCapitalize="none"
          keyboardType="email-address" value={email} onChangeText={setEmail}
        />
        <TextInput
          style={s.input} placeholder="Kata sandi sementara (min. 8 karakter)"
          autoCapitalize="none" value={sandi} onChangeText={setSandi}
        />
        <Text style={s.ket}>
          Berikan email dan kata sandi ini ke tutor. Murid dan catatan pertemuan yang ia buat otomatis
          muncul di dasbor tempat les.
        </Text>
        {pesan ? <Text style={s.error}>{pesan}</Text> : null}
      </ScrollView>

      <Pressable style={s.tombol} onPress={simpan} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.teksTombol}>Buat akun</Text>}
      </Pressable>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: warna.latar, paddingHorizontal: 16 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 12 },
  judul: { fontSize: 20, fontWeight: '600', color: warna.teks },
  input: {
    height: 56, backgroundColor: warna.permukaan, borderWidth: 1,
    borderColor: warna.garis, borderRadius: 12, paddingHorizontal: 16, fontSize: 14,
  },
  ket: { color: warna.teksRedup, fontSize: 13 },
  error: { color: warna.error },
  tombol: {
    height: 52, backgroundColor: warna.utama, borderRadius: 26,
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  teksTombol: { color: '#fff', fontWeight: '600', fontSize: 16 },
});
