// Teks cepat diagnosis klinis pada formulir permintaan pemeriksaan.
// Setiap pilihan juga membawa saran obat & lama konsumsi yang umum untuk diagnosis tersebut.
// Semua nilai hanya saran — pengguna tetap boleh mengubah atau menulis sendiri.
// `icd` = kode ICD-10 yang diisikan otomatis bila kode masih bawaan (Z01.7).
// PEMETAAN ICD PERLU DICEK DOKTER PENANGGUNG JAWAB sebelum dipakai luas.
export const DIAGNOSIS_CEPAT = [
  {
    teks: "Pemeriksaan kesehatan berkala",
    obat: "tidak ada",
    lama: "—",
  },
  {
    teks: "Demam tifoid",
    icd: { kode: "A01.0", display: "Typhoid fever (Demam tifoid)" },
    obat: "Antibiotik (sefiksim/azitromisin) sesuai resep dokter",
    lama: "3–5 hari",
  },
  {
    teks: "Demam berdarah dengue",
    icd: { kode: "A91", display: "Dengue haemorrhagic fever (Demam berdarah dengue)" },
    obat: "Parasetamol",
    lama: "3–5 hari",
  },
  {
    teks: "Anemia",
    obat: "Sangobion (tablet tambah darah), rutin diminum tiap malam",
    lama: "1 bulan",
  },
  {
    teks: "Diabetes melitus",
    obat: "Metformin / glimepirid sesuai resep dokter",
    lama: "rutin jangka panjang",
  },
  {
    teks: "Hipertensi",
    icd: { kode: "I10", display: "Essential (primary) hypertension (Hipertensi esensial)" },
    obat: "Amlodipin / kaptopril sesuai resep dokter",
    lama: "rutin jangka panjang",
  },
  {
    teks: "Dislipidemia",
    obat: "Simvastatin / atorvastatin, diminum malam hari",
    lama: "rutin jangka panjang",
  },
  {
    teks: "Infeksi saluran kemih",
    icd: {
      kode: "N39.0",
      display: "Urinary tract infection, site not specified (Infeksi saluran kemih)",
    },
    obat: "Antibiotik (kotrimoksazol/siprofloksasin) sesuai resep dokter",
    lama: "3–7 hari",
  },
  {
    teks: "Gangguan fungsi hati",
    obat: "Obat hati (kurkumin/Silymarin) sesuai anjuran dokter",
    lama: "2–4 minggu",
  },
  {
    teks: "Gangguan fungsi ginjal",
    obat: "Obat dari dokter spesialis ginjal sesuai resep",
    lama: "rutin",
  },
  {
    teks: "Curiga infeksi / sepsis",
    obat: "Antibiotik intravena (selama perawatan di rumah sakit)",
    lama: "sesuai lama rawat",
  },
  {
    teks: "Kehamilan — pemeriksaan ANC",
    icd: {
      kode: "Z34.9",
      display: "Supervision of normal pregnancy, unspecified (Pengawasan kehamilan normal)",
    },
    obat: "Tablet tambah darah (SF 60 mg) + asam folat, diminum tiap malam",
    lama: "sejak awal kehamilan (rutin)",
  },
];
