-- CatatLes: DATA DEMO
-- Jalankan di Supabase Dashboard > SQL Editor, SETELAH migrasi_lembaga.sql, migrasi_kelompok.sql,
-- dan migrasi_absensi.sql.
-- Boleh dijalankan ulang: tiap kali dijalankan, data lama dihapus lalu diisi data demo baru.
--
-- BAGIAN 1 menghapus SEMUA data aplikasi (murid, pertemuan, jadwal, kelompok, lampiran,
-- tempat les, anggota tempat les) milik SEMUA akun, plus akun demo @catatles.test.
-- Akun lain (yang bukan @catatles.test) tidak dihapus, hanya datanya yang kosong.
-- Tabel holidays (hari libur) tidak diubah.
-- File lampiran di Storage (bucyaket "lampiran") TIDAK ikut terhapus: hapus lewat Dashboard > Storage.
--
-- BAGIAN 2 membuat data demo yang tanggalnya mengikuti hari ini (riwayat 2-5 bulan ke belakang
-- sampai kemarin, jadwal mingguan tetap jalan ke depan):
--   * Tempat les "Bimbel Cahaya Ilmu": 1 admin + 4 tutor
--   * 1 tutor mandiri (tanpa tempat les)
--   * 54 murid (privat dan non-privat), 5 kelompok, jadwal mingguan, ~750 catatan pertemuan
--     (sekitar 8% di antaranya murid tidak hadir)
--
-- Akun demo (semua sandinya: Demo12345)
--   ratna@catatles.test  Admin  - Bimbel Cahaya Ilmu
--   andi@catatles.test   Tutor  - Matematika SMP/SMA
--   sari@catatles.test   Tutor  - Bahasa Inggris
--   budi@catatles.test   Tutor  - Fisika, Kimia, IPA
--   nadia@catatles.test  Tutor  - Calistung dan SD
--   dimas@catatles.test  Tutor mandiri - Matematika privat

-- Semua dijalankan sebagai SATU perintah (satu blok do) supaya tabel bantu tidak hilang
-- di tengah jalan dan semuanya batal bila ada yang gagal.
do $$
declare
  -- catatan tutor, dipilih acak sesuai tinggi-rendahnya skor
  c_tinggi text[] := array[
    'Paham konsep dengan cepat, soal HOTS sudah bisa dikerjakan sendiri.',
    'Mantap, hampir semua soal benar. Tinggal jaga ketelitian.',
    'Sudah lancar, minggu depan lanjut ke materi berikutnya.',
    'Bisa menjelaskan ulang caranya dengan bahasa sendiri. Bagus!',
    'Pengerjaan makin cepat, 20 soal selesai dalam 35 menit.',
    'Nilai stabil tinggi, siap ikut try out.',
    'Aktif bertanya dan PR dikerjakan lengkap.'
  ];
  c_sedang text[] := array[
    'Konsep sudah masuk, tapi masih sering salah hitung di langkah akhir.',
    'Perlu latihan soal cerita lebih banyak. PR: 10 soal dari buku paket.',
    'Lebih fokus dibanding minggu lalu. Pertahankan.',
    'Masih ragu di tipe soal baru, sudah dibahas ulang dengan 2 contoh.',
    'Ada kemajuan, rumus mulai hafal.',
    'Datang terlambat 10 menit, tapi materi tetap selesai.',
    'PR minggu lalu dikerjakan lengkap, tinggal perbaiki cara penulisan.',
    'Sudah bisa soal dasar, soal level menengah masih perlu dibimbing.'
  ];
  -- alasan murid tidak hadir
  c_absen text[] := array[
    'Sakit demam, izin lewat WA orang tua.',
    'Izin acara keluarga.',
    'Ada kegiatan sekolah sampai sore (latihan pramuka).',
    'Tidak ada kabar, sudah ditanyakan ke orang tua.',
    'Ujian praktik di sekolah, minta diganti minggu depan.',
    'Sakit flu, istirahat di rumah.',
    'Pulang kampung, izin satu minggu.'
  ];
  c_rendah text[] := array[
    'Masih bingung di konsep dasar, minggu depan diulang dengan contoh lebih sederhana.',
    'Kurang fokus, kelihatan capek pulang sekolah. Sudah dikabari ke orang tua.',
    'PR belum dikerjakan. Diberi latihan tambahan 5 soal.',
    'Banyak soal kosong karena kehabisan waktu, perlu latihan manajemen waktu.',
    'Salah konsep di tanda negatif, sudah dibetulkan bersama.',
    'Perlu pendampingan lebih, disarankan tambah 1 sesi per minggu.'
  ];
  v_lembaga uuid;
  v_nama_lembaga text := 'Bimbel Cahaya Ilmu';
  v_sabtu date := current_date + (6 - extract(isodow from current_date)::int + 7) % 7;
  t record;
  r record;
  v_id uuid;
begin
  perform setseed(0.2026);

-- =====================================================================
-- BAGIAN 1: hapus data lama
-- =====================================================================
delete from public.attachments;
delete from public.schedule_exceptions;
delete from public.schedules;
delete from public.sessions;
delete from public.students;
delete from public.kelompok;
delete from public.anggota_lembaga;
delete from public.lembaga;
delete from auth.users where email like '%@catatles.test';

-- =====================================================================
-- BAGIAN 2: data demo baru
-- =====================================================================

-- ---------- akun ----------
drop table if exists demo_tutor;
create temp table demo_tutor (
  kunci text primary key,
  nama text not null,
  email text not null,
  peran text not null, -- admin | tutor | mandiri
  id uuid
) on commit drop;

insert into demo_tutor (kunci, nama, email, peran) values
  ('ratna', 'Ratna Kusumawati', 'ratna@catatles.test', 'admin'),
  ('andi',  'Andi Pratama',     'andi@catatles.test',  'tutor'),
  ('sari',  'Sari Wulandari',   'sari@catatles.test',  'tutor'),
  ('budi',  'Budi Santoso',     'budi@catatles.test',  'tutor'),
  ('nadia', 'Nadia Putri',      'nadia@catatles.test', 'tutor'),
  ('dimas', 'Dimas Saputra',    'dimas@catatles.test', 'mandiri');

-- ---------- kelompok non-privat ----------
drop table if exists demo_kelompok;
create temp table demo_kelompok (
  kunci text primary key,
  tutor text not null,
  nama text not null,
  maks int not null,
  kelas text not null,
  mapel text not null,
  hari int not null,      -- 1 = Senin ... 7 = Minggu
  jam time not null,
  durasi int not null,
  materi text not null,   -- kunci daftar materi
  minggu int not null,    -- sudah berjalan berapa minggu
  tempat text,
  id uuid
) on commit drop;

insert into demo_kelompok (kunci, tutor, nama, maks, kelas, mapel, hari, jam, durasi, materi, minggu, tempat) values
  ('tka9',    'andi',  'Kelas 9 · Persiapan TKA', 8, '9 SMP',  'Matematika',     4, '18:30', 90,  'mat9',    16, null),
  ('eng7',    'sari',  'English Kelas 7',         6, '7 SMP',  'Bahasa Inggris', 4, '15:30', 90,  'ing-smp', 14, null),
  ('fis11',   'budi',  'Fisika Kelas 11',         6, '11 SMA', 'Fisika',         3, '19:00', 90,  'fis11',   15, null),
  ('calis',   'nadia', 'Calistung TK B',          5, 'TK B',   'Calistung',      6, '08:00', 60,  'calis',   13, null),
  ('utbk',    'dimas', 'UTBK Intensif',           6, '12 SMA', 'Matematika',     4, '19:00', 120, 'mat12',   12, 'Perpustakaan Kota · Ruang Diskusi 2');

-- ---------- murid ----------
-- Murid kelompok: kelas, mapel, jadwal, dan materi mengikuti kelompoknya.
drop table if exists demo_murid;
create temp table demo_murid (
  tutor text not null,
  nama text not null,
  kelas text,
  mapel text,
  target text,
  tempat text,
  kelompok text,
  hari int,
  jam time,
  durasi int,
  materi text,
  skor_awal int not null,
  kenaikan numeric not null, -- perubahan skor rata-rata per pertemuan
  minggu int,
  tryout boolean not null default false, -- dapat jadwal try out tambahan Sabtu depan
  mulai date,
  id uuid
) on commit drop;

insert into demo_murid (tutor, nama, kelas, mapel, target, tempat, kelompok, hari, jam, durasi, materi, skor_awal, kenaikan, minggu, tryout) values
  -- Andi Pratama (Matematika)
  ('andi', 'Rizky Ramadhan',     '9 SMP',  'Matematika', 'Nilai TKA Matematika minimal 85', null, null, 1, '15:30', 90, 'mat9',  62, 1.4, 18, false),
  ('andi', 'Aulia Rahmawati',    '12 SMA', 'Matematika', 'Lolos SNBT FTI ITB',             null, null, 1, '19:00', 90, 'mat12', 70, 0.9, 20, true),
  ('andi', 'Fajar Nugroho',      '8 SMP',  'Matematika', 'Remedial UTS tuntas',            null, null, 2, '16:00', 60, 'mat8',  55, 1.6, 12, false),
  ('andi', 'Nabila Azzahra',     '11 SMA', 'Matematika', 'Masuk 5 besar di kelas',         null, null, 3, '15:30', 90, 'mat11', 74, 0.7, 16, false),
  ('andi', 'Kevin Hartono',      '10 SMA', 'Matematika', 'Siap OSN Matematika kabupaten',  null, null, 3, '19:00', 90, 'mat10', 80, 0.6, 14, false),
  ('andi', 'Salsabila Putri',    '7 SMP',  'Matematika', null,                             null, null, 4, '16:00', 60, 'mat7',  66, 1.0, 10, false),
  ('andi', 'Muhammad Iqbal',     '12 SMA', 'Matematika', 'Skor UTBK PK minimal 650',       null, null, 5, '19:00', 90, 'mat12', 64, 1.1, 18, false),
  ('andi', 'Tiara Anggraini',    '9 SMP',  'Matematika', 'Diterima di SMA negeri favorit', null, null, 6, '09:00', 90, 'mat9',  71, 0.5, 15, false),
  ('andi', 'Daffa Alfarizi',     null, null, 'Nilai TKA minimal 80', null, 'tka9', null, null, null, null, 60, 1.3, null, false),
  ('andi', 'Keisha Amanda',      null, null, null,                   null, 'tka9', null, null, null, null, 72, 0.8, null, false),
  ('andi', 'Raka Aditya',        null, null, null,                   null, 'tka9', null, null, null, null, 54, 1.5, null, false),
  ('andi', 'Naura Salsabila',    null, null, 'Nilai TKA minimal 85', null, 'tka9', null, null, null, null, 78, 0.6, null, false),
  ('andi', 'Bima Setiawan',      null, null, null,                   null, 'tka9', null, null, null, null, 58, 0.9, null, false),
  ('andi', 'Alya Maharani',      null, null, null,                   null, 'tka9', null, null, null, null, 67, 1.1, null, false),

  -- Sari Wulandari (Bahasa Inggris)
  ('sari', 'Clarissa Wijaya',    '11 SMA', 'Bahasa Inggris', 'TOEFL ITP minimal 550',           null, null, 1, '16:00', 90, 'ing-sma', 72, 0.8, 16, false),
  ('sari', 'Arkan Maulana',      '5 SD',   'Bahasa Inggris', null,                              null, null, 2, '15:00', 60, 'ing-sd',  68, 1.0, 14, false),
  ('sari', 'Putri Ayu Lestari',  '8 SMP',  'Bahasa Inggris', 'Nilai rapor minimal 85',          null, null, 2, '16:30', 60, 'ing-smp', 70, 0.9, 12, false),
  ('sari', 'Jonathan Sitorus',   '12 SMA', 'Bahasa Inggris', 'UTBK Literasi B. Inggris 700+',   null, null, 3, '16:00', 90, 'ing-sma', 76, 0.7, 19, false),
  ('sari', 'Hana Safitri',       '6 SD',   'Bahasa Inggris', 'Berani speaking di depan kelas',  null, null, 5, '15:30', 60, 'ing-sd',  63, 1.3, 10, false),
  ('sari', 'Reza Firmansyah',    '10 SMA', 'Bahasa Inggris', null,                              null, null, 6, '10:00', 90, 'ing-sma', 58, 1.2, 13, false),
  ('sari', 'Farel Ardiansyah',   null, null, null,                         null, 'eng7', null, null, null, null, 64, 1.0, null, false),
  ('sari', 'Citra Larasati',     null, null, 'Nilai rapor minimal 85',     null, 'eng7', null, null, null, null, 75, 0.7, null, false),
  ('sari', 'Yoga Prasetya',      null, null, null,                         null, 'eng7', null, null, null, null, 57, 1.4, null, false),
  ('sari', 'Intan Permatasari',  null, null, null,                         null, 'eng7', null, null, null, null, 70, 0.8, null, false),
  ('sari', 'Rafi Hidayat',       null, null, null,                         null, 'eng7', null, null, null, null, 61, 0.2, null, false),

  -- Budi Santoso (Fisika, Kimia, IPA)
  ('budi', 'Galih Saputra',      '11 SMA', 'Fisika', 'Nilai UAS Fisika minimal 80',  null, null, 1, '16:00', 90, 'fis11', 60, 1.3, 17, false),
  ('budi', 'Melati Kusuma',      '12 SMA', 'Kimia',  'Lolos SNBT Farmasi UGM',       null, null, 2, '19:00', 90, 'kim12', 68, 1.0, 18, false),
  ('budi', 'Yusuf Hakim',        '10 SMA', 'Fisika', null,                           null, null, 3, '16:00', 90, 'fis10', 65, 0.8, 11, false),
  ('budi', 'Laras Ayuningtyas',  '8 SMP',  'IPA',    null,                           null, null, 4, '16:00', 60, 'ipa8',  76, -0.4, 9, false),
  ('budi', 'Anisa Fitriani',     '11 SMA', 'Kimia',  'Remedial stoikiometri tuntas', null, null, 5, '16:00', 90, 'kim11', 52, 1.8, 13, false),
  ('budi', 'Bagas Wicaksono',    '12 SMA', 'Fisika', 'Masuk Teknik Mesin',           null, null, 6, '13:00', 90, 'fis12', 71, 0.6, 20, false),
  ('budi', 'Hendra Gunawan',     null, null, null,                         null, 'fis11', null, null, null, null, 63, 1.0, null, false),
  ('budi', 'Rina Marlina',       null, null, 'Nilai rapor Fisika 85',      null, 'fis11', null, null, null, null, 74, 0.7, null, false),
  ('budi', 'Aditya Kurniawan',   null, null, null,                         null, 'fis11', null, null, null, null, 56, 1.2, null, false),
  ('budi', 'Sekar Arum',         null, null, null,                         null, 'fis11', null, null, null, null, 69, 0.9, null, false),

  -- Nadia Putri (Calistung dan SD)
  ('nadia', 'Kenzo Alvaro',      'TK B', 'Calistung',  'Lancar membaca sebelum masuk SD', null, null, 1, '14:00', 60, 'calis',   55, 2.0, 14, false),
  ('nadia', 'Aisyah Humaira',    '1 SD', 'Calistung',  null,                              null, null, 2, '14:00', 60, 'calis',   60, 1.6, 12, false),
  ('nadia', 'Rafa Pradipta',     '3 SD', 'Matematika', 'Hafal perkalian 1 sampai 10',     null, null, 2, '15:30', 60, 'mat-sd',  64, 1.5, 15, false),
  ('nadia', 'Shafa Maulida',     '4 SD', 'Matematika', null,                              null, null, 3, '14:00', 60, 'mat-sd',  72, 0.8, 10, false),
  ('nadia', 'Arsyad Fadillah',   '6 SD', 'Matematika', 'Nilai TKA SD minimal 80',         null, null, 4, '14:00', 60, 'mat-sd6', 66, 1.1, 16, false),
  ('nadia', 'Queenza Nathania',  '5 SD', 'IPAS',       null,                              null, null, 5, '14:00', 60, 'ipas',    75, 0.5, 8,  false),
  ('nadia', 'Abizar Malik',      null, null, null, null, 'calis', null, null, null, null, 50, 2.2, null, false),
  ('nadia', 'Kanaya Putri',      null, null, null, null, 'calis', null, null, null, null, 62, 1.7, null, false),
  ('nadia', 'Elvano Rizky',      null, null, null, null, 'calis', null, null, null, null, 48, 1.9, null, false),
  ('nadia', 'Mikha Aurelia',     null, null, null, null, 'calis', null, null, null, null, 58, 1.5, null, false),

  -- Dimas Saputra (tutor mandiri, Matematika privat)
  ('dimas', 'Gabriel Tanoto',    '12 SMA', 'Matematika', 'Skor UTBK PK 700+',    'Rumah murid · Sukajadi', null, 1, '19:30', 90, 'mat12', 78, 0.6, 16, true),
  ('dimas', 'Kayla Prameswari',  '10 SMA', 'Matematika', null,                   'Online (Google Meet)',   null, 2, '16:00', 90, 'mat10', 61, 1.2, 12, false),
  ('dimas', 'Fikri Haikal',      '9 SMP',  'Matematika', 'Masuk SMA negeri',     'Rumah murid · Antapani', null, 3, '16:00', 90, 'mat9',  57, 1.5, 15, false),
  ('dimas', 'Olivia Hartanto',   '11 SMA', 'Matematika', 'Nilai rapor minimal 85','Rumah murid · Dago',    null, 5, '19:00', 90, 'mat11', 69, 0.3, 14, false),
  ('dimas', 'Naufal Rasyid',     '8 SMP',  'Matematika', null,                   'Online (Zoom)',          null, 6, '15:00', 60, 'mat8',  70, 0.9, 9,  false),
  ('dimas', 'Vania Putri',       null, null, 'Lolos SNBT Kedokteran', null, 'utbk', null, null, null, null, 73, 0.8, null, false),
  ('dimas', 'Ilham Akbar',       null, null, null,                    null, 'utbk', null, null, null, null, 65, 1.1, null, false),
  ('dimas', 'Dinda Paramitha',   null, null, 'Skor UTBK 650+',        null, 'utbk', null, null, null, null, 70, 0.9, null, false),
  ('dimas', 'Rendi Kurnia',      null, null, null,                    null, 'utbk', null, null, null, null, 59, 1.3, null, false);

-- isi data murid kelompok dari kelompoknya
update demo_murid m set
  kelas = k.kelas, mapel = k.mapel, hari = k.hari, jam = k.jam, durasi = k.durasi,
  materi = k.materi, minggu = k.minggu, tempat = coalesce(m.tempat, k.tempat)
from demo_kelompok k
where m.kelompok = k.kunci;

-- tanggal pertemuan pertama: hari jadwal pertama, `minggu` minggu yang lalu
update demo_murid set
  mulai = (current_date - minggu * 7)
        + ((hari - extract(isodow from current_date - minggu * 7)::int + 7) % 7);

-- ---------- materi per pertemuan (berurutan) ----------
drop table if exists demo_materi;
create temp table demo_materi (kunci text, urut int, teks text) on commit drop;

insert into demo_materi (kunci, urut, teks)
select 'mat7', n, teks from unnest(array[
  'Bilangan bulat dan operasinya', 'Pecahan dan desimal', 'Perbandingan senilai dan berbalik nilai',
  'Aritmetika sosial: untung dan rugi', 'Aritmetika sosial: diskon dan pajak', 'Himpunan dan diagram Venn',
  'Bentuk aljabar dan operasinya', 'Persamaan linear satu variabel', 'Pertidaksamaan linear satu variabel',
  'Latihan soal PTS', 'Pembahasan soal PTS', 'Garis dan sudut', 'Segiempat dan segitiga', 'Penyajian data'
]) with ordinality as x(teks, n)
union all
select 'mat8', n, teks from unnest(array[
  'Pola bilangan', 'Koordinat Kartesius', 'Relasi dan fungsi', 'Persamaan garis lurus', 'Gradien',
  'SPLDV metode substitusi', 'SPLDV metode eliminasi', 'Latihan soal PTS', 'Pembahasan soal PTS',
  'Teorema Pythagoras', 'Lingkaran: keliling dan luas', 'Garis singgung lingkaran',
  'Kubus dan balok', 'Prisma dan limas', 'Statistika: mean, median, modus'
]) with ordinality as x(teks, n)
union all
select 'mat9', n, teks from unnest(array[
  'Bilangan berpangkat', 'Bentuk akar dan merasionalkan penyebut', 'Persamaan kuadrat',
  'Fungsi kuadrat dan grafiknya', 'Transformasi geometri', 'Kesebangunan', 'Kekongruenan',
  'Tabung, kerucut, dan bola', 'Latihan TKA: bilangan', 'Latihan TKA: aljabar', 'Latihan TKA: geometri',
  'Latihan TKA: statistika dan peluang', 'Try out TKA 1', 'Pembahasan try out TKA 1',
  'Try out TKA 2', 'Pembahasan try out TKA 2', 'Latihan soal HOTS campuran', 'Review rumus cepat'
]) with ordinality as x(teks, n)
union all
select 'mat10', n, teks from unnest(array[
  'Eksponen', 'Logaritma', 'Barisan dan deret aritmetika', 'Barisan dan deret geometri',
  'Bunga, pertumbuhan, dan peluruhan', 'Vektor', 'Trigonometri: perbandingan sudut',
  'Trigonometri: aturan sinus dan cosinus', 'Latihan soal PTS', 'Pembahasan soal PTS',
  'Sistem persamaan linear tiga variabel', 'Fungsi kuadrat', 'Statistika data kelompok', 'Peluang'
]) with ordinality as x(teks, n)
union all
select 'mat11', n, teks from unnest(array[
  'Komposisi fungsi', 'Fungsi invers', 'Persamaan lingkaran', 'Statistika: ukuran penyebaran',
  'Polinomial: pembagian dan teorema sisa', 'Matriks dan determinan', 'Transformasi geometri dengan matriks',
  'Latihan soal PTS', 'Pembahasan soal PTS', 'Limit fungsi aljabar', 'Turunan fungsi aljabar',
  'Aplikasi turunan: nilai maksimum dan minimum', 'Integral tak tentu', 'Latihan soal PAS'
]) with ordinality as x(teks, n)
union all
select 'mat12', n, teks from unnest(array[
  'Dimensi tiga: jarak titik ke garis', 'Dimensi tiga: sudut antarbidang', 'Statistika data berkelompok',
  'Kombinatorika dan peluang', 'UTBK PK: aritmetika dan aljabar', 'UTBK PK: geometri',
  'UTBK PK: statistika', 'UTBK PU: penalaran induktif', 'UTBK PU: penalaran deduktif',
  'UTBK PU: penalaran kuantitatif', 'Try out UTBK 1', 'Pembahasan try out UTBK 1',
  'Latihan HOTS limit dan turunan', 'Try out UTBK 2', 'Pembahasan try out UTBK 2',
  'Strategi mengerjakan soal cepat', 'Try out UTBK 3', 'Pembahasan try out UTBK 3',
  'Review materi lemah', 'Latihan soal campuran'
]) with ordinality as x(teks, n)
union all
select 'mat-sd', n, teks from unnest(array[
  'Perkalian 1 sampai 5', 'Perkalian 6 sampai 10', 'Pembagian bersusun', 'Pecahan senilai',
  'Penjumlahan pecahan', 'Pengukuran waktu', 'Satuan panjang dan berat', 'Latihan soal PTS',
  'Keliling bangun datar', 'Luas persegi dan persegi panjang', 'KPK dan FPB', 'Soal cerita campuran',
  'Pembulatan dan penaksiran', 'Membaca diagram batang', 'Latihan soal PAS'
]) with ordinality as x(teks, n)
union all
select 'mat-sd6', n, teks from unnest(array[
  'Operasi bilangan bulat negatif', 'Pecahan, desimal, dan persen', 'Perbandingan dan skala', 'Debit',
  'Kecepatan, jarak, dan waktu', 'Luas lingkaran', 'Volume kubus dan balok', 'Volume tabung',
  'Modus dan median', 'Latihan TKA SD: bilangan', 'Latihan TKA SD: geometri',
  'Latihan TKA SD: data', 'Try out TKA SD', 'Pembahasan try out TKA SD', 'Latihan soal cerita', 'Review materi lemah'
]) with ordinality as x(teks, n)
union all
select 'calis', n, teks from unnest(array[
  'Mengenal huruf vokal', 'Huruf konsonan b, d, p', 'Membaca suku kata', 'Membaca kata dua suku kata',
  'Menebalkan dan menulis huruf', 'Membaca kalimat pendek', 'Berhitung 1 sampai 20',
  'Penjumlahan sampai 10', 'Pengurangan sampai 10', 'Membaca cerita bergambar',
  'Dikte kata sederhana', 'Membaca dan menjawab pertanyaan', 'Menulis nama sendiri dan nama hari',
  'Penjumlahan sampai 20'
]) with ordinality as x(teks, n)
union all
select 'ipas', n, teks from unnest(array[
  'Wujud zat dan perubahannya', 'Gaya dan gerak', 'Energi dan perubahannya', 'Rangkaian listrik sederhana',
  'Siklus air', 'Latihan soal PTS', 'Ekosistem dan rantai makanan', 'Organ pernapasan manusia',
  'Keragaman budaya Indonesia', 'Latihan soal PAS'
]) with ordinality as x(teks, n)
union all
select 'ipa8', n, teks from unnest(array[
  'Gerak lurus', 'Hukum Newton', 'Usaha dan pesawat sederhana', 'Struktur dan fungsi jaringan tumbuhan',
  'Latihan soal PTS', 'Sistem pencernaan', 'Zat aditif dan adiktif', 'Sistem peredaran darah',
  'Tekanan zat', 'Latihan soal PAS'
]) with ordinality as x(teks, n)
union all
select 'ing-sd', n, teks from unnest(array[
  'Greetings and introducing myself', 'Numbers 1-100', 'Colours and shapes', 'Things in the classroom',
  'My family', 'Daily activities', 'Telling the time', 'Days and months', 'Animals and their habitats',
  'Simple present tense', 'Describing people', 'Mini speaking practice', 'Reading short stories', 'Spelling bee practice'
]) with ordinality as x(teks, n)
union all
select 'ing-smp', n, teks from unnest(array[
  'Simple present tense', 'Present continuous tense', 'Descriptive text: people', 'Descriptive text: places',
  'Simple past tense', 'Recount text: holiday', 'Latihan soal PTS', 'Comparative and superlative',
  'Procedure text', 'Notice and announcement', 'Asking and giving opinion', 'Reading comprehension practice',
  'Listening practice', 'Latihan soal PAS'
]) with ordinality as x(teks, n)
union all
select 'ing-sma', n, teks from unnest(array[
  'Analytical exposition text', 'Hortatory exposition text', 'Passive voice', 'Conditional sentences type 1-3',
  'Reported speech', 'Narrative text', 'Explanation text', 'TOEFL structure: subject-verb agreement',
  'TOEFL structure: relative clause', 'TOEFL reading: main idea', 'TOEFL listening: short conversations',
  'UTBK literasi B. Inggris: inference', 'Vocabulary in context', 'Argumentative essay writing',
  'Try out TOEFL ITP', 'Pembahasan try out TOEFL ITP', 'Speaking: presentation practice', 'Review grammar campuran',
  'TOEFL reading: inference questions', 'Latihan soal campuran'
]) with ordinality as x(teks, n)
union all
select 'fis10', n, teks from unnest(array[
  'Besaran dan satuan', 'Pengukuran dan angka penting', 'Vektor', 'Gerak lurus beraturan', 'GLBB',
  'Gerak vertikal', 'Latihan soal PTS', 'Pembahasan soal PTS', 'Energi terbarukan', 'Pemanasan global',
  'Latihan soal PAS', 'Pembahasan soal PAS'
]) with ordinality as x(teks, n)
union all
select 'fis11', n, teks from unnest(array[
  'Dinamika rotasi: torsi', 'Momen inersia', 'Kesetimbangan benda tegar', 'Elastisitas dan hukum Hooke',
  'Fluida statis: tekanan hidrostatis', 'Hukum Archimedes', 'Latihan soal PTS', 'Pembahasan soal PTS',
  'Fluida dinamis: asas Bernoulli', 'Suhu dan kalor', 'Teori kinetik gas', 'Termodinamika',
  'Latihan soal PAS', 'Pembahasan soal PAS', 'Review materi lemah', 'Latihan soal HOTS'
]) with ordinality as x(teks, n)
union all
select 'fis12', n, teks from unnest(array[
  'Listrik arus searah', 'Rangkaian hambatan seri dan paralel', 'Hukum Kirchhoff', 'Hukum Coulomb',
  'Medan listrik dan potensial', 'Kapasitor', 'Medan magnet', 'Induksi elektromagnetik', 'Arus bolak-balik',
  'Latihan soal PTS', 'Pembahasan soal PTS', 'Efek fotolistrik', 'Relativitas khusus',
  'Latihan soal ujian mandiri', 'Try out ujian mandiri', 'Pembahasan try out ujian mandiri',
  'Review materi lemah', 'Latihan soal campuran', 'Fisika inti dan radioaktivitas', 'Latihan soal HOTS'
]) with ordinality as x(teks, n)
union all
select 'kim11', n, teks from unnest(array[
  'Struktur atom dan konfigurasi elektron', 'Ikatan kimia', 'Bentuk molekul (VSEPR)', 'Stoikiometri: konsep mol',
  'Stoikiometri: pereaksi pembatas', 'Latihan soal stoikiometri', 'Termokimia', 'Laju reaksi',
  'Kesetimbangan kimia', 'Asam dan basa', 'Latihan soal PAS', 'Pembahasan soal PAS', 'Review stoikiometri'
]) with ordinality as x(teks, n)
union all
select 'kim12', n, teks from unnest(array[
  'Sifat koligatif larutan', 'Reaksi redoks dan penyetaraan', 'Sel volta', 'Elektrolisis dan hukum Faraday',
  'Kimia unsur golongan utama', 'Latihan soal PTS', 'Pembahasan soal PTS', 'Senyawa karbon: gugus fungsi',
  'Benzena dan turunannya', 'Makromolekul', 'Latihan soal ujian mandiri', 'Try out ujian mandiri',
  'Pembahasan try out ujian mandiri', 'Review materi lemah', 'Latihan soal HOTS', 'Latihan soal campuran',
  'Try out ujian mandiri 2', 'Pembahasan try out ujian mandiri 2'
]) with ordinality as x(teks, n);

  if v_sabtu = current_date then v_sabtu := v_sabtu + 7; end if;

  -- ---------- akun login ----------
  for t in select * from demo_tutor loop
    v_id := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new,
      email_change_token_current, phone_change, phone_change_token, reauthentication_token
    ) values (
      '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', t.email,
      extensions.crypt('Demo12345', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('nama', t.nama, 'email_verified', true),
      now() - interval '6 months', now(),
      '', '', '', '', '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (
      gen_random_uuid(), v_id, v_id::text, 'email',
      jsonb_build_object('sub', v_id::text, 'email', t.email, 'email_verified', true, 'phone_verified', false),
      now(), now() - interval '6 months', now()
    );
    update demo_tutor set id = v_id where kunci = t.kunci;
  end loop;

  -- ---------- tempat les ----------
  insert into public.lembaga (nama, dibuat) values (v_nama_lembaga, now() - interval '6 months')
  returning id into v_lembaga;
  insert into public.anggota_lembaga (user_id, lembaga_id, peran, nama, email, dibuat)
  select id, v_lembaga, peran, nama, email,
         now() - interval '6 months' + (case when peran = 'admin' then 0 else 2 end) * interval '1 day'
  from demo_tutor where peran in ('admin', 'tutor');

  -- ---------- data tiap tutor ----------
  -- Data ditulis seolah-olah oleh tutor itu sendiri: auth.uid() diarahkan ke id tutor,
  -- jadi kolom tutor_id terisi otomatis persis seperti saat tutor menambah data dari aplikasi.
  for t in select * from demo_tutor where peran in ('tutor', 'mandiri') order by kunci loop
    perform set_config('request.jwt.claim.sub', t.id::text, true);
    perform set_config('request.jwt.claims', json_build_object('sub', t.id, 'role', 'authenticated')::text, true);

    -- kelompok
    for r in select * from demo_kelompok where tutor = t.kunci loop
      insert into public.kelompok (nama, maks) values (r.nama, r.maks) returning id into v_id;
      update demo_kelompok set id = v_id where kunci = r.kunci;
    end loop;

    -- murid
    for r in
      select m.*, k.id as kelompok_id
      from demo_murid m left join demo_kelompok k on k.kunci = m.kelompok
      where m.tutor = t.kunci
    loop
      insert into public.students (nama, kelas, mapel, tempat_les, target, persetujuan_ortu, kelompok_id)
      values (
        r.nama, r.kelas, r.mapel,
        case when t.peran = 'tutor' then v_nama_lembaga else r.tempat end,
        r.target, true, r.kelompok_id
      )
      returning id into v_id;
      update demo_murid set id = v_id where tutor = t.kunci and nama = r.nama;
    end loop;

    -- jadwal mingguan
    insert into public.schedules (student_id, hari, jam_mulai, durasi_menit, berulang, tanggal_mulai, tanggal_selesai)
    select id, hari, jam, durasi, true, mulai, null
    from demo_murid where tutor = t.kunci;

    -- jadwal sekali: try out tambahan Sabtu depan
    insert into public.schedules (student_id, hari, jam_mulai, durasi_menit, berulang, tanggal_mulai, tanggal_selesai)
    select id, 6, '13:00'::time, 120, false, v_sabtu, null
    from demo_murid where tutor = t.kunci and tryout;

    -- satu murid privat izin minggu depan (tanggal itu dihapus dari jadwal berulangnya)
    insert into public.schedule_exceptions (schedule_id, tanggal)
    select s.id,
           current_date + ((m.hari - extract(isodow from current_date)::int + 7) % 7) + 7
    from demo_murid m
    join public.schedules s on s.student_id = m.id and s.berulang
    where m.tutor = t.kunci and m.kelompok is null
    order by random()
    limit 1;

    -- catatan pertemuan: tiap minggu sejak mulai sampai kemarin
    -- sekitar 8% pertemuan murid tidak hadir: tanpa materi dan skor, alasannya di catatan
    insert into public.sessions (id, student_id, tanggal, hadir, materi, skor, catatan)
    select gen_random_uuid(), p.id, p.tgl, not p.absen,
           case when p.absen then null else p.materi end,
           case when p.absen then null else p.skor end,
           case
             when p.absen then
               case when random() < 0.15 then null
                    else c_absen[1 + floor(random() * array_length(c_absen, 1))::int] end
             when random() < 0.2 then null
             when p.skor >= 85 then c_tinggi[1 + floor(random() * array_length(c_tinggi, 1))::int]
             when p.skor >= 70 then c_sedang[1 + floor(random() * array_length(c_sedang, 1))::int]
             else c_rendah[1 + floor(random() * array_length(c_rendah, 1))::int]
           end
    from (
      select m.id, g.tgl::date as tgl, mt.teks as materi,
             greatest(35, least(100, round(
               m.skor_awal + m.kenaikan * (g.ke - 1) + (random() - 0.5) * 14
               - case when mt.teks ilike 'try out%' then 5 else 0 end
             )))::int as skor,
             random() < 0.08 as absen
      from demo_murid m
      cross join lateral generate_series(m.mulai, current_date - 1, interval '7 days')
        with ordinality as g(tgl, ke)
      join lateral (select count(*) as n from demo_materi where kunci = m.materi) jml on true
      join demo_materi mt on mt.kunci = m.materi and mt.urut = ((g.ke - 1) % jml.n) + 1
      where m.tutor = t.kunci
        and not exists (select 1 from public.holidays h where h.tanggal::text = to_char(g.tgl, 'YYYY-MM-DD'))
    ) p;
  end loop;

  perform set_config('request.jwt.claim.sub', '', true);
  perform set_config('request.jwt.claims', '', true);
end $$;

-- ringkasan (hasil yang tampil di SQL Editor)
select u.email,
       coalesce(a.peran, 'mandiri') as peran,
       (select count(*) from public.students s where s.tutor_id = u.id) as murid,
       (select count(*) from public.kelompok k where k.tutor_id = u.id) as kelompok,
       (select count(*) from public.sessions x join public.students s on s.id = x.student_id
         where s.tutor_id = u.id) as pertemuan,
       (select count(*) from public.schedules j join public.students s on s.id = j.student_id
         where s.tutor_id = u.id) as jadwal
from auth.users u
left join public.anggota_lembaga a on a.user_id = u.id
where u.email like '%@catatles.test'
order by a.peran nulls last, u.email;
