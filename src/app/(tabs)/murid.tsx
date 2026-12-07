import { Ionicons } from '@expo/vector-icons';
import GeserHapus from '@/components/GeserHapus';
import UbahKelompok from '@/components/UbahKelompok';
import { hapusFileStorage, pathLampiranMurid } from '@/lib/lampiran';
import { aturPengingat } from '@/lib/pengingat';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, Pressable, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { warna } from '@/constants/warna';
import {
  bacaJadwal, bacaMurid, hapusMuridLokal, simpanMurid,
  type JadwalRow, type Murid,
} from '@/lib/db';
import { daftarKelompok, hapusKelompok, type Kelompok } from '@/lib/kelompok';
import { supabase } from '@/lib/supabase';

type Bagian = { kunci: string; judul: string; kelompok: Kelompok | null; data: Murid[] };

const KOLOM = 'id, nama, kelas, mapel, target, tempat_les';

// Ambil murid beserta kelompoknya. Bila kolom kelompok belum ada di server (migrasi belum dijalankan),
// jatuh ke daftar lama supaya aplikasi tetap bisa dipakai.
async function ambilMurid(): Promise<Murid[] | null> {
  const baru = await supabase.from('students').select(`${KOLOM}, kelompok_id, kelompok(nama)`).order('nama');
  if (!baru.error) {
    type Baris = Murid & { kelompok: { nama: string } | { nama: string }[] | null };
    return ((baru.data ?? []) as unknown as Baris[]).map(({ kelompok, ...m }) => ({
      ...m,
      kelompok_nama: (Array.isArray(kelompok) ? kelompok[0]?.nama : kelompok?.nama) ?? null,
    }));
  }
  if (!baru.error.code) return null; // koneksi putus
  const lama = await supabase.from('students').select(KOLOM).order('nama');
  return lama.error ? null : ((lama.data ?? []) as Murid[]);
}

export default function DaftarMurid() {
  const [murid, setMurid] = useState<Murid[]>([]);
  const [kelompok, setKelompok] = useState<Kelompok[]>([]);
  const [cari, setCari] = useState('');
  const [offline, setOffline] = useState(false);
  const [diubah, setDiubah] = useState<Kelompok | null>(null); // kelompok yang sedang diedit

  const muat = useCallback(() => {
    setMurid(bacaMurid()); // tampil dulu dari penyimpanan HP
    ambilMurid().then((data) => {
      setOffline(!data);
      if (data) {
        simpanMurid(data);
        setMurid(data);
      }
    });
    daftarKelompok().then((r) => {
      if (!r.error) setKelompok(r.data);
    });
  }, []);

  useFocusEffect(muat);

  async function hapusMurid(id: string) {
    const fileLampiran = await pathLampiranMurid(id); // dicatat dulu, barisnya hilang saat cascade
    // .select() supaya ketahuan kalau tidak ada baris yang terhapus
    const { data, error } = await supabase.from('students').delete().eq('id', id).select('id');
    if (error || !data?.length) {
      Alert.alert('Gagal menghapus', 'Periksa koneksi internet, lalu coba lagi.');
      return;
    }
    hapusFileStorage(fileLampiran); // bersihkan file di Storage
    hapusMuridLokal(id);
    setMurid((prev) => prev.filter((m) => m.id !== id));
    aturPengingat(bacaJadwal() as unknown as JadwalRow[]); // pengingat murid ini ikut hilang
    daftarKelompok().then((r) => {
      if (!r.error) setKelompok(r.data);
    });
  }

  function mintaHapusKelompok(k: Kelompok) {
    Alert.alert(
      'Hapus kelompok?',
      `Kelompok "${k.nama}" dihapus. Murid di dalamnya tidak dihapus, hanya kembali menjadi murid privat.`,
      [
        { text: 'Batal', style: 'cancel' },
        {
          text: 'Hapus', style: 'destructive',
          onPress: async () => {
            if (await hapusKelompok(k.id)) muat();
            else Alert.alert('Gagal menghapus', 'Periksa koneksi internet, lalu coba lagi.');
          },
        },
      ]
    );
  }

  const cocok = murid.filter((m) => m.nama.toLowerCase().includes(cari.toLowerCase()));

  // Privat dulu, lalu satu bagian per kelompok non-privat.
  const bagian: Bagian[] = [];
  const privat = cocok.filter((m) => !m.kelompok_id);
  if (privat.length || !cari) {
    bagian.push({ kunci: 'privat', judul: `PRIVAT · ${privat.length} murid`, kelompok: null, data: privat });
  }
  // kelompok dari server, ditambah kelompok yang hanya dikenal dari data tersimpan (saat offline)
  const idServer = new Set(kelompok.map((k) => k.id));
  const dariCache: Kelompok[] = [];
  for (const m of murid) {
    if (m.kelompok_id && !idServer.has(m.kelompok_id) && !dariCache.some((k) => k.id === m.kelompok_id)) {
      dariCache.push({ id: m.kelompok_id, nama: m.kelompok_nama ?? 'Kelompok', maks: 0, tutor_id: '', isi: 0 });
    }
  }
  for (const k of [...kelompok, ...dariCache]) {
    const isi = cocok.filter((m) => m.kelompok_id === k.id);
    if (!isi.length && cari) continue;
    const jumlah = murid.filter((m) => m.kelompok_id === k.id).length;
    bagian.push({
      kunci: k.id,
      judul: `NON-PRIVAT · ${k.nama} · ${k.maks ? `${jumlah}/${k.maks}` : jumlah} murid`,
      kelompok: k.maks ? k : null,
      data: isi,
    });
  }

  return (
    <SafeAreaView style={s.wrap}>
      <View style={s.atas}>
        <Text style={s.judul}>Murid</Text>
      </View>

      <TextInput
        style={s.cari}
        placeholder="Cari murid..."
        value={cari}
        onChangeText={setCari}
      />
      <Text style={s.jumlah}>{murid.length} murid terdaftar</Text>
      {offline ? (
        <Text style={s.offline}>Mode offline: menampilkan data tersimpan di HP.</Text>
      ) : null}

      <SectionList
        sections={bagian}
        keyExtractor={(m) => m.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={{ paddingBottom: 16 }}
        ListEmptyComponent={<Text style={s.kosong}>Belum ada murid.</Text>}
        renderSectionHeader={({ section }) => (
          <View style={s.kepala}>
            <Text style={s.label}>{section.judul}</Text>
            {section.kelompok ? (
              <Pressable
                hitSlop={8}
                style={{ marginRight: 16 }}
                onPress={() => setDiubah(section.kelompok)}
                accessibilityRole="button"
                accessibilityLabel={`Ubah kelompok ${section.kelompok.nama}`}
              >
                <Ionicons name="pencil-outline" size={18} color={warna.teksRedup} />
              </Pressable>
            ) : null}
            {section.kelompok ? (
              <Pressable
                hitSlop={8}
                onPress={() => mintaHapusKelompok(section.kelompok as Kelompok)}
                accessibilityRole="button"
                accessibilityLabel={`Hapus kelompok ${section.kelompok.nama}`}
              >
                <Ionicons name="trash-outline" size={18} color={warna.teksRedup} />
              </Pressable>
            ) : null}
          </View>
        )}
        renderSectionFooter={({ section }) =>
          section.data.length === 0 ? (
            <Text style={s.kosongBagian}>
              {section.kunci === 'privat' ? 'Belum ada murid privat.' : 'Belum ada murid di kelompok ini.'}
            </Text>
          ) : null
        }
        renderItem={({ item }) => (
          <GeserHapus
            judul="Hapus murid?"
            pesan={`Data ${item.nama}, semua jadwal, dan riwayat pertemuannya akan dihapus permanen.`}
            onHapus={() => hapusMurid(item.id)}
            jarak={12}
          >
            <Pressable
              style={s.kartu}
              onPress={() => router.push({ pathname: '/murid/[id]', params: { id: item.id } })}
            >
              <View style={s.avatar}>
                <Text style={s.huruf}>{item.nama.charAt(0).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.nama}>{item.nama}</Text>
                <Text style={s.info}>{item.mapel} - Kelas {item.kelas}</Text>
              </View>
            </Pressable>
          </GeserHapus>
        )}
      />

      {diubah ? (
        <UbahKelompok
          key={diubah.id}
          kelompok={{ ...diubah, isi: murid.filter((m) => m.kelompok_id === diubah.id).length }}
          namaLain={kelompok.filter((k) => k.id !== diubah.id).map((k) => k.nama)}
          onTutup={() => setDiubah(null)}
          onTersimpan={() => {
            setDiubah(null);
            muat();
          }}
        />
      ) : null}

      <Pressable style={s.tombol} onPress={() => router.push('/murid/tambah')}>
        <Text style={s.teksTombol}>+ Tambah Murid</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: warna.latar, paddingHorizontal: 16 },
  atas: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginVertical: 12,
  },
  judul: { fontSize: 20, fontWeight: '600', color: warna.teks },
  cari: {
    height: 48, backgroundColor: warna.lembut, borderRadius: 24,
    paddingHorizontal: 16, marginBottom: 12,
  },
  jumlah: { color: warna.teksRedup, marginBottom: 4 },
  offline: { color: warna.teksRedup, fontStyle: 'italic', marginBottom: 8 },
  kosong: { textAlign: 'center', color: warna.teksRedup, marginTop: 32 },
  kepala: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginTop: 12, marginBottom: 8,
  },
  label: { fontSize: 12, fontWeight: '600', color: warna.teksRedup, flex: 1 },
  kosongBagian: { color: warna.teksRedup, fontStyle: 'italic', marginBottom: 8 },
  kartu: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12,
    backgroundColor: warna.permukaan, borderRadius: 12,
    borderWidth: 1, borderColor: warna.garis,
  },
  avatar: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: warna.lembut,
    alignItems: 'center', justifyContent: 'center',
  },
  huruf: { color: warna.utama, fontWeight: '700' },
  nama: { fontSize: 16, fontWeight: '600', color: warna.teks },
  info: { fontSize: 14, color: warna.teksRedup },
  tombol: {
    height: 52, backgroundColor: warna.utama, borderRadius: 26,
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  teksTombol: { color: '#fff', fontWeight: '600', fontSize: 16 },
});
