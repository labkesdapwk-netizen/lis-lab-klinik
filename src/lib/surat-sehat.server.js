// Pengaturan Surat Keterangan Sehat untuk dokter: daftar pemeriksaan fisik (Test bertanda
// dasar surat sehat jasmani) dan isi Paket SKS. Dokter hanya boleh mengubah isian klinis
// (nama, tipe, opsi, nilai bawaan/normal, urutan); tarif tetap diatur admin di Master.
import { auditedWrite } from "@/lib/lab.server";
import { JENIS_TANPA_SPESIMEN } from "@/lib/spesimen";
import { PAKET_SKS } from "@/lib/katalog-sks";
import { canKonsul, canManageMaster } from "@/lib/roles";

export function bolehAturSks(me) {
  return canKonsul(me) || canManageMaster(me);
}

function tolak(pesan, status = 400) {
  return Object.assign(new Error(pesan), { status });
}

function daftar(res) {
  return Array.isArray(res) ? res : res?.items || [];
}

const sehat = (t) => Array.isArray(t?.dasar_surat) && t.dasar_surat.includes("sehat_jasmani");

async function cariPaketSks(svc) {
  const semua = daftar(
    await svc.entities.Paket.filter({ is_deleted: { $ne: true } }, { limit: 1000 })
  );
  return (
    semua.find((p) => String(p.kode || "").toUpperCase() === PAKET_SKS.kode) ||
    semua.find((p) => (p.nama || "").toLowerCase() === PAKET_SKS.nama.toLowerCase()) ||
    null
  );
}

export async function muatPengaturanSks(base44) {
  const me = await base44.auth.me();
  if (!bolehAturSks(me)) throw tolak("Hanya dokter, admin, atau mutu", 403);
  const svc = base44.asServiceRole;
  const tests = daftar(
    await svc.entities.Test.filter({ is_deleted: { $ne: true } }, { limit: 2000 })
  );
  const paket = await cariPaketSks(svc);
  const items = tests
    .filter(sehat)
    .sort((a, b) => (a.urutan ?? 1e9) - (b.urutan ?? 1e9) || a.nama.localeCompare(b.nama, "id"))
    .map((t) => ({
      id: t.id,
      kode: t.kode,
      nama: t.nama,
      tipe_hasil: t.tipe_hasil || "kualitatif",
      satuan: t.satuan || "",
      metode: t.metode || "",
      opsi_hasil: Array.isArray(t.opsi_hasil) ? t.opsi_hasil : [],
      nilai_bawaan: t.nilai_bawaan || "",
      nilai_normal_teks: t.nilai_normal_teks || "",
      urutan: t.urutan ?? null,
      dapat_dipesan: t.dapat_dipesan !== false,
      tarif: Number(t.tarif) || 0,
      di_paket: !!paket && (paket.test_kode || []).includes(t.kode),
    }));
  return {
    items,
    paket: paket
      ? { id: paket.id, kode: paket.kode, nama: paket.nama, tarif: Number(paket.tarif) || 0 }
      : null,
    bolehTarif: canManageMaster(me),
  };
}

/** Kode unik dari nama, mis. "Tes keseimbangan" → "TESKESEI". */
function kodeBaru(nama, dipakai) {
  const dasar =
    String(nama || "")
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 8) || "FISIK";
  let kode = dasar;
  for (let i = 2; dipakai.has(kode); i += 1) kode = `${dasar}${i}`;
  return kode;
}

export async function simpanItemSks(base44, d) {
  const me = await base44.auth.me();
  if (!bolehAturSks(me)) throw tolak("Hanya dokter, admin, atau mutu", 403);
  const svc = base44.asServiceRole;

  const nama = String(d.nama || "").trim();
  if (!nama) throw tolak("Nama pemeriksaan wajib diisi");
  const tipe = d.tipe_hasil === "numerik" ? "numerik" : "kualitatif";
  const opsi =
    tipe === "kualitatif" ? (d.opsi_hasil || []).map((o) => o.trim()).filter(Boolean) : [];
  const isian = {
    nama,
    tipe_hasil: tipe,
    satuan: String(d.satuan || "").trim(),
    metode: String(d.metode || "").trim(),
    opsi_hasil: opsi,
    nilai_bawaan: tipe === "kualitatif" ? String(d.nilai_bawaan || "").trim() : "",
    nilai_normal_teks: String(d.nilai_normal_teks || "").trim(),
    dapat_dipesan: d.dapat_dipesan !== false,
  };
  if (Number.isFinite(Number(d.urutan)) && d.urutan !== null && d.urutan !== "") {
    isian.urutan = Number(d.urutan);
  }

  const semua = daftar(
    await svc.entities.Test.filter({ is_deleted: { $ne: true } }, { limit: 2000 })
  );
  let kode;
  if (d.id) {
    const lama = semua.find((t) => t.id === d.id);
    // Dokter hanya mengubah pemeriksaan surat sehat, bukan tes laboratorium lain.
    if (!lama || !sehat(lama)) throw tolak("Pemeriksaan ini bukan bagian surat sehat", 403);
    kode = lama.kode;
    await auditedWrite(base44, {
      tabel: "Test",
      aksi: "update",
      id: d.id,
      me,
      data: isian,
      alur_sks: true,
    });
  } else {
    kode = kodeBaru(nama, new Set(semua.map((t) => String(t.kode || "").toUpperCase())));
    await auditedWrite(base44, {
      tabel: "Test",
      aksi: "create",
      me,
      alur_sks: true,
      data: {
        ...isian,
        kode,
        bagian: "Pemeriksaan Umum",
        jenis_spesimen: JENIS_TANPA_SPESIMEN,
        desimal: 0,
        dasar_surat: ["sehat_jasmani"],
        tes_narkoba: false,
        // Item tambahan surat sehat tidak menambah harga (tarif SKS satu harga lewat paket).
        tarif: 0,
        urutan: isian.urutan ?? 950,
      },
    });
  }

  if (typeof d.di_paket === "boolean") {
    const paket = await cariPaketSks(svc);
    if (paket) {
      const isi = Array.isArray(paket.test_kode) ? paket.test_kode : [];
      const ada = isi.includes(kode);
      if (d.di_paket !== ada) {
        await auditedWrite(base44, {
          tabel: "Paket",
          aksi: "update",
          id: paket.id,
          me,
          alur_sks: true,
          data: { test_kode: d.di_paket ? [...isi, kode] : isi.filter((k) => k !== kode) },
        });
      }
    }
  }
  return { ok: true, kode };
}
