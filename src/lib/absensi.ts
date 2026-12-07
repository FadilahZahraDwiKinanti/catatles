// Absensi per pertemuan. Catatan lama (sebelum ada absensi) tidak punya nilai hadir: dianggap hadir.
// Pertemuan "tidak hadir" tidak punya skor, jadi tidak ikut dihitung di rata-rata, tren, dan grafik.

type Kehadiran = { hadir?: boolean | null; skor: number | null };

export const hadir = (x: { hadir?: boolean | null }) => x.hadir !== false;

// hanya pertemuan yang dihadiri dan punya skor, urutan tetap
export const sesiBerskor = <T extends Kehadiran>(sesi: T[]) =>
  sesi.filter((x): x is T & { skor: number } => hadir(x) && x.skor != null);

export function rekapHadir(sesi: { hadir?: boolean | null }[]) {
  const total = sesi.length;
  const datang = sesi.filter(hadir).length;
  return {
    total,
    hadir: datang,
    tidakHadir: total - datang,
    persen: total ? Math.round((datang / total) * 100) : null,
  };
}

// mis. "12/14 (86%)", atau "-" bila belum ada pertemuan
export function teksHadir(sesi: { hadir?: boolean | null }[]) {
  const r = rekapHadir(sesi);
  return r.persen == null ? '-' : `${r.hadir}/${r.total} (${r.persen}%)`;
}

// Membaca pertemuan beserta kolom hadir. Bila migrasi absensi belum dijalankan di server
// (kolomnya belum ada), dibaca ulang tanpa kolom itu dan semua dianggap hadir.
export async function denganKolomHadir<T>(
  jalan: (kolom: string) => PromiseLike<{ data: unknown; error: { code?: string } | null }>,
  kolom: string
): Promise<{ data: T[] | null; error: { code?: string } | null }> {
  let r = await jalan(`${kolom}, hadir`);
  if (r.error?.code) r = await jalan(kolom);
  return { data: (r.data as T[] | null) ?? null, error: r.error };
}
