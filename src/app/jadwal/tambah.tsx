import {
  akhirBulan,
  akhirTahun,
  berlakuPada,
  fmt,
  hariDariTanggal,
  NAMA_HARI_PENUH,
} from "@/lib/tanggal";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Calendar } from "react-native-calendars";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import Dropdown from "@/components/Dropdown";
import TombolKembali from "@/components/tombolKembali";
import { warna } from "@/constants/warna";
import { bacaMurid } from "@/lib/db";
import { supabase } from "@/lib/supabase";

const keMenit = (jam: string) => {
  const [h, m] = jam.split(":").map(Number);
  return h * 60 + m;
};

export default function TambahJadwal() {
  const [murid, setMurid] = useState<{ id: string; nama: string }[]>([]);
  const [muridId, setMuridId] = useState("");
  const { tanggal: tanggalParam } = useLocalSearchParams<{
    tanggal?: string;
  }>();
  const [tanggal, setTanggal] = useState(tanggalParam ?? fmt(new Date()));
  const [kalenderBuka, setKalenderBuka] = useState(false);
  const hari = hariDariTanggal(tanggal);
  const [mode, setMode] = useState<"sekali" | "mingguan">("sekali");
  const [akhir, setAkhir] = useState<"tanpa" | "bulan" | "tahun">("tanpa");

  const [jam, setJam] = useState("");
  const [durasi, setDurasi] = useState("60");
  const [pesan, setPesan] = useState("");

  useEffect(() => {
    setMurid(bacaMurid().map((m) => ({ id: m.id, nama: m.nama })));
    supabase
      .from("students")
      .select("id, nama")
      .order("nama")
      .then(({ data, error }) => {
        if (!error && data) setMurid(data);
      });
  }, []);

  async function simpanKeDb() {
    const berulang = mode === "mingguan";
    const { error } = await supabase.from("schedules").insert({
      student_id: muridId,
      hari,
      jam_mulai: jam,
      durasi_menit: Number(durasi),
      berulang,
      tanggal_mulai: tanggal,
      tanggal_selesai: !berulang
        ? null
        : akhir === "bulan"
          ? akhirBulan(tanggal)
          : akhir === "tahun"
            ? akhirTahun(tanggal)
            : null,
    });
    if (error) setPesan("Gagal menyimpan jadwal.");
    else router.back();
  }

  async function simpan() {
    setPesan("");
    if (!muridId) return setPesan("Pilih murid dulu.");
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(jam))
      return setPesan("Jam harus berformat HH:MM, misalnya 15:30.");
    const lama = Number(durasi);
    if (!lama || lama < 15) return setPesan("Durasi minimal 15 menit.");

    const { data } = await supabase
      .from("schedules")
      .select(
        "hari, jam_mulai, durasi_menit, berulang, tanggal_mulai, tanggal_selesai, students(nama), schedule_exceptions(tanggal)",
      );

    const mulai = keMenit(jam);
    const selesai = mulai + lama;
    const bentrok = (data ?? []).find((d: any) => {
      const pengecualian = (d.schedule_exceptions ?? []).map((e: any) => e.tanggal);
      if (!berlakuPada({ ...d, pengecualian }, tanggal)) return false;
      const m = keMenit(d.jam_mulai.slice(0, 5));
      return mulai < m + d.durasi_menit && m < selesai;
    }) as any;

    if (bentrok) {
      Alert.alert(
        "Jadwal bentrok",
        `Bentrok dengan ${bentrok.students?.nama} pukul ${bentrok.jam_mulai.slice(0, 5)}. Tetap simpan?`,
        [
          { text: "Batal", style: "cancel" },
          { text: "Tetap simpan", onPress: simpanKeDb },
        ],
      );
      return;
    }
    simpanKeDb();
  }

  return (
    <SafeAreaView style={s.wrap}>
      <View style={s.bar}>
        <TombolKembali />
        <Text style={s.judul}>Tambah Jadwal</Text>
      </View>

      <ScrollView contentContainerStyle={{ gap: 16, paddingBottom: 16 }}>
        <Text style={s.label}>MURID</Text>
        <Dropdown
          nilai={muridId}
          pilihan={murid.map((m) => ({ id: m.id, label: m.nama }))}
          onPilih={setMuridId}
          placeholder="Pilih murid"
        />

        <Text style={s.label}>TANGGAL</Text>
        <Pressable style={s.terkunci} onPress={() => setKalenderBuka(true)}>
          <Text style={s.teksTerkunci}>
            {NAMA_HARI_PENUH[hari - 1]}, {tanggal}  ▾
          </Text>
        </Pressable>

        <Text style={s.label}>PENGULANGAN</Text>
        <View style={s.baris}>
          {(
            [
              ["sekali", "Hanya tanggal ini"],
              ["mingguan", "Setiap minggu"],
            ] as const
          ).map(([k, t]) => (
            <Pressable
              key={k}
              onPress={() => setMode(k)}
              style={[s.pil, mode === k && s.pilAktif]}
            >
              <Text style={[s.pilTeks, mode === k && s.pilTeksAktif]}>{t}</Text>
            </Pressable>
          ))}
        </View>

        {mode === "mingguan" && (
          <>
            <Text style={s.label}>BERLAKU SAMPAI</Text>
            <View style={s.baris}>
              {(
                [
                  ["tanpa", "Tanpa batas"],
                  ["bulan", "Akhir bulan ini"],
                  ["tahun", "Akhir tahun ini"],
                ] as const
              ).map(([k, t]) => (
                <Pressable
                  key={k}
                  onPress={() => setAkhir(k)}
                  style={[s.pil, akhir === k && s.pilAktif]}
                >
                  <Text style={[s.pilTeks, akhir === k && s.pilTeksAktif]}>
                    {t}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text style={s.info}>
              Setiap {NAMA_HARI_PENUH[hari - 1]} mulai {tanggal}, otomatis untuk
              bulan dan tahun berikutnya.
            </Text>
          </>
        )}

        <Text style={s.label}>JAM MULAI</Text>
        <TextInput
          style={s.input}
          placeholder="Contoh: 15:30 (format 24 jam)"
          value={jam}
          onChangeText={setJam}
          keyboardType="numbers-and-punctuation"
        />

        <Text style={s.label}>DURASI (MENIT)</Text>
        <TextInput
          style={s.input}
          placeholder="Contoh: 60"
          value={durasi}
          onChangeText={setDurasi}
          keyboardType="number-pad"
        />

        {pesan ? <Text style={s.error}>{pesan}</Text> : null}
      </ScrollView>

      <Pressable style={s.tombol} onPress={simpan}>
        <Text style={s.teksTombol}>Simpan</Text>
      </Pressable>

      <Modal
        visible={kalenderBuka}
        transparent
        animationType="fade"
        onRequestClose={() => setKalenderBuka(false)}
      >
        <Pressable style={s.latarModal} onPress={() => setKalenderBuka(false)}>
          <Pressable style={s.kotakModal} onPress={() => {}}>
            <Calendar
              firstDay={1}
              current={tanggal}
              markedDates={{
                [tanggal]: { selected: true, selectedColor: warna.utama },
              }}
              onDayPress={(d) => {
                setTanggal(d.dateString);
                setKalenderBuka(false);
              }}
              theme={{
                calendarBackground: warna.permukaan,
                todayTextColor: warna.utama,
                arrowColor: warna.utama,
                selectedDayBackgroundColor: warna.utama,
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: warna.latar, paddingHorizontal: 16 },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginVertical: 12,
  },
  judul: { fontSize: 20, fontWeight: "600", color: warna.teks },
  label: { fontSize: 12, fontWeight: "600", color: warna.teksRedup },
  baris: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pil: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
    backgroundColor: warna.permukaan,
    borderWidth: 1,
    borderColor: warna.garis,
  },
  pilAktif: { backgroundColor: warna.utama, borderColor: warna.utama },
  pilTeks: { color: warna.teks },
  pilTeksAktif: { color: "#fff", fontWeight: "600" },
  input: {
    height: 56,
    backgroundColor: warna.permukaan,
    borderWidth: 1,
    borderColor: warna.garis,
    borderRadius: 12,
    paddingHorizontal: 16,
    fontSize: 14,
  },
  error: { color: warna.error },
  terkunci: {
    height: 56,
    backgroundColor: warna.lembut,
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: "center",
  },
  teksTerkunci: { fontSize: 16, fontWeight: "600", color: warna.utama },
  info: { fontSize: 13, color: warna.teksRedup },
  latarModal: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    padding: 16,
  },
  kotakModal: {
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: warna.permukaan,
  },
  tombol: {
    height: 52,
    backgroundColor: warna.utama,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  teksTombol: { color: "#fff", fontWeight: "600", fontSize: 16 },
});
