---
name: gaya-ails
description: Pakai saat mendesain ulang atau membuat halaman LIS Lab Klinik agar bergaya seperti referensi AILS (AI Laboratory System) — kartu putih membulat, hero panel, kartu metrik, navigasi tab horizontal, palet slate + biru langit. Berisi token warna/ukuran (diambil dari CSS publik AILS) dan resep komponen dalam Tailwind untuk kode di src/.
---

# Gaya UI/UX referensi AILS untuk LIS Lab Klinik

Referensi: dasbor `app.ailaboratorysystem.com` (tangkapan layar dari pengguna) dan CSS publiknya.
Tiru **pola visual dan alur**, bukan identitasnya: jangan salin logo, nama "AILS", teks pemasaran,
ikon/gambar mereka, atau label berbahasa Inggris. Semua teks tetap Bahasa Indonesia dan identitas
tetap UPTD Labkes Kabupaten Purwakarta.

## Token (mode terang / gelap)

| Token | Terang | Gelap | Catatan |
|---|---|---|---|
| background | `#f8fafc` (slate-50) | `#0f172a` | latar halaman |
| card | `#fff` | `#1e293b` | |
| card-border | `#e2e8f0` (slate-200) | `#334155` | garis kartu 1 px |
| border / input | `#cbd5e1` (slate-300) | `#334155` | input & pemisah |
| foreground | `#0f172a` (slate-900) | `#f8fafc` | |
| muted / muted-fg | `#f1f5f9` / `#475569` | `#1e293b` / `#94a3b8` | |
| primary / hover | `#0284c7` / `#0369a1` (sky-600/700) | ring `#38bdf8` | tombol utama, tab aktif |
| success | `#15803d` | `#22c55e` | |
| warning | `#d97706` | `#f59e0b` | |
| error | `#dc2626` | `#ef4444` | |

- Radius: kartu `rounded-2xl` (16 px), hero `rounded-3xl` (24 px), tombol/input `rounded-xl` (12 px), chip `rounded-full`.
- Huruf: sans sistem / Geist; judul `font-extrabold tracking-tight`; label kecil `text-xs font-semibold uppercase tracking-wider`.
- Transisi 150 ms `ease-in-out`. Bayangan tipis: `shadow-sm`, hover `shadow-md`.
- Proyek ini memakai variabel HSL shadcn di `src/index.css` (`--primary: 176 78% 32%` teal, `--radius: .25rem`).
  Untuk beralih ke gaya ini: `--primary: 200 98% 39%`, `--ring: 200 98% 39%`, `--background: 210 40% 98%`,
  `--border: 214 32% 91%`, `--radius: .75rem`. **Tanyakan dulu ke pengguna** apakah warna utama ikut
  diganti ke biru atau tetap teal identitas Labkes — keduanya cocok dengan pola di bawah.

## Resep komponen (Tailwind)

**Navigasi atas berbentuk tab** (alternatif sidebar gelap yang ada sekarang):
baris putih `border-b`, item `inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-semibold text-slate-700 hover:bg-slate-100`,
item aktif `bg-sky-600/90 text-white shadow-sm`. Kelompok menu dipisah garis vertikal `h-5 w-px bg-slate-200`.
Kanan atas: chip ringkas (peran pengguna, mode gelap, keluar) `rounded-xl border px-3 py-1.5 text-sm`.

**Hero panel kepala halaman** (pengganti `PageHeader` di halaman utama/dasbor):
`rounded-3xl border border-slate-200 bg-gradient-to-br from-slate-100 to-teal-50/60 p-8`
- chip kecil di atas judul: `rounded-full bg-teal-50 border border-teal-200 px-3 py-0.5 text-xs font-bold uppercase tracking-wider text-teal-700`
- judul `text-4xl font-extrabold tracking-tight text-slate-900`, subjudul `text-lg text-slate-600`
- kanan: "Diperbarui 5 mnt lalu" `text-sm text-slate-400`, tombol segarkan gelap `rounded-xl bg-slate-600 text-white`, dan pil status `rounded-full bg-white border shadow-sm` + titik `h-2.5 w-2.5 rounded-full bg-emerald-500`.

**Judul seksi**: ikon kecil + `text-sm font-extrabold uppercase tracking-wider text-slate-800`, keterangan kanan `text-sm text-slate-500`.

**Kartu metrik** (grid `grid-cols-2 lg:grid-cols-4 gap-5`):
`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:shadow-md transition`
- baris atas: label `text-xs font-bold uppercase tracking-wider text-slate-700` + ikon kecil berwarna di kanan
- angka `mt-6 text-3xl font-extrabold tabular-nums` (warna sesuai makna: hijau baik, merah tunggakan/kritis)
- keterangan `mt-1 text-xs text-slate-500`; keterangan positif boleh `font-semibold text-emerald-600`
- saat memuat: tiga kotak kecil `h-1.5 w-2 bg-current` (bukan spinner) sebagai skeleton.

**Kartu grafik / panel besar**: `rounded-2xl border bg-white p-7`; kepala = judul `text-lg font-bold` + deskripsi `text-sm text-slate-500`,
lencana ringkas kanan `rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-sm font-bold text-emerald-700`,
lalu garis `border-b` sebelum isi. Tata letak umum: grafik lebar `lg:col-span-2` + meter/ringkasan di kanan.

**Meter persentase**: label kiri `text-sm font-semibold`, angka besar kanan `text-4xl font-extrabold text-emerald-600`, bilah `h-2 rounded-full bg-slate-100` berisi `bg-emerald-500`.

## Prinsip UX yang ditiru

1. Dasbor dibuka dengan **status sistem dan waktu sinkron** yang jelas (kapan data terakhir diperbarui).
2. Angka penting dalam kartu besar yang bisa dipindai sekilas; tiap kartu = satu pertanyaan (berapa pasien, berapa belum dibayar, …).
3. Warna hanya untuk makna (hijau baik, kuning perhatian, merah masalah); sisanya slate netral.
4. Ruang putih lega dan kartu membulat untuk halaman ringkasan; **halaman kerja analis (worklist, input hasil,
   validasi) tetap padat** — pakai token warna/radius yang sama tetapi jangan perbesar padding tabel sampai perlu scroll
   (lihat review worklist: harus muat di 1366 px).
5. Mode gelap didukung lewat token yang sama (kelas `dark`).

## Cara menerapkan di repo ini

- Komponen bersama: `src/components/common/PageHeader.jsx`, `Panel.jsx`, `src/components/data/DataTable.jsx`,
  navigasi `src/lib/navigation.js` + `src/components/layout/SidebarNav.jsx`, tema di `src/index.css`.
- Ubah token & komponen bersama dulu, baru halaman. Uji di 1366 × 768 dengan Playwright (lihat CLAUDE.md untuk server lokal).
- Jalankan `npx eslint src --quiet`, `npm run build`, dan prettier `--print-width 100 --trailing-comma es5`.

Halaman AILS lain (worklist, input hasil, pasien, laporan) belum dilihat — tambahkan resepnya di sini
setelah pengguna mengirim tangkapan layar halaman tersebut.
