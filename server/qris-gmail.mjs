// Pembaca notifikasi QRIS statis dari Gmail (IMAP), berjalan di dalam proses server.
// Aktif bila QRIS_GMAIL_USER dan QRIS_GMAIL_APP_PASSWORD diisi di .env.
// Kotak masuk dibuka read-only: email tidak ditandai dibaca, dipindah, atau dihapus.
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import { createServerClient } from "lis-platform/core";
import { cekKeaslian, htmlKeTeks, transaksiSukses, uraiEmailQris } from "./qris-parse.mjs";

const INTERVAL_MS = 20_000;
const MUNDUR_HARI = 2; // saat start, baca ulang email 2 hari terakhir (duplikat dicegah lewat RRN)

// Status dibagikan ke fungsi server (src/lib/qris.server.js) lewat globalThis — satu proses.
const status = (globalThis.__lisQrisStatus = {
  aktif: false,
  terhubung: false,
  akun: "",
  terakhir_cek: null,
  terakhir_masuk: null,
  galat: "",
  ditolak: [], // { waktu, pengirim, subjek, alasan } — 10 terakhir, tanpa isi email
});

function catatTolak(pengirim, subjek, alasan) {
  status.ditolak.unshift({ waktu: new Date().toISOString(), pengirim, subjek, alasan });
  status.ditolak.length = Math.min(status.ditolak.length, 10);
  console.warn(`[qris] email diabaikan (${pengirim}): ${alasan}`);
}

const svc = () => createServerClient({ user: null }).asServiceRole;

async function simpan(trx, meta) {
  const ent = svc().entities.QrisMasuk;
  const ada = await ent.filter({ rrn: trx.rrn }, undefined, 1);
  if ((Array.isArray(ada) ? ada : ada?.items || []).length) return false;
  await ent.create({ ...trx, pengirim: meta.pengirim, message_id: meta.messageId });
  status.terakhir_masuk = new Date().toISOString();
  console.log(`[qris] masuk Rp${trx.nominal} RRN ${trx.rrn}`);
  return true;
}

export async function prosesPesan(source, cfg) {
  const mail = await simpleParser(source);
  const pengirim = mail.from?.value?.[0]?.address || "";
  const subjek = mail.subject || "";
  // Header Authentication-Results paling atas = milik Gmail (dibubuhkan paling akhir).
  const ar = (mail.headerLines || []).find((h) => h.key === "authentication-results");
  const authResults = ar
    ? ar.line.replace(/\r?\n[ \t]+/g, " ").replace(/^authentication-results:\s*/i, "")
    : "";
  const teks = mail.html ? htmlKeTeks(mail.html) : mail.text || "";
  if (!/QR\s*Payment/i.test(teks)) return; // email lain (mis. promosi) diam-diam dilewati
  const asli = cekKeaslian({ authResults, fromAddress: pengirim }, cfg.domains);
  if (!asli.ok) return catatTolak(pengirim, subjek, asli.alasan);
  const trx = uraiEmailQris(teks);
  if (!trx) return catatTolak(pengirim, subjek, "format email tidak dikenali");
  if (!transaksiSukses(trx.status_transaksi)) {
    return catatTolak(pengirim, subjek, `status transaksi "${trx.status_transaksi}"`);
  }
  if (cfg.merchantPan && trx.merchant_pan !== cfg.merchantPan) {
    return catatTolak(pengirim, subjek, `Merchant PAN ${trx.merchant_pan} bukan milik lab`);
  }
  await simpan(trx, { pengirim, messageId: mail.messageId || "" });
}

export function mulaiPembacaQris(env = process.env) {
  const user = String(env.QRIS_GMAIL_USER || "").trim();
  const pass = String(env.QRIS_GMAIL_APP_PASSWORD || "").replace(/\s/g, "");
  const cfg = {
    domains: String(env.QRIS_EMAIL_DOMAIN || "bankbjb.co.id").split(","),
    merchantPan: String(env.QRIS_MERCHANT_PAN || "").replace(/\D/g, ""),
  };
  // Jalur Gmail API (HTTPS 443) dipakai bila token OAuth diisi — untuk VPS yang port 993-nya
  // diblokir provider. Tanpa token: jalur IMAP dengan App Password.
  if (String(env.QRIS_GMAIL_REFRESH_TOKEN || "").trim()) return mulaiGmailApi(env, cfg, user);
  if (!user || !pass) return;
  status.aktif = true;
  status.akun = user.replace(/^(.{2}).*(@.*)$/, "$1***$2");

  let client = null;
  let uidTerakhir = 0;
  let sibuk = false;
  let jeda = 5_000;
  let timer = null;

  async function cek() {
    if (sibuk || !client?.usable) return;
    sibuk = true;
    try {
      const sejak = new Date(Date.now() - MUNDUR_HARI * 86_400_000);
      const uids = (await client.search({ since: sejak }, { uid: true })) || [];
      const baru = uids.filter((u) => u > uidTerakhir).sort((a, b) => a - b);
      for (const uid of baru) {
        const msg = await client.fetchOne(String(uid), { source: true }, { uid: true });
        if (msg?.source) {
          try {
            await prosesPesan(msg.source, cfg);
          } catch (err) {
            console.error(`[qris] gagal memproses email uid ${uid}:`, err?.message || err);
          }
        }
        uidTerakhir = Math.max(uidTerakhir, uid);
      }
      status.terakhir_cek = new Date().toISOString();
      status.galat = "";
    } catch (err) {
      status.galat = err?.message || String(err);
    } finally {
      sibuk = false;
    }
  }

  async function sambung() {
    clearInterval(timer);
    client = new ImapFlow({
      host: "imap.gmail.com",
      port: 993,
      secure: true,
      auth: { user, pass },
      logger: false,
    });
    client.on("error", (err) => {
      status.galat = err?.message || String(err);
    });
    client.on("close", () => {
      status.terhubung = false;
      clearInterval(timer);
      setTimeout(sambung, jeda).unref();
      jeda = Math.min(jeda * 2, 5 * 60_000);
    });
    try {
      await client.connect();
      await client.mailboxOpen("INBOX", { readOnly: true });
      status.terhubung = true;
      status.galat = "";
      jeda = 5_000;
      client.on("exists", () => cek());
      timer = setInterval(cek, INTERVAL_MS);
      timer.unref();
      await cek();
      console.log(`[qris] pembaca Gmail aktif (${status.akun})`);
    } catch (err) {
      status.galat = err?.authenticationFailed
        ? "Login Gmail ditolak — periksa QRIS_GMAIL_USER / App Password"
        : err?.message || String(err);
      console.error(`[qris] ${status.galat}`);
      try {
        await client.logout();
      } catch {
        client.close();
      }
    }
  }

  sambung();
}

// ── Jalur Gmail API (HTTPS) ──────────────────────────────────────────────────────────────
// Butuh QRIS_GMAIL_CLIENT_ID, QRIS_GMAIL_CLIENT_SECRET, QRIS_GMAIL_REFRESH_TOKEN (scope
// gmail.readonly: hanya membaca). Token dibuat sekali dengan scripts/qris-gmail-token.mjs.
const TOKEN_URL = process.env.QRIS_GOOGLE_TOKEN_URL || "https://oauth2.googleapis.com/token";
const GMAIL_API =
  process.env.QRIS_GMAIL_API_URL || "https://gmail.googleapis.com/gmail/v1/users/me";

function mulaiGmailApi(env, cfg, user) {
  const clientId = String(env.QRIS_GMAIL_CLIENT_ID || "").trim();
  const clientSecret = String(env.QRIS_GMAIL_CLIENT_SECRET || "").trim();
  const refreshToken = String(env.QRIS_GMAIL_REFRESH_TOKEN || "").trim();
  status.aktif = true;
  status.akun = user ? user.replace(/^(.{2}).*(@.*)$/, "$1***$2") : "(Gmail API)";
  if (!clientId || !clientSecret) {
    status.galat = "Isi QRIS_GMAIL_CLIENT_ID dan QRIS_GMAIL_CLIENT_SECRET di .env";
    console.error(`[qris] ${status.galat}`);
    return;
  }

  let akses = { token: "", kedaluwarsa: 0 };
  const sudah = new Set(); // id pesan yang sudah diproses (duplikat juga dicegah lewat RRN)
  let sibuk = false;
  let gagalBeruntun = 0;
  let profilDibaca = false;

  async function tokenAkses() {
    if (akses.token && Date.now() < akses.kedaluwarsa) return akses.token;
    const res = await fetch(TOKEN_URL, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      }),
      signal: AbortSignal.timeout(15_000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.access_token) {
      const e = new Error(
        data.error === "invalid_grant"
          ? "Token Gmail ditolak/kedaluwarsa — buat ulang dengan scripts/qris-gmail-token.mjs"
          : `Gagal mengambil token Gmail (${data.error || res.status})`
      );
      throw e;
    }
    akses = {
      token: data.access_token,
      kedaluwarsa: Date.now() + (Number(data.expires_in || 3600) - 120) * 1000,
    };
    return akses.token;
  }

  async function api(jalur) {
    const res = await fetch(`${GMAIL_API}${jalur}`, {
      headers: { authorization: `Bearer ${await tokenAkses()}` },
      signal: AbortSignal.timeout(20_000),
    });
    if (res.status === 401) akses = { token: "", kedaluwarsa: 0 };
    if (!res.ok) throw new Error(`Gmail API ${res.status} pada ${jalur.split("?")[0]}`);
    return res.json();
  }

  async function cek() {
    if (sibuk) return;
    sibuk = true;
    try {
      if (!profilDibaca) {
        const profil = await api("/profile");
        if (profil?.emailAddress) {
          status.akun = profil.emailAddress.replace(/^(.{2}).*(@.*)$/, "$1***$2");
        }
        profilDibaca = true;
        console.log(`[qris] pembaca Gmail API aktif (${status.akun})`);
      }
      const q = encodeURIComponent(`newer_than:${MUNDUR_HARI}d`);
      const daftar = await api(`/messages?q=${q}&maxResults=100`);
      // API mengurutkan terbaru dulu → proses dari yang terlama.
      const baru = (daftar?.messages || []).filter((m) => !sudah.has(m.id)).reverse();
      for (const m of baru) {
        try {
          const pesan = await api(`/messages/${m.id}?format=raw`);
          if (pesan?.raw) await prosesPesan(Buffer.from(pesan.raw, "base64url"), cfg);
          sudah.add(m.id);
        } catch (err) {
          console.error(`[qris] gagal memproses email ${m.id}:`, err?.message || err);
        }
      }
      status.terhubung = true;
      status.terakhir_cek = new Date().toISOString();
      status.galat = "";
      gagalBeruntun = 0;
    } catch (err) {
      gagalBeruntun += 1;
      status.terhubung = false;
      status.galat = err?.message || String(err);
      if (gagalBeruntun === 1 || gagalBeruntun % 30 === 0) console.error(`[qris] ${status.galat}`);
    } finally {
      sibuk = false;
    }
  }

  cek();
  setInterval(cek, INTERVAL_MS).unref();
}
