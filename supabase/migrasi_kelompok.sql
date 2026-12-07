-- CatatLes: murid privat dan non-privat (kelompok).
-- Jalankan SEKALI di Supabase Dashboard > SQL Editor, SETELAH migrasi_lembaga.sql. Aman dijalankan ulang.
--
-- Aturannya:
--   * murid tanpa kelompok  = privat
--   * murid dengan kelompok = non-privat (mis. kelompok "Kelas 7", "Kelas 8")
--   * tiap kelompok punya batas jumlah murid (bawaan dan paling banyak 10)
-- Murid yang sudah ada otomatis dianggap privat.

create table if not exists public.kelompok (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nama text not null check (char_length(btrim(nama)) between 1 and 60),
  maks integer not null default 10 check (maks between 1 and 10),
  dibuat timestamptz not null default now()
);
create index if not exists kelompok_tutor_idx on public.kelompok (tutor_id);

-- kelompok dihapus -> muridnya kembali menjadi privat
alter table public.students
  add column if not exists kelompok_id uuid references public.kelompok (id) on delete set null;
create index if not exists students_kelompok_idx on public.students (kelompok_id);

alter table public.kelompok enable row level security;

drop policy if exists "kelompok: tutor mengelola miliknya" on public.kelompok;
create policy "kelompok: tutor mengelola miliknya" on public.kelompok
  for all to authenticated
  using (tutor_id = (select auth.uid()))
  with check (tutor_id = (select auth.uid()));

drop policy if exists "admin lembaga melihat kelompok tutornya" on public.kelompok;
create policy "admin lembaga melihat kelompok tutornya" on public.kelompok
  for select to authenticated
  using (public.tutor_binaan_saya(tutor_id));

grant select, insert, update, delete on public.kelompok to authenticated;

-- Batas murid dijaga di server, jadi tetap berlaku walau dua HP menambah murid bersamaan.
create or replace function public.cek_kelompok_murid() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_tutor uuid;
  v_maks integer;
  v_isi integer;
begin
  if new.kelompok_id is null then return new; end if;
  if tg_op = 'UPDATE' and new.kelompok_id is not distinct from old.kelompok_id then return new; end if;

  -- kunci baris kelompok supaya hitungan tidak balapan
  select k.tutor_id, k.maks into v_tutor, v_maks
  from public.kelompok k where k.id = new.kelompok_id for update;

  if v_tutor is null or v_tutor <> new.tutor_id then
    raise exception 'Kelompok tidak ditemukan.';
  end if;

  select count(*) into v_isi
  from public.students s where s.kelompok_id = new.kelompok_id and s.id <> new.id;
  if v_isi >= v_maks then
    raise exception 'Kelompok sudah penuh (maksimal % murid).', v_maks;
  end if;
  return new;
end $$;

-- Maksimal murid boleh diubah, tapi tidak boleh di bawah jumlah murid yang sudah ada.
create or replace function public.cek_maks_kelompok() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  v_isi integer;
begin
  select count(*) into v_isi from public.students s where s.kelompok_id = new.id;
  if new.maks < v_isi then
    raise exception 'Kelompok ini sudah berisi % murid, maksimalnya tidak bisa di bawah itu.', v_isi;
  end if;
  return new;
end $$;

drop trigger if exists cek_maks_kelompok on public.kelompok;
create trigger cek_maks_kelompok
  before update of maks on public.kelompok
  for each row execute function public.cek_maks_kelompok();

drop trigger if exists cek_kelompok_murid on public.students;
create trigger cek_kelompok_murid
  before insert or update of kelompok_id on public.students
  for each row execute function public.cek_kelompok_murid();
