// Petugas aktif di peramban ini (akun bersama per komputer). Token dari server disimpan di
// localStorage dan dikirim di header `x-lis-petugas` (lihat auth-middleware). Kosong otomatis
// bila komputer tidak dipakai lebih dari BATAS_DIAM_MENIT.
import { useSyncExternalStore } from "react";

export const BATAS_DIAM_MENIT = 30;
const KUNCI = "lis.petugas";
const pendengar = new Set();

/** PIN yang mudah ditebak: semua angka sama, urut naik/turun, atau umum. */
export function pinLemah(pin) {
  const p = String(pin || "");
  if (/^(\d)\1+$/.test(p)) return true;
  const naik = "01234567890123456789";
  const turun = "98765432109876543210";
  if (naik.includes(p) || turun.includes(p)) return true;
  return ["1212", "121212", "112233", "1122", "2580", "123123", "6969"].includes(p);
}

function baca() {
  if (typeof window === "undefined") return null;
  try {
    const v = JSON.parse(localStorage.getItem(KUNCI) || "null");
    if (!v?.token) return null;
    if (Date.now() - (v.aktif_terakhir || 0) > BATAS_DIAM_MENIT * 60000) return null;
    return v;
  } catch {
    return null;
  }
}

let cache;
function kabari() {
  cache = undefined;
  for (const fn of pendengar) fn();
}

/** { token, akun_id, staff_id, nama, nip, aktif_terakhir } atau null. */
export function petugasAktif() {
  if (cache === undefined) cache = baca();
  return cache;
}

/** Token untuk header; null bila tidak ada / sudah kedaluwarsa karena diam. */
export function tokenPetugas() {
  return petugasAktif()?.token || null;
}

export function simpanPetugas({ token, akun_id, staff }) {
  try {
    localStorage.setItem(
      KUNCI,
      JSON.stringify({
        token,
        akun_id,
        staff_id: staff.id,
        nama: staff.nama,
        nip: staff.nip || "",
        aktif_terakhir: Date.now(),
      })
    );
  } catch {
    /* abaikan */
  }
  kabari();
}

export function keluarPetugas() {
  try {
    localStorage.removeItem(KUNCI);
  } catch {
    /* abaikan */
  }
  kabari();
}

/** Tandai komputer masih dipakai (dipanggil saat klik/ketik, dibatasi tiap 20 detik). */
export function sentuhPetugas() {
  const v = baca();
  if (!v) {
    if (cache) kabari(); // baru saja kedaluwarsa
    return;
  }
  if (Date.now() - v.aktif_terakhir < 20000) return;
  v.aktif_terakhir = Date.now();
  try {
    localStorage.setItem(KUNCI, JSON.stringify(v));
  } catch {
    /* abaikan */
  }
}

/** Periksa ulang kedaluwarsa (dipanggil berkala). */
export function periksaPetugas() {
  const lama = cache;
  const baru = baca();
  if (!!lama !== !!baru || lama?.staff_id !== baru?.staff_id) kabari();
}

function subscribe(fn) {
  pendengar.add(fn);
  const lintasTab = (e) => e.key === KUNCI && kabari();
  window.addEventListener("storage", lintasTab);
  return () => {
    pendengar.delete(fn);
    window.removeEventListener("storage", lintasTab);
  };
}

/** Petugas aktif untuk akun `akunId` (petugas milik akun lain di peramban ini diabaikan). */
export function usePetugasAktif(akunId) {
  const v = useSyncExternalStore(subscribe, petugasAktif, () => null);
  return v && (!akunId || v.akun_id === akunId) ? v : null;
}
