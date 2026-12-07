import * as SQLite from 'expo-sqlite';
import { Platform } from 'react-native';

const isServer = typeof window === 'undefined';
const NAMA_DB = 'catatles.db';

// materi dan skor boleh kosong untuk pertemuan yang murid-nya tidak hadir
const KOLOM_SESI = `
  id TEXT PRIMARY KEY, student_id TEXT NOT NULL, tanggal TEXT NOT NULL,
  materi TEXT, skor INTEGER, catatan TEXT, hadir INTEGER NOT NULL DEFAULT 1`;
const KOLOM_OUTBOX = `${KOLOM_SESI}, dibuat TEXT NOT NULL`;

// HP dengan tabel versi lama (materi/skor wajib, tanpa kolom hadir) dibuat ulang sekali.
// sessions_cache hanya salinan server, jadi boleh dikosongkan; antrean outbox dipindahkan isinya.
function pindahKeAbsensi(database: SQLite.SQLiteDatabase) {
  const kolom = database.getAllSync<{ name: string }>('PRAGMA table_info(outbox)');
  if (kolom.some((k) => k.name === 'hadir')) return;
  database.withTransactionSync(() => {
    database.execSync(`
      ALTER TABLE outbox RENAME TO outbox_lama;
      CREATE TABLE outbox (${KOLOM_OUTBOX});
      INSERT INTO outbox (id, student_id, tanggal, materi, skor, catatan, dibuat)
        SELECT id, student_id, tanggal, materi, skor, catatan, dibuat FROM outbox_lama;
      DROP TABLE outbox_lama;
      DROP TABLE sessions_cache;
      CREATE TABLE sessions_cache (${KOLOM_SESI});
    `);
  });
}

// Database kosong: semua operasi cache dilewati. Dipakai saat render di server, dan di web
// bila SQLite tidak bisa jalan (misalnya halaman tidak cross-origin isolated).
function dbKosong(): SQLite.SQLiteDatabase {
  return new Proxy({} as SQLite.SQLiteDatabase, {
    get: (_target, prop) => {
      if (typeof prop === 'string') {
        return (...args: unknown[]) => {
          if (prop === 'getAllSync') return [];
          if (prop === 'getFirstSync') return null;
          if (prop === 'withTransactionSync') return (args[0] as () => void)();
          return undefined;
        };
      }
      return undefined;
    },
  });
}

function bukaDb(): SQLite.SQLiteDatabase {
  if (isServer) return dbKosong();

  const database = SQLite.openDatabaseSync(NAMA_DB);

  database.execSync(`
    CREATE TABLE IF NOT EXISTS students_cache (
      id TEXT PRIMARY KEY, nama TEXT NOT NULL, kelas TEXT NOT NULL,
      mapel TEXT NOT NULL, target TEXT
    );
    CREATE TABLE IF NOT EXISTS schedules_cache (
      id TEXT PRIMARY KEY, hari INTEGER NOT NULL, jam_mulai TEXT NOT NULL,
      student_id TEXT NOT NULL, nama TEXT, mapel TEXT
    );
    CREATE TABLE IF NOT EXISTS sessions_cache (${KOLOM_SESI});
    CREATE TABLE IF NOT EXISTS outbox (${KOLOM_OUTBOX});
    CREATE TABLE IF NOT EXISTS kv (kunci TEXT PRIMARY KEY, nilai TEXT NOT NULL);
  `);

  for (const q of [
    'ALTER TABLE students_cache ADD COLUMN tempat_les TEXT',
    'ALTER TABLE students_cache ADD COLUMN kelompok_id TEXT',
    'ALTER TABLE students_cache ADD COLUMN kelompok_nama TEXT',
    'ALTER TABLE schedules_cache ADD COLUMN berulang INTEGER',
    'ALTER TABLE schedules_cache ADD COLUMN tanggal_mulai TEXT',
    'ALTER TABLE schedules_cache ADD COLUMN tanggal_selesai TEXT',
    'ALTER TABLE schedules_cache ADD COLUMN pengecualian TEXT',
  ]) {
    try { database.execSync(q); } catch {}
  }
  try {
    pindahKeAbsensi(database);
  } catch (e) {
    console.warn('Gagal memperbarui tabel pertemuan di HP:', e);
  }

  return database;
}

let terbuka: SQLite.SQLiteDatabase | null = null;

// Di web, SQLite berjalan di web worker yang harus selesai memuat WebAssembly sebelum
// panggilan sinkron boleh dipakai. Panggil sekali saat aplikasi mulai (lihat app/_layout.tsx).
// Di Android/iOS fungsi ini langsung selesai.
export async function siapkanDb(): Promise<void> {
  if (terbuka || isServer || Platform.OS !== 'web') return;
  try {
    if (!globalThis.crossOriginIsolated) throw new Error('halaman tidak cross-origin isolated');
    const awal = await SQLite.openDatabaseAsync(NAMA_DB);
    await awal.closeAsync();
    terbuka = bukaDb();
  } catch (e) {
    console.warn('Cache lokal tidak tersedia di browser ini, data diambil langsung dari server:', e);
    terbuka = dbKosong();
  }
}

// Database dibuka saat pertama kali dipakai, bukan saat file ini di-import.
export const db = new Proxy({} as SQLite.SQLiteDatabase, {
  get: (_target, prop) => {
    terbuka ??= bukaDb();
    const nilai = Reflect.get(terbuka, prop);
    return typeof nilai === 'function' ? nilai.bind(terbuka) : nilai;
  },
});

// Menulis cache tidak boleh menjatuhkan aplikasi. Saat reload, callback lama bisa mencoba
// menulis ke database yang sudah ditutup; cache akan terisi lagi pada pemuatan berikutnya.
function transaksi(fn: () => void) {
  try {
    db.withTransactionSync(fn);
  } catch (e) {
    console.warn('Cache lokal gagal ditulis (diabaikan):', e);
  }
}

export type Murid = {
  id: string; nama: string; kelas: string; mapel: string;
  target?: string | null; tempat_les?: string | null;
  kelompok_id?: string | null; kelompok_nama?: string | null; // tanpa kelompok = murid privat
};
export type JadwalRow = {
  id: string; hari: number; jam_mulai: string; student_id: string;
  berulang?: boolean | null; tanggal_mulai?: string | null; tanggal_selesai?: string | null;
  pengecualian?: string[] | null;
  students: { nama: string; mapel: string } | null;
};

// hadir === false: murid tidak hadir (tanpa skor). Data lama tanpa nilai hadir dianggap hadir.
export type SesiRow = {
  id: string; tanggal: string; materi: string | null; skor: number | null;
  catatan: string | null; hadir?: boolean | null; pending?: boolean;
};
export type Antrean = {
  id: string; student_id: string; tanggal: string; materi: string | null; skor: number | null;
  catatan: string | null; hadir: boolean;
};

// SQLite menyimpan boolean sebagai 0/1
type BarisLokal = Omit<SesiRow, 'hadir'> & { hadir: number | null };
const keSesi = (r: BarisLokal): SesiRow => ({ ...r, hadir: r.hadir !== 0 });
const keAngka = (h: boolean | null | undefined) => (h === false ? 0 : 1);

// ---------- murid ----------
export function simpanMurid(rows: Murid[]) {
  transaksi(() => {
    db.runSync('DELETE FROM students_cache');
    for (const r of rows) {
      db.runSync(
        `INSERT INTO students_cache (id, nama, kelas, mapel, target, tempat_les, kelompok_id, kelompok_nama)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          r.id, r.nama, r.kelas, r.mapel, r.target ?? null, r.tempat_les ?? null,
          r.kelompok_id ?? null, r.kelompok_nama ?? null,
        ]
      );
    }
  });
}
export function bacaMurid(): Murid[] {
  return db.getAllSync<Murid>(
    'SELECT id, nama, kelas, mapel, target, tempat_les, kelompok_id, kelompok_nama FROM students_cache ORDER BY nama'
  );
}


// setelah data murid diubah di server, salinan di HP ikut diperbarui
export function ubahMuridLokal(
  id: string,
  p: { nama: string; kelas: string; mapel: string; tempat_les: string | null; target: string | null; kelompok_id: string | null }
) {
  try {
    db.runSync(
      'UPDATE students_cache SET nama = ?, kelas = ?, mapel = ?, tempat_les = ?, target = ?, kelompok_id = ? WHERE id = ?',
      [p.nama, p.kelas, p.mapel, p.tempat_les, p.target, p.kelompok_id, id]
    );
  } catch {}
}

// ---------- jadwal ----------
export function simpanJadwal(rows: JadwalRow[]) {
  transaksi(() => {
    db.runSync('DELETE FROM schedules_cache');
    for (const r of rows) {
      db.runSync(
        `INSERT INTO schedules_cache
          (id, hari, jam_mulai, student_id, nama, mapel, berulang, tanggal_mulai, tanggal_selesai, pengecualian)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          r.id, r.hari, r.jam_mulai, r.student_id,
          r.students?.nama ?? null, r.students?.mapel ?? null,
          r.berulang === false ? 0 : 1, r.tanggal_mulai ?? null, r.tanggal_selesai ?? null,
          JSON.stringify(r.pengecualian ?? []),
        ]
      );
    }
  });
}
export function bacaJadwal() {
  return db
    .getAllSync<{
      id: string; hari: number; jam_mulai: string; nama: string | null; mapel: string | null;
      berulang: number | null; tanggal_mulai: string | null; tanggal_selesai: string | null;
      pengecualian: string | null;
    }>(
      `SELECT id, hari, jam_mulai, nama, mapel, berulang, tanggal_mulai, tanggal_selesai, pengecualian
       FROM schedules_cache ORDER BY jam_mulai`
    )
    .map((r) => ({
      id: r.id,
      hari: r.hari,
      jam_mulai: r.jam_mulai,
      berulang: r.berulang !== 0,
      tanggal_mulai: r.tanggal_mulai,
      tanggal_selesai: r.tanggal_selesai,
      pengecualian: r.pengecualian ? (JSON.parse(r.pengecualian) as string[]) : [],
      students: r.nama ? { nama: r.nama, mapel: r.mapel ?? '' } : null,
    }));
}

export function muridDariJadwal(jadwalId: string): string | null {
  const r = db.getFirstSync<{ student_id: string }>(
    'SELECT student_id FROM schedules_cache WHERE id = ?', [jadwalId]
  );
  return r?.student_id ?? null;
}

// ---------- riwayat pertemuan ----------
const KOLOM_BACA = 'SELECT id, tanggal, materi, skor, catatan, hadir FROM';

export function simpanSesi(studentId: string, rows: SesiRow[]) {
  transaksi(() => {
    db.runSync('DELETE FROM sessions_cache WHERE student_id = ?', [studentId]);
    for (const r of rows) {
      db.runSync(
        `INSERT OR REPLACE INTO sessions_cache (id, student_id, tanggal, materi, skor, catatan, hadir)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [r.id, studentId, r.tanggal, r.materi ?? null, r.skor ?? null, r.catatan ?? null, keAngka(r.hadir)]
      );
    }
  });
}
export function gabungSesi(studentId: string): SesiRow[] {
  const server = db
    .getAllSync<BarisLokal>(`${KOLOM_BACA} sessions_cache WHERE student_id = ?`, [studentId])
    .map(keSesi);
  const antre = db
    .getAllSync<BarisLokal>(`${KOLOM_BACA} outbox WHERE student_id = ?`, [studentId])
    .map((r) => ({ ...keSesi(r), pending: true }));
  return [...antre, ...server].sort((a, b) => (a.tanggal < b.tanggal ? 1 : a.tanggal > b.tanggal ? -1 : 0));
}

export function bacaSesiById(id: string): SesiRow | null {
  const r =
    db.getFirstSync<BarisLokal>(`${KOLOM_BACA} sessions_cache WHERE id = ?`, [id]) ??
    db.getFirstSync<BarisLokal>(`${KOLOM_BACA} outbox WHERE id = ?`, [id]);
  return r ? keSesi(r) : null;
}
export function ubahSesiLokal(
  id: string,
  p: { tanggal: string; materi: string | null; skor: number | null; catatan: string | null; hadir: boolean }
) {
  db.runSync(
    'UPDATE sessions_cache SET tanggal = ?, materi = ?, skor = ?, catatan = ?, hadir = ? WHERE id = ?',
    [p.tanggal, p.materi, p.skor, p.catatan, keAngka(p.hadir), id]
  );
}
export function hapusSesiLokal(id: string) {
  db.runSync('DELETE FROM sessions_cache WHERE id = ?', [id]);
  db.runSync('DELETE FROM outbox WHERE id = ?', [id]);
}

// ---------- antrean kirim ----------
export function simpanKeAntrean(r: Antrean) {
  db.runSync(
    `INSERT OR REPLACE INTO outbox (id, student_id, tanggal, materi, skor, catatan, hadir, dibuat)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      r.id, r.student_id, r.tanggal, r.materi, r.skor, r.catatan ?? null, keAngka(r.hadir),
      new Date().toISOString(),
    ]
  );
}
export function bacaAntrean(): Antrean[] {
  return db
    .getAllSync<Omit<Antrean, 'hadir'> & { hadir: number | null }>(
      'SELECT id, student_id, tanggal, materi, skor, catatan, hadir FROM outbox ORDER BY dibuat'
    )
    .map((r) => ({ ...r, hadir: r.hadir !== 0 }));
}
export function hapusAntrean(id: string) {
  db.runSync('DELETE FROM outbox WHERE id = ?', [id]);
}

// ---------- lain-lain ----------
export function tambahPengecualianLokal(id: string, tgl: string) {
  const r = db.getFirstSync<{ pengecualian: string | null }>(
    'SELECT pengecualian FROM schedules_cache WHERE id = ?', [id]
  );
  const daftar: string[] = r?.pengecualian ? JSON.parse(r.pengecualian) : [];
  if (!daftar.includes(tgl)) daftar.push(tgl);
  db.runSync('UPDATE schedules_cache SET pengecualian = ? WHERE id = ?', [JSON.stringify(daftar), id]);
}
export function hapusJadwalLokal(id: string) {
  db.runSync('DELETE FROM schedules_cache WHERE id = ?', [id]);
}
export function hapusMuridLokal(id: string) {
  transaksi(() => {
    db.runSync('DELETE FROM students_cache WHERE id = ?', [id]);
    db.runSync('DELETE FROM schedules_cache WHERE student_id = ?', [id]);
    db.runSync('DELETE FROM sessions_cache WHERE student_id = ?', [id]);
    db.runSync('DELETE FROM outbox WHERE student_id = ?', [id]);
  });
}

export function punyaDataLokal(): boolean {
  const r = db.getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM students_cache');
  return (r?.n ?? 0) > 0;
}
// panggil saat logout (sesuai M9 di laporan: data lokal dihapus saat logout)
export function hapusSemuaLokal() {
  db.execSync(
    'DELETE FROM students_cache; DELETE FROM schedules_cache; DELETE FROM sessions_cache; DELETE FROM outbox; DELETE FROM kv;'
  );
}

// ---------- nilai kecil (mis. peran akun, supaya tetap diketahui saat offline) ----------
export function simpanKv(kunci: string, nilai: string) {
  try {
    db.runSync('INSERT OR REPLACE INTO kv (kunci, nilai) VALUES (?, ?)', [kunci, nilai]);
  } catch {}
}
export function bacaKv(kunci: string): string | null {
  try {
    return db.getFirstSync<{ nilai: string }>('SELECT nilai FROM kv WHERE kunci = ?', [kunci])?.nilai ?? null;
  } catch {
    return null;
  }
}