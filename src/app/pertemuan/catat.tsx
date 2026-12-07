import { Ionicons } from '@expo/vector-icons';
import { randomUUID } from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import Dropdown from '@/components/Dropdown';
import TombolKembali from '@/components/tombolKembali';
import { warna } from '@/constants/warna';
import { denganKolomHadir } from '@/lib/absensi';
import {
  bacaAntrean, bacaMurid, bacaSesiById, muridDariJadwal, simpanKeAntrean, ubahSesiLokal, type SesiRow,
} from '@/lib/db';
import { sinkronkan } from '@/lib/sinkron';
import { pilihDokumen, pilihFoto, ukuranTeks, unggah, unggahKeBanyak, type Pilihan } from '@/lib/lampiran';
import { supabase } from '@/lib/supabase';

const PESAN_BELUM_MIGRASI =
  'Gagal menyimpan absensi. Pastikan migrasi absensi (supabase/migrasi_absensi.sql) sudah dijalankan.';

type MuridPilihan = { id: string; nama: string; kelompok_id?: string | null; kelompok_nama?: string | null };
// isian per anggota saat mencatat satu kelompok sekaligus
type IsianAnggota = { hadir: boolean; skor: string; catatan: string };
const ISIAN_AWAL: IsianAnggota = { hadir: true, skor: '', catatan: '' };

const skorSah = (skor: string) => {
  const n = Number(skor);
  return skor.trim() !== '' && Number.isInteger(n) && n >= 0 && n <= 100;
};

function hariIni() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export default function CatatPertemuan() {
  const { sesi, murid: muridParam, tanggal: tanggalParam, edit } = useLocalSearchParams<{
    sesi?: string;
    murid?: string;
    tanggal?: string;
    edit?: string; // id pertemuan yang sedang diedit
  }>();
  const terkunci = !!(sesi || muridParam || edit); // murid sudah dibawa dari halaman sebelumnya
  const [daftar, setDaftar] = useState<MuridPilihan[]>([]);
  const [muridId, setMuridId] = useState('');
  const [tanggal, setTanggal] = useState(tanggalParam ?? hariIni());
  const [materi, setMateri] = useState('');
  const [skor, setSkor] = useState('');
  const [catatan, setCatatan] = useState('');
  const [hadir, setHadir] = useState(true);
  const [hadirAwal, setHadirAwal] = useState(true); // nilai sebelum diedit
  const [pesan, setPesan] = useState('');
  const [loading, setLoading] = useState(false);
  const [lampiran, setLampiran] = useState<Pilihan[]>([]);
  const [satuKelompok, setSatuKelompok] = useState(true);
  const [isian, setIsian] = useState<Record<string, IsianAnggota>>({});

  const MAKS_LAMPIRAN = 5;
  async function tambahLampiran(ambil: () => Promise<Pilihan | null>) {
    if (lampiran.length >= MAKS_LAMPIRAN) {
      return Alert.alert('Terlalu banyak', `Maksimal ${MAKS_LAMPIRAN} lampiran per pertemuan.`);
    }
    const f = await ambil();
    if (f) setLampiran((prev) => [...prev, f]);
  }

  const dipilih = daftar.find((m) => m.id === muridId);
  const namaMurid = dipilih?.nama;

  // Murid non-privat: materi dan lampiran bisa diisi sekali untuk semua anggota kelompoknya.
  const anggota = dipilih?.kelompok_id ? daftar.filter((m) => m.kelompok_id === dipilih.kelompok_id) : [];
  const bisaKelompok = !edit && anggota.length > 1;
  const modeKelompok = bisaKelompok && satuKelompok;
  const isianDari = (id: string) => isian[id] ?? ISIAN_AWAL;
  const ubahIsian = (id: string, p: Partial<IsianAnggota>) =>
    setIsian((lama) => ({ ...lama, [id]: { ...(lama[id] ?? ISIAN_AWAL), ...p } }));

  useEffect(() => {
    const lokal = bacaMurid();
    setDaftar(lokal);
    const namaKelompok = (id: string | null | undefined) => lokal.find((m) => m.kelompok_id === id)?.kelompok_nama;
    (async () => {
      // kolom kelompok baru ada setelah migrasi kelompok; bila belum, cukup id dan nama
      type Baris = MuridPilihan & { kelompok?: { nama: string } | { nama: string }[] | null };
      let r: { data: unknown; error: unknown } =
        await supabase.from('students').select('id, nama, kelompok_id, kelompok(nama)').order('nama');
      if (r.error) r = await supabase.from('students').select('id, nama').order('nama');
      if (r.error || !r.data) return;
      setDaftar((r.data as Baris[]).map(({ kelompok, ...m }) => ({
        ...m,
        kelompok_nama: (Array.isArray(kelompok) ? kelompok[0]?.nama : kelompok?.nama) ?? namaKelompok(m.kelompok_id),
      })));
    })();

    if (muridParam) setMuridId(muridParam);
    if (sesi) {
      const lokal = muridDariJadwal(sesi);
      if (lokal) setMuridId(lokal);
      supabase.from('schedules').select('student_id').eq('id', sesi).single()
        .then(({ data }) => { if (data) setMuridId(data.student_id); });
    }
  }, [sesi, muridParam]);

  // mode edit: isi form dari data pertemuan (dari HP dulu, server hanya bila tidak ada di HP)
  useEffect(() => {
    if (!edit) return;
    const isi = (d: Omit<SesiRow, 'id'> & { student_id?: string }) => {
      if (d.student_id) setMuridId(d.student_id);
      setTanggal(d.tanggal);
      setMateri(d.materi ?? '');
      setSkor(d.skor == null ? '' : String(d.skor));
      setCatatan(d.catatan ?? '');
      setHadir(d.hadir !== false);
      setHadirAwal(d.hadir !== false);
    };
    const lokal = bacaSesiById(edit);
    if (lokal) return isi(lokal);
    denganKolomHadir<Omit<SesiRow, 'id'> & { student_id: string }>(
      (kolom) => supabase.from('sessions').select(kolom).eq('id', edit),
      'student_id, tanggal, materi, skor, catatan'
    ).then(({ data }) => { if (data?.[0]) isi(data[0]); });
  }, [edit]);

  async function simpanPerubahan(nilai: number | null) {
    const id = edit as string;
    const perubahan = {
      tanggal, materi: materi.trim() || null, skor: nilai, catatan: catatan.trim() || null,
    };
    const kembali = () => router.replace({ pathname: '/murid/[id]', params: { id: muridId } });
    setLoading(true);

    // belum pernah terkirim (masih di antrean HP): cukup diubah di HP
    if (bacaAntrean().some((a) => a.id === id)) {
      simpanKeAntrean({ id, student_id: muridId, ...perubahan, hadir });
      setLoading(false);
      sinkronkan();
      return kembali();
    }

    // kolom hadir hanya dikirim bila dipakai (aman sebelum migrasi absensi dijalankan)
    const kirim = !hadir || !hadirAwal ? { ...perubahan, hadir } : perubahan;
    const { data, error } = await supabase.from('sessions').update(kirim).eq('id', id).select('id');
    if (error || !data?.length) {
      setLoading(false);
      return setPesan(
        error && !error.code
          ? 'Mengedit catatan butuh koneksi internet.'
          : error && !hadir
            ? PESAN_BELUM_MIGRASI
            : 'Gagal menyimpan perubahan.'
      );
    }
    ubahSesiLokal(id, { ...perubahan, hadir });

    const galat: string[] = [];
    for (const f of lampiran) {
      const g = await unggah(muridId, f, id);
      if (g) galat.push(g);
    }
    setLoading(false);
    if (galat.length) {
      Alert.alert('Perubahan tersimpan', `${galat.length} lampiran gagal diunggah.\n\n${galat[0]}`);
    }
    kembali();
  }

  // Satu catatan per anggota kelompok: materi dan lampiran sama, kehadiran, skor, dan catatan masing-masing.
  async function simpanKelompok() {
    const isi = anggota.map((m) => ({ m, ...isianDari(m.id) }));
    if (isi.some((x) => x.hadir) && !materi.trim()) return setPesan('Materi wajib diisi.');
    const skorSalah = isi.find((x) => x.hadir && !skorSah(x.skor));
    if (skorSalah) return setPesan(`Skor ${skorSalah.m.nama} harus angka bulat 0 sampai 100.`);

    setLoading(true);
    const baris = isi.map((x) => ({
      id: randomUUID(),
      student_id: x.m.id,
      tanggal,
      materi: materi.trim() || null,
      skor: x.hadir ? Number(x.skor) : null,
      catatan: x.catatan.trim() || null,
      hadir: x.hadir,
    }));
    // kolom hadir hanya dikirim bila ada yang tidak hadir (aman sebelum migrasi absensi dijalankan)
    const adaAbsen = baris.some((b) => !b.hadir);
    const { error } = await supabase
      .from('sessions')
      .insert(baris.map(({ hadir: h, ...b }) => (adaAbsen ? { ...b, hadir: h } : b)));

    let info = '';
    if (error) {
      setLoading(false);
      if (error.code) return setPesan(adaAbsen ? PESAN_BELUM_MIGRASI : 'Gagal menyimpan catatan. Periksa isian.');
      for (const b of baris) simpanKeAntrean(b); // tidak ada koneksi: simpan di HP, dikirim nanti
      info = `Catatan ${baris.length} murid disimpan di HP dan akan dikirim saat online.`;
      if (lampiran.length) info += ' Lampiran belum ikut karena butuh internet.';
    } else {
      const tujuan = baris.map((b) => ({ studentId: b.student_id, sessionId: b.id }));
      const galat: string[] = [];
      for (const f of lampiran) galat.push(...(await unggahKeBanyak(f, tujuan)));
      setLoading(false);
      if (galat.length) info = `${galat.length} lampiran gagal diunggah.\n\n${galat[0]}`;
    }
    if (info) Alert.alert('Catatan tersimpan', info);
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/murid/[id]', params: { id: muridId } });
  }

  async function simpan() {
    setPesan('');
    if (!muridId) return setPesan('Pilih murid dulu.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) return setPesan('Tanggal harus berformat TTTT-BB-HH, contoh 2026-11-10.');
    if (modeKelompok) return simpanKelompok();
    // murid tidak hadir: tanpa skor, materi boleh kosong
    let nilai: number | null = null;
    if (hadir) {
      if (!materi.trim()) return setPesan('Materi wajib diisi.');
      nilai = Number(skor);
      if (skor.trim() === '' || !Number.isInteger(nilai) || nilai < 0 || nilai > 100) {
        return setPesan('Skor harus angka bulat 0 sampai 100.');
      }
    }
    if (edit) return simpanPerubahan(nilai);

    setLoading(true);
    const baris = {
      id: randomUUID(),
      student_id: muridId,
      tanggal,
      materi: materi.trim() || null,
      skor: nilai,
      catatan: catatan.trim() || null,
    };
    // kolom hadir hanya dikirim bila tidak hadir (aman sebelum migrasi absensi dijalankan)
    const { error } = await supabase.from('sessions').insert({ ...baris, ...(hadir ? {} : { hadir: false }) });

    let info = '';
    if (error) {
      setLoading(false);
      if (error.code) return setPesan(hadir ? 'Gagal menyimpan catatan. Periksa isian.' : PESAN_BELUM_MIGRASI);
      simpanKeAntrean({ ...baris, hadir }); // tidak ada koneksi: simpan di HP, dikirim nanti
      if (lampiran.length) {
        info = 'Catatan disimpan di HP dan akan dikirim saat online. Lampiran belum ikut karena butuh internet.';
      }
    } else {
      // catatan sudah tersimpan di server, baru lampirannya diunggah
      const galat: string[] = [];
      for (const f of lampiran) {
        const g = await unggah(muridId, f, baris.id);
        if (g) galat.push(g);
      }
      setLoading(false);
      if (galat.length) {
        info = `${galat.length} lampiran gagal diunggah.\n\n${galat[0]}`;
      }
    }
    if (info) Alert.alert('Catatan tersimpan', info);
    router.replace({ pathname: '/murid/[id]', params: { id: muridId } });
  }

  return (
    <SafeAreaView style={s.wrap}>
      <View style={s.bar}>
        <TombolKembali />
        <Text style={s.judul}>{edit ? 'Edit Pertemuan' : 'Catat Pertemuan'}</Text>
      </View>

      <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 16 }}>
        <Text style={s.label}>MURID</Text>
        {terkunci ? (
          <View style={s.terkunci}>
            <Text style={s.teksTerkunci}>{namaMurid ?? 'Memuat...'}</Text>
          </View>
        ) : (
          <Dropdown
            nilai={muridId}
            pilihan={daftar.map((m) => ({ id: m.id, label: m.nama }))}
            onPilih={setMuridId}
            placeholder="Pilih murid"
          />
        )}
        {bisaKelompok ? (
          <Pressable
            style={s.opsiKelompok}
            onPress={() => setSatuKelompok((v) => !v)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: satuKelompok }}
          >
            <Ionicons name={satuKelompok ? 'checkbox' : 'square-outline'} size={22} color={warna.utama} />
            <View style={{ flex: 1 }}>
              <Text style={s.teksOpsi}>Catat untuk satu kelompok</Text>
              <Text style={s.petunjuk}>
                {dipilih?.kelompok_nama ? `${dipilih.kelompok_nama} · ` : ''}{anggota.length} murid. Materi dan
                lampiran cukup diisi sekali untuk semua anggota.
              </Text>
            </View>
          </Pressable>
        ) : null}

        <Text style={s.label}>TANGGAL</Text>
        <TextInput style={s.input} value={tanggal} onChangeText={setTanggal}
          placeholder="TTTT-BB-HH" keyboardType="numbers-and-punctuation" />

        {modeKelompok ? null : (
          <>
            <Text style={s.label}>KEHADIRAN</Text>
            <View style={s.barisHadir}>
              {([true, false] as const).map((v) => {
                const aktif = hadir === v;
                return (
                  <Pressable
                    key={String(v)}
                    style={[s.pilihHadir, aktif && (v ? s.hadirAktif : s.absenAktif)]}
                    onPress={() => setHadir(v)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: aktif }}
                  >
                    <Ionicons
                      name={v ? 'checkmark-circle' : 'close-circle'} size={20}
                      color={aktif ? '#fff' : v ? warna.utama : warna.error}
                    />
                    <Text style={[s.teksHadir, { color: aktif ? '#fff' : v ? warna.utama : warna.error }]}>
                      {v ? 'Hadir' : 'Tidak hadir'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {!hadir ? (
              <Text style={s.petunjuk}>
                Pertemuan ini dicatat tanpa skor dan tidak ikut dihitung di rata-rata maupun grafik.
              </Text>
            ) : null}
          </>
        )}

        <Text style={s.label}>
          {modeKelompok ? 'MATERI HARI INI (SAMA UNTUK SEMUA)' : hadir ? 'MATERI HARI INI' : 'MATERI YANG DIJADWALKAN (OPSIONAL)'}
        </Text>
        <TextInput style={s.input} value={materi} onChangeText={setMateri}
          placeholder="Contoh: Simple past tense" />

        <Text style={s.label}>LAMPIRAN MATERI (OPSIONAL)</Text>
        <View style={s.kotakLampiran}>
          {lampiran.map((f, i) => (
            <View key={i} style={s.itemLampiran}>
              <Text style={s.namaLampiran} numberOfLines={1}>{f.nama}</Text>
              <Text style={s.ukuranLampiran}>{ukuranTeks(f.ukuran)}</Text>
              <Pressable hitSlop={10} onPress={() => setLampiran((p) => p.filter((_, j) => j !== i))}>
                <Text style={s.hapusLampiran}>✕</Text>
              </Pressable>
            </View>
          ))}
          <View style={s.barisTombol}>
            <Pressable style={s.tombolKecil} onPress={() => tambahLampiran(pilihFoto)}>
              <Text style={s.teksKecil}>+ Foto</Text>
            </Pressable>
            <Pressable style={s.tombolKecil} onPress={() => tambahLampiran(pilihDokumen)}>
              <Text style={s.teksKecil}>+ Dokumen</Text>
            </Pressable>
          </View>
          <Text style={s.petunjuk}>
            Foto, PDF, atau Word. Maksimal 10 MB per file. Diunggah saat catatan disimpan (butuh internet).
            {modeKelompok ? ' Lampiran ikut tersimpan di catatan setiap anggota.' : ''}
          </Text>
        </View>

        {modeKelompok ? (
          <>
            <Text style={s.label}>KEHADIRAN, SKOR, DAN CATATAN TIAP MURID</Text>
            {anggota.map((m) => {
              const x = isianDari(m.id);
              return (
                <View key={m.id} style={s.kartuAnggota}>
                  <View style={s.barisAnggota}>
                    <Text style={s.namaAnggota} numberOfLines={1}>{m.nama}</Text>
                    <Pressable
                      style={[s.chipHadir, { backgroundColor: x.hadir ? warna.utama : warna.error }]}
                      onPress={() => ubahIsian(m.id, { hadir: !x.hadir })}
                      accessibilityRole="switch"
                      accessibilityLabel={`Kehadiran ${m.nama}`}
                      accessibilityState={{ checked: x.hadir }}
                    >
                      <Ionicons name={x.hadir ? 'checkmark-circle' : 'close-circle'} size={16} color="#fff" />
                      <Text style={s.teksChip}>{x.hadir ? 'Hadir' : 'Tidak hadir'}</Text>
                    </Pressable>
                  </View>
                  <View style={s.barisAnggota}>
                    {x.hadir ? (
                      <TextInput
                        style={[s.inputKecil, { width: 76 }]} value={x.skor}
                        onChangeText={(v) => ubahIsian(m.id, { skor: v })}
                        placeholder="Skor" keyboardType="number-pad" maxLength={3}
                        accessibilityLabel={`Skor ${m.nama}`}
                      />
                    ) : null}
                    <TextInput
                      style={[s.inputKecil, { flex: 1 }]} value={x.catatan}
                      onChangeText={(v) => ubahIsian(m.id, { catatan: v })}
                      placeholder={x.hadir ? 'Catatan perkembangan (opsional)' : 'Alasan tidak hadir (opsional)'}
                      accessibilityLabel={`Catatan ${m.nama}`}
                    />
                  </View>
                </View>
              );
            })}
            <Text style={s.petunjuk}>Ketuk Hadir untuk mengubah menjadi Tidak hadir. Murid yang tidak hadir dicatat tanpa skor.</Text>
          </>
        ) : (
          <>
            {hadir ? (
              <>
                <Text style={s.label}>SKOR LATIHAN (0-100)</Text>
                <TextInput style={s.input} value={skor} onChangeText={setSkor}
                  placeholder="Contoh: 85" keyboardType="number-pad" />
              </>
            ) : null}

            <Text style={s.label}>{hadir ? 'CATATAN PERKEMBANGAN' : 'ALASAN TIDAK HADIR'}</Text>
            <TextInput style={[s.input, { height: 96, textAlignVertical: 'top', paddingTop: 12 }]}
              value={catatan} onChangeText={setCatatan} multiline
              placeholder={hadir ? 'Opsional' : 'Opsional. Contoh: sakit, izin acara keluarga'} />
          </>
        )}

        {pesan ? <Text style={s.error}>{pesan}</Text> : null}
      </ScrollView>

      <Pressable style={s.tombol} onPress={simpan} disabled={loading}>
        {loading ? <ActivityIndicator color="#fff" /> : <Text style={s.teksTombol}>
          {edit ? 'Simpan Perubahan' : modeKelompok ? `Simpan Catatan ${anggota.length} Murid` : 'Simpan Catatan'}
        </Text>}
      </Pressable>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: warna.latar, paddingHorizontal: 16 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 12 },
  judul: { fontSize: 20, fontWeight: '600', color: warna.teks },
  label: { fontSize: 12, fontWeight: '600', color: warna.teksRedup },
  terkunci: {
    height: 56, backgroundColor: warna.lembut, borderRadius: 12,
    paddingHorizontal: 16, justifyContent: 'center',
  },
  teksTerkunci: { fontSize: 16, fontWeight: '600', color: warna.utama },
  input: {
    height: 56, backgroundColor: warna.permukaan, borderWidth: 1,
    borderColor: warna.garis, borderRadius: 12, paddingHorizontal: 16, fontSize: 14,
  },
  error: { color: warna.error },
  kotakLampiran: {
    backgroundColor: warna.permukaan, borderWidth: 1, borderColor: warna.garis,
    borderRadius: 12, padding: 12, gap: 8,
  },
  itemLampiran: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  namaLampiran: { flex: 1, fontSize: 14, color: warna.teks },
  ukuranLampiran: { fontSize: 12, color: warna.teksRedup },
  hapusLampiran: { fontSize: 16, color: warna.error, paddingHorizontal: 4 },
  barisTombol: { flexDirection: 'row', gap: 8 },
  tombolKecil: {
    paddingHorizontal: 16, height: 40, borderRadius: 20, borderWidth: 1.5,
    borderColor: warna.utama, alignItems: 'center', justifyContent: 'center',
  },
  teksKecil: { color: warna.utama, fontWeight: '600' },
  petunjuk: { fontSize: 12, color: warna.teksRedup },
  barisHadir: { flexDirection: 'row', gap: 8 },
  pilihHadir: {
    flex: 1, height: 48, borderRadius: 12, borderWidth: 1.5, borderColor: warna.garis,
    backgroundColor: warna.permukaan, flexDirection: 'row', gap: 8,
    alignItems: 'center', justifyContent: 'center',
  },
  hadirAktif: { backgroundColor: warna.utama, borderColor: warna.utama },
  absenAktif: { backgroundColor: warna.error, borderColor: warna.error },
  teksHadir: { fontWeight: '600', fontSize: 15 },
  tombol: {
    height: 52, backgroundColor: warna.utama, borderRadius: 26,
    alignItems: 'center', justifyContent: 'center', marginBottom: 8,
  },
  teksTombol: { color: '#fff', fontWeight: '600', fontSize: 16 },
  opsiKelompok: {
    flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12,
    backgroundColor: warna.lembut, borderRadius: 12,
  },
  teksOpsi: { fontSize: 14, fontWeight: '600', color: warna.utama },
  kartuAnggota: {
    backgroundColor: warna.permukaan, borderWidth: 1, borderColor: warna.garis,
    borderRadius: 12, padding: 12, gap: 10,
  },
  barisAnggota: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  namaAnggota: { flex: 1, fontSize: 15, fontWeight: '600', color: warna.teks },
  chipHadir: {
    flexDirection: 'row', alignItems: 'center', gap: 4, height: 32,
    paddingHorizontal: 12, borderRadius: 16,
  },
  teksChip: { color: '#fff', fontWeight: '600', fontSize: 13 },
  inputKecil: {
    height: 44, backgroundColor: warna.latar, borderWidth: 1, borderColor: warna.garis,
    borderRadius: 10, paddingHorizontal: 12, fontSize: 14,
  },
});