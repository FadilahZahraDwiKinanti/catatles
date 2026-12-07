import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Pressable, ScrollView, StyleSheet, Text, TextInput, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Dropdown from '@/components/Dropdown';
import KartuMuridLembaga from '@/components/KartuMuridLembaga';
import { warna } from '@/constants/warna';
import {
  JENIS_NONPRIVAT, JENIS_PRIVAT, JENIS_SEMUA,
  LABEL_PERIODE, awalPeriode, eksporExcel, eksporPdf, muatDataLembaga, susunLaporan,
  type DataLembaga, type Periode,
} from '@/lib/laporan';
import { labelKelompok } from '@/lib/kelompok';
import { akunTersimpan } from '@/lib/lembaga';

const PERIODE: Periode[] = ['semua', 'bulan', '3bulan'];
const SEMUA = 'semua-tutor';

function Chip({ teks, aktif, onPress }: { teks: string; aktif: boolean; onPress: () => void }) {
  return (
    <Pressable style={[s.chip, aktif && s.chipAktif]} onPress={onPress}>
      <Text style={[s.teksChip, aktif && s.teksChipAktif]}>{teks}</Text>
    </Pressable>
  );
}

export default function Dasbor() {
  const [data, setData] = useState<DataLembaga | null>(null);
  const [gagal, setGagal] = useState(false);
  const [periode, setPeriode] = useState<Periode>('semua');
  const [tutorId, setTutorId] = useState<string | null>(null);
  const [jenis, setJenis] = useState<string>(JENIS_SEMUA);
  const [cari, setCari] = useState('');
  const [ekspor, setEkspor] = useState<'excel' | 'pdf' | null>(null);
  const namaLembaga = akunTersimpan()?.namaLembaga ?? 'Tempat Les';

  useFocusEffect(
    useCallback(() => {
      muatDataLembaga().then((d) => {
        if (d) setData(d);
        setGagal(!d);
      });
    }, [])
  );

  const lap = useMemo(
    () => (data ? susunLaporan(data, awalPeriode(periode), tutorId, jenis) : null),
    [data, periode, tutorId, jenis]
  );
  // pilihan jenis les: semua, privat, semua non-privat, lalu tiap kelompok non-privat (milik tutor terpilih)
  const pilihanJenis = useMemo(() => {
    const namaTutor = new Map((data?.anggota ?? []).map((a) => [a.user_id, a.nama]));
    return [
      { id: JENIS_SEMUA, label: 'Semua jenis les' },
      { id: JENIS_PRIVAT, label: 'Privat' },
      { id: JENIS_NONPRIVAT, label: 'Non-privat (semua kelompok)' },
      ...(data?.kelompok ?? [])
        .filter((k) => !tutorId || k.tutor_id === tutorId)
        .map((k) => ({
          id: k.id,
          label: `Non-privat · ${labelKelompok(k)}${tutorId ? '' : ` · ${namaTutor.get(k.tutor_id) ?? '-'}`}`,
        })),
    ];
  }, [data, tutorId]);

  function pilihTutor(id: string | null) {
    setTutorId(id);
    // kelompok milik tutor lain tidak berlaku lagi setelah tutor diganti
    const k = data?.kelompok.find((x) => x.id === jenis);
    if (k && id && k.tutor_id !== id) setJenis(JENIS_SEMUA);
  }
  // hanya anggota yang punya murid atau berperan tutor yang ditampilkan sebagai pilihan
  const tutor = useMemo(
    () =>
      (data?.anggota ?? []).filter(
        (a) => a.peran === 'tutor' || data?.murid.some((m) => m.tutor_id === a.user_id)
      ),
    [data]
  );
  const tampil = (lap?.murid ?? []).filter((b) => b.nama.toLowerCase().includes(cari.toLowerCase()));

  async function jalankanEkspor(jenis: 'excel' | 'pdf') {
    if (!lap || ekspor) return;
    setEkspor(jenis);
    const info = {
      namaLembaga,
      periode: LABEL_PERIODE[periode],
      tutor: tutorId ? (tutor.find((t) => t.user_id === tutorId)?.nama ?? '-') : 'Semua tutor',
      jenis: pilihanJenis.find((p) => p.id === jenis)?.label ?? 'Semua jenis les',
    };
    try {
      await (jenis === 'excel' ? eksporExcel(lap, info) : eksporPdf(lap, info));
    } catch (e) {
      Alert.alert('Gagal mengekspor', e instanceof Error ? e.message : 'Coba lagi.');
    } finally {
      setEkspor(null);
    }
  }

  return (
    <SafeAreaView style={s.wrap}>
      <View style={s.atas}>
        <Text style={s.judul}>{namaLembaga}</Text>
        <Text style={s.sub}>Perkembangan semua murid</Text>
      </View>

      {!data && !gagal ? <ActivityIndicator style={{ marginTop: 32 }} color={warna.utama} /> : null}
      {gagal ? (
        <Text style={s.error}>
          Gagal memuat data. Periksa koneksi internet, lalu buka lagi halaman ini.
        </Text>
      ) : null}

      {lap ? (
        <FlatList
          data={tampil}
          keyExtractor={(b) => b.id}
          contentContainerStyle={{ gap: 12, paddingBottom: 16 }}
          ListEmptyComponent={
            <Text style={s.kosong}>
              {data?.murid.length ? 'Tidak ada murid yang cocok.' : 'Belum ada murid. Murid muncul di sini setelah tutor menambahkannya.'}
            </Text>
          }
          ListHeaderComponent={
            <View style={{ gap: 12 }}>
              <View style={s.angka}>
                {[
                  [lap.jumlahTutor, 'Tutor'], [lap.jumlahMurid, 'Murid'],
                  [lap.jumlahSesi, 'Pertemuan'], [lap.rata ?? '-', 'Rata-rata'],
                  [lap.persenHadir == null ? '-' : `${lap.persenHadir}%`, 'Hadir'],
                ].map(([n, label]) => (
                  <View key={label} style={s.kotak}>
                    <Text style={s.nilai}>{n}</Text>
                    <Text style={s.kecil}>{label}</Text>
                  </View>
                ))}
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.barisChip}>
                {PERIODE.map((p) => (
                  <Chip key={p} teks={LABEL_PERIODE[p]} aktif={periode === p} onPress={() => setPeriode(p)} />
                ))}
              </ScrollView>
              <Dropdown
                nilai={tutorId ?? SEMUA}
                pilihan={[
                  { id: SEMUA, label: 'Semua tutor' },
                  ...tutor.map((t) => ({ id: t.user_id, label: t.nama })),
                ]}
                onPilih={(id) => pilihTutor(id === SEMUA ? null : id)}
                placeholder="Pilih tutor"
              />
              <Dropdown nilai={jenis} pilihan={pilihanJenis} onPilih={setJenis} placeholder="Pilih jenis les" />

              <View style={s.barisEkspor}>
                <Pressable style={s.tombolTepi} onPress={() => jalankanEkspor('excel')} disabled={!!ekspor}>
                  {ekspor === 'excel' ? <ActivityIndicator color={warna.utama} /> : (
                    <>
                      <Ionicons name="grid-outline" size={18} color={warna.utama} />
                      <Text style={s.teksTepi}>Ekspor Excel</Text>
                    </>
                  )}
                </Pressable>
                <Pressable style={s.tombolTepi} onPress={() => jalankanEkspor('pdf')} disabled={!!ekspor}>
                  {ekspor === 'pdf' ? <ActivityIndicator color={warna.utama} /> : (
                    <>
                      <Ionicons name="document-text-outline" size={18} color={warna.utama} />
                      <Text style={s.teksTepi}>Ekspor PDF</Text>
                    </>
                  )}
                </Pressable>
              </View>

              <TextInput style={s.cari} placeholder="Cari murid..." value={cari} onChangeText={setCari} />
            </View>
          }
          renderItem={({ item }) => <KartuMuridLembaga b={item} tampilTutor={!tutorId} />}
        />
      ) : null}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: warna.latar, paddingHorizontal: 16 },
  atas: { marginVertical: 12 },
  judul: { fontSize: 20, fontWeight: '600', color: warna.teks },
  sub: { color: warna.teksRedup },
  error: { color: warna.error, marginTop: 16 },
  kosong: { textAlign: 'center', color: warna.teksRedup, marginTop: 24 },
  angka: { flexDirection: 'row', gap: 8 },
  kotak: {
    flex: 1, backgroundColor: warna.permukaan, borderRadius: 12, paddingVertical: 12,
    alignItems: 'center', borderWidth: 1, borderColor: warna.garis,
  },
  nilai: { fontSize: 20, fontWeight: '700', color: warna.utama },
  kecil: { fontSize: 12, color: warna.teksRedup },
  barisChip: { gap: 8 },
  chip: {
    height: 36, paddingHorizontal: 14, borderRadius: 18, justifyContent: 'center',
    backgroundColor: warna.lembut,
  },
  chipAktif: { backgroundColor: warna.utama },
  teksChip: { color: warna.utama, fontWeight: '600', fontSize: 13 },
  teksChipAktif: { color: '#fff' },
  barisEkspor: { flexDirection: 'row', gap: 8 },
  tombolTepi: {
    flex: 1, height: 48, borderRadius: 24, borderWidth: 1.5, borderColor: warna.utama,
    flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center',
  },
  teksTepi: { color: warna.utama, fontWeight: '600' },
  cari: { height: 48, backgroundColor: warna.lembut, borderRadius: 24, paddingHorizontal: 16 },
});
