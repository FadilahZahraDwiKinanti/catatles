import { createClient } from '@supabase/supabase-js';

import { bacaKv, simpanKv } from '@/lib/db';
import { supabase } from '@/lib/supabase';

// admin  = pengelola tempat les (melihat dasbor, membuat akun tutor)
// tutor  = tutor yang akunnya dibuatkan tempat les
// mandiri = tutor yang mendaftar sendiri, tanpa tempat les
export type Peran = 'admin' | 'tutor' | 'mandiri';
export type Akun = { peran: Peran; lembagaId: string | null; namaLembaga: string | null };

export type Anggota = { user_id: string; nama: string; email: string; peran: 'admin' | 'tutor' };

const KUNCI = 'akun';
const MANDIRI: Akun = { peran: 'mandiri', lembagaId: null, namaLembaga: null };

export function akunTersimpan(): Akun | null {
  const s = bacaKv(KUNCI);
  if (!s) return null;
  try {
    return JSON.parse(s) as Akun;
  } catch {
    return null;
  }
}

async function bacaKeanggotaan(uid: string) {
  return supabase
    .from('anggota_lembaga')
    .select('peran, lembaga_id, lembaga(nama)')
    .eq('user_id', uid)
    .maybeSingle();
}

// Menentukan peran akun yang sedang masuk. Saat offline memakai nilai terakhir yang tersimpan di HP.
export async function muatAkun(): Promise<Akun> {
  const { data: sesi } = await supabase.auth.getSession();
  const user = sesi.session?.user;
  if (!user) return akunTersimpan() ?? MANDIRI;

  let { data, error } = await bacaKeanggotaan(user.id);
  if (error) return akunTersimpan() ?? MANDIRI;

  // Mendaftar sebagai tempat les tapi harus konfirmasi email dulu: lembaganya dibuat saat pertama masuk.
  const tertunda = (user.user_metadata?.lembaga_baru as string | undefined)?.trim();
  if (!data && tertunda) {
    const r = await supabase.rpc('buat_lembaga', { p_nama: tertunda });
    if (!r.error) ({ data, error } = await bacaKeanggotaan(user.id));
  }

  const lembaga = data?.lembaga as { nama: string } | { nama: string }[] | null | undefined;
  const akun: Akun = data
    ? {
        peran: data.peran as Peran,
        lembagaId: data.lembaga_id as string,
        namaLembaga: (Array.isArray(lembaga) ? lembaga[0]?.nama : lembaga?.nama) ?? null,
      }
    : MANDIRI;
  simpanKv(KUNCI, JSON.stringify(akun));
  return akun;
}

export const berandaUntuk = (a: Akun) => (a.peran === 'admin' ? '/dasbor' : '/murid');

// Mengembalikan pesan error, atau null bila berhasil.
export async function buatLembaga(nama: string): Promise<string | null> {
  const { error } = await supabase.rpc('buat_lembaga', { p_nama: nama.trim() });
  return error ? error.message : null;
}

export async function daftarAnggota(): Promise<{ data: Anggota[]; error: boolean }> {
  const { data, error } = await supabase
    .from('anggota_lembaga')
    .select('user_id, nama, email, peran')
    .order('nama');
  return { data: (data ?? []) as Anggota[], error: !!error };
}

// Admin membuatkan akun tutor. Akun dibuat lewat klien terpisah yang tidak menyimpan sesi,
// supaya admin tidak ikut "keluar" dan berganti menjadi akun tutor yang baru dibuat.
export async function buatAkunTutor(p: {
  nama: string; email: string; sandi: string; lembagaId: string;
}): Promise<{ error: string | null; perluKonfirmasi: boolean }> {
  const sementara = createClient(
    process.env.EXPO_PUBLIC_SUPABASE_URL!,
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
  );

  const { data, error } = await sementara.auth.signUp({
    email: p.email.trim(),
    password: p.sandi,
    options: { data: { nama: p.nama.trim(), lembaga_id: p.lembagaId } },
  });
  if (error) return { error: error.message, perluKonfirmasi: false };
  // email yang sudah terdaftar dibalas Supabase dengan user tanpa identitas
  if (!data.user || data.user.identities?.length === 0) {
    return { error: 'Email ini sudah terdaftar. Pakai email lain.', perluKonfirmasi: false };
  }

  const r = await supabase.rpc('daftarkan_tutor', { p_user_id: data.user.id, p_nama: p.nama.trim() });
  if (r.error) return { error: r.error.message, perluKonfirmasi: false };
  return { error: null, perluKonfirmasi: !data.session };
}

export async function keluarkanTutor(userId: string): Promise<boolean> {
  const { error } = await supabase.rpc('keluarkan_tutor', { p_user_id: userId });
  return !error;
}
