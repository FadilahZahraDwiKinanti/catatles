import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { warna } from '@/constants/warna';
import {
  PERIODE_MURID, rentangPeriode, sesiDalamPeriode, type PeriodeMurid, type SesiLaporan,
} from '@/lib/laporanMurid';

// Popup memilih periode laporan PDF satu murid. Pasang hanya saat dibuka, supaya pilihannya mulai dari awal.
export default function PilihPeriodePdf({
  sesi, onTutup, onBuat,
}: {
  sesi: SesiLaporan[];
  onTutup: () => void;
  onBuat: (p: PeriodeMurid) => Promise<void>;
}) {
  const [periode, setPeriode] = useState<PeriodeMurid>('bulan');
  const [loading, setLoading] = useState(false);
  const jumlah = sesiDalamPeriode(sesi, periode).length;

  async function buat() {
    setLoading(true);
    try {
      await onBuat(periode);
    } finally {
      setLoading(false);
    }
  }

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onTutup}>
      <View style={s.latar}>
        <View style={s.panel}>
          <Text style={s.judul}>Laporan PDF</Text>
          <Text style={s.sub}>Pilih periode laporan perkembangan belajar.</Text>

          {PERIODE_MURID.map((p) => {
            const aktif = periode === p.kunci;
            const n = sesiDalamPeriode(sesi, p.kunci).length;
            return (
              <Pressable key={p.kunci} style={[s.opsi, aktif && s.opsiAktif]} onPress={() => setPeriode(p.kunci)}>
                <Ionicons
                  name={aktif ? 'radio-button-on' : 'radio-button-off'} size={20}
                  color={aktif ? warna.utama : warna.teksRedup}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[s.teks, aktif && s.teksAktif]}>{p.label}</Text>
                  <Text style={s.kecil}>{rentangPeriode(p.kunci).judul} · {n} pertemuan</Text>
                </View>
              </Pressable>
            );
          })}

          {jumlah === 0 ? (
            <Text style={s.peringatan}>Belum ada pertemuan pada periode ini. Laporan tetap bisa dibuat, tapi isinya kosong.</Text>
          ) : null}

          <View style={s.baris}>
            <Pressable style={[s.tombolTepi, { flex: 1 }]} onPress={onTutup} disabled={loading}>
              <Text style={s.teksTepi}>Batal</Text>
            </Pressable>
            <Pressable style={[s.tombolIsi, { flex: 1 }]} onPress={buat} disabled={loading}>
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.teksIsi}>Buat PDF</Text>}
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
  judul: { fontSize: 18, fontWeight: '600', color: warna.teks },
  sub: { color: warna.teksRedup, marginBottom: 4 },
  opsi: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12,
    borderRadius: 12, borderWidth: 1, borderColor: warna.garis,
  },
  opsiAktif: { borderColor: warna.utama, backgroundColor: warna.lembut },
  teks: { fontSize: 15, color: warna.teks },
  teksAktif: { fontWeight: '600', color: warna.utama },
  kecil: { fontSize: 12, color: warna.teksRedup },
  peringatan: { color: warna.teksRedup, fontStyle: 'italic' },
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
