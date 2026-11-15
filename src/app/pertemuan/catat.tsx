import { randomUUID } from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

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
  const [daftar, setDaftar] = useState<{ id: string; nama: string }[]>([]);
  const [muridId, setMuridId] = useState('');
  const [tanggal, setTanggal] = useState(hariIni());
  const [materi, setMateri] = useState('');
  const [skor, setSkor] = useState('');
  const [catatan, setCatatan] = useState('');
  const [pesan, setPesan] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // tampil dulu dari penyimpanan HP, lalu perbarui dari server bila bisa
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
      // error dari server (punya kode) berarti data ditolak, bukan masalah koneksi
      if (error.code) return setPesan('Gagal menyimpan catatan. Periksa isian.');
      simpanKeAntrean(baris); // tidak ada koneksi: simpan di HP, dikirim nanti
    }
    router.replace({ pathname: '/murid/[id]', params: { id: muridId } });
  }

  return (
    <SafeAreaView style={s.wrap}>
      <View style={s.bar}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={s.kembali}>←</Text>
        </Pressable>
        <Text style={s.judul}>Catat Pertemuan</Text>
      </View>

      <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 16 }}>
        <Text style={s.label}>MURID</Text>
        <View style={s.baris}>
          {daftar.map((m) => (
            <Pressable key={m.id} onPress={() => setMuridId(m.id)}
              style={[s.pil, muridId === m.id && s.pilAktif]}>
              <Text style={[s.pilTeks, muridId === m.id && s.pilTeksAktif]}>{m.nama}</Text>
            </Pressable>
          ))}
        </View>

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
          value={catatan} onChangeText={setCatatan} multiline
          placeholder="Opsional" />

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
  kembali: { fontSize: 24, color: warna.teks },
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