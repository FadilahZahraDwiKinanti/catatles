-- CatatLes: absensi murid per pertemuan (hadir / tidak hadir).
-- Jalankan SEKALI di Supabase Dashboard > SQL Editor. Aman dijalankan ulang.
--
-- Aturannya:
--   * hadir       = wajib ada materi dan skor (seperti sebelumnya)
--   * tidak hadir = tanpa skor; materi boleh kosong; alasan ditulis di catatan
-- Catatan pertemuan yang sudah ada otomatis dianggap hadir.

alter table public.sessions add column if not exists hadir boolean not null default true;
alter table public.sessions alter column skor drop not null;
alter table public.sessions alter column materi drop not null;

alter table public.sessions drop constraint if exists sessions_hadir_cek;
alter table public.sessions add constraint sessions_hadir_cek check (
  (hadir and skor is not null and materi is not null)
  or (not hadir and skor is null)
);
