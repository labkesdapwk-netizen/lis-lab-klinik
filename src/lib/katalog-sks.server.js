// Katalog pemeriksaan fisik untuk Surat Keterangan Sehat (SKS): satu klik dari Master
// Pemeriksaan. Tarif SKS tetap satu harga (lewat Paket SKS); item fisik tambahan bertarif 0
// sehingga permintaan tambahan pasien (visus, gigi, THT, ...) tidak mengubah harga.
// Tes/paket yang sudah ada tidak ditimpa — hanya ditandai sebagai dasar surat sehat bila belum.
import { auditedWrite } from "@/lib/lab.server";
import { JENIS_TANPA_SPESIMEN } from "@/lib/spesimen";
import { KATALOG_SKS, PAKET_SKS } from "@/lib/katalog-sks";

import { bolehAturSks } from "@/lib/surat-sehat.server";

function daftar(res) {
  return Array.isArray(res) ? res : res?.items || [];
}

const rapi = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/** Cari tes yang sudah ada: kode sama, atau nama/alias sama (abaikan spasi & tanda baca). */
function cariAda(tests, def) {
  const nama = new Set([def.nama, ...(def.alias || [])].map(rapi));
  return (
    tests.find((t) => String(t.kode || "").toUpperCase() === def.kode) ||
    tests.find((t) => nama.has(rapi(t.nama)))
  );
}

export async function pasangKatalogSks(base44) {
  const me = await base44.auth.me();
  if (!bolehAturSks(me)) {
    throw Object.assign(new Error("Hanya dokter, admin, atau mutu"), { status: 403 });
  }
  const svc = base44.asServiceRole;
  const tests = daftar(
    await svc.entities.Test.filter({ is_deleted: { $ne: true } }, { limit: 2000 })
  );
  const paketAda = daftar(
    await svc.entities.Paket.filter({ is_deleted: { $ne: true } }, { limit: 1000 })
  );

  const hasil = { dibuat: [], ditandai: [], sudahAda: [], bertarif: [], paket: "" };
  const kodeStandar = [];

  for (const [i, def] of KATALOG_SKS.entries()) {
    const ada = cariAda(tests, def);
    let kode = def.kode;
    if (ada) {
      kode = ada.kode;
      // Item tambahan yang sudah bertarif akan menambah harga di luar Paket SKS.
      if (!def.standar && Number(ada.tarif) > 0) hasil.bertarif.push(ada.nama);
      const dasar = Array.isArray(ada.dasar_surat) ? ada.dasar_surat : [];
      const patch = {};
      if (!dasar.includes("sehat_jasmani")) patch.dasar_surat = [...dasar, "sehat_jasmani"];
      // Lengkapi hanya isian yang masih kosong — nilai yang sudah diatur tidak ditimpa.
      const kosong = (v) => v == null || v === "" || (Array.isArray(v) && !v.length);
      if (ada.tipe_hasil === def.tipe_hasil) {
        if (def.opsi_hasil && kosong(ada.opsi_hasil)) patch.opsi_hasil = def.opsi_hasil;
        if (def.nilai_bawaan && kosong(ada.nilai_bawaan)) patch.nilai_bawaan = def.nilai_bawaan;
      }
      if (def.nilai_normal_teks && kosong(ada.nilai_normal_teks)) {
        patch.nilai_normal_teks = def.nilai_normal_teks;
      }
      if (def.satuan && kosong(ada.satuan)) patch.satuan = def.satuan;
      if (kosong(ada.urutan)) patch.urutan = 900 + i;
      if (Object.keys(patch).length) {
        await auditedWrite(base44, {
          alur_sks: true,
          tabel: "Test",
          aksi: "update",
          id: ada.id,
          me,
          data: patch,
        });
        hasil.ditandai.push(ada.nama);
      } else {
        hasil.sudahAda.push(ada.nama);
      }
    } else {
      await auditedWrite(base44, {
        alur_sks: true,
        tabel: "Test",
        aksi: "create",
        me,
        data: {
          kode: def.kode,
          nama: def.nama,
          bagian: "Pemeriksaan Umum",
          dapat_dipesan: true,
          jenis_spesimen: JENIS_TANPA_SPESIMEN,
          metode: def.metode || "",
          satuan: def.satuan || "",
          desimal: def.desimal ?? 0,
          tipe_hasil: def.tipe_hasil,
          opsi_hasil: def.opsi_hasil || [],
          nilai_bawaan: def.nilai_bawaan || "",
          nilai_normal_teks: def.nilai_normal_teks || "",
          dasar_surat: ["sehat_jasmani"],
          tes_narkoba: false,
          tarif: 0,
          urutan: 900 + i,
        },
      });
      hasil.dibuat.push(def.nama);
    }
    if (def.standar) kodeStandar.push(kode);
  }

  const paket =
    paketAda.find((p) => String(p.kode || "").toUpperCase() === PAKET_SKS.kode) ||
    paketAda.find((p) => rapi(p.nama) === rapi(PAKET_SKS.nama));
  if (paket) {
    hasil.paket = `Paket "${paket.nama}" sudah ada — tidak diubah.`;
  } else {
    await auditedWrite(base44, {
      alur_sks: true,
      tabel: "Paket",
      aksi: "create",
      me,
      data: {
        kode: PAKET_SKS.kode,
        nama: PAKET_SKS.nama,
        bagian: "Pemeriksaan Umum",
        tarif: PAKET_SKS.tarif,
        test_kode: kodeStandar,
        aktif: true,
      },
    });
    hasil.paket = `Paket "${PAKET_SKS.nama}" dibuat (Rp ${PAKET_SKS.tarif.toLocaleString("id-ID")}).`;
  }
  return hasil;
}
