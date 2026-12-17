// Isi & ukuran barcode label spesimen 50 × 25 mm untuk Zebra ZD230 (203 dpi = 8 dot/mm).
// Dipakai label, halaman Sampling/Penerimaan (membaca hasil pindai), dan impor hasil alat.
//
// Isi barcode (pilihan di Pengaturan Barcode Label):
//   angka   : no. lab ringkas + nomor tabung 2 digit, mis. LK-261217-0002-DAR → 261217000201.
//             Semua angka → Code 128 subset C (2 digit per simbol) → garis paling tebal.
//   kode    : no. lab ringkas + kode tabung, mis. 2612170002DAR (format sejak 10/12/2026).
//   lengkap : ID spesimen apa adanya, mis. LK-261217-0002-DAR.
// ID spesimen di database TIDAK berubah; nomor tabung dihitung dari urutan pembuatan
// spesimen dalam order (spesimen tidak pernah dihapus; ambil ulang selalu menambah di akhir),
// sehingga nomor yang sudah tercetak tidak bergeser. Bridge memakai aturan urutan yang sama.

import { jumlahModul } from "@/lib/code128";
import { barcodeDariPindaian, isiBarcodeLabel } from "@/lib/spesimen";

export const DOT_PER_MM = 8;
export const LEBAR_LABEL_MM = 50;
export const LEBAR_LABEL_DOT = LEBAR_LABEL_MM * DOT_PER_MM;
export const ZONA_SEPI_MIN_MM = 3;

export const ISI_BARCODE = [
  { value: "angka", label: "Angka saja (no. lab + nomor tabung)" },
  { value: "kode", label: "Ringkas (no. lab + kode tabung)" },
  { value: "lengkap", label: "ID lengkap" },
];
export const MODUL_DOT = [1, 2, 3];
export const TINGGI_MM = [10, 12, 15];
export const PENGATURAN_BAWAAN = { isi: "angka", modul: 2, tinggi: 10 };

const KUNCI = "lis.label.barcode";

/** Pengaturan barcode per komputer/printer (localStorage), dengan nilai bawaan. */
export function bacaPengaturanBarcode() {
  try {
    const raw = JSON.parse(globalThis.localStorage?.getItem(KUNCI) || "{}");
    return {
      isi: ISI_BARCODE.some((i) => i.value === raw.isi) ? raw.isi : PENGATURAN_BAWAAN.isi,
      modul: MODUL_DOT.includes(raw.modul) ? raw.modul : PENGATURAN_BAWAAN.modul,
      tinggi: TINGGI_MM.includes(raw.tinggi) ? raw.tinggi : PENGATURAN_BAWAAN.tinggi,
    };
  } catch {
    return { ...PENGATURAN_BAWAAN };
  }
}

export function simpanPengaturanBarcode(p) {
  globalThis.localStorage?.setItem(KUNCI, JSON.stringify(p));
}

/** Urutan tabung dalam order: waktu dibuat, lalu barcode (sama persis dengan bridge). */
export function urutTabung(a, b) {
  const wa = String(a.created_date || "~");
  const wb = String(b.created_date || "~");
  if (wa !== wb) return wa < wb ? -1 : 1;
  const ba = String(a.barcode || "");
  const bb = String(b.barcode || "");
  return ba < bb ? -1 : ba > bb ? 1 : 0;
}

/** Nomor tabung (1, 2, …) spesimen dalam order; null bila tidak dapat ditentukan. */
export function nomorTabung(spesimen, semua = []) {
  const daftar = semua.some((s) => s.barcode === spesimen.barcode) ? semua : [...semua, spesimen];
  const i = [...daftar].sort(urutTabung).findIndex((s) => s.barcode === spesimen.barcode);
  return i >= 0 ? i + 1 : null;
}

/** "LK-261217-0002" atau "LK-261217-0002-DAR" → "2612170002"; null bila format lain. */
export function noLabRingkas(teks) {
  const m = /^LK-(\d{6})-(\d{4})(?:-|$)/.exec(
    String(teks || "")
      .trim()
      .toUpperCase()
  );
  return m ? m[1] + m[2] : null;
}

/** Isi barcode sebuah spesimen menurut pengaturan; `semua` = seluruh spesimen order. */
export function isiBarcode(spesimen, { isi = PENGATURAN_BAWAAN.isi, semua = [] } = {}) {
  const barcode = String(spesimen?.barcode || "")
    .trim()
    .toUpperCase();
  if (isi === "lengkap") return barcode;
  // Nomor tabung hanya dipakai bila daftar spesimen order lengkap (semua punya waktu dibuat);
  // bila tidak, pakai kode ringkas agar nomor tidak mungkin salah tabung.
  const daftarLengkap = semua.length > 0 && semua.every((s) => s.created_date && s.barcode);
  if (isi === "angka" && daftarLengkap) {
    const ringkas = noLabRingkas(barcode);
    const n = nomorTabung(spesimen, semua);
    if (ringkas && n && n <= 99) return ringkas + String(n).padStart(2, "0");
  }
  return isiBarcodeLabel(barcode);
}

function tanggalValid(yymmdd) {
  const bulan = Number(yymmdd.slice(2, 4));
  const hari = Number(yymmdd.slice(4, 6));
  return bulan >= 1 && bulan <= 12 && hari >= 1 && hari <= 31;
}

/**
 * Hasil pindai → yang dicari:
 *  { tabung: n, noLab } untuk kode angka 12 digit (YYMMDD + 4 digit urut + 2 digit tabung),
 *  { barcode } untuk lainnya (ID lengkap, kode ringkas lama, atau no. lab).
 */
export function uraiPindaian(teks) {
  const kode = String(teks || "")
    .trim()
    .toUpperCase();
  const m = /^(\d{6})(\d{4})(\d{2})$/.exec(kode);
  if (m && tanggalValid(m[1]) && Number(m[3]) > 0) {
    return { tabung: Number(m[3]), noLab: `LK-${m[1]}-${m[2]}` };
  }
  return { barcode: barcodeDariPindaian(kode) };
}

/** Ukuran fisik barcode untuk isi & lebar modul tertentu. */
export function ukuranBarcode(teks, modul) {
  const modulTotal = jumlahModul(teks);
  const lebarDot = modulTotal * modul;
  const lebarMm = lebarDot / DOT_PER_MM;
  const zonaSepiMm = (LEBAR_LABEL_MM - lebarMm) / 2;
  return { modulTotal, lebarDot, lebarMm, zonaSepiMm, muat: zonaSepiMm >= ZONA_SEPI_MIN_MM };
}

/** Modul terbesar (≤ diminta) yang masih muat dengan zona sepi minimal; minimal 1. */
export function modulMuat(teks, diminta) {
  for (let m = diminta; m > 1; m -= 1) if (ukuranBarcode(teks, m).muat) return m;
  return 1;
}
