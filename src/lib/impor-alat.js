// Impor hasil hematologi dari berkas ekspor alat (mis. Sysmex XN-330: CSV/TXT berjudul kolom
// seperti "Sample No.", "WBC(10^3/uL)", "HGB(g/dL)"). Hasil impor masuk sebagai "diperiksa":
// analis tetap memeriksa & memverifikasi; pemeriksaan linieritas/kritis tetap berjalan di server.

/** Parameter alat → pola nama tes di master. Urutan: yang lebih spesifik dulu. */
export const PARAMETER_ALAT = [
  { kode: "WBC", pola: /leukosit|wbc|lekosit/i },
  { kode: "RBC", pola: /eritrosit|rbc/i },
  { kode: "HGB", pola: /hemoglobin|\bhb\b|hgb/i },
  { kode: "HCT", pola: /hematokrit|\bht\b|hct/i },
  { kode: "MCV", pola: /\bmcv\b/i },
  { kode: "MCHC", pola: /\bmchc\b/i },
  { kode: "MCH", pola: /\bmch\b(?!c)/i },
  { kode: "PLT", pola: /trombosit|\bplt\b/i },
  { kode: "RDW-CV", pola: /rdw[-\s]?cv|\brdw\b/i },
  { kode: "RDW-SD", pola: /rdw[-\s]?sd/i },
  { kode: "MPV", pola: /\bmpv\b/i },
  { kode: "PDW", pola: /\bpdw\b/i },
  { kode: "PCT", pola: /\bpct\b|plateletkrit|trombokrit/i },
  { kode: "NEUT%", pola: /neutrofil(?!.*(#|absolut|batang|stab))|neut%/i },
  { kode: "LYMPH%", pola: /limfosit(?!.*(#|absolut))|lymph%/i },
  { kode: "MONO%", pola: /monosit(?!.*(#|absolut))|mono%/i },
  { kode: "EO%", pola: /eosinofil(?!.*(#|absolut))|eo%/i },
  { kode: "BASO%", pola: /basofil(?!.*(#|absolut))|baso%/i },
  { kode: "NEUT#", pola: /neutrofil.*(#|absolut)|neut#/i },
  { kode: "LYMPH#", pola: /limfosit.*(#|absolut)|lymph#/i },
];

const ALIAS_KOLOM = {
  "NEUT%": /^neut(rophil)?\s*%|^neut%|^ne%/i,
  "LYMPH%": /^lymph?\s*%|^ly%/i,
  "MONO%": /^mono?\s*%|^mo%/i,
  "EO%": /^eo(s)?\s*%/i,
  "BASO%": /^baso?\s*%|^ba%/i,
  "NEUT#": /^neut(rophil)?\s*#|^ne#/i,
  "LYMPH#": /^lymph?\s*#|^ly#/i,
};

/** Nama kolom alat → { kode, satuan } (mis. "WBC(10^3/uL)" → WBC, 10^3/uL). */
export function bacaJudulKolom(judul) {
  const t = String(judul || "").trim();
  const m = /^([^(]+?)\s*(?:\(([^)]*)\))?\s*$/.exec(t);
  const nama = (m?.[1] || t).trim();
  const satuan = (m?.[2] || "").trim();
  for (const [kode, pola] of Object.entries(ALIAS_KOLOM)) {
    if (pola.test(nama)) return { kode, satuan };
  }
  const bersih = nama.toUpperCase().replace(/\s+/g, "");
  const p = PARAMETER_ALAT.find((x) => x.kode === bersih);
  return p ? { kode: p.kode, satuan } : null;
}

function pemisah(baris) {
  const kandidat = ["\t", ";", ","];
  return kandidat.reduce((best, c) =>
    baris.split(c).length > baris.split(best).length ? c : best
  );
}

function pecah(baris, sep) {
  const out = [];
  let cur = "";
  let kutip = false;
  for (const ch of baris) {
    if (ch === '"') kutip = !kutip;
    else if (ch === sep && !kutip) {
      out.push(cur.trim());
      cur = "";
    } else cur += ch;
  }
  out.push(cur.trim());
  return out;
}

const KOLOM_SAMPEL = /sample\s*(no|id|number)|no\.?\s*sampel|no\.?\s*lab|barcode|specimen|^id$/i;

/**
 * Baca teks berkas ekspor alat → { baris: [{ sampel, nilai: { KODE: angka } }], kolom, galat }.
 * Angka berkoma desimal ("12,5") dibaca sebagai 12.5; tanda bendera alat (*, +, -, H, L) dibuang.
 */
export function bacaBerkasAlat(teks) {
  const semua = String(teks || "")
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((b) => b.trim());
  if (!semua.length) return { baris: [], kolom: [], galat: "Berkas kosong." };
  const sep = pemisah(semua[0]);
  // Baris judul: baris pertama yang memuat kolom nomor sampel.
  const iJudul = semua.findIndex((b) => pecah(b, sep).some((c) => KOLOM_SAMPEL.test(c)));
  if (iJudul < 0) {
    return {
      baris: [],
      kolom: [],
      galat: 'Kolom nomor sampel tidak ditemukan (mis. "Sample No.").',
    };
  }
  const judul = pecah(semua[iJudul], sep);
  const iSampel = judul.findIndex((c) => KOLOM_SAMPEL.test(c));
  const kolom = judul
    .map((j, idx) => ({ idx, judul: j, ...(bacaJudulKolom(j) || {}) }))
    .filter((k) => k.kode);
  if (!kolom.length) {
    return { baris: [], kolom: [], galat: "Tidak ada kolom parameter hematologi yang dikenali." };
  }
  const baris = [];
  for (const b of semua.slice(iJudul + 1)) {
    const sel = pecah(b, sep);
    const sampel = String(sel[iSampel] || "").trim();
    if (!sampel) continue;
    const nilai = {};
    for (const k of kolom) {
      const mentah = String(sel[k.idx] || "")
        .replace(/[*+!HLhl@]/g, "")
        .replace(",", ".")
        .trim();
      if (mentah === "" || mentah === "-" || mentah === "----") continue;
      const n = Number(mentah);
      if (Number.isFinite(n)) nilai[k.kode] = n;
    }
    baris.push({ sampel, nilai });
  }
  return { baris, kolom, galat: "" };
}

/** Nomor sampel alat → nomor lab (barcode tabung "LK-261213-0003-EDT" → "LK-261213-0003"). */
export function noLabDariSampel(sampel) {
  const t = String(sampel || "")
    .trim()
    .toUpperCase();
  const m = /^([A-Z]{2,4}-\d{6}-\d{3,5})/.exec(t);
  if (m) return m[1];
  // Barcode label ringkas: 261217000201 (angka + nomor tabung) atau 2612170002DAR.
  const r = /^(\d{6})(\d{4})(?:\d{2}|[A-Z][A-Z0-9-]*)?$/.exec(t);
  if (r && Number(r[1].slice(2, 4)) >= 1 && Number(r[1].slice(2, 4)) <= 12) {
    return `LK-${r[1]}-${r[2]}`;
  }
  return t;
}

/** Item order mana yang cocok dengan kode parameter alat (`terpakai`: id item yang sudah diisi). */
export function itemUntukParameter(items, kode, terpakai = new Set()) {
  const p = PARAMETER_ALAT.find((x) => x.kode === kode);
  if (!p) return null;
  const bebas = items.filter((i) => !terpakai.has(i.id));
  return (
    bebas.find((i) => String(i.test_kode || "").toUpperCase() === kode) ||
    bebas.find((i) => p.pola.test(String(i.test_nama || ""))) ||
    null
  );
}

/** Satuan dianggap sama bila beda hanya pada penulisan (µ/u, spasi, huruf besar). */
export function satuanSama(a, b) {
  const n = (s) =>
    String(s || "")
      .toLowerCase()
      .replace(/µ|μ/g, "u")
      .replace(/\s+/g, "")
      .replace(/x10/g, "10")
      .replace(/\*\*/g, "^");
  return !a || !b || n(a) === n(b);
}
