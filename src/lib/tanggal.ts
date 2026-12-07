export const p = (n: number) => String(n).padStart(2, '0');
export const fmt = (d: Date) => `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;

export const NAMA_HARI_PENUH = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

// 1 = Senin ... 7 = Minggu, dari 'YYYY-MM-DD'
export function hariDariTanggal(tgl: string) {
  const [y, m, d] = tgl.split('-').map(Number);
  return ((new Date(y, m - 1, d).getDay() + 6) % 7) + 1;
}

// bulan: 1-12
export function tanggalDalamBulan(tahun: number, bulan: number) {
  const jumlah = new Date(tahun, bulan, 0).getDate();
  return Array.from({ length: jumlah }, (_, i) => `${tahun}-${p(bulan)}-${p(i + 1)}`);
}

export function akhirBulan(tgl: string) {
  const [y, m] = tgl.split('-').map(Number);
  return `${y}-${p(m)}-${p(new Date(y, m, 0).getDate())}`;
}
export function akhirTahun(tgl: string) {
  return `${tgl.split('-')[0]}-12-31`;
}

export type Berlaku = {
  hari: number;
  berulang?: boolean | null;
  tanggal_mulai?: string | null;
  tanggal_selesai?: string | null;
  pengecualian?: string[] | null; // tanggal yang dihapus dari jadwal berulang
};

// apakah jadwal ini jatuh pada tanggal tgl?
export function berlakuPada(j: Berlaku, tgl: string) {
  if (j.pengecualian?.includes(tgl)) return false;
  if (j.berulang === false) return j.tanggal_mulai === tgl; // sekali saja
  if (hariDariTanggal(tgl) !== j.hari) return false;
  if (j.tanggal_mulai && tgl < j.tanggal_mulai) return false;
  if (j.tanggal_selesai && tgl > j.tanggal_selesai) return false;
  return true;
}
