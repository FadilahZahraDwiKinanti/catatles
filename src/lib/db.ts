import * as SQLite from 'expo-sqlite';

export const db = SQLite.openDatabaseSync('catatles.db');

db.execSync(`
  CREATE TABLE IF NOT EXISTS students_cache (
    id TEXT PRIMARY KEY, nama TEXT NOT NULL, kelas TEXT NOT NULL,
    mapel TEXT NOT NULL, target TEXT
  );
  CREATE TABLE IF NOT EXISTS schedules_cache (
    id TEXT PRIMARY KEY, hari INTEGER NOT NULL, jam_mulai TEXT NOT NULL,
    student_id TEXT NOT NULL, nama TEXT, mapel TEXT
  );
  CREATE TABLE IF NOT EXISTS sessions_cache (
    id TEXT PRIMARY KEY, student_id TEXT NOT NULL, tanggal TEXT NOT NULL,
    materi TEXT NOT NULL, skor INTEGER NOT NULL, catatan TEXT
  );
  CREATE TABLE IF NOT EXISTS outbox (
    id TEXT PRIMARY KEY, student_id TEXT NOT NULL, tanggal TEXT NOT NULL,
    materi TEXT NOT NULL, skor INTEGER NOT NULL, catatan TEXT, dibuat TEXT NOT NULL
  );
`);

export type Murid = { id: string; nama: string; kelas: string; mapel: string; target?: string | null };
export type JadwalRow = {
  id: string; hari: number; jam_mulai: string; student_id: string;
  students: { nama: string; mapel: string } | null;
};
export type SesiRow = {
  id: string; tanggal: string; materi: string; skor: number;
  catatan: string | null; pending?: boolean;
};
export type Antrean = {
  id: string; student_id: string; tanggal: string; materi: string; skor: number; catatan: string | null;
};

// ---------- murid ----------
export function simpanMurid(rows: Murid[]) {
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM students_cache');
    for (const r of rows) {
      db.runSync(
        'INSERT INTO students_cache (id, nama, kelas, mapel, target) VALUES (?, ?, ?, ?, ?)',
        [r.id, r.nama, r.kelas, r.mapel, r.target ?? null]
      );
    }
  });
}
export function bacaMurid(): Murid[] {
  return db.getAllSync<Murid>('SELECT id, nama, kelas, mapel, target FROM students_cache ORDER BY nama');
}

// ---------- jadwal ----------
export function simpanJadwal(rows: JadwalRow[]) {
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM schedules_cache');
    for (const r of rows) {
      db.runSync(
        'INSERT INTO schedules_cache (id, hari, jam_mulai, student_id, nama, mapel) VALUES (?, ?, ?, ?, ?, ?)',
        [r.id, r.hari, r.jam_mulai, r.student_id, r.students?.nama ?? null, r.students?.mapel ?? null]
      );
    }
  });
}
export function bacaJadwal() {
  return db
    .getAllSync<{ id: string; hari: number; jam_mulai: string; nama: string | null; mapel: string | null }>(
      'SELECT id, hari, jam_mulai, nama, mapel FROM schedules_cache ORDER BY jam_mulai'
    )
    .map((r) => ({
      id: r.id,
      hari: r.hari,
      jam_mulai: r.jam_mulai,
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
export function simpanSesi(studentId: string, rows: SesiRow[]) {
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM sessions_cache WHERE student_id = ?', [studentId]);
    for (const r of rows) {
      db.runSync(
        'INSERT OR REPLACE INTO sessions_cache (id, student_id, tanggal, materi, skor, catatan) VALUES (?, ?, ?, ?, ?, ?)',
        [r.id, studentId, r.tanggal, r.materi, r.skor, r.catatan ?? null]
      );
    }
  });
}
export function gabungSesi(studentId: string): SesiRow[] {
  const server = db.getAllSync<SesiRow>(
    'SELECT id, tanggal, materi, skor, catatan FROM sessions_cache WHERE student_id = ?', [studentId]
  );
  const antre = db
    .getAllSync<SesiRow>(
      'SELECT id, tanggal, materi, skor, catatan FROM outbox WHERE student_id = ?', [studentId]
    )
    .map((r) => ({ ...r, pending: true }));
  return [...antre, ...server].sort((a, b) => (a.tanggal < b.tanggal ? 1 : a.tanggal > b.tanggal ? -1 : 0));
}

// ---------- antrean kirim ----------
export function simpanKeAntrean(r: Antrean) {
  db.runSync(
    'INSERT OR REPLACE INTO outbox (id, student_id, tanggal, materi, skor, catatan, dibuat) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [r.id, r.student_id, r.tanggal, r.materi, r.skor, r.catatan ?? null, new Date().toISOString()]
  );
}
export function bacaAntrean(): Antrean[] {
  return db.getAllSync<Antrean>(
    'SELECT id, student_id, tanggal, materi, skor, catatan FROM outbox ORDER BY dibuat'
  );
}
export function hapusAntrean(id: string) {
  db.runSync('DELETE FROM outbox WHERE id = ?', [id]);
}

// ---------- lain-lain ----------
export function punyaDataLokal(): boolean {
  const r = db.getFirstSync<{ n: number }>('SELECT COUNT(*) AS n FROM students_cache');
  return (r?.n ?? 0) > 0;
}
// panggil saat logout (sesuai M9 di laporan: data lokal dihapus saat logout)
export function hapusSemuaLokal() {
  db.execSync(
    'DELETE FROM students_cache; DELETE FROM schedules_cache; DELETE FROM sessions_cache; DELETE FROM outbox;'
  );
}