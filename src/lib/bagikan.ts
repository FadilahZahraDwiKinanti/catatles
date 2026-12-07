import { hadir, rekapHadir, sesiBerskor } from '@/lib/absensi';

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const tgl = (t: string) => {
  const [, b, h] = t.split('-');
  return `${Number(h)} ${BULAN[Number(b) - 1]}`;
};

type Sesi = {
  tanggal: string; materi: string | null; skor: number | null; catatan: string | null; hadir?: boolean | null;
};

// sesi = pertemuan yang dipilih tutor, urut dari yang terbaru
export function susunRingkasan(nama: string, mapel: string, kelas: string, sesi: Sesi[]) {
  const blok = sesi.map((x, i) => {
    const baris = hadir(x)
      ? [`*${i + 1}. ${tgl(x.tanggal)}* - ${x.materi}`, `Skor: ${x.skor}`]
      : [`*${i + 1}. ${tgl(x.tanggal)}* - Tidak hadir`];
    if (x.catatan) baris.push(hadir(x) ? `Catatan: ${x.catatan}` : `Keterangan: ${x.catatan}`);
    return baris.join('\n');
  });

  // tren skor hanya dari pertemuan yang dihadiri
  const berskor = sesiBerskor(sesi);
  let tren = '';
  if (berskor.length >= 2) {
    const baru = berskor[0].skor;
    const lama = berskor[berskor.length - 1].skor;
    const n = berskor.length;
    if (baru > lama) tren = `Skor naik dari ${lama} ke ${baru} dalam ${n} pertemuan.`;
    else if (baru < lama) tren = `Skor turun dari ${lama} ke ${baru} dalam ${n} pertemuan.`;
    else tren = `Skor stabil di ${baru} dalam ${n} pertemuan.`;
  }

  const r = rekapHadir(sesi);
  const kehadiran = r.tidakHadir ? `Hadir ${r.hadir} dari ${r.total} pertemuan.` : '';

  return [
    'Halo, Bu/Pak.',
    `Berikut ringkasan progres belajar *${nama}* (${mapel}, Kelas ${kelas}):`,
    ...blok,
    tren ? `*Perkembangan:* ${tren}` : '',
    kehadiran ? `*Kehadiran:* ${kehadiran}` : '',
    'Terima kasih.',
  ]
    .filter(Boolean)
    .join('\n\n');
}
