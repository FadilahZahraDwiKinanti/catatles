import GeserHapus from "@/components/GeserHapus";
import { warna } from "@/constants/warna";
import {
  bacaJadwal,
  hapusJadwalLokal,
  simpanJadwal,
  tambahPengecualianLokal,
  type JadwalRow,
} from "@/lib/db";
import { aturPengingat } from "@/lib/pengingat";
import { supabase } from "@/lib/supabase";
import { berlakuPada, fmt, tanggalDalamBulan } from "@/lib/tanggal";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Calendar } from "react-native-calendars";
import { SafeAreaView } from "react-native-safe-area-context";

type Sesi = {
  id: string;
  hari: number;
  jam_mulai: string;
  berulang?: boolean | null;
  tanggal_mulai?: string | null;
  tanggal_selesai?: string | null;
  pengecualian?: string[] | null;
  students: { nama: string; mapel: string } | null;
};

// warna tetap per mapel (dihitung dari nama, jadi selalu sama)
const PALET = [
  "#2563EB",
  "#16A34A",
  "#D97706",
  "#9333EA",
  "#0891B2",
  "#DB2777",
  "#65A30D",
  "#EA580C",
];
function warnaMapel(mapel: string) {
  let h = 0;
  for (const c of mapel) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALET[h % PALET.length];
}

export default function Jadwal() {
  const [data, setData] = useState<Sesi[]>([]);
  const [libur, setLibur] = useState<Record<string, string>>({});
  const [pesan, setPesan] = useState("");

  const hariIniStr = fmt(new Date());
  const [dipilih, setDipilih] = useState(hariIniStr);
  const [bulan, setBulan] = useState({
    tahun: new Date().getFullYear(),
    bulan: new Date().getMonth() + 1,
  });

  useFocusEffect(
    useCallback(() => {
      setData(bacaJadwal()); // tampil dulu dari penyimpanan HP
      supabase
        .from("schedules")
        .select(
          "id, hari, jam_mulai, student_id, berulang, tanggal_mulai, tanggal_selesai, students(nama, mapel), schedule_exceptions(tanggal)",
        )
        .order("jam_mulai")
        .then(({ data, error }) => {
          if (error) {
            setPesan("Mode offline: menampilkan jadwal tersimpan di HP.");
          } else {
            setPesan("");
            const rows = ((data ?? []) as any[]).map((r) => ({
              ...r,
              pengecualian: (r.schedule_exceptions ?? []).map((e: any) => e.tanggal),
            })) as JadwalRow[];
            simpanJadwal(rows);
            aturPengingat(rows); // perbarui pengingat di HP
            setData(rows);
          }
        });
    }, []),
  );
  useFocusEffect(
    useCallback(() => {
      const hari = tanggalDalamBulan(bulan.tahun, bulan.bulan);
      supabase
        .from("holidays")
        .select("tanggal, nama")
        .gte("tanggal", hari[0])
        .lte("tanggal", hari[hari.length - 1])
        .then(({ data }) => {
          const m: Record<string, string> = {};
          (data ?? []).forEach((h) => (m[h.tanggal] = h.nama));
          setLibur(m);
        });
    }, [bulan]),
  );

  const tanda = useMemo(() => {
    const hasil: Record<string, any> = {};
    for (const tgl of tanggalDalamBulan(bulan.tahun, bulan.bulan)) {
      let dots: { key: string; color: string }[] = [];
      if (libur[tgl]) {
        dots = [{ key: "libur", color: warna.error }];
      } else {
        const mapel = [
          ...new Set(
            data
              .filter((d) => berlakuPada(d, tgl) && d.students)
              .map((d) => d.students!.mapel),
          ),
        ];
        dots = mapel.map((m) => ({ key: m, color: warnaMapel(m) }));
      }
      if (dots.length) hasil[tgl] = { dots };
    }
    hasil[dipilih] = {
      ...(hasil[dipilih] ?? {}),
      selected: true,
      selectedColor: warna.utama,
    };
    return hasil;
  }, [data, libur, bulan, dipilih]);

  const sesiDipilih = data.filter((d) => berlakuPada(d, dipilih));
  const liburDipilih = libur[dipilih];

  // hapus satu tanggal saja dari jadwal berulang
  async function hapusTanggalIni(id: string, tgl: string) {
    const { error } = await supabase
      .from("schedule_exceptions")
      .insert({ schedule_id: id, tanggal: tgl });
    if (error && error.code !== "23505") {
      // 23505 = sudah tercatat sebelumnya, anggap berhasil
      Alert.alert(
        "Gagal menghapus",
        "Periksa koneksi internet, lalu coba lagi.",
      );
      return;
    }
    tambahPengecualianLokal(id, tgl);
    setData((prev) =>
      prev.map((d) =>
        d.id === id
          ? { ...d, pengecualian: [...(d.pengecualian ?? []), tgl] }
          : d,
      ),
    );
  }

  async function hapusJadwal(id: string) {
    // .select() supaya ketahuan kalau tidak ada baris yang terhapus
    const { data: terhapus, error } = await supabase
      .from("schedules")
      .delete()
      .eq("id", id)
      .select("id");
    if (error || !terhapus?.length) {
      Alert.alert(
        "Gagal menghapus",
        "Periksa koneksi internet, lalu coba lagi.",
      );
      return;
    }
    hapusJadwalLokal(id);
    const sisa = data.filter((d) => d.id !== id);
    setData(sisa);
    aturPengingat(sisa as unknown as JadwalRow[]);
  }

  return (
    <SafeAreaView style={s.wrap}>
      <Text style={s.judul}>Jadwal</Text>
      {pesan ? <Text style={s.info2}>{pesan}</Text> : null}

      <ScrollView contentContainerStyle={{ paddingBottom: 16 }}>
        <Calendar
          firstDay={1}
          markingType="multi-dot"
          markedDates={tanda}
          onDayPress={(d) => setDipilih(d.dateString)}
          onMonthChange={(m) => setBulan({ tahun: m.year, bulan: m.month })}
          theme={{
            calendarBackground: warna.permukaan,
            todayTextColor: warna.utama,
            arrowColor: warna.utama,
            selectedDayBackgroundColor: warna.utama,
          }}
          style={s.kalender}
        />

        <Text style={[s.label, { marginTop: 20 }]}>
          {dipilih === hariIniStr ? "HARI INI" : dipilih}
        </Text>

        {liburDipilih ? (
          <View style={s.banner}>
            <Text style={s.bannerTeks}>Libur: {liburDipilih}</Text>
          </View>
        ) : null}

        {sesiDipilih.length === 0 ? (
          <Text style={s.kosong}>Tidak ada sesi.</Text>
        ) : (
          sesiDipilih.map((d) => (
            <GeserHapus
              key={d.id}
              jarak={12}
              judul="Hapus jadwal?"
              pesan={
                d.berulang === false
                  ? `Jadwal ${d.students?.nama} pada ${dipilih} akan dihapus.`
                  : `Jadwal ${d.students?.nama} pada ${dipilih} akan dihapus. Minggu-minggu lainnya tidak terpengaruh.`
              }
              labelHapus={d.berulang === false ? "Hapus" : "Hanya tanggal ini"}
              onHapus={() =>
                d.berulang === false
                  ? hapusJadwal(d.id)
                  : hapusTanggalIni(d.id, dipilih)
              }
              aksiLain={
                d.berulang === false
                  ? undefined
                  : { teks: "Semua tanggal", onPress: () => hapusJadwal(d.id) }
              }
            >
              <Pressable
                style={s.kartu}
                onPress={() =>
                  router.push({
                    pathname: "/pertemuan/catat",
                    params: { sesi: d.id, tanggal: dipilih },
                  })
                }
              >
                <View
                  style={[
                    s.strip,
                    { backgroundColor: warnaMapel(d.students?.mapel ?? "") },
                  ]}
                />
                <Text style={s.jam}>{d.jam_mulai.slice(0, 5)}</Text>
                <View>
                  <Text style={s.nama}>{d.students?.nama}</Text>
                  <Text style={s.info}>{d.students?.mapel}</Text>
                </View>
              </Pressable>
            </GeserHapus>
          ))
        )}
      </ScrollView>

      <Pressable
        style={s.tombol}
        onPress={() =>
          router.push({
            pathname: "/jadwal/tambah",
            params: { tanggal: dipilih },
          })
        }
      >
        <Text style={s.teksTombol}>+ Tambah jadwal</Text>
      </Pressable>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: warna.latar, paddingHorizontal: 16 },
  judul: {
    fontSize: 20,
    fontWeight: "600",
    color: warna.teks,
    marginVertical: 12,
  },
  info2: { color: warna.teksRedup, fontStyle: "italic", marginBottom: 8 },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: warna.teksRedup,
    marginBottom: 8,
  },
  kosong: { color: warna.teksRedup },
  banner: {
    backgroundColor: warna.lembut,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: warna.sekunder,
  },
  bannerTeks: { color: warna.utama, fontWeight: "600" },
  kartu: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    padding: 12,
    backgroundColor: warna.permukaan,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: warna.garis,
    overflow: "hidden",
  },
  jam: { fontSize: 16, fontWeight: "700", color: warna.utama, marginLeft: 6 },
  nama: { fontSize: 16, fontWeight: "600", color: warna.teks },
  info: { fontSize: 14, color: warna.teksRedup },
  kalender: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: warna.garis,
    overflow: "hidden",
    paddingBottom: 8,
  },
  strip: { position: "absolute", left: 0, top: 0, bottom: 0, width: 5 },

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
