import { Directory, File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import * as XLSX from 'xlsx';

import { hadir, rekapHadir, sesiBerskor } from '@/lib/absensi';
import { daftarKelompok, type Kelompok } from '@/lib/kelompok';
import { daftarAnggota, type Anggota } from '@/lib/lembaga';
import { supabase } from '@/lib/supabase';

export type MuridLembaga = {
  id: string; nama: string; kelas: string; mapel: string; tutor_id: string;
  kelompok_id?: string | null; // tanpa kelompok = privat
};
export type SesiLembaga = {
  id: string; student_id: string; tanggal: string; materi: string | null; skor: number | null;
  catatan: string | null; hadir?: boolean | null; // false = murid tidak hadir (tanpa skor)
};
export type DataLembaga = {
  anggota: Anggota[]; murid: MuridLembaga[]; sesi: SesiLembaga[]; kelompok: Kelompok[];
};

// Saringan jenis les: semua, hanya privat, semua non-privat, atau id satu kelompok non-privat.
export const JENIS_SEMUA = 'semua';
export const JENIS_PRIVAT = 'privat';
export const JENIS_NONPRIVAT = 'nonprivat';

export type Tren = 'naik' | 'turun' | 'stabil' | null;
export type BarisMurid = {
  id: string; nama: string; kelas: string; mapel: string; tutorId: string; tutor: string;
  jenis: 'Privat' | 'Non-privat'; kelompok: string; // kelompok kosong untuk murid privat
  kelompokId: string | null;
  jumlah: number; hadir: number; persenHadir: number | null; // jumlah = semua pertemuan, termasuk tidak hadir
  rata: number | null; awal: number | null; terakhir: number | null;
  tglTerakhir: string | null; tren: Tren;
};
export type BarisSesi = SesiLembaga & {
  murid: string; kelas: string; mapel: string; tutor: string; jenis: string; kelompok: string;
  kelompokId: string | null;
};
export type Laporan = {
  murid: BarisMurid[]; sesi: BarisSesi[];
  jumlahTutor: number; jumlahMurid: number; jumlahSesi: number; rata: number | null;
  persenHadir: number | null;
};

export type Periode = 'semua' | 'bulan' | '3bulan';
export const LABEL_PERIODE: Record<Periode, string> = {
  semua: 'Semua waktu', bulan: 'Bulan ini', '3bulan': '3 bulan terakhir',
};

const p2 = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;

// tanggal awal periode (YYYY-MM-DD), atau null untuk semua waktu
export function awalPeriode(p: Periode): string | null {
  const kini = new Date();
  if (p === 'bulan') return iso(new Date(kini.getFullYear(), kini.getMonth(), 1));
  if (p === '3bulan') return iso(new Date(kini.getFullYear(), kini.getMonth() - 2, 1));
  return null;
}

// Supabase membatasi 1000 baris per permintaan, jadi diambil per halaman.
async function ambilSemua<T>(tabel: string, kolom: string, urut: string): Promise<T[] | null> {
  const HAL = 1000;
  const hasil: T[] = [];
  for (let dari = 0; ; dari += HAL) {
    const { data, error } = await supabase
      .from(tabel).select(kolom).order(urut).order('id').range(dari, dari + HAL - 1);
    if (error) return null;
    hasil.push(...((data ?? []) as T[]));
    if (!data || data.length < HAL) return hasil;
  }
}

// Semua murid dan pertemuan milik tutor di tempat les ini (dibatasi aturan akses di server).
export async function muatDataLembaga(): Promise<DataLembaga | null> {
  const kolomMurid = 'id, nama, kelas, mapel, tutor_id';
  const kolomSesi = 'id, student_id, tanggal, materi, skor, catatan';
  const [anggota, muridBaru, sesiBaru, kelompok] = await Promise.all([
    daftarAnggota(),
    ambilSemua<MuridLembaga>('students', `${kolomMurid}, kelompok_id`, 'nama'),
    ambilSemua<SesiLembaga>('sessions', `${kolomSesi}, hadir`, 'tanggal'),
    daftarKelompok(),
  ]);
  // kolom kelompok belum ada bila migrasi kelompok belum dijalankan: semua murid dianggap privat
  const murid = muridBaru ?? (await ambilSemua<MuridLembaga>('students', kolomMurid, 'nama'));
  // kolom hadir belum ada bila migrasi absensi belum dijalankan: semua pertemuan dianggap hadir
  const sesi = sesiBaru ?? (await ambilSemua<SesiLembaga>('sessions', kolomSesi, 'tanggal'));
  if (anggota.error || !murid || !sesi) return null;
  return { anggota: anggota.data, murid, sesi, kelompok: kelompok.error ? [] : kelompok.data };
}

const bulat = (n: number) => Math.round(n * 10) / 10;

export function susunLaporan(
  d: DataLembaga, dari: string | null, tutorId: string | null, jenis: string = JENIS_SEMUA
): Laporan {
  const namaTutor = new Map(d.anggota.map((a) => [a.user_id, a.nama]));
  const namaKelompok = new Map(d.kelompok.map((k) => [k.id, k.nama]));
  const cocokJenis = (m: MuridLembaga) =>
    jenis === JENIS_SEMUA ? true
      : jenis === JENIS_PRIVAT ? !m.kelompok_id
        : jenis === JENIS_NONPRIVAT ? !!m.kelompok_id
          : m.kelompok_id === jenis;
  const jenisMurid = (m: MuridLembaga) => ({
    jenis: m.kelompok_id ? ('Non-privat' as const) : ('Privat' as const),
    kelompok: m.kelompok_id ? (namaKelompok.get(m.kelompok_id) ?? '-') : '',
    kelompokId: m.kelompok_id ?? null,
  });
  const muridTampil = d.murid.filter((m) => (!tutorId || m.tutor_id === tutorId) && cocokJenis(m));
  const petaMurid = new Map(muridTampil.map((m) => [m.id, m]));

  const perMurid = new Map<string, SesiLembaga[]>();
  const sesi: BarisSesi[] = [];
  for (const x of d.sesi) {
    const m = petaMurid.get(x.student_id);
    if (!m || (dari && x.tanggal < dari)) continue;
    let daftar = perMurid.get(m.id);
    if (!daftar) perMurid.set(m.id, (daftar = []));
    daftar.push(x); // d.sesi sudah urut dari tanggal terlama
    sesi.push({
      ...x, murid: m.nama, kelas: m.kelas, mapel: m.mapel, tutor: namaTutor.get(m.tutor_id) ?? '-',
      ...jenisMurid(m),
    });
  }

  const murid = muridTampil.map((m): BarisMurid => {
    const semua = perMurid.get(m.id) ?? [];
    const s = sesiBerskor(semua); // skor hanya dari pertemuan yang dihadiri
    const absen = rekapHadir(semua);
    const awal = s.length ? s[0].skor : null;
    const terakhir = s.length ? s[s.length - 1].skor : null;
    return {
      id: m.id, nama: m.nama, kelas: m.kelas, mapel: m.mapel,
      tutorId: m.tutor_id, tutor: namaTutor.get(m.tutor_id) ?? '-',
      ...jenisMurid(m),
      jumlah: semua.length, hadir: absen.hadir, persenHadir: absen.persen,
      rata: s.length ? bulat(s.reduce((t, x) => t + x.skor, 0) / s.length) : null,
      awal, terakhir,
      tglTerakhir: semua.length ? semua[semua.length - 1].tanggal : null,
      tren:
        s.length < 2 || awal == null || terakhir == null ? null
          : terakhir > awal ? 'naik' : terakhir < awal ? 'turun' : 'stabil',
    };
  });

  sesi.reverse(); // terbaru dulu
  const berskor = sesiBerskor(sesi);
  return {
    murid, sesi,
    jumlahTutor: new Set(muridTampil.map((m) => m.tutor_id)).size,
    jumlahMurid: murid.length,
    jumlahSesi: sesi.length,
    rata: berskor.length ? bulat(berskor.reduce((t, x) => t + x.skor, 0) / berskor.length) : null,
    persenHadir: rekapHadir(sesi).persen,
  };
}

export const teksHadirMurid = (b: BarisMurid) =>
  b.persenHadir == null ? '-' : `${b.hadir}/${b.jumlah} (${b.persenHadir}%)`;
const teksPersen = (n: number | null) => (n == null ? '-' : `${n}%`);

export const teksTren = (b: BarisMurid) =>
  b.tren === 'naik' ? `Naik (${b.awal} → ${b.terakhir})`
    : b.tren === 'turun' ? `Turun (${b.awal} → ${b.terakhir})`
      : b.tren === 'stabil' ? `Stabil (${b.terakhir})` : '-';

// ---------- ekspor ----------
export type InfoLaporan = { namaLembaga: string; periode: string; tutor: string; jenis: string };

export const teksJenis = (b: { jenis: string; kelompok: string }) =>
  b.kelompok ? `${b.jenis} · ${b.kelompok}` : b.jenis;

const namaFile = (lembaga: string, ext: string) =>
  `Laporan-${lembaga.replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'CatatLes'}-${iso(new Date())}.${ext}`;

// expo-sharing di Android hanya mau membagikan file dari folder tertentu milik aplikasi, dan folder
// yang diterima bisa berbeda antara Expo Go dan build sendiri. Jadi beberapa lokasi dicoba berurutan.
// true = dialog berbagi terbuka; false = lokasi ini ditolak, coba lokasi berikutnya.
async function cobaBagikan(uri: string, mimeType: string, UTI: string): Promise<boolean> {
  try {
    await Sharing.shareAsync(uri, { mimeType, UTI, dialogTitle: 'Simpan atau bagikan laporan' });
    return true;
  } catch (e) {
    if (e instanceof Error && e.message.includes('Not allowed to read')) return false;
    throw e;
  }
}

// folder tempat expo-print menyimpan PDF; dipakai sebagai lokasi cadangan terakhir
async function folderCetak(): Promise<Directory> {
  const { uri } = await Print.printToFileAsync({ html: '<p></p>' });
  const kosong = new File(uri);
  const dir = kosong.parentDirectory;
  kosong.delete();
  return dir;
}

async function bagikanDariBeberapaLokasi(
  nama: string, mimeType: string, UTI: string,
  awal: File | null, // file yang sudah ada (PDF hasil expo-print), dicoba lebih dulu
  isiKe: (tujuan: File) => Promise<void>
) {
  if (!(await Sharing.isAvailableAsync())) throw new Error('Berbagi file tidak tersedia di perangkat ini.');
  const dicoba: string[] = [];
  if (awal) {
    dicoba.push(awal.uri);
    if (await cobaBagikan(awal.uri, mimeType, UTI)) return;
  }
  const lokasi: (() => Directory | Promise<Directory>)[] = [() => Paths.document, () => Paths.cache];
  if (!awal) lokasi.push(folderCetak);
  for (const ambil of lokasi) {
    let file: File;
    try {
      file = new File(await ambil(), nama);
      if (file.exists) file.delete();
      await isiKe(file);
    } catch {
      continue; // lokasi ini tidak bisa ditulisi
    }
    dicoba.push(file.uri);
    if (await cobaBagikan(file.uri, mimeType, UTI)) return;
  }
  throw new Error(`File laporan ditolak dibagikan dari semua lokasi.\nLokasi dicoba:\n${dicoba.join('\n')}`);
}

export async function eksporExcel(lap: Laporan, info: InfoLaporan) {
  const kepala = [
    [`Laporan Perkembangan Murid - ${info.namaLembaga}`],
    [`Periode: ${info.periode} | Tutor: ${info.tutor} | Jenis les: ${info.jenis} | Dibuat: ${iso(new Date())}`],
    [],
  ];
  const ringkasan = XLSX.utils.aoa_to_sheet([
    ...kepala,
    ['No', 'Murid', 'Kelas', 'Mata Pelajaran', 'Tutor', 'Jenis', 'Kelompok', 'Jumlah Pertemuan',
      'Kehadiran', 'Rata-rata Skor', 'Skor Awal', 'Skor Terakhir', 'Perkembangan', 'Pertemuan Terakhir'],
    ...lap.murid.map((b, i) => [
      i + 1, b.nama, b.kelas, b.mapel, b.tutor, b.jenis, b.kelompok, b.jumlah, teksHadirMurid(b), b.rata ?? '',
      b.awal ?? '', b.terakhir ?? '', teksTren(b), b.tglTerakhir ?? '',
    ]),
    [],
    ['', 'Total', '', '', `${lap.jumlahTutor} tutor`, '', '', lap.jumlahSesi, teksPersen(lap.persenHadir), lap.rata ?? ''],
  ]);
  ringkasan['!cols'] = [6, 24, 8, 18, 22, 12, 18, 16, 14, 14, 10, 12, 18, 18].map((wch) => ({ wch }));

  const detail = XLSX.utils.aoa_to_sheet([
    ...kepala,
    ['Tanggal', 'Tutor', 'Murid', 'Kelas', 'Mata Pelajaran', 'Jenis', 'Kelompok', 'Kehadiran', 'Materi', 'Skor', 'Catatan'],
    ...lap.sesi.map((x) => [
      x.tanggal, x.tutor, x.murid, x.kelas, x.mapel, x.jenis, x.kelompok,
      hadir(x) ? 'Hadir' : 'Tidak hadir', x.materi ?? '', x.skor ?? '', x.catatan ?? '',
    ]),
  ]);
  detail['!cols'] = [12, 22, 24, 8, 18, 12, 18, 12, 32, 8, 40].map((wch) => ({ wch }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ringkasan, 'Ringkasan Murid');
  XLSX.utils.book_append_sheet(wb, detail, 'Detail Pertemuan');

  const nama = namaFile(info.namaLembaga, 'xlsx');
  if (Platform.OS === 'web') {
    XLSX.writeFile(wb, nama); // langsung terunduh di browser
    return;
  }
  const isi = new Uint8Array(XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer);
  await bagikanDariBeberapaLokasi(
    nama,
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'org.openxmlformats.spreadsheetml.sheet',
    null,
    async (tujuan) => {
      tujuan.create();
      await tujuan.write(isi);
    }
  );
}

export const aman = (v: unknown) =>
  String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function htmlLaporan(lap: Laporan, info: InfoLaporan) {
  const barisMurid = lap.murid.map((b, i) => `<tr>
    <td class="n">${i + 1}</td><td>${aman(b.nama)}</td><td>${aman(b.kelas)}</td><td>${aman(b.mapel)}</td>
    <td>${aman(b.tutor)}</td><td>${aman(teksJenis(b))}</td><td class="n">${b.jumlah}</td>
    <td class="n">${teksPersen(b.persenHadir)}</td><td class="n">${b.rata ?? '-'}</td>
    <td class="n">${b.terakhir ?? '-'}</td><td>${aman(teksTren(b))}</td></tr>`).join('');
  const barisSesi = lap.sesi.map((x) => `<tr${hadir(x) ? '' : ' class="absen"'}>
    <td>${aman(x.tanggal)}</td><td>${aman(x.tutor)}</td><td>${aman(x.murid)}</td>
    <td>${hadir(x) ? aman(x.materi) : `<b>Tidak hadir</b>${x.materi ? ` · ${aman(x.materi)}` : ''}`}</td>
    <td class="n">${hadir(x) ? x.skor : '-'}</td><td>${aman(x.catatan ?? '')}</td></tr>`).join('');

  return `<!doctype html><html><head><meta charset="utf-8">
<style>
  @page { size: A4; margin: 16mm 12mm; }
  body { font-family: Helvetica, Arial, sans-serif; color: #111827; font-size: 10px; }
  h1 { font-size: 18px; margin: 0 0 2px; color: #364F52; }
  h2 { font-size: 13px; margin: 20px 0 6px; color: #364F52; }
  .sub { color: #6B7280; margin-bottom: 12px; }
  .kotak { display: flex; gap: 8px; margin-bottom: 4px; }
  .kotak div { flex: 1; border: 1px solid #C9DAD6; border-radius: 6px; padding: 8px; }
  .kotak b { display: block; font-size: 16px; color: #364F52; }
  table { width: 100%; border-collapse: collapse; }
  th { background: #DCE8E5; text-align: left; }
  th, td { border: 1px solid #C9DAD6; padding: 4px 6px; vertical-align: top; }
  tr { page-break-inside: avoid; }
  .n { text-align: right; white-space: nowrap; }
  .absen td { color: #B91C1C; }
</style></head><body>
  <h1>Laporan Perkembangan Murid</h1>
  <div class="sub">${aman(info.namaLembaga)} · Periode: ${aman(info.periode)} · Tutor: ${aman(info.tutor)} · Jenis les: ${aman(info.jenis)} · Dibuat ${iso(new Date())}</div>
  <div class="kotak">
    <div><b>${lap.jumlahTutor}</b>Tutor</div><div><b>${lap.jumlahMurid}</b>Murid</div>
    <div><b>${lap.jumlahSesi}</b>Pertemuan</div><div><b>${teksPersen(lap.persenHadir)}</b>Kehadiran</div>
    <div><b>${lap.rata ?? '-'}</b>Rata-rata skor</div>
  </div>
  <h2>Ringkasan per murid</h2>
  <table><thead><tr><th>No</th><th>Murid</th><th>Kelas</th><th>Mapel</th><th>Tutor</th><th>Jenis</th>
    <th>Pertemuan</th><th>Hadir</th><th>Rata-rata</th><th>Terakhir</th><th>Perkembangan</th></tr></thead>
    <tbody>${barisMurid || '<tr><td colspan="11">Tidak ada murid pada saringan ini.</td></tr>'}</tbody></table>
  <h2>Detail pertemuan</h2>
  <table><thead><tr><th>Tanggal</th><th>Tutor</th><th>Murid</th><th>Materi</th><th>Skor</th><th>Catatan</th></tr></thead>
    <tbody>${barisSesi || '<tr><td colspan="6">Belum ada pertemuan pada periode ini.</td></tr>'}</tbody></table>
</body></html>`;
}

export async function eksporPdf(lap: Laporan, info: InfoLaporan) {
  await bagikanPdf(htmlLaporan(lap, info), namaFile(info.namaLembaga, 'pdf'));
}

// Membuat PDF dari HTML lalu membuka menu bagikan. Dipakai juga oleh laporan per murid.
export async function bagikanPdf(html: string, nama: string) {
  if (Platform.OS === 'web') {
    await Print.printAsync({ html }); // di browser: pilih "Simpan sebagai PDF" pada dialog cetak
    return;
  }
  // Di Expo Go, expo-print menyimpan PDF di folder cache umum yang tidak boleh dibagikan, disalin,
  // atau diganti nama oleh project. Jadi isinya diminta sebagai base64 lalu ditulis ke folder sendiri.
  const { uri, base64 } = await Print.printToFileAsync({ html, width: 595, height: 842, base64: true }); // A4
  if (!base64) throw new Error('PDF gagal dibuat.');
  const biner = atob(base64);
  const isi = new Uint8Array(biner.length);
  for (let i = 0; i < biner.length; i++) isi[i] = biner.charCodeAt(i);
  try {
    new File(uri).delete(); // buang file sementara bila diizinkan
  } catch {}

  await bagikanDariBeberapaLokasi(nama, 'application/pdf', 'com.adobe.pdf', null, async (tujuan) => {
    tujuan.create();
    await tujuan.write(isi);
  });
}
