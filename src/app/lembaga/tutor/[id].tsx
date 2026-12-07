import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import KartuMuridLembaga from '@/components/KartuMuridLembaga';
import TombolKembali from '@/components/tombolKembali';
import { warna } from '@/constants/warna';
import type { Kelompok } from '@/lib/kelompok';
import { muatDataLembaga, susunLaporan, type Laporan } from '@/lib/laporan';
import { supabase } from '@/lib/supabase';

type Tutor = { nama: string; email: string; dibuat: string };

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
function format(t: string) {
  const d = new Date(t);
  return `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

// Tampilan admin: data satu tutor dan murid-murid yang dipegangnya.
// Murid non-privat disembunyikan di dalam kelompoknya; ketuk kelompok untuk melihat muridnya.
export default function DetailTutor() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [tutor, setTutor] = useState<Tutor | null>(null);
  const [lap, setLap] = useState<Laporan | null>(null);
  const [kelompok, setKelompok] = useState<Kelompok[]>([]);
  const [terbuka, setTerbuka] = useState<string[]>([]); // id kelompok yang sedang dibuka
  const [gagal, setGagal] = useState(false);

  useFocusEffect(
    useCallback(() => {
      (async () => {
        const [t, d] = await Promise.all([
          supabase.from('anggota_lembaga').select('nama, email, dibuat').eq('user_id', id).maybeSingle(),
          muatDataLembaga(),
        ]);
        if (t.error || !t.data || !d) return setGagal(true);
        setGagal(false);
        setTutor(t.data as Tutor);
        setLap(susunLaporan(d, null, id));
        setKelompok(d.kelompok.filter((k) => k.tutor_id === id));
      })();
    }, [id])
  );

  const buka = (kid: string) =>
    setTerbuka((prev) => (prev.includes(kid) ? prev.filter((x) => x !== kid) : [...prev, kid]));

  const privat = (lap?.murid ?? []).filter((b) => !b.kelompokId);

  return (
    <SafeAreaView style={s.wrap}>
      <View style={s.bar}>
        <TombolKembali />
        <Text style={s.judul}>{tutor?.nama ?? 'Tutor'}</Text>
      </View>
      {gagal ? <Text style={s.error}>Gagal memuat data tutor. Periksa koneksi internet.</Text> : null}
      {!tutor && !gagal ? <ActivityIndicator style={{ marginTop: 32 }} color={warna.utama} /> : null}

      {tutor && lap ? (
        <ScrollView contentContainerStyle={{ gap: 12, paddingBottom: 16 }}>
          <View style={s.kartu}>
            <View style={s.avatar}>
              <Text style={s.huruf}>{tutor.nama.charAt(0).toUpperCase()}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.nama}>{tutor.nama}</Text>
              <Text style={s.info}>{tutor.email}</Text>
              <Text style={s.info}>Bergabung {format(tutor.dibuat)}</Text>
            </View>
          </View>

          <View style={s.angka}>
            {[
              [lap.jumlahMurid, 'Murid'], [lap.jumlahSesi, 'Pertemuan'], [lap.rata ?? '-', 'Rata-rata skor'],
              [lap.persenHadir == null ? '-' : `${lap.persenHadir}%`, 'Kehadiran'],
            ].map(([n, label]) => (
              <View key={label} style={s.kotak}>
                <Text style={s.nilai}>{n}</Text>
                <Text style={s.kecil}>{label}</Text>
              </View>
            ))}
          </View>

          <Text style={s.label}>NON-PRIVAT · {kelompok.length} kelompok</Text>
          {kelompok.length === 0 ? <Text style={s.kosong}>Belum ada kelompok non-privat.</Text> : null}
          {kelompok.map((k) => {
            const isi = lap.murid.filter((b) => b.kelompokId === k.id);
            const dibuka = terbuka.includes(k.id);
            return (
              <View key={k.id} style={{ gap: 8 }}>
                <Pressable
                  style={s.kartu}
                  onPress={() => buka(k.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${dibuka ? 'Tutup' : 'Buka'} kelompok ${k.nama}`}
                >
                  <View style={s.avatar}>
                    <Ionicons name="people" size={22} color={warna.utama} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.nama}>{k.nama}</Text>
                    <Text style={s.info}>{isi.length}/{k.maks} murid</Text>
                  </View>
                  <Ionicons name={dibuka ? 'chevron-up' : 'chevron-down'} size={20} color={warna.teksRedup} />
                </Pressable>
                {dibuka ? (
                  <View style={s.isi}>
                    {isi.length === 0 ? <Text style={s.kosong}>Belum ada murid di kelompok ini.</Text> : null}
                    {isi.map((b) => <KartuMuridLembaga key={b.id} b={b} tampilTutor={false} />)}
                  </View>
                ) : null}
              </View>
            );
          })}

          <Text style={s.label}>PRIVAT · {privat.length} murid</Text>
          {privat.length === 0 ? <Text style={s.kosong}>Belum ada murid privat.</Text> : null}
          {privat.map((b) => <KartuMuridLembaga key={b.id} b={b} tampilTutor={false} />)}
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: warna.latar, paddingHorizontal: 16 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 12 },
  judul: { fontSize: 20, fontWeight: '600', color: warna.teks, flex: 1 },
  error: { color: warna.error },
  kosong: { color: warna.teksRedup, fontStyle: 'italic' },
  kartu: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16,
    backgroundColor: warna.permukaan, borderRadius: 12, borderWidth: 1, borderColor: warna.garis,
  },
  avatar: {
    width: 48, height: 48, borderRadius: 24, backgroundColor: warna.lembut,
    alignItems: 'center', justifyContent: 'center',
  },
  huruf: { color: warna.utama, fontWeight: '700', fontSize: 18 },
  nama: { fontSize: 16, fontWeight: '600', color: warna.teks },
  info: { fontSize: 13, color: warna.teksRedup, marginTop: 2 },
  angka: { flexDirection: 'row', gap: 8 },
  kotak: {
    flex: 1, backgroundColor: warna.permukaan, borderRadius: 12, paddingVertical: 12,
    alignItems: 'center', borderWidth: 1, borderColor: warna.garis,
  },
  nilai: { fontSize: 20, fontWeight: '700', color: warna.utama },
  kecil: { fontSize: 12, color: warna.teksRedup },
  label: { fontSize: 12, fontWeight: '600', color: warna.teksRedup, marginTop: 4 },
  isi: { gap: 8, paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: warna.lembut },
});
