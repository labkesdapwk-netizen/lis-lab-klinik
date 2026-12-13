// Impor nilai rujukan (ReferenceRange) dari CSV, dengan pencocokan otomatis ke Master Pemeriksaan.
//
// Pemakaian (di VPS, dari /opt/lis):
//   sudo docker compose exec app npm run impor-rujukan
//       -> UJI COBA: tidak menulis apa pun; menampilkan pemeriksaan yang cocok, yang dilewati, dan alasannya.
//   sudo docker compose exec app npm run impor-rujukan -- --simpan --oleh email@lab --dasar "SK No. ..."
//       -> menulis. --oleh: akun LIS (admin/mutu) yang tercatat sebagai pembuat & di audit log.
//
// Opsi lain:
//   --ganti                 nilai rujukan lama untuk kode yang sama ditandai terhapus (soft delete, tercatat
//                           di audit log) lalu diganti. Tanpa opsi ini, pemeriksaan yang sudah punya nilai
//                           rujukan DILEWATI agar tidak ada dua set rujukan yang bercampur.
//   --kode "Nama=KODE"      paksa pencocokan (Nama = kolom test_nama di CSV). Boleh diulang.
//   --lewati "Nama"         jangan impor pemeriksaan ini. Boleh diulang.
//   --abaikan-satuan        tetap impor walau satuan di master berbeda dengan CSV (hati-hati).
//   --file path.csv         CSV lain (default: scripts/nilai-rujukan-pds-patklin.csv).
// Baris berstatus "JANGAN IMPOR" atau tanpa nilai tidak pernah diimpor.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { closeDb, db, entityHandler } from "lis-platform/core";
import { ensureInit } from "lis-platform/http";

// ── Argumen ──
const args = process.argv.slice(2);
const opsi = { simpan: false, ganti: false, abaikanSatuan: false, kode: {}, lewati: new Set(), oleh: "", dasar: "", file: "" };
for (let i = 0; i < args.length; i++) {
  const a = args[i];
  const nilai = () => {
    if (i + 1 >= args.length) throw new Error(`${a} butuh nilai`);
    return args[++i];
  };
  if (a === "--simpan") opsi.simpan = true;
  else if (a === "--ganti") opsi.ganti = true;
  else if (a === "--abaikan-satuan") opsi.abaikanSatuan = true;
  else if (a === "--oleh") opsi.oleh = nilai().trim();
  else if (a === "--dasar") opsi.dasar = nilai().trim();
  else if (a === "--file") opsi.file = nilai();
  else if (a === "--lewati") opsi.lewati.add(nilai().trim());
  else if (a === "--kode") {
    const v = nilai();
    const j = v.lastIndexOf("=");
    if (j < 1) throw new Error(`--kode harus berbentuk "Nama=KODE": ${v}`);
    opsi.kode[v.slice(0, j).trim()] = v.slice(j + 1).trim();
  } else throw new Error(`Opsi tidak dikenal: ${a}`);
}
if (opsi.simpan && (!opsi.oleh || !opsi.dasar)) {
  console.error('--simpan wajib disertai --oleh email@lab dan --dasar "nomor SK / dasar penetapan".');
  process.exit(1);
}

// ── CSV ──
const dir = path.dirname(fileURLToPath(import.meta.url));
const file = opsi.file || path.join(dir, "nilai-rujukan-pds-patklin.csv");
function bacaCsv(teks) {
  const rows = [];
  let row = [], sel = "", kutip = false;
  teks = teks.replace(/^\uFEFF/, "");
  for (let i = 0; i < teks.length; i++) {
    const c = teks[i];
    if (kutip) {
      if (c === '"' && teks[i + 1] === '"') { sel += '"'; i++; }
      else if (c === '"') kutip = false;
      else sel += c;
    } else if (c === '"') kutip = true;
    else if (c === ",") { row.push(sel); sel = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && teks[i + 1] === "\n") i++;
      row.push(sel); sel = "";
      if (row.some((x) => x !== "")) rows.push(row);
      row = [];
    } else sel += c;
  }
  if (sel !== "" || row.length) { row.push(sel); rows.push(row); }
  const [kepala, ...isi] = rows;
  return isi.map((r) => Object.fromEntries(kepala.map((k, j) => [k.trim(), (r[j] ?? "").trim()])));
}
const angka = (v) => (v === "" || v === undefined ? null : Number(String(v).replace(",", ".")));
const baris = bacaCsv(fs.readFileSync(file, "utf8")).filter(
  (r) => r.status_cek !== "JANGAN IMPOR" && (r.nilai_bawah !== "" || r.nilai_atas !== "" || r.teks_rujukan !== "")
);

// ── Pencocokan nama CSV -> Master Pemeriksaan ──
const norm = (s) =>
  String(s || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/µ/g, "u")
    .replace(/[^a-z0-9#%]+/g, " ")
    .trim();
// [cocok, kecuali, wajib]
const POLA = {
  "Eritrosit, hitung": [/eritrosit|\brbc\b|erythrocyte|sel darah merah/, /mch|mcv|rerata|indeks|morfolog|urin|sedimen|laju|endap|\bled\b|rdw|distribusi|g6pd|folat|volume|fragil|piruv|retik|feses/],
  Hematokrit: [/hematokrit|\bhct\b|\bht\b|\bpcv\b/, /urin/],
  Hemoglobin: [/hemoglobin|\bhb\b|\bhgb\b/, /a1c|a2|\bhbf\b|\bf\b|glik|glyc|karboks|carboxy|cohb|methemo|methb|elektrofor|varian|mch|rerata|urin|feses|tinja|anti|serum bebas|plasma bebas/],
  "Leukosit, hitung": [/leukosit|lekosit|\bwbc\b|leucocyte|leukocyte|sel darah putih/, /jenis|diff|urin|sedimen|esteras|feses|tinja|lcs|cairan|sputum|sekret/],
  "MCH (Hemoglobin Eritrosit Rerata)": [/\bmch\b|hemoglobin eritrosit rerata|\bher\b/, /mchc|kher|kadar/],
  "MCHC (Kadar Hemoglobin Eritrosit Rerata)": [/\bmchc\b|\bkher\b|kadar hemoglobin eritrosit/, null],
  "MCV (Volume Eritrosit Rerata)": [/\bmcv\b|volume eritrosit rerata|\bver\b/, null],
  "Retikulosit, hitung": [/retikulosit|\breti?c/, /hemoglobin|ret he|\bhe\b|\birf\b|absolut|abs\b|#|imatur|immature|produksi|\brpi\b/],
  "Trombosit, hitung": [/trombosit|\bplt\b|platelet/, /agregasi|mpv|pdw|\bpct\b|plateletcrit|volume|distribusi|fungsi|anti|rerata|imatur|\bipf\b/],
  Basofil: [/basofil|basophil|\bbaso\b/, /absolut|abs\b|#/],
  Eosinofil: [/eosinofil|eosinophil|\beos\b/, /absolut|abs\b|#|hitung eosinofil|jumlah eosinofil|count|sekret|hidung|urin|feses|sputum/],
  "Neutrofil batang": [/batang|\bstab\b|\bband\b/, /absolut|abs\b|#/],
  "Neutrofil segmen": [/segmen|segment|\bseg\b/, /absolut|abs\b|#/],
  Limfosit: [/limfosit|lymphocyte|\blymph?\b|\blim\b/, /absolut|abs\b|#|atipik|atypical|plasma|cd4|cd8|cairan|lcs/],
  Monosit: [/monosit|monocyte|\bmono\b/, /absolut|abs\b|#|mononukleosis|monospot/],
  "G6PD (eritrosit)": [/g6pd|g 6 pd|glukosa 6 fosfat|glucose 6 phosphate/, null],
  "Asam folat (serum)": [/folat|folic/, /eritrosit|\brbc\b/],
  "Asam folat (eritrosit)": [/folat|folic/, null, /eritrosit|\brbc\b/],
  "Besi (Fe) serum": [/\bbesi\b|\bfe\b|serum iron|\biron\b/, /tibc|uibc|ikat|binding|saturasi|saturation|feritin|ferritin/],
  "TIBC (Total iron binding capacity)": [/tibc|daya ikat besi total|total iron binding/, null],
  "Eosinofil, hitung (absolut)": [/eosinofil|eosinophil|\beos\b/, /sekret|hidung|urin|feses|sputum/, /hitung|jumlah|absolut|abs\b|#|count/],
  Feritin: [/feritin|ferritin/, null],
  "Fragilitas osmotik - awal hemolisis": [/fragilitas|osmotic fragility|osmotik/, null, /awal/],
  "Fragilitas osmotik - hemolisis lengkap": [/fragilitas|osmotic fragility|osmotik/, null, /lengkap|total|komplit/],
  Haptoglobin: [/haptoglobin/, null],
  "Hemoglobin A2 (HbA2)": [/hba2|hb a2|hemoglobin a2/, null],
  "Hemoglobin F (HbF)": [/\bhbf\b|\bhb f\b|hemoglobin f\b|hemoglobin fetal/, null],
  Hemopexin: [/hemope[kx]sin|hemopexin/, null],
  "Laju endap darah (LED)": [/\bled\b|laju endap|\besr\b|sedimentation/, null],
  Mioglobin: [/mioglobin|myoglobin/, /urin/],
  "Piruvat kinase (eritrosit)": [/piruvat kinase|pyruvate kinase/, null],
  RDW: [/\brdw\b|red cell distribution|sebaran ukuran eritrosit/, /\bsd\b/],
  "Vitamin B12 (sianokobalamin)": [/b12|kobalamin|cobalamin/, null],
  Transferin: [/transferin|transferrin/, /saturasi|saturation|reseptor|receptor|soluble/],
  "Saturasi transferin": [/saturasi transferin|transferrin saturation|saturasi tsat|\btsat\b/, null],
  "Karboksi Hb (COHb)": [/cohb|karboks|carboxy/, null],
  "Methemoglobin (MetHb)": [/methemoglobin|\bmethb\b/, null],
  Trigliserida: [/trigliserida|triglycer|\btg\b/, /urin/],
  Ureum: [/ureum|\burea\b/, /\bbun\b|nitrogen|urin|kreatinin|rasio|ratio/],
  "Berat jenis urin": [/berat jenis|\bbj\b|specific gravity/, null],
  "Galaktosa urin": [/galaktosa|galactose/, null],
  "Kalium urin 24 jam": [/kalium|potassium|\bk\b/, null, /urin/],
};
const BAGIAN_URIN = new Set(["Urinalisis"]);

function kandidat(namaCsv, bagianCsv, tests) {
  const pola = POLA[namaCsv];
  if (!pola) return [];
  const [cocok, kecuali, wajib] = pola;
  return tests.filter((t) => {
    const teks = norm(`${t.kode} ${t.nama}`);
    if (!cocok.test(teks)) return false;
    if (kecuali && kecuali.test(norm(t.nama))) return false;
    if (wajib && !wajib.test(teks)) return false;
    // Parameter urin hanya ke pemeriksaan urin; parameter darah tidak ke pemeriksaan urin.
    const urinMaster = BAGIAN_URIN.has(t.bagian) || /urin/.test(norm(t.nama));
    if (BAGIAN_URIN.has(bagianCsv) !== urinMaster) return false;
    return t.tipe_hasil !== "kualitatif" || namaCsv === "Berat jenis urin";
  });
}

const normSatuan = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/[µμ]/g, "u")
    .replace(/³/g, "^3").replace(/⁶/g, "^6").replace(/⁹/g, "^9")
    .replace(/^x/, "")
    .replace(/10\^?3\/ul|ribu\/ul|rb\/ul|10\^9\/l|\/nl|gpt\/l/, "10^3/ul")
    .replace(/10\^?6\/ul|juta\/ul|10\^12\/l|\/pl|tpt\/l/, "10^6/ul")
    .replace(/\/mm\^?3/, "/ul")
    .replace(/^mm\/jam$|^mm\/1jam$|^mm\/h$|^mm\/hr$|^mm$/, "mm/jam")
    .replace(/^fl$|^um\^3$/, "fl")
    .replace(/^pg\/sel$|^pg\/cell$/, "pg")
    .replace(/^g\/dl$|^gr\/dl$|^gram\/dl$/, "g/dl")
    .replace(/^mg\/dl$|^mgr\/dl$/, "mg/dl")
    .replace(/^meq\/24jam$|^mmol\/24jam$/, "mmol/24jam");

// ── Jalan ──
const hari = (v) => (v === "" || v === null ? "" : Number(v) < 61 ? `${v}h` : Number(v) < 730 ? `${(v / 30.4375).toFixed(1)}bl` : `${(v / 365.25).toFixed(1)}th`);
await ensureInit();
const svc = (name, user) => entityHandler({ service: true, user }, name);

let pelaku = null;
if (opsi.simpan) {
  const { rows } = await db().query(`SELECT data FROM "e_User" WHERE lower(data->>'email') = lower($1)`, [opsi.oleh]);
  pelaku = rows[0]?.data;
  if (!pelaku) throw new Error(`Akun ${opsi.oleh} tidak ditemukan di LIS.`);
  if (pelaku.role !== "admin" && !["admin", "mutu"].includes(pelaku.lab_role)) {
    throw new Error(`Akun ${opsi.oleh} bukan admin/mutu; nilai rujukan hanya boleh diubah peran admin atau mutu.`);
  }
}

const tests = (await svc("Test").filter({ is_deleted: { $ne: true } }, "kode", 5000)).filter((t) => t.kode);
const perKode = new Map(tests.map((t) => [t.kode, t]));
const rujukanLama = await svc("ReferenceRange").filter({ is_deleted: { $ne: true } }, "test_kode", 20000);
const lamaPerKode = new Map();
for (const r of rujukanLama) lamaPerKode.set(r.test_kode, [...(lamaPerKode.get(r.test_kode) || []), r]);

const kelompok = new Map();
for (const r of baris) kelompok.set(r.test_nama, [...(kelompok.get(r.test_nama) || []), r]);

const rencana = [];
const dilewati = [];
const sudahDipakai = new Map();
for (const [nama, rows] of kelompok) {
  if (opsi.lewati.has(nama)) { dilewati.push([nama, "dilewati (--lewati)"]); continue; }
  let test;
  const kodeCsv = rows.find((r) => r.test_kode)?.test_kode;
  const paksa = opsi.kode[nama] || kodeCsv;
  if (paksa) {
    test = perKode.get(paksa);
    if (!test) { dilewati.push([nama, `kode ${paksa} tidak ada di Master Pemeriksaan`]); continue; }
  } else {
    const k = kandidat(nama, rows[0].bagian, tests);
    if (!k.length) { dilewati.push([nama, "tidak ada pemeriksaan yang cocok di master"]); continue; }
    if (k.length > 1) {
      dilewati.push([nama, `lebih dari satu kandidat: ${k.map((t) => `${t.kode} (${t.nama})`).join(", ")} -> pakai --kode "${nama}=KODE"`]);
      continue;
    }
    test = k[0];
  }
  if (sudahDipakai.has(test.kode)) {
    dilewati.push([nama, `kode ${test.kode} sudah dipakai untuk "${sudahDipakai.get(test.kode)}"`]);
    continue;
  }
  const sat = rows[0].satuan;
  if (test.satuan && sat && normSatuan(test.satuan) !== normSatuan(sat) && !opsi.abaikanSatuan) {
    dilewati.push([nama, `satuan berbeda: master ${test.kode} "${test.satuan}" vs sumber "${sat}" (cek, atau --abaikan-satuan)`]);
    continue;
  }
  const ada = lamaPerKode.get(test.kode) || [];
  if (ada.length && !opsi.ganti) {
    dilewati.push([nama, `${test.kode} sudah punya ${ada.length} nilai rujukan aktif (pakai --ganti untuk mengganti/melengkapi)`]);
    continue;
  }
  // LIS memakai baris tersempit dari SEMUA baris bila tidak ada yang cocok umur/jenis kelamin pasien
  // (src/lib/hasil.js pilihRujukan) — celah umur bisa memberi rujukan neonatus ke orang dewasa.
  // Karena itu: bila set baru mencakup semua umur, rujukan lama diganti; bila tidak (mis. sumber hanya
  // memberi nilai anak), rujukan lama dipertahankan untuk umur di luar pita baru. Tanpa rujukan lama
  // yang menutup celah, parameter dilewati.
  const celahBaru = celah(rows);
  const lama = celahBaru.length ? [] : ada;
  const sisa = celahBaru.length ? celah([...rows, ...ada]) : [];
  if (sisa.length) {
    dilewati.push([nama, `umur ${sisa.join(", ")} tidak punya rujukan (sumber tidak memberi nilai, dan master belum ` +
      `punya rujukan untuk umur itu) — isi dulu di Master Pemeriksaan ${test.kode}, lalu jalankan dengan --ganti`]);
    continue;
  }
  sudahDipakai.set(test.kode, nama);
  rencana.push({ nama, test, rows, lama, dipertahankan: celahBaru.length ? ada.length : 0 });
}

/** Rentang umur (per jenis kelamin) yang tidak tercakup baris mana pun. */
function celah(list) {
  const INF = Number.MAX_SAFE_INTEGER;
  const hasil = [];
  for (const jk of ["L", "P"]) {
    const iv = list
      .filter((r) => !r.jenis_kelamin || r.jenis_kelamin === "semua" || r.jenis_kelamin === jk)
      .map((r) => [angka(r.umur_min_hari) ?? 0, angka(r.umur_max_hari) ?? INF])
      .sort((a, b) => a[0] - b[0]);
    let sampai = -1;
    for (const [a, b] of iv) {
      if (a > sampai + 1) hasil.push(`${jk} ${hari(sampai + 1)}–${hari(a - 1)}`);
      sampai = Math.max(sampai, b);
      if (sampai >= INF) break;
    }
    if (sampai < INF) hasil.push(`${jk} ${hari(sampai + 1)} ke atas`);
  }
  return hasil;
}

console.log(`\nSumber: ${path.basename(file)} — ${baris.length} baris layak impor, ${kelompok.size} parameter`);
console.log(`Master Pemeriksaan: ${tests.length} pemeriksaan aktif; nilai rujukan aktif saat ini: ${rujukanLama.length}\n`);
console.log("== AKAN DIIMPOR" + (opsi.simpan ? "" : " (uji coba, belum ditulis)"));
for (const { nama, test, rows, lama, dipertahankan } of rencana) {
  console.log(`  ${test.kode.padEnd(10)} ${test.nama}  <- "${nama}": ${rows.length} baris` +
    (lama.length ? `, mengganti ${lama.length} rujukan lama` : "") +
    (dipertahankan ? `, ${dipertahankan} rujukan lama TETAP dipakai untuk umur di luar pita baru` : "") + (test.satuan ? `  [${test.satuan}]` : "  [satuan master kosong]"));
  for (const r of rows) {
    const nilai = r.teks_rujukan || `${r.nilai_bawah || ""}–${r.nilai_atas || ""}`;
    console.log(`      ${(r.jenis_kelamin || "semua").padEnd(5)} ${`${hari(r.umur_min_hari)}–${hari(r.umur_max_hari)}`.padEnd(16)} ${nilai} ${r.satuan}` +
      (r.status_cek === "PERIKSA" ? "   (tafsiran, lihat catatan di spreadsheet)" : ""));
  }
}
console.log(`\n== DILEWATI (${dilewati.length})`);
for (const [nama, alasan] of dilewati) console.log(`  - ${nama}: ${alasan}`);

if (!opsi.simpan) {
  console.log(`\nUji coba selesai, tidak ada yang ditulis. Untuk menyimpan:\n` +
    `  sudo docker compose exec app npm run impor-rujukan -- --simpan --oleh EMAIL --dasar "NOMOR SK"` +
    (dilewati.some(([, a]) => a.includes("--ganti")) ? " [--ganti]" : ""));
  await closeDb();
  process.exit(0);
}

const waktu = new Date().toISOString();
const audit = (data) =>
  svc("AuditLog", pelaku).create({ ...data, user_email: pelaku.email, waktu, data_lama: data.data_lama ?? null });
let dibuat = 0, dihapus = 0;
for (const { test, rows, lama } of rencana) {
  for (const r of lama) {
    const baru = await svc("ReferenceRange", pelaku).update(r.id, { is_deleted: true, deleted_at: waktu, deleted_by: pelaku.email });
    await audit({ tabel: "ReferenceRange", record_id: r.id, aksi: "delete", data_lama: JSON.stringify(r), data_baru: JSON.stringify(baru) });
    dihapus++;
  }
  for (const r of rows) {
    const data = {
      test_kode: test.kode,
      test_nama: test.nama,
      jenis_kelamin: r.jenis_kelamin || "semua",
      umur_min_hari: angka(r.umur_min_hari),
      umur_max_hari: angka(r.umur_max_hari),
      nilai_bawah: angka(r.nilai_bawah),
      nilai_atas: angka(r.nilai_atas),
      teks_rujukan: r.teks_rujukan || "",
      satuan: test.satuan || r.satuan,
      sumber: r.sumber,
      dasar_perubahan: opsi.dasar,
    };
    for (const k of Object.keys(data)) if (data[k] === null) delete data[k];
    const rec = await svc("ReferenceRange", pelaku).create(data);
    await audit({ tabel: "ReferenceRange", record_id: rec.id, aksi: "create", data_baru: JSON.stringify(rec) });
    dibuat++;
  }
}
console.log(`\nSelesai: ${dibuat} nilai rujukan dibuat untuk ${rencana.length} pemeriksaan` +
  (dihapus ? `, ${dihapus} rujukan lama ditandai terhapus` : "") + ". Semua tercatat di Audit Log.");
await closeDb();
