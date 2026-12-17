import { Code128 } from "@/components/barcode/Code128";
import { formatTanggal } from "@/lib/format";
import { namaBersapaan } from "@/lib/pasien";
import {
  DOT_PER_MM,
  LEBAR_LABEL_DOT,
  bacaPengaturanBarcode,
  isiBarcode,
  modulMuat,
  ukuranBarcode,
} from "@/lib/barcode-label";
import "./label.css";

/**
 * Satu label 50 × 25 mm per spesimen. Isi, lebar modul, dan tinggi barcode mengikuti
 * Pengaturan Barcode Label (per komputer). `semua` = seluruh spesimen order, untuk nomor tabung.
 * `pengaturan` & `catatan` hanya untuk cetak sampel uji.
 */
export function LabelPrint({ order, specimens = [], semua = [], pengaturan, catatan }) {
  const p = pengaturan || bacaPengaturanBarcode();
  // Gabungkan spesimen yang dicetak ke daftar order: tabung baru yang belum ada di daftar
  // ikut dihitung, sehingga dua tabung tidak mungkin mendapat nomor yang sama.
  const daftarOrder = [...semua];
  specimens.forEach((s) => {
    if (!daftarOrder.some((x) => x.barcode === s.barcode)) daftarOrder.push(s);
  });
  return (
    <div className="label-sheet">
      {specimens.map((s) => {
        const isi = isiBarcode(s, { isi: p.isi, semua: daftarOrder });
        const modul = modulMuat(isi, p.modul);
        const { lebarDot } = ukuranBarcode(isi, modul);
        // Barcode diletakkan pada kelipatan dot dari tepi kiri label agar tiap garis jatuh
        // tepat di titik kepala cetak (tanpa pembulatan/penghalusan).
        const kiriMm = Math.floor((LEBAR_LABEL_DOT - lebarDot) / 2) / DOT_PER_MM;
        return (
          <div className={"lbl" + (p.tinggi >= 15 ? " lbl-tinggi" : "")} key={s.id || s.barcode}>
            <div className="lbl-head">
              <span className="lbl-nama">{namaBersapaan(order)}</span>
              {order.prioritas === "cito" ? <span className="lbl-cito">CITO</span> : null}
            </div>
            <div className="lbl-bc-wrap" style={{ paddingLeft: `${kiriMm}mm` }}>
              <Code128 value={isi} modulDot={modul} tinggiMm={p.tinggi} />
            </div>
            <p className="lbl-kode">{s.barcode}</p>
            <p className="lbl-meta">
              {catatan ||
                `${formatTanggal(order.tgl_lahir)} · ${order.jenis_kelamin || ""} · ${
                  s.jenis_spesimen || ""
                }`}
            </p>
          </div>
        );
      })}
    </div>
  );
}
