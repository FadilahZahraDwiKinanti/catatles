import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { warna } from '@/constants/warna';
import { MAKS_KELOMPOK, ubahKelompok, type Kelompok } from '@/lib/kelompok';

// Popup untuk mengganti nama dan maksimal murid sebuah kelompok non-privat.
// Pasang dengan key={kelompok.id} supaya isiannya mengikuti kelompok yang dibuka.
export default function UbahKelompok({
  kelompok, namaLain, onTutup, onTersimpan,
}: {
  kelompok: Kelompok;
  namaLain: string[]; // nama kelompok lain, untuk mencegah nama kembar
  onTutup: () => void;
  onTersimpan: () => void;
}) {
  const [nama, setNama] = useState(kelompok.nama);
  const [maks, setMaks] = useState(String(kelompok.maks));
  const [pesan, setPesan] = useState('');
  const [loading, setLoading] = useState(false);

  async function simpan() {
    setPesan('');
    const n = Number(maks);
    if (!nama.trim()) return setPesan('Nama kelompok wajib diisi.');
    if (!Number.isInteger(n) || n < 1 || n > MAKS_KELOMPOK) {
      return setPesan(`Maksimal murid harus antara 1 dan ${MAKS_KELOMPOK}.`);
    }
    if (n < kelompok.isi) {
      return setPesan(`Kelompok ini sudah berisi ${kelompok.isi} murid, jadi maksimalnya tidak bisa di bawah itu.`);
    }
    if (namaLain.some((x) => x.toLowerCase() === nama.trim().toLowerCase())) {
      return setPesan('Sudah ada kelompok dengan nama itu.');
    }
    setLoading(true);
    const galat = await ubahKelompok(kelompok.id, nama, n);
    setLoading(false);
    if (galat) return setPesan(galat);
    onTersimpan();
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onTutup}>
      <View style={s.latar}>
        <View style={s.panel}>
          <Text style={s.judul}>Ubah kelompok</Text>
          <Text style={s.kecil}>Nama kelompok</Text>
          <TextInput style={s.input} value={nama} onChangeText={setNama} placeholder="mis. Kelas 7" />
          <Text style={s.kecil}>Maksimal murid (1-{MAKS_KELOMPOK}) · sekarang berisi {kelompok.isi}</Text>
          <TextInput style={s.input} value={maks} onChangeText={setMaks} keyboardType="number-pad" />
          {pesan ? <Text style={s.error}>{pesan}</Text> : null}
          <View style={s.baris}>
            <Pressable style={[s.tombolTepi, { flex: 1 }]} onPress={onTutup}>
              <Text style={s.teksTepi}>Batal</Text>
            </Pressable>
            <Pressable style={[s.tombolIsi, { flex: 1 }]} onPress={simpan} disabled={loading}>
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.teksIsi}>Simpan</Text>}
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  latar: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', padding: 24 },
  panel: { backgroundColor: warna.permukaan, borderRadius: 16, padding: 16, gap: 8 },
  judul: { fontSize: 18, fontWeight: '600', color: warna.teks, marginBottom: 4 },
  kecil: { fontSize: 12, color: warna.teksRedup },
  input: {
    height: 52, backgroundColor: warna.latar, borderWidth: 1,
    borderColor: warna.garis, borderRadius: 12, paddingHorizontal: 16, fontSize: 14,
  },
  error: { color: warna.error },
  baris: { flexDirection: 'row', gap: 8, marginTop: 8 },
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
