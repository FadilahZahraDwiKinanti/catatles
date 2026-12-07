-- CatatLes: tempat les (lembaga), admin, dan tutor binaan.
-- Jalankan SEKALI di Supabase Dashboard > SQL Editor. Aman dijalankan ulang.
--
-- Yang ditambahkan:
--   * tabel lembaga dan anggota_lembaga
--   * admin lembaga boleh MELIHAT (tidak mengubah) murid dan pertemuan milik tutor di lembaganya
--   * fungsi buat_lembaga, daftarkan_tutor, keluarkan_tutor
-- Aturan akses lama (tutor hanya melihat datanya sendiri) tidak diubah.

create table if not exists public.lembaga (
  id uuid primary key default gen_random_uuid(),
  nama text not null check (char_length(btrim(nama)) between 2 and 80),
  dibuat timestamptz not null default now()
);

create table if not exists public.anggota_lembaga (
  user_id uuid primary key references auth.users (id) on delete cascade, -- satu akun = satu lembaga
  lembaga_id uuid not null references public.lembaga (id) on delete cascade,
  peran text not null check (peran in ('admin', 'tutor')),
  nama text not null,
  email text not null,
  dibuat timestamptz not null default now()
);
create index if not exists anggota_lembaga_lembaga_idx on public.anggota_lembaga (lembaga_id);

alter table public.lembaga enable row level security;
alter table public.anggota_lembaga enable row level security;

-- ---------- fungsi bantu (security definer supaya policy tidak rekursif) ----------
create or replace function public.lembaga_saya() returns uuid
language sql stable security definer set search_path = '' as $$
  select lembaga_id from public.anggota_lembaga where user_id = auth.uid()
$$;

create or replace function public.lembaga_admin_saya() returns uuid
language sql stable security definer set search_path = '' as $$
  select lembaga_id from public.anggota_lembaga where user_id = auth.uid() and peran = 'admin'
$$;

-- true bila p_tutor adalah anggota lembaga yang saya admin-i
create or replace function public.tutor_binaan_saya(p_tutor uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.anggota_lembaga a
    where a.user_id = p_tutor and a.lembaga_id = public.lembaga_admin_saya()
  )
$$;

-- ---------- aturan akses ----------
-- Tidak ada policy insert/update/delete: perubahan hanya lewat fungsi di bawah.
drop policy if exists "anggota: lihat diri sendiri atau anggota lembaga saya" on public.anggota_lembaga;
create policy "anggota: lihat diri sendiri atau anggota lembaga saya" on public.anggota_lembaga
  for select to authenticated
  using (user_id = (select auth.uid()) or lembaga_id = (select public.lembaga_admin_saya()));

drop policy if exists "lembaga: lihat lembaga sendiri" on public.lembaga;
create policy "lembaga: lihat lembaga sendiri" on public.lembaga
  for select to authenticated
  using (id = (select public.lembaga_saya()));

drop policy if exists "admin lembaga melihat murid tutornya" on public.students;
create policy "admin lembaga melihat murid tutornya" on public.students
  for select to authenticated
  using (public.tutor_binaan_saya(tutor_id));

drop policy if exists "admin lembaga melihat pertemuan tutornya" on public.sessions;
create policy "admin lembaga melihat pertemuan tutornya" on public.sessions
  for select to authenticated
  using (public.tutor_binaan_saya(tutor_id));

-- ---------- daftar tempat les: pemanggil menjadi admin ----------
create or replace function public.buat_lembaga(p_nama text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
  v_email text;
  v_nama text;
begin
  if v_uid is null then raise exception 'Belum masuk.'; end if;
  if exists (select 1 from public.anggota_lembaga where user_id = v_uid) then
    raise exception 'Akun ini sudah terhubung ke sebuah tempat les.';
  end if;

  select u.email, coalesce(nullif(btrim(u.raw_user_meta_data ->> 'nama'), ''), u.email)
    into v_email, v_nama
  from auth.users u where u.id = v_uid;

  insert into public.lembaga (nama) values (btrim(p_nama)) returning id into v_id;
  insert into public.anggota_lembaga (user_id, lembaga_id, peran, nama, email)
  values (v_uid, v_id, 'admin', v_nama, v_email);
  return v_id;
end $$;

-- ---------- admin menghubungkan akun tutor yang BARU SAJA ia buat ----------
-- Syarat: akun dibuat < 15 menit lalu dan saat dibuat ditandai dengan id lembaga si admin.
-- Jadi admin tidak bisa "mengambil" akun orang lain lalu membaca datanya.
create or replace function public.daftarkan_tutor(p_user_id uuid, p_nama text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_lembaga uuid := public.lembaga_admin_saya();
  v_email text;
begin
  if v_lembaga is null then raise exception 'Hanya admin tempat les yang bisa menambah tutor.'; end if;

  select u.email into v_email
  from auth.users u
  where u.id = p_user_id
    and u.created_at > now() - interval '15 minutes'
    and u.raw_user_meta_data ->> 'lembaga_id' = v_lembaga::text;
  if v_email is null then raise exception 'Akun tutor tidak ditemukan atau tidak sah.'; end if;

  if exists (select 1 from public.anggota_lembaga where user_id = p_user_id) then
    raise exception 'Akun ini sudah terhubung ke sebuah tempat les.';
  end if;

  insert into public.anggota_lembaga (user_id, lembaga_id, peran, nama, email)
  values (p_user_id, v_lembaga, 'tutor', coalesce(nullif(btrim(p_nama), ''), v_email), v_email);
end $$;

-- ---------- admin melepas tutor: akun & data tutor tetap ada, admin tidak bisa melihatnya lagi ----------
create or replace function public.keluarkan_tutor(p_user_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_lembaga uuid := public.lembaga_admin_saya();
begin
  if v_lembaga is null then raise exception 'Hanya admin tempat les yang bisa melepas tutor.'; end if;
  delete from public.anggota_lembaga
  where user_id = p_user_id and lembaga_id = v_lembaga and peran = 'tutor';
end $$;

revoke execute on function
  public.lembaga_saya(), public.lembaga_admin_saya(), public.tutor_binaan_saya(uuid),
  public.buat_lembaga(text), public.daftarkan_tutor(uuid, text), public.keluarkan_tutor(uuid)
from public, anon;
grant execute on function
  public.lembaga_saya(), public.lembaga_admin_saya(), public.tutor_binaan_saya(uuid),
  public.buat_lembaga(text), public.daftarkan_tutor(uuid, text), public.keluarkan_tutor(uuid)
to authenticated;

grant select on public.lembaga, public.anggota_lembaga to authenticated;
