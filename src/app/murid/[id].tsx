import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import LampiranSesi from '@/components/LampiranSesi';
import PilihPeriodePdf from '@/components/PilihPeriodePdf';
import PilihRingkasan from '@/components/PilihRingkasan';
import Dropdown from '@/components/Dropdown';
import GeserHapus from '@/components/GeserHapus';
import GrafikSkor from '@/components/GrafikSkor';
import { hapusFileStorage, lampiranPerSesi, pathLampiranSesi, type Lampiran } from '@/lib/lampiran';
import TombolKembali from '@/components/tombolKembali';
import { warna } from '@/constants/warna';
import { denganKolomHadir, hadir, sesiBerskor, teksHadir } from '@/lib/absensi';
import { susunRingkasan } from '@/lib/bagikan';
import { bacaMurid, gabungSesi, hapusSesiLokal, simpanSesi, type SesiRow } from '@/lib/db';
import { eksporLaporanMurid, type PeriodeMurid } from '@/lib/laporanMurid';
import { akunTersimpan } from '@/lib/lembaga';
import { PRIVAT, daftarKelompok, labelKelompok, pindahKelompok, type Kelompok } from '@/lib/kelompok';
import { supabase } from '@/lib/supabase';

type Murid = {
  id: string; nama: string; kelas: string; mapel: string;
  target: string | null; tempat_les: string | null;
};

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
function format(t: string) {
  const [, b, h] = t.split('-');
  return `${Number(h)} ${BULAN[Number(b) - 1]}`;
}

// buang versi "belum tersinkron" bila versi server dengan ID sama sudah ada
const unik = (rows: SesiRow[]) =>
  rows.filter((r) => !r.pending || !rows.some((x) => x.id === r.id && !x.pending));

export default function ProfilMurid() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width } = useWindowDimensions();
  const [murid, setMurid] = useState<Murid | null>(null);
  const [sesi, setSesi] = useState<SesiRow[]>([]);
  const [pesan, setPesan] = useState('');
  const [pilihBuka, setPilihBuka] = useState(false);
  const [pdfBuka, setPdfBuka] = useState(false);
  const [lampSesi, setLampSesi] = useState<Record<string, Lampiran[]>>({});
  const [kelompokId, setKelompokId] = useState<string | null>(null);
  const [kelompok, setKelompok] = useState<Kelompok[]>([]);

  const muatLampiranSesi = useCallback(async () => {
    const r = await lampiranPerSesi(id);
    if (!r.error) setLampSesi(r.peta);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      // tampil dulu dari penyimpanan HP
      const lokal = bacaMurid().find((m) => m.id === id);
      if (lokal) {
        setMurid({ ...lokal, target: lokal.target ?? null, tempat_les: lokal.tempat_les ?? null });
      }
      setSesi(unik(gabungSesi(id)));

      supabase.from('students').select('id, nama, kelas, mapel, target, tempat_les').eq('id', id).single()
        .then(({ data, error }) => {
          if (!error && data) {
            setMurid(data);
            setPesan('');
          } else if (!lokal) {
            setPesan('Gagal memuat murid.');
          }
        });

      denganKolomHadir<SesiRow>(
        (kolom) => supabase.from('sessions').select(kolom)
          .eq('student_id', id).order('tanggal', { ascending: false }),
        'id, tanggal, materi, skor, catatan'
      )
        .then(({ data, error }) => {
          if (!error && data) {
            simpanSesi(id, data);
            setSesi(unik(gabungSesi(id)));
          }
        });
      muatLampiranSesi();

      // jenis murid: privat (tanpa kelompok) atau non-privat (anggota kelompok)
      setKelompokId(lokal?.kelompok_id ?? null);
      supabase.from('students').select('kelompok_id').eq('id', id).single()
        .then(({ data, error }) => {
          if (!error && data) setKelompokId((data.kelompok_id as string | null) ?? null);
        });
      daftarKelompok().then((r) => {
        if (!r.error) setKelompok(r.data);
      });
    }, [id, muatLampiranSesi])
  );

  async function ubahJenis(pilihan: string) {
    const tujuan = pilihan === PRIVAT ? null : pilihan;
    if (tujuan === kelompokId) return;
    const galat = await pindahKelompok(id, tujuan);
    if (galat) {
      Alert.alert('Tidak bisa memindahkan murid', galat);
      return;
    }
    setKelompokId(tujuan);
    const r = await daftarKelompok();
    if (!r.error) setKelompok(r.data);
  }

  async function bagikan() {
    if (!murid) return;
    if (sesi.length === 0) {
      Alert.alert('Belum ada data', 'Catat minimal satu pertemuan dulu sebelum membagikan ringkasan.');
      return;
    }
    setPilihBuka(true);
  }

  async function kirim(terpilih: SesiRow[]) {
    if (!murid) return;
    setPilihBuka(false);
    const teks = susunRingkasan(murid.nama, murid.mapel, murid.kelas, terpilih);
    try {
      await Linking.openURL(`https://wa.me/?text=${encodeURIComponent(teks)}`);
    } catch {
      Alert.alert('Tidak bisa membuka WhatsApp', 'Pastikan WhatsApp terpasang di HP ini.');
    }
  }

  async function buatPdf(p: PeriodeMurid) {
    if (!murid) return;
    const { data } = await supabase.auth.getSession(); // dibaca dari HP, jalan juga saat offline
    const u = data.session?.user;
    const tutor = ((u?.user_metadata?.nama as string | undefined) ?? '').trim() || u?.email?.split('@')[0] || 'Tutor';
    const k = kelompok.find((x) => x.id === kelompokId);
    try {
      await eksporLaporanMurid(
        {
          nama: murid.nama, kelas: murid.kelas, mapel: murid.mapel, target: murid.target,
          tempatLes: akunTersimpan()?.namaLembaga ?? murid.tempat_les,
          tutor,
          jenisLes: k ? `Non-privat (${k.nama})` : kelompokId ? 'Non-privat' : 'Privat',
        },
        sesi,
        p
      );
      setPdfBuka(false);
    } catch (e) {
      Alert.alert('Gagal membuat laporan', e instanceof Error ? e.message : 'Coba lagi.');
    }
  }

  async function hapusSesi(x: SesiRow) {
    // belum terkirim ke server: cukup dibuang dari HP
    if (x.pending) {
      hapusSesiLokal(x.id);
      setSesi(unik(gabungSesi(id)));
      return;
    }
    const fileLampiran = await pathLampiranSesi(x.id); // dicatat dulu, barisnya hilang saat cascade
    // .select() supaya ketahuan kalau tidak ada baris yang terhapus
    const { data, error } = await supabase.from('sessions').delete().eq('id', x.id).select('id');
    if (error || !data?.length) {
      Alert.alert('Gagal menghapus', 'Periksa koneksi internet, lalu coba lagi.');
      return;
    }
    hapusFileStorage(fileLampiran);
    hapusSesiLokal(x.id);
    setSesi(unik(gabungSesi(id)));
    muatLampiranSesi();
  }

  // maksimal 8 pertemuan terakhir, urut dari lama ke baru
  const dataGrafik = sesiBerskor(sesi).slice(0, 8).reverse().map((x) => x.skor);

  return (
    <SafeAreaView style={s.wrap}>
      <View style={s.bar}>
        <TombolKembali />
        <Text style={[s.judul, { flex: 1 }]} numberOfLines={1}>{murid?.nama ?? ''}</Text>
        {murid ? (
          <Pressable
            style={s.tombolUbah}
            hitSlop={8}
            onPress={() => router.push({ pathname: '/murid/tambah', params: { edit: id } })}
            accessibilityRole="button"
            accessibilityLabel="Ubah data murid"
          >
            <Ionicons name="create-outline" size={20} color={warna.utama} />
            <Text style={s.teksUbah}>Ubah</Text>
          </Pressable>
        ) : null}
      </View>
      {pesan ? <Text style={s.error}>{pesan}</Text> : null}

      <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 16 }}>
        {murid && (
          <View style={s.kartu}>
            <Text style={s.nama}>{murid.mapel} - Kelas {murid.kelas}</Text>
            {murid.tempat_les ? <Text style={s.info}>Tempat les: {murid.tempat_les}</Text> : null}
            {murid.target ? <Text style={s.info}>Target: {murid.target}</Text> : null}
            <Text style={s.info}>Kehadiran: {teksHadir(sesi)}</Text>
            <Text style={[s.info, { marginBottom: 6 }]}>Jenis les</Text>
            <Dropdown
              nilai={kelompokId ?? PRIVAT}
              pilihan={[
                { id: PRIVAT, label: 'Privat' },
                ...kelompok.map((k) => ({ id: k.id, label: `Non-privat · ${labelKelompok(k)}` })),
              ]}
              onPilih={ubahJenis}
              placeholder="Pilih jenis les"
            />
          </View>
        )}

        <View style={s.kartu}>
          <Text style={s.nama}>Grafik skor per pertemuan</Text>
          <GrafikSkor data={dataGrafik} lebar={width - 32 - 32} />
        </View>

        <Text style={s.label}>
          RIWAYAT PERTEMUAN <Text style={s.petunjuk}>· ketuk untuk edit, geser untuk hapus</Text>
        </Text>
        <View style={s.kartu}>
          {sesi.length === 0 ? (
            <Text style={s.kosong}>Belum ada pertemuan tercatat.</Text>
          ) : (
            sesi.map((x, i) => (
              <GeserHapus
                key={x.id}
                judul="Hapus catatan pertemuan?"
                pesan={`Pertemuan ${format(x.tanggal)} (${hadir(x) ? x.materi : 'tidak hadir'}) beserta lampirannya akan dihapus permanen.`}
                onHapus={() => hapusSesi(x)}
              >
              <Pressable
                style={[s.riwayat, s.latarBaris, i > 0 && s.garisAtas]}
                onPress={() =>
                  router.push({ pathname: '/pertemuan/catat', params: { edit: x.id, murid: id } })
                }
              >
                <View style={{ flex: 1 }}>
                  <Text style={s.tgl}>{format(x.tanggal)}</Text>
                  {hadir(x) ? (
                    <Text style={s.materi}>{x.materi}</Text>
                  ) : (
                    <Text style={s.materiAbsen}>{x.materi ? `Tidak hadir · ${x.materi}` : 'Tidak hadir'}</Text>
                  )}
                  {x.catatan ? <Text style={s.catatan}>{x.catatan}</Text> : null}
                  <LampiranSesi items={lampSesi[x.id] ?? []} onBerubah={muatLampiranSesi} />
                  {x.pending ? <Text style={s.pending}>belum tersinkron</Text> : null}
                </View>
                {hadir(x) ? (
                  <Text style={s.skor}>{x.skor}</Text>
                ) : (
                  <View style={s.lencanaAbsen}><Text style={s.teksAbsen}>Absen</Text></View>
                )}
              </Pressable>
              </GeserHapus>
            ))
          )}
        </View>

        <Text style={s.label}>KIRIM KE ORANG TUA</Text>
        <View style={s.barisKirim}>
          <Pressable style={[s.tombolTepi, s.tombolKirim]} onPress={bagikan}>
            <Ionicons name="logo-whatsapp" size={18} color={warna.utama} />
            <Text style={s.teksTepi}>Ringkasan WA</Text>
          </Pressable>
          <Pressable style={[s.tombolTepi, s.tombolKirim]} onPress={() => setPdfBuka(true)}>
            <Ionicons name="document-text-outline" size={18} color={warna.utama} />
            <Text style={s.teksTepi}>Laporan PDF</Text>
          </Pressable>
        </View>
        <Text style={s.petunjuk}>
          Ringkasan WA untuk kabar cepat dari pertemuan pilihan. Laporan PDF untuk laporan berkala per periode.
        </Text>
      </ScrollView>

      <Pressable style={s.tombol}
        onPress={() => router.push({ pathname: '/pertemuan/catat', params: { murid: id } })}>
        <Text style={s.teksTombol}>+ Catat pertemuan</Text>
      </Pressable>
      {pdfBuka ? (
        <PilihPeriodePdf sesi={sesi} onTutup={() => setPdfBuka(false)} onBuat={buatPdf} />
      ) : null}
      <PilihRingkasan
        visible={pilihBuka}
        sesi={sesi}
        onTutup={() => setPilihBuka(false)}
        onKirim={kirim}
      />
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
  kosong: { color: warna.teksRedup },
  riwayat: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  garisAtas: { borderTopWidth: 1, borderTopColor: warna.garis },
  tgl: { fontSize: 12, color: warna.teksRedup },
  latarBaris: { backgroundColor: warna.permukaan },
  petunjuk: { fontSize: 11, fontWeight: '400', color: warna.teksRedup },
  materi: { fontSize: 14, color: warna.teks },
  catatan: { fontSize: 13, color: warna.teksRedup, fontStyle: 'italic', marginTop: 2 },
  pending: { fontSize: 11, color: warna.teksRedup, fontStyle: 'italic' },
  skor: { fontSize: 16, fontWeight: '700', color: warna.utama },
  materiAbsen: { fontSize: 14, color: warna.error },
  lencanaAbsen: {
    paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10,
    borderWidth: 1, borderColor: warna.error,
  },
  teksAbsen: { fontSize: 12, fontWeight: '600', color: warna.error },
  tombolTepi: {
    height: 48, borderRadius: 24, borderWidth: 1.5, borderColor: warna.utama,
    alignItems: 'center', justifyContent: 'center',
  },
  teksTepi: { color: warna.utama, fontWeight: '600' },
  barisKirim: { flexDirection: 'row', gap: 8 },
  tombolUbah: {
    flexDirection: 'row', alignItems: 'center', gap: 4, height: 40, paddingHorizontal: 14,
    borderRadius: 20, borderWidth: 1.5, borderColor: warna.utama,
  },
  teksUbah: { color: warna.utama, fontWeight: '600' },
  tombolKirim: { flex: 1, flexDirection: 'row', gap: 8 },
  tombol: {
    height: 52, backgroundColor: warna.utama, borderRadius: 26,
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  teksTombol: { color: '#fff', fontWeight: '600', fontSize: 16 },
});