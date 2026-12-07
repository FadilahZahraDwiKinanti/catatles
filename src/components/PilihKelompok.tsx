import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import Dropdown from '@/components/Dropdown';
import { warna } from '@/constants/warna';
import { MAKS_KELOMPOK, buatKelompok, daftarKelompok, labelKelompok, type Kelompok } from '@/lib/kelompok';

export type JenisMurid = 'privat' | 'nonprivat';

// Pilihan privat / non-privat. Untuk non-privat: pilih kelompok yang ada atau buat kelompok baru.
export default function PilihKelompok({
  jenis, kelompokId, onJenis, onKelompok,
}: {
  jenis: JenisMurid;
  kelompokId: string | null;
  onJenis: (j: JenisMurid) => void;
  onKelompok: (id: string | null) => void;
}) {
  const [daftar, setDaftar] = useState<Kelompok[]>([]);
  const [gagal, setGagal] = useState(false);
  const [buat, setBuat] = useState(false);
  const [nama, setNama] = useState('');
  const [maks, setMaks] = useState(String(MAKS_KELOMPOK));
  const [pesan, setPesan] = useState('');
  const [loading, setLoading] = useState(false);

  const muat = useCallback(async () => {
    const r = await daftarKelompok();
    setGagal(r.error);
    if (!r.error) setDaftar(r.data);
  }, []);

  useEffect(() => {
    let aktif = true;
    daftarKelompok().then((r) => {
      if (!aktif) return;
      setGagal(r.error);
      if (!r.error) setDaftar(r.data);
    });
    return () => {
      aktif = false;
    };
  }, []);

  async function simpanKelompok() {
    setPesan('');
    const n = Number(maks);
    if (!nama.trim()) return setPesan('Nama kelompok wajib diisi.');
    if (!Number.isInteger(n) || n < 1 || n > MAKS_KELOMPOK) {
      return setPesan(`Maksimal murid harus antara 1 dan ${MAKS_KELOMPOK}.`);
    }
    if (daftar.some((k) => k.nama.toLowerCase() === nama.trim().toLowerCase())) {
      return setPesan('Sudah ada kelompok dengan nama itu.');
    }
    setLoading(true);
    const r = await buatKelompok(nama, n);
    setLoading(false);
    if (r.error || !r.id) return setPesan(r.error ?? 'Gagal membuat kelompok.');
    await muat();
    onKelompok(r.id);
    setBuat(false);
    setNama('');
    setMaks(String(MAKS_KELOMPOK));
  }

  const terpilih = daftar.find((k) => k.id === kelompokId);

  return (
    <View style={{ gap: 12 }}>
      <View style={s.pilih}>
        {(['privat', 'nonprivat'] as const).map((j) => (
          <Pressable key={j} style={[s.opsi, jenis === j && s.opsiAktif]} onPress={() => onJenis(j)}>
            <Text style={[s.teksOpsi, jenis === j && s.teksOpsiAktif]}>
              {j === 'privat' ? 'Privat' : 'Non-privat'}
            </Text>
          </Pressable>
        ))}
      </View>

      {jenis === 'nonprivat' ? (
        <>
          {gagal ? (
            <Text style={s.error}>
              Gagal memuat kelompok. Periksa koneksi internet.
            </Text>
          ) : null}
          <Dropdown
            nilai={kelompokId ?? ''}
            pilihan={daftar.map((k) => ({
              id: k.id,
              label: k.isi >= k.maks ? `${labelKelompok(k)} · penuh` : labelKelompok(k),
            }))}
            onPilih={onKelompok}
            placeholder="Pilih kelompok non-privat"
          />
          {terpilih && terpilih.isi >= terpilih.maks ? (
            <Text style={s.error}>Kelompok ini sudah penuh. Pilih atau buat kelompok lain.</Text>
          ) : null}

          {buat ? (
            <View style={s.kotak}>
              <TextInput
                style={s.input} placeholder="Nama kelompok (mis. Kelas 7)" value={nama} onChangeText={setNama}
              />
              <TextInput
                style={s.input} placeholder={`Maksimal murid (1-${MAKS_KELOMPOK})`}
                keyboardType="number-pad" value={maks} onChangeText={setMaks}
              />
              {pesan ? <Text style={s.error}>{pesan}</Text> : null}
              <View style={s.baris}>
                <Pressable style={[s.tombolTepi, { flex: 1 }]} onPress={() => setBuat(false)}>
                  <Text style={s.teksTepi}>Batal</Text>
                </Pressable>
                <Pressable style={[s.tombolIsi, { flex: 1 }]} onPress={simpanKelompok} disabled={loading}>
                  {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.teksIsi}>Buat kelompok</Text>}
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable style={s.tombolTepi} onPress={() => setBuat(true)}>
              <Text style={s.teksTepi}>+ Buat kelompok baru</Text>
            </Pressable>
          )}
        </>
      ) : null}
    </View>
  );
}

const s = StyleSheet.create({
  pilih: { flexDirection: 'row', backgroundColor: warna.lembut, borderRadius: 24, padding: 4 },
  opsi: { flex: 1, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  opsiAktif: { backgroundColor: warna.utama },
  teksOpsi: { color: warna.utama, fontWeight: '600' },
  teksOpsiAktif: { color: '#fff' },
  error: { color: warna.error },
  kotak: {
    gap: 12, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: warna.garis,
    backgroundColor: warna.permukaan,
  },
  input: {
    height: 52, backgroundColor: warna.latar, borderWidth: 1,
    borderColor: warna.garis, borderRadius: 12, paddingHorizontal: 16, fontSize: 14,
  },
  baris: { flexDirection: 'row', gap: 8 },
  tombolTepi: {
    height: 48, borderRadius: 24, borderWidth: 1.5, borderColor: warna.utama,
    alignItems: 'center', justifyContent: 'center',
  },
  teksTepi: { color: warna.utama, fontWeight: '600' },
  tombolIsi: {
    height: 48, borderRadius: 24, backgroundColor: warna.utama,
    alignItems: 'center', justifyContent: 'center',
  },
  teksIsi: { color: '#fff', fontWeight: '600' },
});
