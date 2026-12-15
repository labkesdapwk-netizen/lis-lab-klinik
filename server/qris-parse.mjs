// Mengurai email notifikasi "QR Payment" Bank bjb menjadi data transaksi QRIS.
// Fungsi murni (tanpa jaringan) agar mudah diuji: lihat scripts/uji-qris-parse.mjs.

const LABEL = {
  tanggal: "Tanggal",
  jam: "Jam",
  customer_pan: "Customer PAN",
  rrn: "RRN",
  nama_merchant: "Nama Merchant",
  merchant_pan: "Merchant PAN",
  total: "Total Nominal",
  id_terminal: "ID Terminal",
  no_ref: "No\\.? ?Referensi Transaksi",
  status: "Status Transaksi",
};

/** Ambil nilai baris "Label : nilai" (pemisah titik dua/tab/baris baru; tabel HTML ikut). */
function ambil(teks, label) {
  const re = new RegExp(
    `(?:^|\\n|\\t|\\s{2,})${label}[ \\t]*\\n?[ \\t]*:[ \\t]*\\n?[ \\t]*([^\\n\\t]+)`,
    "i"
  );
  const m = teks.match(re);
  return m ? m[1].trim() : "";
}

/**
 * HTML email → teks dengan sel tabel dipisah tab dan baris dipisah baris baru.
 * (Konversi bawaan mailparser menempelkan sel tabel: "Tanggal :15/12/2026Jam :09:11".)
 */
export function htmlKeTeks(html) {
  return String(html || "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<\/(td|th)\s*>/gi, "\t")
    .replace(/<br\s*\/?>|<\/(tr|p|div|li|h\d|table)\s*>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, d) => String.fromCharCode(Number(d)))
    .replace(/[ \t]*\n[ \t]*/g, "\n");
}

/** "55000" / "55.000" / "Rp 55.000,00" / "55,000.00" → 55000. */
export function angkaNominal(teks) {
  let s = String(teks || "")
    .replace(/rp/i, "")
    .replace(/\s/g, "");
  s = s.replace(/[.,]\d{2}$/, ""); // buang sen
  const n = Number(s.replace(/\D/g, ""));
  return Number.isFinite(n) ? n : 0;
}

/** "15/12/2026" + "09:11" → ISO WIB (+07:00) dan tanggal "2026-12-15". */
function waktuWib(tanggal, jam) {
  const t = String(tanggal).match(/(\d{1,2})[/-](\d{1,2})[/-](\d{4})/);
  if (!t) return { iso: "", tanggal: "" };
  const [, d, m, y] = t;
  const j = String(jam).match(/(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?/);
  const pad = (v) => String(v).padStart(2, "0");
  const tgl = `${y}-${pad(m)}-${pad(d)}`;
  const jamStr = j ? `${pad(j[1])}:${j[2]}:${j[3] || "00"}` : "00:00:00";
  return { iso: `${tgl}T${jamStr}+07:00`, tanggal: tgl };
}

/**
 * Urai isi teks email. Mengembalikan null bila bukan notifikasi QR Payment yang lengkap.
 * Customer PAN tidak disimpan utuh — hanya 4 digit terakhir.
 */
export function uraiEmailQris(teks) {
  const t = String(teks || "")
    .replace(/\r/g, "")
    .replace(/\u00a0/g, " ");
  if (!/QR\s*Payment/i.test(t)) return null;
  const v = Object.fromEntries(Object.entries(LABEL).map(([k, l]) => [k, ambil(t, l)]));
  const rrn = v.rrn.replace(/\D/g, "");
  const nominal = angkaNominal(v.total);
  if (rrn.length < 6 || !nominal) return null;
  const w = waktuWib(v.tanggal, v.jam);
  const pan = v.customer_pan.replace(/\D/g, "");
  return {
    rrn,
    no_referensi_transaksi: v.no_ref.replace(/\s/g, ""),
    nominal,
    waktu_transaksi: w.iso,
    tanggal: w.tanggal,
    status_transaksi: v.status,
    nama_merchant: v.nama_merchant,
    merchant_pan: v.merchant_pan.replace(/\D/g, ""),
    id_terminal: v.id_terminal.replace(/\s/g, ""),
    customer_pan_akhir: pan ? pan.slice(-4) : "",
  };
}

/** Status transaksi dianggap berhasil hanya bila tertulis "Sukses"/"Berhasil"/"Success". */
export function transaksiSukses(status) {
  return /^(sukses|berhasil|success)/i.test(String(status || "").trim());
}

/**
 * Periksa keaslian email dari header Authentication-Results paling atas yang dibubuhkan
 * Gmail sendiri (mx.google.com). Header lain di bawahnya bisa dipalsukan pengirim, jadi
 * diabaikan. Lolos bila DKIM pass untuk domain bank, atau DMARC pass dengan header.from domain bank.
 */
export function cekKeaslian({ authResults, fromAddress }, domains) {
  const daftar = domains.map((d) => d.toLowerCase().trim()).filter(Boolean);
  const cocok = (dom) => {
    const x = String(dom || "")
      .toLowerCase()
      .replace(/^@/, "");
    return daftar.some((d) => x === d || x.endsWith(`.${d}`));
  };
  const fromDom =
    String(fromAddress || "")
      .toLowerCase()
      .split("@")[1] || "";
  if (!cocok(fromDom))
    return { ok: false, alasan: `pengirim ${fromAddress || "?"} bukan domain bank` };
  const ar = String(authResults || "");
  if (!/^\s*mx\.google\.com\s*;/i.test(ar)) {
    return { ok: false, alasan: "tidak ada hasil pemeriksaan Gmail (Authentication-Results)" };
  }
  const dkim = [...ar.matchAll(/dkim=pass[^;]*?header\.(?:i|d)=@?([^\s;]+)/gi)].map((m) => m[1]);
  const dmarc = ar.match(/dmarc=pass[^;]*?header\.from=([^\s;]+)/i)?.[1];
  if (dkim.some(cocok) || (dmarc && cocok(dmarc))) return { ok: true, alasan: "" };
  return { ok: false, alasan: "tanda tangan DKIM/DMARC tidak lolos" };
}
