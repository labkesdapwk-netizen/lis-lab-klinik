/** Gelar/sebutan yang tidak dihitung sebagai nama (mis. "DR", "dr. Sp.PK"). */
const GELAR =
  /\b(prof|dr|drg|drh|dokter|bidan|bd|ns|perawat|sp|spog|sppd|spa|sppk|mkes|mm|mph|mars|amd|keb|kep|skm|sked|skep|str|sst|ners|apt)\b\.?/gi;

/** Nama dokter pengirim dianggap lengkap bila tersisa ≥3 huruf setelah gelar dibuang. */
export function namaDokterValid(nama) {
  const sisa = String(nama || "")
    .replace(/[.,]/g, " ")
    .replace(GELAR, " ")
    .replace(/[^a-zA-ZÀ-ɏ]/g, "");
  return sisa.length >= 3;
}
