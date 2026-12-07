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

export default function Login() {
  const [email, setEmail] = useState("");
  const [sandi, setSandi] = useState("");
  const [lihat, setLihat] = useState(false);
  const [pesan, setPesan] = useState("");
  const [loading, setLoading] = useState(false);

  async function masuk() {
    setPesan("");
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password: sandi,
    });
    if (error) {
      setLoading(false);
      console.log('LOGIN ERROR:', error.message);
      setPesan('Email atau kata sandi salah.');
      return;
    }
    const akun = await muatAkun(); // admin tempat les ke dasbor, tutor ke daftar murid
    setLoading(false);
    router.replace(berandaUntuk(akun));
  }

  return (
    <View style={s.wrap}>
      <Text style={s.judul}>CatatLes</Text>
      <Text style={s.sub}>Catat murid, jadwal, dan progres</Text>

      <TextInput
        style={s.input}
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <View style={s.baris}>
        <TextInput
          style={[s.input, { flex: 1, marginBottom: 0 }]}
          placeholder="Kata sandi"
          secureTextEntry={!lihat}
          value={sandi}
          onChangeText={setSandi}
        />
        <Pressable onPress={() => setLihat(!lihat)} style={s.mata}>
          <Text>{lihat ? "Sembunyi" : "Lihat"}</Text>
        </Pressable>
      </View>

      {pesan ? <Text style={s.error}>{pesan}</Text> : null}

      <Pressable style={s.tombol} onPress={masuk} disabled={loading}>
        {loading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={s.teksTombol}>Masuk</Text>
        )}
      </Pressable>

      <Text style={s.bawah}>
        Belum punya akun?{" "}
        <Link href="/daftar" style={s.link}>
          Daftar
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
  },
  sub: {
    fontSize: 14,
    color: "#6B7280",
    textAlign: "center",
    marginBottom: 32,
  },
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
  baris: { flexDirection: "row", alignItems: "center", marginBottom: 16 },
  mata: { position: "absolute", right: 16 },
  error: { color: "#B91C1C", marginBottom: 12 },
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
