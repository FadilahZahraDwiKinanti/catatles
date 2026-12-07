import { bacaAntrean, hapusAntrean } from '@/lib/db';
import { supabase } from '@/lib/supabase';

let berjalan = false;

// kirim semua catatan di antrean ke Supabase
export async function sinkronkan(): Promise<number> {
  if (berjalan) return 0;
  berjalan = true;
  let terkirim = 0;
  try {
    const { data } = await supabase.auth.getSession();
    if (!data.session) return 0; // belum login, antrean ditahan

    for (const a of bacaAntrean()) {
      const { error } = await supabase.from('sessions').insert({
        id: a.id,
        student_id: a.student_id,
        tanggal: a.tanggal,
        materi: a.materi,
        skor: a.skor,
        catatan: a.catatan,
        // kolom hadir hanya dikirim bila tidak hadir (aman sebelum migrasi absensi dijalankan)
        ...(a.hadir ? {} : { hadir: false }),
      });
      if (!error || error.code === '23505') {
        // berhasil, atau ID sudah ada di server (pernah terkirim)
        hapusAntrean(a.id);
        terkirim++;
      } else if (!error.code) {
        break; // koneksi putus, coba lagi nanti
      }
      // error lain (data ditolak server) dibiarkan di antrean
    }
  } finally {
    berjalan = false;
  }
  return terkirim;
}