import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import GrafikSkor from '@/components/GrafikSkor';
import TombolKembali from '@/components/tombolKembali';
import { warna } from '@/constants/warna';
import { denganKolomHadir, hadir, sesiBerskor, teksHadir } from '@/lib/absensi';
import { supabase } from '@/lib/supabase';

type Murid = {
  id: string; nama: string; kelas: string; mapel: string; target: string | null; tutor_id: string;
};
type Sesi = {
  id: string; tanggal: string; materi: string | null; skor: number | null; catatan: string | null;
  hadir?: boolean | null;
};

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
function format(t: string) {
  const [th, b, h] = t.split('-');
  return `${Number(h)} ${BULAN[Number(b) - 1]} ${th}`;
}

// Tampilan admin: hanya melihat, tidak bisa mengubah catatan tutor.
export default function MuridLembaga() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const [murid, setMurid] = useState<Murid | null>(null);
  const [tutor, setTutor] = useState('');
  const [sesi, setSesi] = useState<Sesi[] | null>(null);
  const [gagal, setGagal] = useState(false);

  useEffect(() => {
    (async () => {
      const [m, x] = await Promise.all([
        supabase.from('students').select('id, nama, kelas, mapel, target, tutor_id').eq('id', id).single(),
        denganKolomHadir<Sesi>(
          (kolom) => supabase.from('sessions').select(kolom)
            .eq('student_id', id).order('tanggal', { ascending: false }),
          'id, tanggal, materi, skor, catatan'
        ),
      ]);
      if (m.error || x.error || !m.data) return setGagal(true);
      setMurid(m.data as Murid);
      setSesi((x.data ?? []) as Sesi[]);
      const t = await supabase.from('anggota_lembaga').select('nama').eq('user_id', m.data.tutor_id).maybeSingle();
      setTutor((t.data?.nama as string | undefined) ?? '');
    })();
  }, [id]);

  const daftar = sesi ?? [];
  const berskor = sesiBerskor(daftar);
  const rata = berskor.length
    ? Math.round((berskor.reduce((t, x) => t + x.skor, 0) / berskor.length) * 10) / 10
    : null;

  return (
    <SafeAreaView style={s.wrap}>
      <View style={s.bar}>
        <TombolKembali />
        <Text style={s.judul}>{murid?.nama ?? ''}</Text>
      </View>
      {gagal ? <Text style={s.error}>Gagal memuat murid. Periksa koneksi internet.</Text> : null}
      {!murid && !gagal ? <ActivityIndicator style={{ marginTop: 32 }} color={warna.utama} /> : null}

      {murid ? (
        <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 16 }}>
          <View style={s.kartu}>
            <Text style={s.nama}>{murid.mapel} - Kelas {murid.kelas}</Text>
            {tutor ? <Text style={s.info}>Tutor: {tutor}</Text> : null}
            {murid.target ? <Text style={s.info}>Target: {murid.target}</Text> : null}
            <Text style={s.info}>
              {daftar.length} pertemuan{rata != null ? ` · rata-rata skor ${rata}` : ''}
            </Text>
            <Text style={s.info}>Kehadiran: {teksHadir(daftar)}</Text>
          </View>

          <View style={s.kartu}>
            <Text style={s.nama}>Grafik skor per pertemuan</Text>
            <GrafikSkor data={berskor.slice(0, 8).reverse().map((x) => x.skor)} lebar={width - 32 - 32} />
          </View>

          <Text style={s.label}>RIWAYAT PERTEMUAN</Text>
          <View style={s.kartu}>
            {daftar.length === 0 ? (
              <Text style={s.info}>Belum ada pertemuan tercatat.</Text>
            ) : (
              daftar.map((x, i) => (
                <View key={x.id} style={[s.riwayat, i > 0 && s.garisAtas]}>
                  <View style={{ flex: 1 }}>
                    <Text style={s.tgl}>{format(x.tanggal)}</Text>
                    {hadir(x) ? (
                      <Text style={s.materi}>{x.materi}</Text>
                    ) : (
                      <Text style={s.materiAbsen}>{x.materi ? `Tidak hadir · ${x.materi}` : 'Tidak hadir'}</Text>
                    )}
                    {x.catatan ? <Text style={s.catatan}>{x.catatan}</Text> : null}
                  </View>
                  {hadir(x) ? (
                    <Text style={s.skor}>{x.skor}</Text>
                  ) : (
                    <View style={s.lencanaAbsen}><Text style={s.teksAbsen}>Absen</Text></View>
                  )}
                </View>
              ))
            )}
          </View>
        </ScrollView>
      ) : null}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: warna.latar, paddingHorizontal: 16 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 12 },
  judul: { fontSize: 20, fontWeight: '600', color: warna.teks },
  error: { color: warna.error },
  kartu: {
    backgroundColor: warna.permukaan, borderRadius: 12, padding: 16,
    borderWidth: 1, borderColor: warna.garis,
  },
  nama: { fontSize: 16, fontWeight: '600', color: warna.teks },
  info: { fontSize: 14, color: warna.teksRedup, marginTop: 4 },
  label: { fontSize: 12, fontWeight: '600', color: warna.teksRedup },
  riwayat: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  garisAtas: { borderTopWidth: 1, borderTopColor: warna.garis },
  tgl: { fontSize: 12, color: warna.teksRedup },
  materi: { fontSize: 14, color: warna.teks },
  catatan: { fontSize: 13, color: warna.teksRedup, fontStyle: 'italic', marginTop: 2 },
  skor: { fontSize: 16, fontWeight: '700', color: warna.utama },
  materiAbsen: { fontSize: 14, color: warna.error },
  lencanaAbsen: {
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10,
    borderWidth: 1, borderColor: warna.error,
  },
  teksAbsen: { fontSize: 12, fontWeight: '600', color: warna.error },
});
