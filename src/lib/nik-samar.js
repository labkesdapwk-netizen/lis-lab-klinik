/** Samarkan NIK / no. kartu di layar (UU PDP): 3277••••••••0022. */
export function samarkanNomor(v, depan = 4, belakang = 4) {
  const s = String(v || "").trim();
  if (!s) return "";
  if (s.length <= depan + belakang) return s;
  return s.slice(0, depan) + "•".repeat(s.length - depan - belakang) + s.slice(-belakang);
}
