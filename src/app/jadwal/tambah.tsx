import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Dropdown from '@/components/Dropdown';
import TombolKembali from '@/components/tombolKembali';
import { warna } from '@/constants/warna';
import { bacaMurid } from '@/lib/db';
import { supabase } from '@/lib/supabase';

const NAMA_HARI = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const keMenit = (jam: string) => {
  const [h, m] = jam.split(':').map(Number);
  return h * 60 + m;
};

export default function TambahJadwal() {
  const [murid, setMurid] = useState<{ id: string; nama: string }[]>([]);
  const [muridId, setMuridId] = useState('');
  const [hari, setHari] = useState(0);
  const [jam, setJam] = useState('');
  const [durasi, setDurasi] = useState('60');
  const [pesan, setPesan] = useState('');

  useEffect(() => {
    setMurid(bacaMurid().map((m) => ({ id: m.id, nama: m.nama })));
    supabase.from('students').select('id, nama').order('nama')
      .then(({ data, error }) => { if (!error && data) setMurid(data); });
  }, []);

  async function simpanKeDb() {
    const { error } = await supabase.from('schedules').insert({
      student_id: muridId,
      hari,
      jam_mulai: jam,
      durasi_menit: Number(durasi),
    });
    if (error) setPesan('Gagal menyimpan jadwal.');
    else router.back();
  }

  async function simpan() {
    setPesan('');
    if (!muridId || !hari) return setPesan('Pilih murid dan hari.');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(jam)) return setPesan('Jam harus berformat HH:MM, misalnya 15:30.');
    const lama = Number(durasi);
    if (!lama || lama < 15) return setPesan('Durasi minimal 15 menit.');

    const { data } = await supabase
      .from('schedules').select('jam_mulai, durasi_menit, students(nama)').eq('hari', hari);

    const mulai = keMenit(jam);
    const selesai = mulai + lama;
    const bentrok = (data ?? []).find((d: any) => {
      const m = keMenit(d.jam_mulai.slice(0, 5));
      return mulai < m + d.durasi_menit && m < selesai;
    }) as any;

    if (bentrok) {
      Alert.alert(
        'Jadwal bentrok',
        `Bentrok dengan ${bentrok.students?.nama} pukul ${bentrok.jam_mulai.slice(0, 5)}. Tetap simpan?`,
        [
          { text: 'Batal', style: 'cancel' },
          { text: 'Tetap simpan', onPress: simpanKeDb },
        ]
      );
      return;
    }
    simpanKeDb();
  }

  return (
    <SafeAreaView style={s.wrap}>
      <View style={s.bar}>
        <TombolKembali />
        <Text style={s.judul}>Tambah Jadwal</Text>
      </View>

      <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 16 }}>
        <Text style={s.label}>MURID</Text>
        <Dropdown
          nilai={muridId}
          pilihan={murid.map((m) => ({ id: m.id, label: m.nama }))}
          onPilih={setMuridId}
          placeholder="Pilih murid"
        />

        <Text style={s.label}>HARI</Text>
        <View style={s.baris}>
          {NAMA_HARI.map((n, i) => (
            <Pressable key={n} onPress={() => setHari(i + 1)}
              style={[s.pil, hari === i + 1 && s.pilAktif]}>
              <Text style={[s.pilTeks, hari === i + 1 && s.pilTeksAktif]}>{n}</Text>
            </Pressable>
          ))}
        </View>

        <Text style={s.label}>JAM MULAI</Text>
        <TextInput style={s.input} placeholder="Contoh: 15:30 (format 24 jam)"
          value={jam} onChangeText={setJam} keyboardType="numbers-and-punctuation" />

        <Text style={s.label}>DURASI (MENIT)</Text>
        <TextInput style={s.input} placeholder="Contoh: 60"
          value={durasi} onChangeText={setDurasi} keyboardType="number-pad" />

        {pesan ? <Text style={s.error}>{pesan}</Text> : null}
      </ScrollView>

      <Pressable style={s.tombol} onPress={simpan}>
        <Text style={s.teksTombol}>Simpan</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: warna.latar, paddingHorizontal: 16 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 12 },
  judul: { fontSize: 20, fontWeight: '600', color: warna.teks },
  label: { fontSize: 12, fontWeight: '600', color: warna.teksRedup },
  baris: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pil: {
    paddingHorizontal: 16, paddingVertical: 12, borderRadius: 20,
    backgroundColor: warna.permukaan, borderWidth: 1, borderColor: warna.garis,
  },
  pilAktif: { backgroundColor: warna.utama, borderColor: warna.utama },
  pilTeks: { color: warna.teks },
  pilTeksAktif: { color: '#fff', fontWeight: '600' },
  input: {
    height: 56, backgroundColor: warna.permukaan, borderWidth: 1,
    borderColor: warna.garis, borderRadius: 12, paddingHorizontal: 16, fontSize: 14,
  },
  error: { color: warna.error },
  tombol: {
    height: 52, backgroundColor: warna.utama, borderRadius: 26,
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  teksTombol: { color: '#fff', fontWeight: '600', fontSize: 16 },
});