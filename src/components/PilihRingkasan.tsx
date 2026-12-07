import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { warna } from '@/constants/warna';
import { hadir } from '@/lib/absensi';
import type { SesiRow } from '@/lib/db';

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const tgl = (t: string) => {
  const [y, b, h] = t.split('-');
  return `${Number(h)} ${BULAN[Number(b) - 1]} ${y}`;
};

type Preset = { kunci: string; label: string; pilih: (sesi: SesiRow[]) => SesiRow[] };

const PRESET: Preset[] = [
  { kunci: '3', label: '3 terakhir', pilih: (s) => s.slice(0, 3) },
  { kunci: '5', label: '5 terakhir', pilih: (s) => s.slice(0, 5) },
  {
    kunci: 'bulan',
    label: 'Bulan ini',
    pilih: (s) => {
      const d = new Date();
      const awal = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      return s.filter((x) => x.tanggal.startsWith(awal));
    },
  },
  { kunci: 'semua', label: 'Semua', pilih: (s) => s },
];

type Props = {
  visible: boolean;
  sesi: SesiRow[]; // urut dari yang terbaru
  onTutup: () => void;
  onKirim: (terpilih: SesiRow[]) => void;
};

export default function PilihRingkasan({ visible, sesi, onTutup, onKirim }: Props) {
  const [dipilih, setDipilih] = useState<Set<string>>(new Set());
  const [preset, setPreset] = useState<string | null>('3');

  // setiap dibuka, mulai dari "3 terakhir"
  useEffect(() => {
    if (visible) {
      setPreset('3');
      setDipilih(new Set(PRESET[0].pilih(sesi).map((x) => x.id)));
    }
  }, [visible, sesi]);

  function pakaiPreset(p: Preset) {
    setPreset(p.kunci);
    setDipilih(new Set(p.pilih(sesi).map((x) => x.id)));
  }

  function toggle(id: string) {
    setPreset(null); // centang manual: tidak lagi mengikuti rentang
    setDipilih((prev) => {
      const baru = new Set(prev);
      if (baru.has(id)) baru.delete(id);
      else baru.add(id);
      return baru;
    });
  }

  const terpilih = sesi.filter((x) => dipilih.has(x.id)); // tetap urut terbaru

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onTutup}>
      <Pressable style={s.latar} onPress={onTutup}>
        <Pressable style={s.lembar} onPress={() => {}}>
          <Text style={s.judul}>Pilih pertemuan yang dibagikan</Text>

          <View style={s.chips}>
            {PRESET.map((p) => (
              <Pressable
                key={p.kunci}
                style={[s.chip, preset === p.kunci && s.chipAktif]}
                onPress={() => pakaiPreset(p)}
              >
                <Text style={[s.chipTeks, preset === p.kunci && s.chipTeksAktif]}>{p.label}</Text>
              </Pressable>
            ))}
          </View>

          <ScrollView style={{ maxHeight: 320 }}>
            {sesi.map((x) => {
              const aktif = dipilih.has(x.id);
              return (
                <Pressable key={x.id} style={s.baris} onPress={() => toggle(x.id)}>
                  <View style={[s.kotak, aktif && s.kotakAktif]}>
                    {aktif ? <Text style={{ color: '#fff' }}>✓</Text> : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.tgl}>{tgl(x.tanggal)}</Text>
                    <Text style={[s.materi, !hadir(x) && { color: warna.error }]} numberOfLines={1}>
                      {hadir(x) ? x.materi : 'Tidak hadir'}
                    </Text>
                  </View>
                  <Text style={[s.skor, !hadir(x) && { color: warna.error }]}>{hadir(x) ? x.skor : '-'}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Pressable
            style={[s.kirim, terpilih.length === 0 && { opacity: 0.5 }]}
            disabled={terpilih.length === 0}
            onPress={() => onKirim(terpilih)}
          >
            <Text style={s.teksKirim}>Kirim ke WhatsApp ({terpilih.length})</Text>
          </Pressable>
          <Pressable style={s.batal} onPress={onTutup}>
            <Text style={s.teksBatal}>Batal</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  latar: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  lembar: {
    backgroundColor: warna.latar, borderTopLeftRadius: 20, borderTopRightRadius: 20,
    padding: 16, gap: 12,
  },
  judul: { fontSize: 16, fontWeight: '700', color: warna.teks },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20,
    backgroundColor: warna.permukaan, borderWidth: 1, borderColor: warna.garis,
  },
  chipAktif: { backgroundColor: warna.utama, borderColor: warna.utama },
  chipTeks: { color: warna.teks },
  chipTeksAktif: { color: '#fff', fontWeight: '600' },
  baris: {
    flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: warna.garis,
  },
  kotak: {
    width: 24, height: 24, borderRadius: 6, borderWidth: 2, borderColor: warna.utama,
    alignItems: 'center', justifyContent: 'center',
  },
  kotakAktif: { backgroundColor: warna.utama },
  tgl: { fontSize: 12, color: warna.teksRedup },
  materi: { fontSize: 14, color: warna.teks },
  skor: { fontSize: 16, fontWeight: '700', color: warna.utama },
  kirim: {
    height: 52, backgroundColor: warna.utama, borderRadius: 26,
    alignItems: 'center', justifyContent: 'center',
  },
  teksKirim: { color: '#fff', fontWeight: '600', fontSize: 16 },
  batal: { height: 40, alignItems: 'center', justifyContent: 'center' },
  teksBatal: { color: warna.teksRedup },
});
