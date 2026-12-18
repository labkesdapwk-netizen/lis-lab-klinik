// Penomoran otomatis: rekam medis (RM-000001) dan nomor laboratorium (LK-YYMMDD-0001).
import { secrets } from "base44:runtime";
import { tanggalJakarta } from "@/lib/waktu";

const MCU_HAJI_API_BAWAAN = "https://mcuhaji.base44.app/api/entities";

function daftar(res) {
  return Array.isArray(res) ? res : res?.items || [];
}

export async function nomorRm(svc) {
  const res = await svc.entities.Patient.list({ sort: "-no_rm", limit: 1 });
  const terakhir = daftar(res)[0]?.no_rm || "";
  const angka = Number(String(terakhir).replace(/\D/g, "")) || 0;
  return `RM-${String(angka + 1).padStart(6, "0")}`;
}

export async function nomorLab(svc, ref = new Date()) {
  const tgl = tanggalJakarta(ref).replace(/-/g, "");
  const prefix = `LK-${tgl.slice(2)}-`;
  // Cari nomor terakhir dengan awalan tanggal yang sama (bukan nomor terbesar global),
  // agar order bertanggal lain tidak membuat penghitung hari ini mulai ulang.
  const res = await svc.entities.Order.filter(
    { no_lab: { $regex: `^${prefix}` } },
    { sort: "-no_lab", limit: 1 }
  );
  const terakhir = daftar(res)[0]?.no_lab || "";
  const urut = terakhir.startsWith(prefix) ? Number(terakhir.slice(prefix.length)) || 0 : 0;
  // Nomor harian bersama: nomor MCU Haji pada tanggal yang sama ikut dihitung.
  const urutMcu = await urutMcuHaji(tgl);
  return `${prefix}${String(Math.max(urut, urutMcu) + 1).padStart(4, "0")}`;
}

/**
 * Urutan terakhir pendaftaran MCU Haji hari itu (MCU-1448-DDMM-NNN), 0 bila tidak tersedia.
 * Aktif hanya bila MCU_HAJI_TOKEN diisi. Gagal/lambat (> 3 dtk) tidak menghambat pendaftaran.
 */
async function urutMcuHaji(tgl) {
  const token = String(secrets.get("MCU_HAJI_TOKEN") || "").trim();
  if (!token) return 0;
  const base = String(secrets.get("MCU_HAJI_API_URL") || MCU_HAJI_API_BAWAAN).replace(/\/$/, "");
  const ddmm = `${tgl.slice(6, 8)}${tgl.slice(4, 6)}`;
  const q = encodeURIComponent(
    JSON.stringify({ nomor_registrasi: { $regex: `^MCU-1448-${ddmm}-` } })
  );
  try {
    const res = await fetch(`${base}/PendaftaranMCU?q=${q}&limit=1&sort=-nomor_registrasi`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) {
      console.warn(`[nomor] MCU Haji HTTP ${res.status}; nomor lab memakai urutan LIS saja`);
      return 0;
    }
    const nomor = daftar(await res.json())[0]?.nomor_registrasi || "";
    return Number((/(\d+)$/.exec(nomor) || [])[1]) || 0;
  } catch (err) {
    console.warn(`[nomor] MCU Haji tidak terjangkau (${err?.name || err}); urutan LIS saja`);
    return 0;
  }
}
