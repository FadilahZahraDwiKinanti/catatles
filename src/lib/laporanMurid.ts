import { hadir, rekapHadir, sesiBerskor } from '@/lib/absensi';
import { aman, bagikanPdf } from '@/lib/laporan';

// Laporan perkembangan belajar SATU murid dalam bentuk PDF, untuk dikirim tutor ke orang tua.
// Teks WhatsApp dipakai untuk kabar cepat; PDF ini untuk laporan berkala (mis. bulanan).

export type PeriodeMurid = 'bulan' | 'bulanLalu' | '3bulan' | 'semua';
export const PERIODE_MURID: { kunci: PeriodeMurid; label: string }[] = [
  { kunci: 'bulan', label: 'Bulan ini' },
  { kunci: 'bulanLalu', label: 'Bulan lalu' },
  { kunci: '3bulan', label: '3 bulan terakhir' },
  { kunci: 'semua', label: 'Semua waktu' },
];

const BULAN_PENUH = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];
const p2 = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
const tglPanjang = (t: string) => {
  const [y, b, h] = t.split('-').map(Number);
  return `${h} ${BULAN_PENUH[b - 1]} ${y}`;
};

// Rentang tanggal (YYYY-MM-DD, inklusif) dan judul periode. dari/sampai null = tanpa batas.
export function rentangPeriode(p: PeriodeMurid, kini = new Date()) {
  const y = kini.getFullYear();
  const m = kini.getMonth();
  if (p === 'bulan') {
    return { dari: iso(new Date(y, m, 1)), sampai: iso(new Date(y, m + 1, 0)), judul: `${BULAN_PENUH[m]} ${y}` };
  }
  if (p === 'bulanLalu') {
    const a = new Date(y, m - 1, 1);
    return {
      dari: iso(a), sampai: iso(new Date(y, m, 0)),
      judul: `${BULAN_PENUH[a.getMonth()]} ${a.getFullYear()}`,
    };
  }
  if (p === '3bulan') {
    const a = new Date(y, m - 2, 1);
    return {
      dari: iso(a), sampai: iso(new Date(y, m + 1, 0)),
      judul: `${BULAN_PENUH[a.getMonth()]} - ${BULAN_PENUH[m]} ${y}`,
    };
  }
  return { dari: null, sampai: null, judul: 'Semua pertemuan' };
}

export type SesiLaporan = {
  tanggal: string; materi: string | null; skor: number | null; catatan: string | null; hadir?: boolean | null;
};

export function sesiDalamPeriode<T extends SesiLaporan>(sesi: T[], p: PeriodeMurid): T[] {
  const { dari, sampai } = rentangPeriode(p);
  return sesi.filter((x) => (!dari || x.tanggal >= dari) && (!sampai || x.tanggal <= sampai));
}

export type InfoMurid = {
  nama: string; kelas: string; mapel: string; target: string | null;
  tempatLes: string | null; tutor: string; jenisLes: string;
};

// grafik garis skor sebagai SVG di dalam HTML (data urut dari lama ke baru)
function svgGrafik(sesi: { skor: number }[]) {
  const L = 500;
  const T = 170;
  const pad = 30;
  const langkah = sesi.length > 1 ? (L - pad * 2) / (sesi.length - 1) : 0;
  const titik = sesi.map((x, i) => ({
    x: sesi.length > 1 ? pad + i * langkah : L / 2,
    y: pad + (T - pad * 2) * (1 - x.skor / 100),
    v: x.skor,
  }));
  const garisBantu = [0, 50, 100]
    .map((v) => {
      const y = pad + (T - pad * 2) * (1 - v / 100);
      return `<line x1="${pad}" y1="${y}" x2="${L - pad}" y2="${y}" stroke="#DCE8E5" stroke-width="1"/>
        <text x="${pad - 6}" y="${y + 3}" font-size="9" fill="#6B7280" text-anchor="end">${v}</text>`;
    })
    .join('');
  return `<svg width="100%" viewBox="0 0 ${L} ${T}" xmlns="http://www.w3.org/2000/svg">
    ${garisBantu}
    <polyline points="${titik.map((t) => `${t.x},${t.y}`).join(' ')}" fill="none" stroke="#66908B" stroke-width="2"/>
    ${titik.map((t) => `<circle cx="${t.x}" cy="${t.y}" r="4" fill="#364F52"/>
      <text x="${t.x}" y="${t.y - 9}" font-size="10" fill="#111827" text-anchor="middle">${t.v}</text>`).join('')}
  </svg>`;
}

export function htmlLaporanMurid(info: InfoMurid, sesiTerbaruDulu: SesiLaporan[], judulPeriode: string) {
  const sesi = [...sesiTerbaruDulu].reverse(); // lama ke baru
  const semua = sesi.length;
  // skor hanya dari pertemuan yang dihadiri
  const berskor = sesiBerskor(sesi);
  const n = berskor.length;
  const rata = n ? Math.round((berskor.reduce((t, x) => t + x.skor, 0) / n) * 10) / 10 : null;
  const awal = n ? berskor[0].skor : null;
  const akhir = n ? berskor[n - 1].skor : null;
  const tertinggi = n ? Math.max(...berskor.map((x) => x.skor)) : null;
  const absen = rekapHadir(sesi);

  let simpulan = semua
    ? 'Belum ada pertemuan yang dihadiri pada periode ini.'
    : 'Belum ada pertemuan tercatat pada periode ini.';
  if (n === 1) simpulan = `Baru satu pertemuan dengan skor pada periode ini, yaitu ${akhir}.`;
  else if (n > 1 && awal != null && akhir != null) {
    simpulan =
      akhir > awal ? `Skor <b>naik</b> dari ${awal} menjadi ${akhir} selama ${n} pertemuan.`
        : akhir < awal ? `Skor <b>turun</b> dari ${awal} menjadi ${akhir} selama ${n} pertemuan.`
          : `Skor <b>stabil</b> di ${akhir} selama ${n} pertemuan.`;
  }
  if (absen.tidakHadir) {
    simpulan += ` Hadir ${absen.hadir} dari ${absen.total} pertemuan (${absen.persen}%).`;
  }

  const baris = sesi
    .map((x, i) => `<tr${hadir(x) ? '' : ' class="absen"'}>
      <td class="n">${i + 1}</td><td class="tgl">${aman(tglPanjang(x.tanggal))}</td>
      <td>${hadir(x) ? aman(x.materi) : `<b>Tidak hadir</b>${x.materi ? ` · ${aman(x.materi)}` : ''}`}</td>
      <td class="n skor">${hadir(x) ? x.skor : '-'}</td><td>${aman(x.catatan ?? '-')}</td></tr>`)
    .join('');

  const identitas: [string, string][] = [
    ['Nama', info.nama], ['Kelas', info.kelas], ['Mata pelajaran', info.mapel],
    ['Jenis les', info.jenisLes], ['Tutor', info.tutor],
  ];
  if (info.target) identitas.push(['Target belajar', info.target]);

  return `<!doctype html><html><head><meta charset="utf-8">
<style>
  @page { size: A4; margin: 16mm 14mm; }
  body { font-family: Helvetica, Arial, sans-serif; color: #111827; font-size: 11px; }
  .atas { border-bottom: 2px solid #364F52; padding-bottom: 8px; margin-bottom: 14px; }
  .lembaga { color: #66908B; font-weight: bold; font-size: 12px; letter-spacing: .5px; }
  h1 { font-size: 20px; margin: 2px 0; color: #364F52; }
  .periode { color: #6B7280; }
  h2 { font-size: 13px; color: #364F52; margin: 18px 0 8px; }
  .id td { padding: 2px 12px 2px 0; border: none; vertical-align: top; }
  .id td:first-child { color: #6B7280; width: 110px; }
  .kotak { display: flex; gap: 8px; }
  .kotak div { flex: 1; border: 1px solid #C9DAD6; border-radius: 6px; padding: 8px; text-align: center; color: #6B7280; }
  .kotak b { display: block; font-size: 18px; color: #364F52; }
  .simpulan { background: #DCE8E5; border-radius: 6px; padding: 8px 10px; margin-top: 8px; }
  table.data { width: 100%; border-collapse: collapse; }
  .data th { background: #DCE8E5; text-align: left; }
  .data th, .data td { border: 1px solid #C9DAD6; padding: 5px 6px; vertical-align: top; }
  .data tr { page-break-inside: avoid; }
  .n { text-align: right; white-space: nowrap; }
  .tgl { white-space: nowrap; }
  .skor { font-weight: bold; color: #364F52; }
  .absen td { color: #B91C1C; }
  .ttd { margin-top: 28px; text-align: right; }
  .ttd .nama { margin-top: 40px; font-weight: bold; }
  .kaki { margin-top: 18px; color: #6B7280; font-size: 9px; text-align: center; }
</style></head><body>
  <div class="atas">
    <div class="lembaga">${aman((info.tempatLes || 'CatatLes').toUpperCase())}</div>
    <h1>Laporan Perkembangan Belajar</h1>
    <div class="periode">Periode: ${aman(judulPeriode)}</div>
  </div>

  <table class="id">${identitas.map(([k, v]) => `<tr><td>${aman(k)}</td><td>: ${aman(v)}</td></tr>`).join('')}</table>

  <h2>Ringkasan</h2>
  <div class="kotak">
    <div><b>${semua}</b>Pertemuan</div>
    <div><b>${absen.persen == null ? '-' : `${absen.persen}%`}</b>Kehadiran (${absen.hadir}/${absen.total})</div>
    <div><b>${rata ?? '-'}</b>Rata-rata skor</div>
    <div><b>${awal ?? '-'} &rarr; ${akhir ?? '-'}</b>Skor awal &rarr; terakhir</div>
    <div><b>${tertinggi ?? '-'}</b>Skor tertinggi</div>
  </div>
  <div class="simpulan">${simpulan}</div>

  ${n > 0 ? `<h2>Grafik skor</h2>${svgGrafik(berskor)}` : ''}

  <h2>Riwayat pertemuan</h2>
  <table class="data">
    <thead><tr><th>No</th><th>Tanggal</th><th>Materi</th><th>Skor</th><th>Catatan tutor</th></tr></thead>
    <tbody>${baris || '<tr><td colspan="5">Belum ada pertemuan pada periode ini.</td></tr>'}</tbody>
  </table>

  <div class="ttd">
    <div>${aman(tglPanjang(iso(new Date())))}</div>
    <div>Tutor,</div>
    <div class="nama">${aman(info.tutor)}</div>
  </div>
  <div class="kaki">Dibuat dengan aplikasi CatatLes</div>
</body></html>`;
}

export async function eksporLaporanMurid(info: InfoMurid, sesi: SesiLaporan[], p: PeriodeMurid) {
  const dipakai = sesiDalamPeriode(sesi, p);
  const { judul } = rentangPeriode(p);
  const nama = `Laporan-${info.nama}-${judul}`.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '');
  await bagikanPdf(htmlLaporanMurid(info, dipakai, judul), `${nama || 'Laporan'}.pdf`);
}
