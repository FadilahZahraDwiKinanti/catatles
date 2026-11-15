import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, G, Polyline, Text as SvgText } from 'react-native-svg';

import { warna } from '@/constants/warna';
import { susunRingkasan } from '@/lib/bagikan';
import { bacaMurid, gabungSesi, simpanSesi, type SesiRow } from '@/lib/db';
import { supabase } from '@/lib/supabase';

type Murid = { id: string; nama: string; kelas: string; mapel: string; target: string | null };

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
function format(t: string) {
  const [, b, h] = t.split('-');
  return `${Number(h)} ${BULAN[Number(b) - 1]}`;
}

// buang versi "belum tersinkron" bila versi server dengan ID sama sudah ada
const unik = (rows: SesiRow[]) =>
  rows.filter((r) => !r.pending || !rows.some((x) => x.id === r.id && !x.pending));

function Grafik({ data, lebar }: { data: number[]; lebar: number }) {
  const tinggi = 150;
  const pad = 28;
  if (data.length === 0) return <Text style={s.kosong}>Belum ada data skor.</Text>;

  const langkah = data.length > 1 ? (lebar - pad * 2) / (data.length - 1) : 0;
  const titik = data.map((v, i) => ({
    x: data.length > 1 ? pad + i * langkah : lebar / 2,
    y: pad + (tinggi - pad * 2) * (1 - v / 100),
    v,
  }));

  return (
    <Svg width={lebar} height={tinggi}>
      <Polyline
        points={titik.map((t) => `${t.x},${t.y}`).join(' ')}
        fill="none" stroke={warna.sekunder} strokeWidth={2}
      />
      {titik.map((t, i) => (
        <G key={i}>
          <Circle cx={t.x} cy={t.y} r={4} fill={warna.utama} />
          <SvgText x={t.x} y={t.y - 10} fontSize={12} fill={warna.teks} textAnchor="middle">
            {t.v}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

export default function ProfilMurid() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const [murid, setMurid] = useState<Murid | null>(null);
  const [sesi, setSesi] = useState<SesiRow[]>([]);
  const [pesan, setPesan] = useState('');

  useFocusEffect(
    useCallback(() => {
      // tampil dulu dari penyimpanan HP
      const lokal = bacaMurid().find((m) => m.id === id);
      if (lokal) setMurid({ ...lokal, target: lokal.target ?? null });
      setSesi(unik(gabungSesi(id)));

      supabase.from('students').select('id, nama, kelas, mapel, target').eq('id', id).single()
        .then(({ data, error }) => {
          if (!error && data) {
            setMurid(data);
            setPesan('');
          } else if (!lokal) {
            setPesan('Gagal memuat murid.');
          }
        });

      supabase.from('sessions').select('id, tanggal, materi, skor, catatan')
        .eq('student_id', id).order('tanggal', { ascending: false })
        .then(({ data, error }) => {
          if (!error && data) {
            simpanSesi(id, data);
            setSesi(unik(gabungSesi(id)));
          }
        });
    }, [id])
  );

  async function bagikan() {
    if (!murid) return;
    if (sesi.length === 0) {
      Alert.alert('Belum ada data', 'Catat minimal satu pertemuan dulu sebelum membagikan ringkasan.');
      return;
    }
    const teks = susunRingkasan(murid.nama, murid.mapel, murid.kelas, sesi);
    try {
      await Linking.openURL(`https://wa.me/?text=${encodeURIComponent(teks)}`);
    } catch {
      Alert.alert('Tidak bisa membuka WhatsApp', 'Pastikan WhatsApp terpasang di HP ini.');
    }
  }

  // maksimal 8 pertemuan terakhir, urut dari lama ke baru
  const dataGrafik = sesi.slice(0, 8).reverse().map((x) => x.skor);

  return (
    <SafeAreaView style={s.wrap}>
      <View style={s.bar}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={s.kembali}>←</Text>
        </Pressable>
        <Text style={s.judul}>{murid?.nama ?? ''}</Text>
      </View>
      {pesan ? <Text style={s.error}>{pesan}</Text> : null}

      <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 16 }}>
        {murid && (
          <View style={s.kartu}>
            <Text style={s.nama}>{murid.mapel} - Kelas {murid.kelas}</Text>
            {murid.target ? <Text style={s.info}>Target: {murid.target}</Text> : null}
          </View>
        )}

        <View style={s.kartu}>
          <Text style={s.nama}>Grafik skor per pertemuan</Text>
          <Grafik data={dataGrafik} lebar={width - 32 - 32} />
        </View>

        <Text style={s.label}>RIWAYAT PERTEMUAN</Text>
        <View style={s.kartu}>
          {sesi.length === 0 ? (
            <Text style={s.kosong}>Belum ada pertemuan tercatat.</Text>
          ) : (
            sesi.map((x, i) => (
              <View key={x.id} style={[s.riwayat, i > 0 && s.garisAtas]}>
                <View style={{ flex: 1 }}>
                  <Text style={s.tgl}>{format(x.tanggal)}</Text>
                  <Text style={s.materi}>{x.materi}</Text>
                  {x.pending ? <Text style={s.pending}>belum tersinkron</Text> : null}
                </View>
                <Text style={s.skor}>{x.skor}</Text>
              </View>
            ))
          )}
        </View>

        <Pressable style={s.tombolTepi} onPress={bagikan}>
          <Text style={s.teksTepi}>Bagikan ke orang tua (WhatsApp)</Text>
        </Pressable>
      </ScrollView>

      <Pressable style={s.tombol}
        onPress={() => router.push({ pathname: '/pertemuan/catat', params: { murid: id } })}>
        <Text style={s.teksTombol}>+ Catat pertemuan</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: warna.latar, paddingHorizontal: 16 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 12 },
  kembali: { fontSize: 24, color: warna.teks },
  judul: { fontSize: 20, fontWeight: '600', color: warna.teks },
  error: { color: warna.error },
  kartu: {
    backgroundColor: warna.permukaan, borderRadius: 12, padding: 16,
    borderWidth: 1, borderColor: warna.garis,
  },
  nama: { fontSize: 16, fontWeight: '600', color: warna.teks },
  info: { fontSize: 14, color: warna.teksRedup, marginTop: 4 },
  label: { fontSize: 12, fontWeight: '600', color: warna.teksRedup },
  kosong: { color: warna.teksRedup },
  riwayat: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  garisAtas: { borderTopWidth: 1, borderTopColor: warna.garis },
  tgl: { fontSize: 12, color: warna.teksRedup },
  materi: { fontSize: 14, color: warna.teks },
  pending: { fontSize: 11, color: warna.teksRedup, fontStyle: 'italic' },
  skor: { fontSize: 16, fontWeight: '700', color: warna.utama },
  tombolTepi: {
    height: 48, borderRadius: 24, borderWidth: 1.5, borderColor: warna.utama,
    alignItems: 'center', justifyContent: 'center',
  },
  teksTepi: { color: warna.utama, fontWeight: '600' },
  tombol: {
    height: 52, backgroundColor: warna.utama, borderRadius: 26,
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  teksTombol: { color: '#fff', fontWeight: '600', fontSize: 16 },
});