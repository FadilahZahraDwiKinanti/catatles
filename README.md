# CatatLes 📒

CatatLes adalah aplikasi mobile untuk **tutor les** dan **tempat les (bimbel)**. Dengan CatatLes, tutor bisa mencatat perkembangan belajar murid di setiap pertemuan, mengatur jadwal les, lalu mengirim laporan progres ke orang tua.

Aplikasi ini dibuat dengan **Expo (React Native)** dan **Supabase**. Bisa dipakai di Android, iOS, dan web.

---

## ✨ Fitur

**Untuk tutor**
- **Data murid**: tambah, ubah, dan hapus murid (nama, mapel, kelas).
- **Murid privat & kelompok (non-privat)**: murid bisa dimasukkan ke kelompok, maksimal 10 murid per kelompok.
- **Jadwal les**: jadwal mingguan dengan kalender. Tanggal tertentu bisa dikecualikan, dan hari libur ikut diperhitungkan.
- **Catat pertemuan**: materi, skor, catatan, dan **absensi** (hadir / tidak hadir).
- **Lampiran**: foto atau dokumen hasil belajar (maks. 10 MB) bisa dilampirkan ke pertemuan.
- **Grafik skor**: perkembangan nilai murid dari waktu ke waktu.
- **Bagikan ke WhatsApp**: ringkasan progres murid dalam bentuk teks.
- **Laporan PDF per murid**: laporan berkala (mis. bulanan) untuk orang tua.
- **Pengingat**: notifikasi lokal 30 menit sebelum les dimulai.
- **Mode offline**: catatan pertemuan disimpan dulu di HP (SQLite), lalu disinkronkan ke server otomatis saat online.

**Untuk admin tempat les**
- **Dasbor lembaga**: memantau murid dan pertemuan semua tutor di lembaganya. Admin hanya bisa melihat, tidak bisa mengubah.
- **Kelola tutor**: membuatkan akun tutor dan mengeluarkan tutor dari lembaga (cukup geser untuk mengeluarkan).
- **Ekspor laporan**: laporan lembaga ke **Excel** dan **PDF**, bisa difilter per periode dan jenis murid (privat / non-privat).

**Tiga jenis akun**

| Peran | Keterangan |
|---|---|
| `admin` | Pengelola tempat les: melihat dasbor dan membuat akun tutor |
| `tutor` | Tutor yang akunnya dibuatkan oleh tempat les |
| `mandiri` | Tutor yang mendaftar sendiri, tanpa tempat les |

---

## 🛠️ Teknologi

| Bagian | Yang dipakai |
|---|---|
| Framework | Expo SDK 58, React Native 0.88, React 19 |
| Navigasi | Expo Router (routing berbasis file) |
| Backend & Auth | Supabase (PostgreSQL, Auth, Storage, Row Level Security) |
| Database lokal | `expo-sqlite` (data offline + antrean sinkron) |
| Penyimpanan sesi login | `expo-secure-store` (native), `localStorage` (web) |
| Notifikasi | `expo-notifications` |
| Laporan | `expo-print` (PDF), `xlsx` (Excel), `expo-sharing` |
| Lampiran | `expo-image-picker`, `expo-document-picker` |
| Lain-lain | `react-native-calendars`, `react-native-svg`, `@react-native-community/netinfo` |

---

## 📁 Struktur Folder

```
src/
├── app/                      # Semua layar (Expo Router: 1 file = 1 layar)
│   ├── _layout.tsx           # Layout utama aplikasi
│   ├── index.tsx             # Pintu masuk: arahkan ke login / beranda sesuai peran
│   ├── (auth)/               # login.tsx, daftar.tsx
│   ├── (tabs)/               # Tab tutor: murid, jadwal, pengaturan
│   ├── (admin)/              # Tab admin: dasbor, tutor, akun
│   ├── murid/                # tambah murid, detail murid ([id].tsx)
│   ├── jadwal/               # tambah jadwal
│   ├── pertemuan/            # catat pertemuan
│   └── lembaga/              # detail murid/tutor untuk admin, tambah tutor baru
├── components/               # Komponen UI (GrafikSkor, GeserHapus, LampiranSesi, Dropdown, dll.)
├── lib/                      # Logika aplikasi
│   ├── supabase.ts           # Koneksi ke Supabase
│   ├── db.ts                 # Database lokal SQLite
│   ├── sinkron.ts            # Kirim antrean catatan offline ke Supabase
│   ├── lembaga.ts            # Peran akun, lembaga, akun tutor
│   ├── kelompok.ts           # Murid privat / kelompok
│   ├── absensi.ts            # Rekap kehadiran
│   ├── lampiran.ts           # Unggah & kelola lampiran
│   ├── pengingat.ts          # Notifikasi jadwal
│   ├── bagikan.ts            # Ringkasan teks untuk WhatsApp
│   ├── laporan.ts            # Laporan lembaga (Excel & PDF)
│   ├── laporanMurid.ts       # Laporan PDF per murid
│   ├── tanggal.ts            # Fungsi bantu tanggal
│   └── alertWeb.ts           # Agar dialog konfirmasi tetap jalan di web
├── constants/                # Warna & tema
└── hooks/                    # Hook tema / color scheme
supabase/                     # File SQL (migrasi + data demo)
presentasi/                   # Slide dan script presentasi
```

---

## 🚀 Cara Menjalankan

### 1. Install dependensi

```bash
npm install
```

### 2. Siapkan Supabase

Buat file `.env.local` di folder utama proyek:

```env
EXPO_PUBLIC_SUPABASE_URL=https://<project-kamu>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon-key-kamu>
```

> `.env.local` sudah masuk `.gitignore`, jadi tidak ikut ter-push ke GitHub.

Selanjutnya, jalankan file SQL di **Supabase Dashboard → SQL Editor** dengan urutan berikut:

1. `supabase/migrasi_lembaga.sql`: tabel lembaga & anggota, akses admin
2. `supabase/migrasi_kelompok.sql`: murid privat / kelompok
3. `supabase/migrasi_absensi.sql`: absensi per pertemuan
4. `supabase/data_demo.sql` *(opsional)*: mengisi data demo. ⚠️ File ini **menghapus semua data aplikasi** sebelum mengisi ulang.

> Catatan: tabel dasar (`students`, `sessions`, `schedules`, `holidays`, `attachments`) dan bucket Storage `lampiran` dibuat langsung lewat Dashboard Supabase. Migrasi di atas hanya menambahkan fitur di atas tabel-tabel tersebut.

### 3. Jalankan aplikasi

```bash
npx expo start
```

Setelah itu, scan QR code dengan HP atau tekan `w` untuk membuka versi web. Beberapa fitur, seperti notifikasi, paling baik dicoba di HP lewat *development build*.

---

## 👤 Akun Demo

Akun-akun ini tersedia setelah `supabase/data_demo.sql` dijalankan. Semua akun memakai sandi **`Demo12345`**.

| Email | Peran |
|---|---|
| ratna@catatles.test | Admin – Bimbel Cahaya Ilmu |
| andi@catatles.test | Tutor – Matematika SMP/SMA |
| sari@catatles.test | Tutor – Bahasa Inggris |
| budi@catatles.test | Tutor – Fisika, Kimia, IPA |
| nadia@catatles.test | Tutor – Calistung dan SD |
| dimas@catatles.test | Tutor mandiri – Matematika privat |

---

## 🔒 Keamanan Data

- Setiap tabel di Supabase memakai **Row Level Security (RLS)**. Tutor hanya bisa melihat dan mengubah data miliknya sendiri.
- Admin lembaga hanya bisa **melihat** data tutor di lembaganya, tidak bisa mengubahnya.
- Sesi login disimpan terenkripsi lewat `expo-secure-store` di Android/iOS.

---

## 🧪 Perintah Berguna

```bash
npx expo lint        # cek kode (lint)
npx tsc --noEmit     # cek tipe TypeScript
npx expo-doctor      # cek masalah dependensi
```

---

## 👩‍💻 Pembuat

**Fadilah Zahra Dwi Kinanti**
