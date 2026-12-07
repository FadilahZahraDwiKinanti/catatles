import { randomUUID } from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';

import { supabase } from '@/lib/supabase';

export const BUCKET = 'lampiran';
export const MAKS_BYTE = 10 * 1024 * 1024; // 10 MB

export type Lampiran = {
  id: string;
  nama_file: string;
  path: string;
  mime: string | null;
  ukuran: number | null;
  session_id?: string | null; // diisi bila lampiran menempel pada satu pertemuan
};

export const ukuranTeks = (b: number | null) =>
  b == null ? '' : b >= 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`;
export type Pilihan = { uri: string; nama: string; mime: string; ukuran: number | null };

export async function pilihFoto(): Promise<Pilihan | null> {
  const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
  if (r.canceled) return null;
  const a = r.assets[0];
  return {
    uri: a.uri,
    nama: a.fileName ?? `foto-${Date.now()}.jpg`,
    mime: a.mimeType ?? 'image/jpeg',
    ukuran: a.fileSize ?? null,
  };
}

export async function pilihDokumen(): Promise<Pilihan | null> {
  const r = await DocumentPicker.getDocumentAsync({
    type: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ],
    copyToCacheDirectory: true,
  });
  if (r.canceled) return null;
  const a = r.assets[0];
  return {
    uri: a.uri,
    nama: a.name,
    mime: a.mimeType ?? 'application/octet-stream',
    ukuran: a.size ?? null,
  };
}

const pesanGalat = (e: unknown) => (e instanceof Error ? e.message : String(e));

// folder pertama = id tutor (dipakai aturan akses), folder kedua = id murid
const buatPath = (uid: string, studentId: string, f: Pilihan) => {
  const ext = (f.nama.split('.').pop() ?? 'bin').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'bin';
  return `${uid}/${studentId}/${randomUUID()}.${ext}`;
};

// baca isi file dari HP (cara utama, lalu cadangan lewat fetch); mengembalikan isi atau pesan error
async function bacaIsi(f: Pilihan): Promise<ArrayBuffer | string> {
  let isi: ArrayBuffer;
  try {
    isi = await new File(f.uri).arrayBuffer();
  } catch (e1) {
    try {
      isi = await (await fetch(f.uri)).arrayBuffer();
    } catch (e2) {
      return `[baca file] ${pesanGalat(e1)} | cadangan: ${pesanGalat(e2)}`;
    }
  }
  return isi.byteLength === 0 ? '[baca file] isi file kosong (0 byte).' : isi;
}

async function kirimIsi(path: string, isi: ArrayBuffer, f: Pilihan): Promise<string | null> {
  try {
    const { error } = await supabase.storage.from(BUCKET).upload(path, isi, { contentType: f.mime });
    return error ? `[unggah] ${error.message}` : null;
  } catch (e) {
    return `[unggah] ${pesanGalat(e)}`;
  }
}

// catat file yang sudah ada di Storage ke tabel; bila gagal, filenya dihapus agar tidak yatim
async function catatLampiran(
  studentId: string, sessionId: string | null, f: Pilihan, path: string
): Promise<string | null> {
  try {
    const { error } = await supabase.from('attachments').insert({
      student_id: studentId,
      session_id: sessionId,
      nama_file: f.nama,
      path,
      mime: f.mime,
      ukuran: f.ukuran,
    });
    if (error) {
      await supabase.storage.from(BUCKET).remove([path]);
      return `[simpan data] ${error.message}`;
    }
  } catch (e) {
    return `[simpan data] ${pesanGalat(e)}`;
  }
  return null;
}

async function uidAktif(): Promise<string | null> {
  const { data: sesi } = await supabase.auth.getSession();
  return sesi.session?.user.id ?? null;
}

// mengembalikan pesan error, atau null bila berhasil
export async function unggah(
  studentId: string,
  f: Pilihan,
  sessionId?: string
): Promise<string | null> {
  if (f.ukuran && f.ukuran > MAKS_BYTE) return 'Ukuran file maksimal 10 MB.';
  const uid = await uidAktif();
  if (!uid) return 'Sesi habis. Silakan masuk lagi.';

  const isi = await bacaIsi(f);
  if (typeof isi === 'string') return isi;
  const path = buatPath(uid, studentId, f);
  return (await kirimIsi(path, isi, f)) ?? catatLampiran(studentId, sessionId ?? null, f, path);
}

// Satu lampiran untuk pertemuan beberapa murid sekaligus (catatan kelompok).
// File dikirim dari HP sekali, lalu disalin di server untuk murid lainnya; tiap murid punya
// salinan sendiri sehingga menghapus lampiran satu murid tidak menghapus milik murid lain.
// Mengembalikan daftar pesan error (kosong bila semua berhasil).
export async function unggahKeBanyak(
  f: Pilihan,
  tujuan: { studentId: string; sessionId: string }[]
): Promise<string[]> {
  if (!tujuan.length) return [];
  if (f.ukuran && f.ukuran > MAKS_BYTE) return ['Ukuran file maksimal 10 MB.'];
  const uid = await uidAktif();
  if (!uid) return ['Sesi habis. Silakan masuk lagi.'];

  const isi = await bacaIsi(f);
  if (typeof isi === 'string') return [isi];

  const galat: string[] = [];
  let sumber: string | null = null; // file pertama yang berhasil diunggah, untuk disalin
  for (const t of tujuan) {
    const path = buatPath(uid, t.studentId, f);
    let g: string | null = null;
    if (sumber) {
      // salin di server; bila tidak diizinkan, kirim ulang dari HP
      const { error } = await supabase.storage.from(BUCKET).copy(sumber, path);
      if (error) g = await kirimIsi(path, isi, f);
    } else {
      g = await kirimIsi(path, isi, f);
    }
    g ??= await catatLampiran(t.studentId, t.sessionId, f, path);
    if (g) galat.push(g);
    else sumber ??= path;
  }
  return galat;
}

// lampiran per pertemuan: { [id pertemuan]: daftar lampiran }
export async function lampiranPerSesi(studentId: string) {
  const { data, error } = await supabase
    .from('attachments')
    .select('id, nama_file, path, mime, ukuran, session_id')
    .eq('student_id', studentId)
    .not('session_id', 'is', null)
    .order('dibuat');
  const peta: Record<string, Lampiran[]> = {};
  for (const l of (data ?? []) as Lampiran[]) (peta[l.session_id as string] ??= []).push(l);
  return { peta, error: !!error };
}

// tautan sementara (2 menit); bucket bersifat privat
export async function urlSementara(path: string): Promise<string | null> {
  const { data } = await supabase.storage.from(BUCKET).createSignedUrl(path, 120);
  return data?.signedUrl ?? null;
}

export async function hapusLampiran(l: Lampiran): Promise<boolean> {
  const { data, error } = await supabase.from('attachments').delete().eq('id', l.id).select('id');
  if (error || !data?.length) return false;
  await supabase.storage.from(BUCKET).remove([l.path]);
  return true;
}

// dipakai saat satu pertemuan dihapus (barisnya ikut hilang lewat cascade, filenya tidak)
export async function pathLampiranSesi(sessionId: string): Promise<string[]> {
  const { data } = await supabase.from('attachments').select('path').eq('session_id', sessionId);
  return (data ?? []).map((x: { path: string }) => x.path);
}

// dipakai saat murid dihapus: baris tabel ikut terhapus (cascade), tapi file di Storage tidak
export async function pathLampiranMurid(studentId: string): Promise<string[]> {
  const { data } = await supabase.from('attachments').select('path').eq('student_id', studentId);
  return (data ?? []).map((x: { path: string }) => x.path);
}
export async function hapusFileStorage(paths: string[]) {
  if (paths.length) await supabase.storage.from(BUCKET).remove(paths);
}
