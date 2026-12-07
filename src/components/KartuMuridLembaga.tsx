import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { warna } from '@/constants/warna';
import { teksJenis, type BarisMurid } from '@/lib/laporan';

// Kartu murid di tampilan admin: ringkasan skor dan tren, ketuk untuk melihat detailnya.
export default function KartuMuridLembaga({ b, tampilTutor = true }: { b: BarisMurid; tampilTutor?: boolean }) {
  const ikon = b.tren === 'naik' ? 'trending-up' : b.tren === 'turun' ? 'trending-down' : 'remove';
  const warnaTren = b.tren === 'naik' ? warna.sekunder : b.tren === 'turun' ? warna.error : warna.teksRedup;
  return (
    <Pressable
      style={s.kartu}
      onPress={() => router.push({ pathname: '/lembaga/murid/[id]', params: { id: b.id } })}
    >
      <View style={{ flex: 1 }}>
        <Text style={s.nama}>{b.nama}</Text>
        <Text style={s.info}>{b.mapel} - Kelas {b.kelas}</Text>
        <Text style={s.info}>{teksJenis(b)}</Text>
        <Text style={s.info}>
          {tampilTutor ? `Tutor: ${b.tutor} · ` : ''}{b.jumlah} pertemuan
          {b.persenHadir != null ? ` · hadir ${b.persenHadir}%` : ''}
        </Text>
      </View>
      <View style={s.kanan}>
        <Text style={s.skor}>{b.rata ?? '-'}</Text>
        <Text style={s.kecil}>rata-rata</Text>
        {b.tren ? (
          <View style={s.tren}>
            <Ionicons name={ikon} size={14} color={warnaTren} />
            <Text style={[s.kecil, { color: warnaTren }]}>{b.awal} → {b.terakhir}</Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  kartu: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12,
    backgroundColor: warna.permukaan, borderRadius: 12, borderWidth: 1, borderColor: warna.garis,
  },
  nama: { fontSize: 16, fontWeight: '600', color: warna.teks },
  info: { fontSize: 13, color: warna.teksRedup },
  kanan: { alignItems: 'flex-end' },
  skor: { fontSize: 20, fontWeight: '700', color: warna.utama },
  kecil: { fontSize: 12, color: warna.teksRedup },
  tren: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
});
