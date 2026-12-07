import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import PilihKelompok, { type JenisMurid } from '@/components/PilihKelompok';
import TombolKembali from '@/components/tombolKembali';
import { warna } from '@/constants/warna';
import { bacaMurid, ubahMuridLokal } from '@/lib/db';
import { pesanKelompok } from '@/lib/kelompok';
import { akunTersimpan } from '@/lib/lembaga';
import { supabase } from '@/lib/supabase';

// Dipakai untuk menambah murid baru, atau mengubah data murid bila dibuka dengan ?edit=<id murid>.
export default function TambahMurid() {
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const [nama, setNama] = useState('');
  const [kelas, setKelas] = useState('');
  const [mapel, setMapel] = useState('');
  const [tempat, setTempat] = useState('');
  const [target, setTarget] = useState('');
  const [jenis, setJenis] = useState<JenisMurid>('privat');
  const [kelompokId, setKelompokId] = useState<string | null>(null);
  const [setuju, setSetuju] = useState(false);
  const [pesan, setPesan] = useState('');
  const [loading, setLoading] = useState(false);
  const [memuat, setMemuat] = useState(!!edit);
  const [kelompokAwal, setKelompokAwal] = useState<string | null>(null);
  // tutor dari tempat les: tempat les terisi otomatis, tidak perlu diketik
  const namaLembaga = akunTersimpan()?.namaLembaga ?? null;

  // mode edit: isi form dengan data murid (dari HP dulu, lalu dari server)
  useEffect(() => {
    if (!edit) return;
    let aktif = true;
    const isi = (m: {
      nama: string; kelas: string; mapel: string; tempat_les?: string | null;
      target?: string | null; kelompok_id?: string | null;
    }) => {
      setNama(m.nama);
      setKelas(m.kelas);
      setMapel(m.mapel);
      setTempat(m.tempat_les ?? '');
      setTarget(m.target ?? '');
      setJenis(m.kelompok_id ? 'nonprivat' : 'privat');
      setKelompokId(m.kelompok_id ?? null);
      setKelompokAwal(m.kelompok_id ?? null);
      setMemuat(false);
    };
    const lokal = bacaMurid().find((m) => m.id === edit);
    if (lokal) isi(lokal);
    (async () => {
      const kolom = 'nama, kelas, mapel, tempat_les, target';
      let r = await supabase.from('students').select(`${kolom}, kelompok_id`).eq('id', edit).single();
      if (r.error?.code) r = await supabase.from('students').select(kolom).eq('id', edit).single(); // migrasi kelompok belum ada
      if (!aktif) return;
      if (!r.error && r.data) isi(r.data);
      else if (!lokal) {
        setMemuat(false);
        setPesan('Gagal memuat data murid. Periksa koneksi internet.');
      }
    })();
    return () => {
      aktif = false;
    };
  }, [edit]);

  async function simpan() {
    setPesan('');
    if (!nama.trim() || !kelas.trim() || !mapel.trim()) {
      setPesan('Nama, kelas, dan mata pelajaran wajib diisi.');
      return;
    }
    if (jenis === 'nonprivat' && !kelompokId) {
      setPesan('Pilih atau buat kelompok non-privat dulu.');
      return;
    }
    if (!edit && !setuju) {
      setPesan('Persetujuan orang tua wajib dicentang.');
      return;
    }
    setLoading(true);
    if (edit) return simpanPerubahan();
    const { error } = await supabase.from('students').insert({
      nama: nama.trim(),
      kelas: kelas.trim(),
      mapel: mapel.trim(),
      tempat_les: namaLembaga ?? (tempat.trim() || null),
      target: target.trim() || null,
      persetujuan_ortu: true,
      // kolom ini baru ada setelah migrasi kelompok; murid privat tidak mengirimnya
      ...(jenis === 'nonprivat' ? { kelompok_id: kelompokId } : {}),
    });
    setLoading(false);
    if (error) {
      setPesan(pesanKelompok(error.message));
      return;
    }
    router.back();
  }

  async function simpanPerubahan() {
    const kelompokBaru = jenis === 'nonprivat' ? kelompokId : null;
    const perubahan = {
      nama: nama.trim(),
      kelas: kelas.trim(),
      mapel: mapel.trim(),
      tempat_les: namaLembaga ?? (tempat.trim() || null),
      target: target.trim() || null,
      // kolom kelompok hanya dikirim bila memang berubah (aman sebelum migrasi kelompok dijalankan)
      ...(kelompokBaru !== kelompokAwal ? { kelompok_id: kelompokBaru } : {}),
    };
    const { data, error } = await supabase.from('students').update(perubahan).eq('id', edit).select('id');
    setLoading(false);
    if (error || !data?.length) {
      setPesan(
        error && !error.code ? 'Mengubah data murid butuh koneksi internet.'
          : error ? pesanKelompok(error.message) : 'Gagal menyimpan perubahan. Coba lagi.'
      );
      return;
    }
    ubahMuridLokal(edit as string, { ...perubahan, kelompok_id: kelompokBaru });
    router.back();
  }

  return (
    <SafeAreaView style={s.wrap}>
      <View style={s.bar}>
        <TombolKembali />
        <Text style={s.judul}>{edit ? 'Ubah Data Murid' : 'Tambah Murid'}</Text>
      </View>

      {memuat ? <ActivityIndicator color={warna.utama} style={{ marginTop: 32 }} /> : null}
      <ScrollView style={memuat ? { display: 'none' } : undefined} contentContainerStyle={{ gap: 16, paddingBottom: 16 }} keyboardShouldPersistTaps="handled">
        <TextInput style={s.input} placeholder="Nama murid" value={nama} onChangeText={setNama} />
        <TextInput style={s.input} placeholder="Kelas" value={kelas} onChangeText={setKelas} />
        <TextInput style={s.input} placeholder="Mata pelajaran" value={mapel} onChangeText={setMapel} />
        {namaLembaga ? (
          <View style={[s.input, s.terkunci]}>
            <Text style={s.kecil}>Tempat les</Text>
            <Text style={s.teksTerkunci}>{namaLembaga}</Text>
          </View>
        ) : (
          <TextInput style={s.input} placeholder="Tempat les" value={tempat} onChangeText={setTempat} />
        )}
        <PilihKelompok
          jenis={jenis} kelompokId={kelompokId}
          onJenis={setJenis} onKelompok={setKelompokId}
        />
        <TextInput
          style={[s.input, { height: 96, textAlignVertical: 'top', paddingTop: 12 }]}
          placeholder="Target belajar"
          multiline
          value={target}
          onChangeText={setTarget}
        />

        {edit ? null : (
        <Pressable style={s.cek} onPress={() => setSetuju(!setuju)}>
          <View style={[s.kotak, setuju && s.kotakAktif]}>
            {setuju ? <Text style={{ color: '#fff' }}>✓</Text> : null}
          </View>
          <Text style={s.teksCek}>
            Orang tua/wali murid sudah menyetujui data anak dicatat di aplikasi ini.
          </Text>
        </Pressable>
        )}

        {pesan ? <Text style={s.error}>{pesan}</Text> : null}
      </ScrollView>

      <Pressable style={s.tombol} onPress={simpan} disabled={loading || memuat}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.teksTombol}>{edit ? 'Simpan perubahan' : 'Simpan'}</Text>}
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
  terkunci: { justifyContent: 'center', backgroundColor: warna.lembut },
  kecil: { fontSize: 11, color: warna.teksRedup },
  teksTerkunci: { fontSize: 14, color: warna.teks, fontWeight: '600' },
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