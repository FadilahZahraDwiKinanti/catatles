import { Link, router } from "expo-router";
import { useState } from "react";
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
} from "react-native";

import { berandaUntuk, muatAkun } from "@/lib/lembaga";
import { supabase } from "@/lib/supabase";

type Jenis = "mandiri" | "lembaga";

export default function Daftar() {
  const [jenis, setJenis] = useState<Jenis>("mandiri");
  const [namaLembaga, setNamaLembaga] = useState("");
  const [nama, setNama] = useState("");
  const [email, setEmail] = useState("");
  const [sandi, setSandi] = useState("");
  const [pesan, setPesan] = useState("");
  const [loading, setLoading] = useState(false);

  async function daftar() {
    setPesan("");
    const lembaga = jenis === "lembaga";
    if (lembaga && namaLembaga.trim().length < 2) {
      setPesan("Nama tempat les wajib diisi.");
      return;
    }
    if (lembaga && !nama.trim()) {
      setPesan("Nama admin wajib diisi.");
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setPesan("Format email tidak valid.");
      return;
    }
    if (sandi.length < 8) {
      setPesan("Kata sandi minimal 8 karakter.");
      return;
    }
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password: sandi,
      // lembaga_baru: tempat lesnya dibuat otomatis saat akun ini pertama kali masuk
      options: lembaga
        ? { data: { nama: nama.trim(), lembaga_baru: namaLembaga.trim() } }
        : undefined,
    });
    if (error) {
      setLoading(false);
      setPesan(error.message);
      return;
    }
    if (data.session) {
      const akun = await muatAkun();
      setLoading(false);
      if (lembaga && akun.peran !== "admin") {
        setPesan("Akun dibuat, tapi tempat les gagal didaftarkan. Coba masuk lagi.");
        return;
      }
      router.replace(berandaUntuk(akun));
    } else {
      setLoading(false);
      setPesan("Akun dibuat. Cek email untuk konfirmasi, lalu masuk.");
    }
  }

  return (
    <View style={s.wrap}>
      <Text style={s.judul}>Daftar Akun</Text>

      <View style={s.pilih}>
        {(["mandiri", "lembaga"] as const).map((j) => (
          <Pressable
            key={j}
            style={[s.opsi, jenis === j && s.opsiAktif]}
            onPress={() => setJenis(j)}
          >
            <Text style={[s.teksOpsi, jenis === j && s.teksOpsiAktif]}>
              {j === "mandiri" ? "Tutor mandiri" : "Tempat les"}
            </Text>
          </Pressable>
        ))}
      </View>
      <Text style={s.ket}>
        {jenis === "mandiri"
          ? "Untuk tutor yang mengajar sendiri. Tutor dari tempat les tidak perlu daftar: akunnya dibuatkan admin."
          : "Untuk pengelola tempat les. Setelah daftar, kamu bisa membuatkan akun tutor dan memantau perkembangan semua murid."}
      </Text>

      {jenis === "lembaga" ? (
        <>
          <TextInput
            style={s.input}
            placeholder="Nama tempat les"
            value={namaLembaga}
            onChangeText={setNamaLembaga}
          />
          <TextInput
            style={s.input}
            placeholder="Nama admin"
            value={nama}
            onChangeText={setNama}
          />
        </>
      ) : null}
      <TextInput
        style={s.input}
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={s.input}
        placeholder="Kata sandi (min. 8 karakter)"
        secureTextEntry
        value={sandi}
        onChangeText={setSandi}
      />
      {pesan ? <Text style={s.pesan}>{pesan}</Text> : null}
      <Pressable style={s.tombol} onPress={daftar} disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={s.teksTombol}>
            {jenis === "lembaga" ? "Daftarkan tempat les" : "Daftar"}
          </Text>
        )}
      </Pressable>
      <Text style={s.bawah}>
        Sudah punya akun?{" "}
        <Link href="/login" style={s.link}>
          Masuk
        </Link>
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: "#F5F6F4",
    padding: 16,
    justifyContent: "center",
  },
  judul: {
    fontSize: 28,
    fontWeight: "700",
    color: "#111827",
    textAlign: "center",
    marginBottom: 24,
  },
  pilih: {
    flexDirection: "row",
    backgroundColor: "#DCE8E5",
    borderRadius: 24,
    padding: 4,
    marginBottom: 12,
  },
  opsi: {
    flex: 1,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  opsiAktif: { backgroundColor: "#364F52" },
  teksOpsi: { color: "#364F52", fontWeight: "600" },
  teksOpsiAktif: { color: "#fff" },
  ket: { color: "#6B7280", fontSize: 13, marginBottom: 16, textAlign: "center" },
  input: {
    height: 56,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#C9DAD6",
    borderRadius: 12,
    paddingHorizontal: 16,
    marginBottom: 16,
    fontSize: 14,
  },
  pesan: { color: "#B91C1C", marginBottom: 12 },
  tombol: {
    height: 52,
    backgroundColor: "#364F52",
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  teksTombol: { color: "#fff", fontWeight: "600", fontSize: 16 },
  bawah: { textAlign: "center", marginTop: 24, color: "#6B7280" },
  link: { color: "#364F52", fontWeight: "600" },
});
