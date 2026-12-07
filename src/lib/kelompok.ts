import { supabase } from '@/lib/supabase';

// Murid tanpa kelompok = privat. Murid dengan kelompok = non-privat.
export type Kelompok = { id: string; nama: string; maks: number; tutor_id: string; isi: number };

export const MAKS_KELOMPOK = 10;
export const PRIVAT = 'privat'; // nilai pilihan "privat" di dropdown

export const labelKelompok = (k: Pick<Kelompok, 'nama' | 'isi' | 'maks'>) => `${k.nama} (${k.isi}/${k.maks})`;

// Kelompok yang boleh dilihat akun ini (tutor: miliknya; admin: milik semua tutornya), beserta jumlah murid.
export async function daftarKelompok(): Promise<{ data: Kelompok[]; error: boolean }> {
  const { data, error } = await supabase
    .from('kelompok')
    .select('id, nama, maks, tutor_id, students(count)')
    .order('nama');
  const rows = (data ?? []) as unknown as (Omit<Kelompok, 'isi'> & { students: { count: number }[] })[];
  return {
    data: rows.map((k) => ({
      id: k.id, nama: k.nama, maks: k.maks, tutor_id: k.tutor_id, isi: k.students?.[0]?.count ?? 0,
    })),
    error: !!error,
  };
}

// Mengembalikan kelompok baru, atau pesan error.
export async function buatKelompok(nama: string, maks: number): Promise<{ id?: string; error?: string }> {
  const { data, error } = await supabase
    .from('kelompok').insert({ nama: nama.trim(), maks }).select('id').single();
  if (error || !data) return { error: 'Gagal membuat kelompok. Coba lagi.' };
  return { id: data.id as string };
}

// Ganti nama dan/atau maksimal murid. Mengembalikan pesan error, atau null bila berhasil.
export async function ubahKelompok(id: string, nama: string, maks: number): Promise<string | null> {
  const { data, error } = await supabase
    .from('kelompok').update({ nama: nama.trim(), maks }).eq('id', id).select('id');
  if (error) return error.message.includes('berisi') ? error.message : 'Gagal menyimpan. Coba lagi.';
  return data?.length ? null : 'Gagal menyimpan. Coba lagi.';
}

// Murid di kelompok ini kembali menjadi privat (diatur di server).
export async function hapusKelompok(id: string): Promise<boolean> {
  const { data, error } = await supabase.from('kelompok').delete().eq('id', id).select('id');
  return !error && !!data?.length;
}

// kelompokId null = jadikan privat. Mengembalikan pesan error, atau null bila berhasil.
export async function pindahKelompok(studentId: string, kelompokId: string | null): Promise<string | null> {
  const { data, error } = await supabase
    .from('students').update({ kelompok_id: kelompokId }).eq('id', studentId).select('id');
  if (error) return pesanKelompok(error.message);
  return data?.length ? null : 'Gagal menyimpan. Coba lagi.';
}

// pesan dari aturan batas murid di server diteruskan apa adanya
export const pesanKelompok = (pesanServer: string) =>
  pesanServer.includes('penuh') ? pesanServer : 'Gagal menyimpan. Coba lagi.';
