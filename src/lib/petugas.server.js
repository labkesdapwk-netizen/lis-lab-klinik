// Petugas aktif untuk akun bersama (satu akun login per komputer, mis. sampling@...).
// Petugas memilih namanya dari Data Pegawai lalu memasukkan PIN; server memberi token bertanda
// tangan yang dikirim browser di setiap panggilan, sehingga auth.me() memuat `petugas` dan
// semua penulisan tercatat atas nama orang tersebut (lihat lis-platform/core: bacaPetugas).
import { cocokPin, hashPin, tandaPetugas } from "lis-platform/core";
import { catatAudit } from "@/lib/lab.server";
import { pinLemah } from "@/lib/petugas";

const daftar = (res) => (Array.isArray(res) ? res : res?.items || []);
const MAKS_SALAH = 5;
const KUNCI_MENIT = 5;
// Peran yang tindakannya setara tanda tangan pribadi: tidak boleh memakai akun bersama.
export const PERAN_WAJIB_PRIBADI = ["admin", "validator", "dokter"];

function galat(pesan, status = 400) {
  return Object.assign(new Error(pesan), { status });
}

async function perluLogin(base44) {
  const me = await base44.auth.me();
  if (!me) throw galat("Anda harus masuk terlebih dahulu.", 401);
  return me;
}

async function perluPengelolaStaf(base44) {
  const me = await perluLogin(base44);
  if (!(me.role === "admin" || ["admin", "mutu"].includes(me.lab_role))) {
    throw galat("Hanya admin dan mutu yang dapat mengatur PIN petugas.", 403);
  }
  return me;
}

async function pinStaf(svc, staff_id) {
  return daftar(await svc.entities.StaffPin.filter({ staff_id }, { limit: 1 }))[0] || null;
}

/** Staf aktif yang sudah punya PIN — pilihan di dialog "Pilih petugas". */
export async function daftarPetugas(base44) {
  await perluLogin(base44);
  const svc = base44.asServiceRole;
  const [staf, pin] = await Promise.all([
    svc.entities.Staff.filter({ is_deleted: { $ne: true } }, { sort: "nama", limit: 500 }),
    svc.entities.StaffPin.list(undefined, 1000),
  ]);
  const punya = new Set(daftar(pin).map((p) => p.staff_id));
  return daftar(staf)
    .filter((s) => punya.has(s.id))
    .map((s) => ({ id: s.id, nama: s.nama || "", nip: s.nip || "", profesi: s.profesi || "" }));
}

/** Cocokkan PIN → token petugas aktif. 5× salah berturut-turut → terkunci 5 menit. */
export async function masukPetugas(base44, { staff_id, pin }) {
  const me = await perluLogin(base44);
  const svc = base44.asServiceRole;
  const staff = await svc.entities.Staff.get(staff_id).catch(() => null);
  if (!staff || staff.is_deleted) throw galat("Petugas tidak ditemukan.", 404);
  const rec = await pinStaf(svc, staff_id);
  if (!rec) throw galat("Petugas ini belum punya PIN. Minta admin mengaturnya di Data Pegawai.");
  const sekarang = Date.now();
  if (rec.kunci_sampai && new Date(rec.kunci_sampai).getTime() > sekarang) {
    const sisa = Math.ceil((new Date(rec.kunci_sampai).getTime() - sekarang) / 60000);
    throw galat(`PIN terkunci karena salah ${MAKS_SALAH} kali. Coba lagi ${sisa} menit lagi.`, 429);
  }
  if (!cocokPin(String(pin || ""), rec.pin_hash)) {
    const gagal = (Number(rec.gagal) || 0) + 1;
    const kunci = gagal >= MAKS_SALAH;
    await svc.entities.StaffPin.update(rec.id, {
      gagal: kunci ? 0 : gagal,
      kunci_sampai: kunci ? new Date(sekarang + KUNCI_MENIT * 60000).toISOString() : "",
    });
    await catatAudit(svc, {
      tabel: "PetugasAktif",
      record_id: staff_id,
      aksi: "pin_salah",
      data_baru: { staff: staff.nama, percobaan: gagal },
      user_email: me.email,
    });
    throw galat(
      kunci
        ? `PIN salah ${MAKS_SALAH} kali. Terkunci ${KUNCI_MENIT} menit.`
        : `PIN salah. Sisa ${MAKS_SALAH - gagal} percobaan.`,
      401
    );
  }
  if (rec.gagal || rec.kunci_sampai) {
    await svc.entities.StaffPin.update(rec.id, { gagal: 0, kunci_sampai: "" });
  }
  await catatAudit(svc, {
    tabel: "PetugasAktif",
    record_id: staff_id,
    aksi: "masuk",
    data_baru: { staff: staff.nama, akun: me.email },
    user_email: me.email,
    petugas: { staff_id: staff.id, nama: staff.nama },
  });
  return {
    token: tandaPetugas({ userId: me.id, staff }),
    staff: { id: staff.id, nama: staff.nama || "", nip: staff.nip || "" },
  };
}

/** Status PIN satu staf (tanpa hash). */
export async function statusPin(base44, { staff_id }) {
  await perluPengelolaStaf(base44);
  const rec = await pinStaf(base44.asServiceRole, staff_id);
  return {
    ada: !!rec,
    diatur_waktu: rec?.diatur_waktu || null,
    terkunci: !!(rec?.kunci_sampai && new Date(rec.kunci_sampai).getTime() > Date.now()),
  };
}

/** Atur / ganti PIN staf (diketik sendiri oleh staf di depan admin/mutu). */
export async function aturPin(base44, { staff_id, pin }) {
  const me = await perluPengelolaStaf(base44);
  const svc = base44.asServiceRole;
  const p = String(pin || "");
  if (!/^\d{4,6}$/.test(p)) throw galat("PIN harus 4–6 angka.");
  if (pinLemah(p)) throw galat("PIN terlalu mudah ditebak (mis. 1234, 0000). Pilih angka lain.");
  const staff = await svc.entities.Staff.get(staff_id).catch(() => null);
  if (!staff || staff.is_deleted) throw galat("Staf tidak ditemukan.", 404);
  const isi = {
    pin_hash: hashPin(p),
    gagal: 0,
    kunci_sampai: "",
    diatur_waktu: new Date().toISOString(),
    diatur_oleh: me.email,
  };
  const rec = await pinStaf(svc, staff_id);
  if (rec) await svc.entities.StaffPin.update(rec.id, isi);
  else await svc.entities.StaffPin.create({ staff_id, ...isi });
  await catatAudit(svc, {
    tabel: "StaffPin",
    record_id: staff_id,
    aksi: rec ? "ganti_pin" : "atur_pin",
    data_baru: { staff: staff.nama },
    user_email: me.email,
    petugas: me.petugas,
  });
  return { ok: true };
}

export async function hapusPin(base44, { staff_id }) {
  const me = await perluPengelolaStaf(base44);
  const svc = base44.asServiceRole;
  const rec = await pinStaf(svc, staff_id);
  if (rec) await svc.entities.StaffPin.delete(rec.id);
  await catatAudit(svc, {
    tabel: "StaffPin",
    record_id: staff_id,
    aksi: "hapus_pin",
    user_email: me.email,
    petugas: me.petugas,
  });
  return { ok: true };
}
