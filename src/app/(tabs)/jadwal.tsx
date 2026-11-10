import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { warna } from "@/constants/warna";
import { supabase } from "@/lib/supabase";

const NAMA_HARI = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

type Sesi = {
  id: string;
  hari: number;
  jam_mulai: string;
  students: { nama: string; mapel: string } | null;
};

export default function Jadwal() {
  const [data, setData] = useState<Sesi[]>([]);
  const [pesan, setPesan] = useState("");
  const hariIni = ((new Date().getDay() + 6) % 7) + 1; // 1 = Senin ... 7 = Minggu

  useFocusEffect(
    useCallback(() => {
      supabase
        .from("schedules")
        .select("id, hari, jam_mulai, students(nama, mapel)")
        .order("jam_mulai")
        .then(({ data, error }) => {
          if (error) setPesan("Gagal memuat jadwal.");
          else {
            setPesan("");
            setData((data ?? []) as unknown as Sesi[]);
          }
        });
    }, []),
  );

  const sesiHariIni = data.filter((d) => d.hari === hariIni);

  return (
    <SafeAreaView style={s.wrap}>
      <Text style={s.judul}>Jadwal</Text>
      {pesan ? <Text style={s.error}>{pesan}</Text> : null}

      <ScrollView contentContainerStyle={{ paddingBottom: 16 }}>
        <Text style={s.label}>HARI INI</Text>
        {sesiHariIni.length === 0 ? (
          <Text style={s.kosong}>Tidak ada sesi hari ini.</Text>
        ) : (
          sesiHariIni.map((d) => (
            <Pressable
              key={d.id}
              style={s.kartu}
              onPress={() =>
                router.push({
                  pathname: "/pertemuan/catat",
                  params: { sesi: d.id },
                })
              }
            >
              <Text style={s.jam}>{d.jam_mulai.slice(0, 5)}</Text>
              <View>
                <Text style={s.nama}>{d.students?.nama}</Text>
                <Text style={s.info}>{d.students?.mapel}</Text>
              </View>
            </Pressable>
          ))
        )}

        <Text style={[s.label, { marginTop: 24 }]}>MINGGU INI</Text>
        <View style={s.chips}>
          {NAMA_HARI.map((n, i) => {
            const ada = data.some((d) => d.hari === i + 1);
            return (
              <View
                key={n}
                style={[s.chip, i + 1 === hariIni && s.chipHariIni]}
              >
                <Text style={s.chipTeks}>{n}</Text>
                <Text style={s.titik}>{ada ? "•" : " "}</Text>
              </View>
            );
          })}
        </View>
      </ScrollView>

      <Pressable style={s.tombol} onPress={() => router.push("/jadwal/tambah")}>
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
  error: { color: warna.error, marginBottom: 8 },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: warna.teksRedup,
    marginBottom: 8,
  },
  kosong: { color: warna.teksRedup },
  kartu: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    padding: 12,
    marginBottom: 12,
    backgroundColor: warna.permukaan,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: warna.garis,
  },
  jam: { fontSize: 16, fontWeight: "700", color: warna.utama },
  nama: { fontSize: 16, fontWeight: "600", color: warna.teks },
  info: { fontSize: 14, color: warna.teksRedup },
  chips: { flexDirection: "row", justifyContent: "space-between" },
  chip: {
    width: 44,
    height: 64,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: warna.permukaan,
    borderWidth: 1,
    borderColor: warna.garis,
  },
  chipHariIni: { backgroundColor: warna.lembut, borderColor: warna.sekunder },
  chipTeks: { fontSize: 13, color: warna.teks },
  titik: { fontSize: 20, color: warna.sekunder, lineHeight: 20 },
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
