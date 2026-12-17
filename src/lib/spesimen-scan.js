import { base44 } from "@/api/base44Client";
import { daftarAktif, satuRecord } from "@/lib/lab-api";
import { urutSpesimen } from "@/lib/spesimen";
import { uraiPindaian, urutTabung } from "@/lib/barcode-label";

/**
 * Cari order dari hasil pindai barcode spesimen atau ketikan no. lab.
 * Mengembalikan { order, patient, specimens, fokus } atau null.
 */
export async function cariOrderDariKode(teks) {
  const urai = uraiPindaian(teks);
  let fokus = null;
  let orderId = "";

  if (urai.tabung) {
    // Kode angka label (no. lab + nomor tabung): tabung ke-n menurut urutan pembuatan.
    const order = await satuRecord("Order", { no_lab: urai.noLab });
    if (order) {
      const semua = await daftarAktif(
        "Specimen",
        { order_id: order.id },
        { sort: "created_date", limit: 200 }
      );
      fokus = [...semua].sort(urutTabung)[urai.tabung - 1] || null;
      orderId = order.id;
    }
  }

  const kode =
    urai.barcode ||
    String(teks || "")
      .trim()
      .toUpperCase();
  if (!orderId && !kode) return null;

  if (!orderId) {
    fokus = await satuRecord("Specimen", { barcode: kode });
    orderId = fokus?.order_id || "";
  }

  if (!orderId) {
    const order = await satuRecord("Order", { no_lab: kode });
    orderId = order?.id || "";
  }
  if (!orderId) return null;

  const order = await base44.entities.Order.get(orderId).catch(() => null);
  if (!order) return null;

  const [specimens, patient] = await Promise.all([
    daftarAktif("Specimen", { order_id: orderId }, { sort: "created_date", limit: 100 }),
    order.patient_id
      ? base44.entities.Patient.get(order.patient_id).catch(() => null)
      : Promise.resolve(null),
  ]);

  return { order, patient, specimens: specimens.sort(urutSpesimen), fokus };
}
