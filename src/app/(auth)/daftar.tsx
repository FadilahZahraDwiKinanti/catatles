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

import { supabase } from "@/lib/supabase";

export default function Daftar() {
  const [email, setEmail] = useState("");
  const [sandi, setSandi] = useState("");
  const [pesan, setPesan] = useState("");
  const [loading, setLoading] = useState(false);

  async function daftar() {
    setPesan("");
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
    });
    setLoading(false);
    if (error) {
      setPesan(error.message);
      return;
    }
    if (data.session) {
      router.replace("/murid");
    } else {
      setPesan("Akun dibuat. Cek email untuk konfirmasi, lalu masuk.");
    }
  }

  return (
    <View style={s.wrap}>
      <Text style={s.judul}>Daftar Akun</Text>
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
          <Text style={s.teksTombol}>Daftar</Text>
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
