// Label sumber permintaan order & asal perujuk surat pengantar.
// Dipakai bersama oleh formulir pendaftaran, daftar/detail order, dan server.

export const SUMBER_PERMINTAAN = [
  {
    value: "pengantar_luar",
    label: "Pengantar",
    tone: "blue",
    penuh: "Bawa surat pengantar dari fasyankes / dokter",
  },
  {
    value: "konsul_dokter_jaga",
    label: "Konsul dokter jaga",
    tone: "purple",
    penuh: "Tanpa surat pengantar — pemeriksaan ditentukan dokter jaga",
  },
  {
    value: "aps",
    label: "APS",
    tone: "yellow",
    penuh: "Atas permintaan sendiri — pasien memilih pemeriksaan tanpa dokter",
  },
];

/** Nama peminta yang dicatat & dicetak untuk order APS (tidak ada dokter pengirim). */
export const PENGIRIM_APS = "Atas permintaan sendiri (APS)";

/** Catatan wajib pada lembar hasil order APS. */
export const CATATAN_APS =
  "Pemeriksaan atas permintaan sendiri (APS), tanpa permintaan dokter. Konsultasikan hasil pemeriksaan dengan dokter.";

export const ASAL_PERUJUK = [
  { value: "puskesmas", label: "Puskesmas" },
  { value: "rumah_sakit", label: "Rumah Sakit" },
  { value: "klinik", label: "Klinik" },
  { value: "dokter_praktik_mandiri", label: "Dokter Praktik Mandiri" },
  { value: "perusahaan_instansi", label: "Perusahaan/Instansi" },
  { value: "lainnya", label: "Lainnya" },
];

export function metaSumber(nilai) {
  return (
    SUMBER_PERMINTAAN.find((s) => s.value === nilai) || {
      value: nilai,
      label: nilai ? "Sumber lain" : "—",
      tone: "gray",
      penuh: "",
    }
  );
}

export function labelAsalPerujuk(nilai) {
  return ASAL_PERUJUK.find((a) => a.value === nilai)?.label || (nilai ? nilai : "—");
}
