const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const tgl = (t: string) => {
  const [, b, h] = t.split('-');
  return `${Number(h)} ${BULAN[Number(b) - 1]}`;
};

type Sesi = { tanggal: string; materi: string; skor: number; catatan: string | null };

// sesi harus urut dari yang terbaru
export function susunRingkasan(nama: string, mapel: string, kelas: string, sesi: Sesi[]) {
  const terakhir = sesi.slice(0, 3);

  const blok = terakhir.map((x, i) => {
    const baris = [`*${i + 1}. ${tgl(x.tanggal)}* - ${x.materi}`, `Skor: ${x.skor}`];
    if (x.catatan) baris.push(`Catatan: ${x.catatan}`);
    return baris.join('\n');
  });

  let tren = '';
  if (terakhir.length >= 2) {
    const baru = terakhir[0].skor;
    const lama = terakhir[terakhir.length - 1].skor;
    const n = terakhir.length;
    if (baru > lama) tren = `Skor naik dari ${lama} ke ${baru} dalam ${n} pertemuan terakhir.`;
    else if (baru < lama) tren = `Skor turun dari ${lama} ke ${baru} dalam ${n} pertemuan terakhir.`;
    else tren = `Skor stabil di ${baru} dalam ${n} pertemuan terakhir.`;
  }

  return [
    'Halo, Bu/Pak.',
    `Berikut ringkasan progres belajar *${nama}* (${mapel}, Kelas ${kelas}):`,
    ...blok,
    tren ? `*Perkembangan:* ${tren}` : '',
    'Terima kasih.',
  ]
    .filter(Boolean)
    .join('\n\n');
}