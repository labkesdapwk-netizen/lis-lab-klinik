// Buat refresh token Gmail API (hanya-baca) untuk pembaca notifikasi QRIS.
// Jalankan SEKALI di VPS:
//   cd /opt/lis && sudo docker compose exec app node scripts/qris-gmail-token.mjs
// Syarat: QRIS_GMAIL_CLIENT_ID & QRIS_GMAIL_CLIENT_SECRET sudah diisi di .env lalu
// `sudo docker compose up -d --force-recreate app` (agar terbaca di container). Client OAuth bertipe "Desktop app".
import readline from "node:readline/promises";

const clientId = String(process.env.QRIS_GMAIL_CLIENT_ID || "").trim();
const clientSecret = String(process.env.QRIS_GMAIL_CLIENT_SECRET || "").trim();
if (!clientId || !clientSecret) {
  console.error(
    "QRIS_GMAIL_CLIENT_ID / QRIS_GMAIL_CLIENT_SECRET belum terbaca.\n" +
      "Isi di /opt/lis/.env, jalankan `sudo docker compose up -d --force-recreate app`, lalu ulangi."
  );
  process.exit(1);
}

// Client "Desktop app" mengizinkan alamat loopback mana pun. Halaman tujuan memang tidak
// akan terbuka (tidak ada server di laptop Anda) — yang dibutuhkan hanya alamatnya.
const REDIRECT = "http://127.0.0.1:8765";
const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
url.search = new URLSearchParams({
  client_id: clientId,
  redirect_uri: REDIRECT,
  response_type: "code",
  scope: "https://www.googleapis.com/auth/gmail.readonly",
  access_type: "offline",
  prompt: "consent",
}).toString();

console.log(`
1) Buka alamat berikut di browser laptop/HP, masuk dengan Gmail PENERIMA notifikasi bjb:

${url.toString()}

2) Bila muncul "Google belum memverifikasi aplikasi ini": klik Lanjutan → Buka (tidak aman)
   — ini aplikasi milik Anda sendiri. Centang izin "Lihat email", lalu Lanjutkan.
3) Browser akan membuka halaman yang GAGAL dimuat (127.0.0.1). Itu normal.
   Salin SELURUH alamat di address bar (diawali http://127.0.0.1:8765/?...code=...)
`);

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const tempel = (await rl.question("4) Tempel alamat tersebut di sini lalu Enter:\n> ")).trim();
rl.close();

let code = tempel;
try {
  const u = new URL(tempel);
  if (u.searchParams.get("error")) {
    console.error(`Google menolak: ${u.searchParams.get("error")}`);
    process.exit(1);
  }
  code = u.searchParams.get("code") || "";
} catch {
  // bukan URL utuh — anggap yang ditempel adalah kodenya saja
}
if (!code) {
  console.error("Kode tidak ditemukan pada alamat yang ditempel.");
  process.exit(1);
}

const res = await fetch("https://oauth2.googleapis.com/token", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({
    code,
    client_id: clientId,
    client_secret: clientSecret,
    redirect_uri: REDIRECT,
    grant_type: "authorization_code",
  }),
});
const data = await res.json().catch(() => ({}));
if (!res.ok || !data.refresh_token) {
  console.error(
    `Gagal menukar kode (${data.error || res.status}: ${data.error_description || "-"}).\n` +
      "Kode hanya berlaku beberapa menit dan sekali pakai — ulangi dari langkah 1."
  );
  process.exit(1);
}

console.log(`
Berhasil. Tambahkan baris berikut ke /opt/lis/.env (JANGAN dibagikan ke siapa pun):

QRIS_GMAIL_REFRESH_TOKEN=${data.refresh_token}

Simpan dengan: sudo nano /opt/lis/.env   (jangan ditempel ke chat/WA/email)
Lalu jalankan:  cd /opt/lis && sudo docker compose up -d --force-recreate app
`);
