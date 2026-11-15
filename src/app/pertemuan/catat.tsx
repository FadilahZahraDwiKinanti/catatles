import { randomUUID } from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Dropdown from '@/components/Dropdown';
import TombolKembali from '@/components/tombolKembali';
import { warna } from '@/constants/warna';
import { bacaMurid, muridDariJadwal, simpanKeAntrean } from '@/lib/db';
import { supabase } from '@/lib/supabase';

function hariIni() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export default function CatatPertemuan() {
  const { sesi, murid: muridParam } = useLocalSearchParams<{ sesi?: string; murid?: string }>();
  const terkunci = !!(sesi || muridParam); // murid sudah dibawa dari halaman sebelumnya
  const [daftar, setDaftar] = useState<{ id: string; nama: string }[]>([]);
  const [muridId, setMuridId] = useState('');
  const [tanggal, setTanggal] = useState(hariIni());
  const [materi, setMateri] = useState('');
  const [skor, setSkor] = useState('');
  const [catatan, setCatatan] = useState('');
  const [pesan, setPesan] = useState('');
  const [loading, setLoading] = useState(false);

  const namaMurid = daftar.find((m) => m.id === muridId)?.nama;

  useEffect(() => {
    setDaftar(bacaMurid().map((m) => ({ id: m.id, nama: m.nama })));
    supabase.from('students').select('id, nama').order('nama')
      .then(({ data, error }) => { if (!error && data) setDaftar(data); });

    if (muridParam) setMuridId(muridParam);
    if (sesi) {
      const lokal = muridDariJadwal(sesi);
      if (lokal) setMuridId(lokal);
      supabase.from('schedules').select('student_id').eq('id', sesi).single()
        .then(({ data }) => { if (data) setMuridId(data.student_id); });
    }
  }, [sesi, muridParam]);

  async function simpan() {
    setPesan('');
    if (!muridId) return setPesan('Pilih murid dulu.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return setPesan('Tanggal harus berformat TTTT-BB-HH, contoh 2026-11-10.');
    if (!materi.trim()) return setPesan('Materi wajib diisi.');
    const nilai = Number(skor);
    if (skor.trim() === '' || !Number.isInteger(nilai) || nilai < 0 || nilai > 100) {
      return setPesan('Skor harus angka bulat 0 sampai 100.');
    }

    setLoading(true);
    const baris = {
      id: randomUUID(),
      student_id: muridId,
      tanggal,
      materi: materi.trim(),
      skor: nilai,
      catatan: catatan.trim() || null,
    };
    const { error } = await supabase.from('sessions').insert(baris);
    setLoading(false);

    if (error) {
      if (error.code) return setPesan('Gagal menyimpan catatan. Periksa isian.');
      simpanKeAntrean(baris); // tidak ada koneksi: simpan di HP, dikirim nanti
    }
    router.replace({ pathname: '/murid/[id]', params: { id: muridId } });
  }

  return (
    <SafeAreaView style={s.wrap}>
      <View style={s.bar}>
        <TombolKembali />
        <Text style={s.judul}>Catat Pertemuan</Text>
      </View>

      <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 16 }}>
        <Text style={s.label}>MURID</Text>
        {terkunci ? (
          <View style={s.terkunci}>
            <Text style={s.teksTerkunci}>{namaMurid ?? 'Memuat...'}</Text>
          </View>
        ) : (
          <Dropdown
            nilai={muridId}
            pilihan={daftar.map((m) => ({ id: m.id, label: m.nama }))}
            onPilih={setMuridId}
            placeholder="Pilih murid"
          />
        )}

        <Text style={s.label}>TANGGAL</Text>
        <TextInput style={s.input} value={tanggal} onChangeText={setTanggal}
          placeholder="TTTT-BB-HH" keyboardType="numbers-and-punctuation" />

        <Text style={s.label}>MATERI HARI INI</Text>
        <TextInput style={s.input} value={materi} onChangeText={setMateri}
          placeholder="Contoh: Simple past tense" />

        <Text style={s.label}>SKOR LATIHAN (0-100)</Text>
        <TextInput style={s.input} value={skor} onChangeText={setSkor}
          placeholder="Contoh: 85" keyboardType="number-pad" />

        <Text style={s.label}>CATATAN PERKEMBANGAN</Text>
        <TextInput style={[s.input, { height: 96, textAlignVertical: 'top', paddingTop: 12 }]}
          value={catatan} onChangeText={setCatatan} multiline placeholder="Opsional" />

        {pesan ? <Text style={s.error}>{pesan}</Text> : null}
      </ScrollView>

      <Pressable style={s.tombol} onPress={simpan} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.teksTombol}>Simpan Catatan</Text>}
      </Pressable>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: warna.latar, paddingHorizontal: 16 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 12 },
  judul: { fontSize: 20, fontWeight: '600', color: warna.teks },
  label: { fontSize: 12, fontWeight: '600', color: warna.teksRedup },
  terkunci: {
    height: 56, backgroundColor: warna.lembut, borderRadius: 12,
    paddingHorizontal: 16, justifyContent: 'center',
  },
  teksTerkunci: { fontSize: 16, fontWeight: '600', color: warna.utama },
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