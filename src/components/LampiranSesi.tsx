import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { warna } from '@/constants/warna';
import { hapusLampiran, ukuranTeks, urlSementara, type Lampiran } from '@/lib/lampiran';

// daftar lampiran yang menempel pada satu pertemuan (tampil di riwayat)
export default function LampiranSesi({
  items,
  onBerubah,
}: {
  items: Lampiran[];
  onBerubah: () => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);

  async function buka(l: Lampiran) {
    const url = await urlSementara(l.path);
    if (!url) return Alert.alert('Tidak bisa membuka', 'Lampiran butuh koneksi internet.');
    if (l.mime?.startsWith('image/')) setPreview(url);
    else WebBrowser.openBrowserAsync(url);
  }

  async function hapus(l: Lampiran) {
    const ok = await hapusLampiran(l);
    if (!ok) return Alert.alert('Gagal menghapus', 'Periksa koneksi internet, lalu coba lagi.');
    onBerubah();
  }

  // tombol ✕ (bukan geser) supaya tidak bentrok dengan geser-hapus pada baris pertemuan
  function konfirmasi(l: Lampiran) {
    Alert.alert('Hapus lampiran?', `${l.nama_file} akan dihapus permanen.`, [
      { text: 'Batal', style: 'cancel' },
      { text: 'Hapus', style: 'destructive', onPress: () => hapus(l) },
    ]);
  }

  if (items.length === 0) return null;

  return (
    <View style={s.wrap}>
      {items.map((l) => (
        <View key={l.id} style={s.baris}>
          <Pressable style={s.isi} onPress={() => buka(l)}>
            <Ionicons
              name={l.mime?.startsWith('image/') ? 'image-outline' : 'document-text-outline'}
              size={18}
              color={warna.utama}
            />
            <Text style={s.nama} numberOfLines={1}>{l.nama_file}</Text>
            <Text style={s.kecil}>{ukuranTeks(l.ukuran)}</Text>
          </Pressable>
          <Pressable hitSlop={10} onPress={() => konfirmasi(l)}>
            <Text style={s.hapus}>✕</Text>
          </Pressable>
        </View>
      ))}

      <Modal visible={!!preview} animationType="fade" onRequestClose={() => setPreview(null)}>
        <SafeAreaView style={s.modal}>
          {preview ? <Image source={{ uri: preview }} contentFit="contain" style={{ flex: 1 }} /> : null}
          <Pressable style={s.tutup} onPress={() => setPreview(null)}>
            <Text style={s.teksTutup}>Tutup</Text>
          </Pressable>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { marginTop: 6, gap: 4 },
  baris: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  isi: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  nama: { flex: 1, fontSize: 13, color: warna.utama },
  kecil: { fontSize: 11, color: warna.teksRedup },
  hapus: { fontSize: 16, color: warna.error, paddingHorizontal: 4 },
  modal: { flex: 1, backgroundColor: '#000' },
  tutup: { height: 52, alignItems: 'center', justifyContent: 'center' },
  teksTutup: { color: '#fff', fontWeight: '600', fontSize: 16 },
});
