// Helper worklist hasil: singkatan bagian, ringkasan pemeriksaan, progres per bagian, TAT.

export const BAGIAN = [
  { nama: "Hematologi", kode: "HEM", singkat: "Hema" },
  { nama: "Kimia Klinik", kode: "KK", singkat: "Kimia" },
  { nama: "Urinalisis", kode: "URI", singkat: "Urin" },
  { nama: "Feses", kode: "FES", singkat: "Feses" },
  { nama: "Imunoserologi", kode: "IMS", singkat: "Imuno" },
  { nama: "Molekuler", kode: "MOL", singkat: "Molek" },
  { nama: "Mikrobiologi", kode: "MIK", singkat: "Mikro" },
  { nama: "Toksikologi", kode: "TOK", singkat: "Toksik" },
  { nama: "Pemeriksaan Umum", kode: "PU", singkat: "Umum" },
];

const URUT_BAGIAN = new Map(BAGIAN.map((b, i) => [b.nama, i]));

/** Nama pendek bagian untuk chip (mis. "Kimia", "Umum"); bagian tak dikenal memakai kata pertama. */
export function singkatBagian(nama) {
  const b = BAGIAN.find((x) => x.nama === nama);
  if (b) return b.singkat;
  return String(nama || "—")
    .split(/\s+/)[0]
    .slice(0, 8);
}

export function kodeBagian(nama) {
  const b = BAGIAN.find((x) => x.nama === nama);
  if (b) return b.kode;
  return String(nama || "—")
    .split(/\s+/)
    .map((k) => k[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();
}

/** Urutan tampil: bagian → paket → urutan master tes → nama. */
export function urutItem(tes) {
  return (a, b) => {
    const ba = URUT_BAGIAN.get(a.bagian) ?? 99;
    const bb = URUT_BAGIAN.get(b.bagian) ?? 99;
    if (ba !== bb) return ba - bb;
    const pa = a.paket_nama || "";
    const pb = b.paket_nama || "";
    if (pa !== pb) return pa ? (pb ? pa.localeCompare(pb, "id") : -1) : 1;
    const ua = Number(tes?.[a.test_kode]?.urutan ?? 9999);
    const ub = Number(tes?.[b.test_kode]?.urutan ?? 9999);
    if (ua !== ub) return ua - ub;
    return String(a.test_nama || "").localeCompare(String(b.test_nama || ""), "id");
  };
}

/**
 * Ringkasan pemeriksaan: paket dihitung sebagai satu entri "Darah Lengkap (14)",
 * tes lepas ditulis namanya. Hasil: [{ label, rincian: [nama tes] }].
 */
export function ringkasPemeriksaan(items) {
  const hasil = [];
  const paket = new Map();
  for (const i of items) {
    if (i.paket_nama) {
      if (!paket.has(i.paket_nama)) {
        const entri = { label: "", rincian: [] };
        paket.set(i.paket_nama, entri);
        hasil.push(entri);
      }
      paket.get(i.paket_nama).rincian.push(i.test_nama);
    } else {
      hasil.push({ label: i.test_nama, rincian: [i.test_nama] });
    }
  }
  for (const [nama, entri] of paket) entri.label = `${nama} (${entri.rincian.length})`;
  return hasil;
}

/** Progres per bagian: [{ bagian, kode, terisi, total, valid }]. */
export function progresBagian(items, hasilMap) {
  const per = new Map();
  for (const i of items) {
    const k = i.bagian || "Lainnya";
    if (!per.has(k))
      per.set(k, {
        bagian: k,
        kode: kodeBagian(k),
        singkat: singkatBagian(k),
        terisi: 0,
        total: 0,
        valid: 0,
      });
    const p = per.get(k);
    const h = hasilMap.get(i.id);
    p.total += 1;
    if (h) p.terisi += 1;
    if (h?.status === "divalidasi") p.valid += 1;
  }
  return [...per.values()].sort(
    (a, b) => (URUT_BAGIAN.get(a.bagian) ?? 99) - (URUT_BAGIAN.get(b.bagian) ?? 99)
  );
}

/** Target TAT bawaan bila master tes belum mengisi target_tat_menit. */
export const TAT_BAWAAN = { cito: 60, rutin: 180 };

/** Target TAT order (menit): target tersingkat dari tes yang ditampilkan. */
export function targetTat(items, tes, prioritas) {
  const target = items
    .map((i) => Number(tes?.[i.test_kode]?.target_tat_menit))
    .filter((n) => Number.isFinite(n) && n > 0);
  const bawaan = prioritas === "cito" ? TAT_BAWAAN.cito : TAT_BAWAAN.rutin;
  if (!target.length) return bawaan;
  const min = Math.min(...target);
  return prioritas === "cito" ? Math.min(min, bawaan) : min;
}

/** Status TAT: "aman" | "dekat" (≥ 75% target) | "lewat". */
export function statusTat(menit, target) {
  if (!Number.isFinite(menit) || !target) return "aman";
  if (menit >= target) return "lewat";
  if (menit >= target * 0.75) return "dekat";
  return "aman";
}

export function teksDurasi(menit) {
  if (!Number.isFinite(menit) || menit < 0) return "—";
  const m = Math.floor(menit);
  if (m < 60) return `${m} mnt`;
  const j = Math.floor(m / 60);
  const s = m % 60;
  if (j < 24) return s ? `${j} j ${s} mnt` : `${j} j`;
  const h = Math.floor(j / 24);
  return `${h} hr ${j % 24} j`;
}

/**
 * Tab worklist dihitung per ORDER.
 * - perlu: masih ada tes belum diisi atau baru diperiksa (bawaan)
 * - belum / diperiksa / diverifikasi: ada tes dengan status itu
 * - selesai: semua tes divalidasi
 */
export const TAB_WORKLIST = [
  { key: "perlu", label: "Perlu dikerjakan" },
  { key: "belum", label: "Belum diisi" },
  { key: "diperiksa", label: "Perlu verifikasi" },
  { key: "diverifikasi", label: "Perlu validasi" },
  { key: "selesai", label: "Selesai" },
  { key: "all", label: "Semua" },
];

export function masukTab(items, hasilMap, tab) {
  const st = items.map((i) => hasilMap.get(i.id)?.status || "belum");
  switch (tab) {
    case "perlu":
      return st.some((s) => s === "belum" || s === "diperiksa");
    case "belum":
      return st.includes("belum");
    case "diperiksa":
      return st.includes("diperiksa");
    case "diverifikasi":
      return st.includes("diverifikasi");
    case "selesai":
      return st.length > 0 && st.every((s) => s === "divalidasi");
    default:
      return true;
  }
}
