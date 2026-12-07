import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { warna } from '@/constants/warna';
import { bacaAntrean, hapusSemuaLokal } from '@/lib/db';
import { akunTersimpan, muatAkun, type Akun } from '@/lib/lembaga';
import { hapusPengingat } from '@/lib/pengingat';
import { sinkronkan } from '@/lib/sinkron';
import { supabase } from '@/lib/supabase';

export default function Pengaturan() {
  const [email, setEmail] = useState('');
  const [nama, setNama] = useState('');
  const [namaAsli, setNamaAsli] = useState('');
  const [pesan, setPesan] = useState('');
  const [loading, setLoading] = useState(false);
  const [akun, setAkun] = useState<Akun | null>(() => akunTersimpan());

  useEffect(() => {
    // getSession membaca dari HP, jadi tetap jalan saat offline
    supabase.auth.getSession().then(({ data }) => {
      const u = data.session?.user;
      setEmail(u?.email ?? '');
      const n = (u?.user_metadata?.nama as string | undefined) ?? '';
      setNama(n);
      setNamaAsli(n);
    });
    muatAkun().then(setAkun); // perbarui dari server bila online
  }, []);

  async function simpanNama() {
    setPesan('');
    const baru = nama.trim();
    if (!baru) return setPesan('Nama tampilan tidak boleh kosong.');
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ data: { nama: baru } });
    setLoading(false);
    if (error) return setPesan('Gagal menyimpan. Periksa koneksi internet, lalu coba lagi.');
    setNama(baru);
    setNamaAsli(baru);
    setPesan('Nama tersimpan.');
  }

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
      Alert.alert('Keluar?', 'Kamu harus masuk lagi untuk memakai aplikasi.', [
        { text: 'Batal', style: 'cancel' },
        { text: 'Keluar', style: 'destructive', onPress: keluarSekarang },
      ]);
    }
  }

  const berubah = nama.trim() !== namaAsli;

  return (
    <SafeAreaView style={s.wrap}>
      <Text style={s.judul}>Pengaturan</Text>

      <Text style={s.label}>PROFIL</Text>
      <View style={s.kartu}>
        {akun?.namaLembaga ? (
          <>
            <Text style={s.kecil}>Tempat les</Text>
            <Text style={s.email}>{akun.namaLembaga}</Text>
            <Text style={[s.kecil, { marginBottom: 8 }]}>
              {akun.peran === 'admin' ? 'Admin' : 'Tutor'}
            </Text>
          </>
        ) : null}
        <Text style={s.kecil}>Email</Text>
        <Text style={s.email}>{email || '-'}</Text>

        <Text style={[s.kecil, { marginTop: 16 }]}>Nama tampilan</Text>
        <TextInput
          style={s.input}
          value={nama}
          onChangeText={setNama}
          placeholder="Nama kamu"
        />
        {pesan ? <Text style={pesan === 'Nama tersimpan.' ? s.ok : s.error}>{pesan}</Text> : null}

        <Pressable
          style={[s.tombolTepi, (!berubah || loading) && { opacity: 0.5 }]}
          onPress={simpanNama}
          disabled={!berubah || loading}
        >
          {loading ? <ActivityIndicator color={warna.utama} /> : <Text style={s.teksTepi}>Simpan nama</Text>}
        </Pressable>
      </View>

      <Pressable style={s.keluar} onPress={keluar}>
        <Text style={s.teksKeluar}>Keluar</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: warna.latar, paddingHorizontal: 16 },
  judul: { fontSize: 20, fontWeight: '600', color: warna.teks, marginVertical: 12 },
  label: { fontSize: 12, fontWeight: '600', color: warna.teksRedup, marginBottom: 8 },
  kartu: {
    backgroundColor: warna.permukaan, borderRadius: 12, padding: 16,
    borderWidth: 1, borderColor: warna.garis, gap: 8,
  },
  kecil: { fontSize: 12, color: warna.teksRedup },
  email: { fontSize: 16, fontWeight: '600', color: warna.teks },
  input: {
    height: 52, backgroundColor: warna.latar, borderWidth: 1,
    borderColor: warna.garis, borderRadius: 12, paddingHorizontal: 16, fontSize: 14,
  },
  ok: { color: warna.utama },
  error: { color: warna.error },
  tombolTepi: {
    height: 48, borderRadius: 24, borderWidth: 1.5, borderColor: warna.utama,
    alignItems: 'center', justifyContent: 'center', marginTop: 4,
  },
  teksTepi: { color: warna.utama, fontWeight: '600' },
  keluar: {
    height: 52, borderRadius: 26, borderWidth: 1.5, borderColor: warna.error,
    alignItems: 'center', justifyContent: 'center', marginTop: 24,
  },
  teksKeluar: { color: warna.error, fontWeight: '600', fontSize: 16 },
});
