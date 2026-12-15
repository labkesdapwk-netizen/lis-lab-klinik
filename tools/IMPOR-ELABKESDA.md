# Impor order otomatis dari e-Labkesda

Setiap pasien yang didaftarkan di Laboratorium e-Labkesda (elabkesda-purwakarta.epuskesmas.id)
otomatis menjadi order di LIS: No. Lab LIS (`LK-YYMMDD-xxxx`), status **sampling**, status bayar
**lunas** (pembayaran tetap di e-Labkesda), spesimen dibuat otomatis, tercatat di Log Audit.

## Cara kerja

1. Userscript `elabkesda-ke-lis.user.js` (Tampermonkey) berjalan di browser petugas selama ada tab
   e-Labkesda terbuka dan sudah login. Tiap 60 detik ia membaca daftar Laboratorium hari ini dan
   detail tiap pasien yang belum terkirim.
2. Data dikirim ke `POST /api/impor-elabkesda` dengan kunci `IMPOR_ELABKESDA_KEY`.
3. LIS mencocokkan pasien (NIK, atau nama + tanggal lahir bila tanpa NIK), memetakan pemeriksaan ke
   master Paket/Test (`src/lib/elabkesda-peta.js`), lalu membuat Order + OrderItem + Specimen.
   Satu ID e-Labkesda hanya menjadi satu order (`Order.elabkesda_id`), jadi aman dikirim ulang.

Pemeriksaan yang tidak cocok dengan master LIS ditulis di **Info tambahan** order
("TIDAK TERPETAKAN: ...") dan muncul di lencana userscript; tambahkan namanya di `ALIAS`
pada `src/lib/elabkesda-peta.js` atau tambahkan tesnya di Master Pemeriksaan.

## Pemasangan di server

1. Buat akun LIS khusus, mis. `impor-elabkesda@labkespurwakarta.com`, peran **Pendaftaran**
   (menu Pengguna & Peran).
2. Di `.env` server:
   ```
   IMPOR_ELABKESDA_KEY=<hasil: openssl rand -hex 32>
   IMPOR_ELABKESDA_EMAIL=impor-elabkesda@labkespurwakarta.com
   ```
3. Perbarui & jalankan ulang LIS seperti biasa (`deploy/update.sh`).
4. Cek: `curl -H "Authorization: Bearer <kunci>" https://lis.labkespurwakarta.com/api/impor-elabkesda`
   → `{"ok":true,...}`.

## Pemasangan di PC petugas

1. Pasang ekstensi Tampermonkey di Chrome.
2. Buka file `elabkesda-ke-lis.user.js` → Tampermonkey menawarkan **Install**.
3. Buka e-Labkesda → ikon Tampermonkey → **Atur kunci impor LIS** → tempel kunci dari `.env`.
4. Lencana hijau "LIS · n terkirim hari ini" muncul di pojok kanan bawah e-Labkesda.

Secara bawaan hanya pasien yang terdaftar **setelah** userscript dipasang yang dikirim. Untuk
mengirim juga pasien yang sudah terdaftar hari itu: menu Tampermonkey → **Impor juga pasien yang
sudah terdaftar hari ini**.

## Batasan

- Hanya berjalan saat ada tab e-Labkesda terbuka di PC yang memasang userscript.
- Pemeriksaan yang ditambahkan di e-Labkesda **setelah** order terkirim tidak ikut diperbarui.
- Hasil pemeriksaan tidak dikirim balik ke e-Labkesda.
