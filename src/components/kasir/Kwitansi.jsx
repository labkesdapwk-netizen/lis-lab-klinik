import { formatTanggal, rupiah } from "@/lib/format";
import { labelJenis, labelMetode, terbilang } from "@/lib/kasir";
import { cn } from "@/lib/utils";

/** Kwitansi pembayaran — ukuran A5 atau struk thermal 80mm. */
export function Kwitansi({ setting, payment, logoUrl, ukuran = "a5" }) {
  const a5 = ukuran === "a5";
  const batal = payment.status === "dibatalkan";
  const rincian = Array.isArray(payment.rincian) ? payment.rincian : [];

  return (
    <div
      className={cn(
        "relative mx-auto bg-white text-black",
        a5 ? "w-[148mm] px-[8mm] py-[6mm] text-[11px]" : "w-[72mm] px-[3mm] py-[3mm] text-[10px]"
      )}
    >
      {batal ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="rotate-[-18deg] border-4 border-red-600 px-4 py-1 text-3xl font-black tracking-widest text-red-600 opacity-70">
            BATAL
          </span>
        </div>
      ) : null}

      <div className={cn("flex items-start gap-3 border-b border-black pb-2", a5 ? "" : "gap-2")}>
        {logoUrl ? <img src={logoUrl} alt="Logo" className="h-10 w-10 object-contain" /> : null}
        <div className="min-w-0 flex-1 text-center">
          <p className="font-bold uppercase leading-tight">{setting?.kop_1 || "PEMERINTAH KABUPATEN PURWAKARTA"}</p>
          <p className="font-semibold uppercase leading-tight">{setting?.kop_2 || "UPTD LABORATORIUM KESEHATAN"}</p>
          <p className="leading-tight">{setting?.kop_3 || ""}</p>
          <p className="text-[9px] leading-tight">{setting?.alamat || ""}</p>
          <p className="text-[9px] leading-tight">{setting?.telepon || ""}</p>
        </div>
      </div>

      <div className="mt-2 flex items-baseline justify-between">
        <p className={cn("font-bold uppercase tracking-wide", a5 ? "text-[13px]" : "text-[11px]")}>
          Kwitansi Pembayaran
        </p>
        <p className="tnum font-semibold">{payment.no_kwitansi}</p>
      </div>

      <div className="mt-1 space-y-0.5">
        <p>
          Telah terima dari: <span className="font-semibold">{payment.nama_pasien}</span>
        </p>
        <p className="tnum">
          No. lab {payment.no_lab} · Tanggal {formatTanggal(payment.waktu_bayar)}
        </p>
        {payment.instansi_nama ? <p>Penjamin: {payment.instansi_nama}</p> : null}
      </div>

      <table className="mt-2 w-full border-collapse">
        <thead>
          <tr className="border-y border-black text-left">
            <th className="py-0.5">Pemeriksaan</th>
            <th className="py-0.5 text-right">Tarif (Rp)</th>
          </tr>
        </thead>
        <tbody>
          {rincian.map((r, i) => (
            <tr key={`${r.kode}-${i}`} className="border-b border-dotted border-slate-400 align-top">
              <td className="py-0.5 pr-1">{r.nama}</td>
              <td className="tnum py-0.5 text-right">{rupiah(r.tarif)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-black font-semibold">
            <td className="py-1">Total</td>
            <td className="tnum py-1 text-right">{rupiah(payment.total)}</td>
          </tr>
          {payment.jenis_bayar === "bayar_langsung" && payment.metode === "tunai" ? (
            <>
              <tr>
                <td className="py-0.5">Diterima</td>
                <td className="tnum py-0.5 text-right">{rupiah(payment.jumlah_diterima)}</td>
              </tr>
              <tr>
                <td className="py-0.5">Kembalian</td>
                <td className="tnum py-0.5 text-right">{rupiah(payment.kembalian)}</td>
              </tr>
            </>
          ) : null}
        </tfoot>
      </table>

      <p className="mt-1 italic">Terbilang: {terbilang(payment.total)}</p>

      <div className="mt-1 space-y-0.5">
        <p>
          Jenis: {labelJenis(payment.jenis_bayar)}
          {payment.metode ? ` · ${labelMetode(payment.metode)}` : ""}
          {payment.no_referensi ? ` · Ref ${payment.no_referensi}` : ""}
        </p>
        {payment.jenis_bayar === "dibebaskan" ? (
          <p>
            Alasan: {payment.alasan_pembebasan_nama || "—"}
            {payment.pemberi_persetujuan ? ` (disetujui ${payment.pemberi_persetujuan})` : ""}
          </p>
        ) : null}
        {payment.jenis_bayar === "tagihan_instansi" ? <p>Ditagihkan ke {payment.instansi_nama}</p> : null}
      </div>

      <div className="mt-3 flex items-end justify-between gap-4">
        <div className="text-[9px] leading-snug">
          <p>Kasir: {payment.kasir_email || "—"}</p>
          {batal ? (
            <p className="text-red-700">
              Dibatalkan: {payment.batal_alasan || "—"}
              {payment.refund ? ` · Refund Rp ${rupiah(payment.refund)}` : ""}
            </p>
          ) : null}
        </div>
        <div className="text-center">
          <p>Purwakarta, {formatTanggal(payment.waktu_bayar)}</p>
          <p>Kasir</p>
          <div className="h-10" />
          <p className="border-t border-black px-2 pt-0.5">{payment.kasir_email || "…"}</p>
        </div>
      </div>
    </div>
  );
}
/**
 * Kwitansi untuk continuous form 2 ply (printer dot matrix, mis. Epson LX-310): lebar 9,5 in,
 * tinggi 5,5 in (½) atau 11 in (penuh). Dirancang untuk cetak tumbuk: hanya hitam, tanpa abu-abu
 * atau latar, garis tegas, huruf ≥ 10pt, tanpa logo (gambar lambat & pudar di dot matrix).
 * Bidang cetak menjauhi lubang traktor (± 0,5 in di kiri & kanan).
 */
export function KwitansiContinuous({ setting, payment, penuh = false }) {
  const batal = payment.status === "dibatalkan";
  const rincian = Array.isArray(payment.rincian) ? payment.rincian : [];
  const tunai = payment.jenis_bayar === "bayar_langsung" && payment.metode === "tunai";
  const kop = [setting?.kop_1 || "PEMERINTAH KABUPATEN PURWAKARTA", setting?.kop_2 || "UPTD LABORATORIUM KESEHATAN"]
    .filter(Boolean)
    .join(" · ");
  const kontak = [setting?.alamat, setting?.telepon].filter(Boolean).join(" · ");
  // Di ukuran ½ ruang tinggi terbatas: lebih dari 5 pemeriksaan ditata dua kolom.
  const duaKolom = !penuh && rincian.length > 5;
  const baris = duaKolom ? Math.ceil(rincian.length / 2) : rincian.length;
  const sel = (r, i) =>
    r ? (
      <>
        <td className="w-7">{i + 1}.</td>
        <td className="pr-2">{r.nama}</td>
        <td className="w-[28mm] text-right">{rupiah(r.tarif)}</td>
      </>
    ) : (
      <td colSpan={3} />
    );

  return (
    <div
      className="relative mx-auto box-border flex flex-col overflow-hidden bg-white text-black"
      style={{
        width: "9.5in",
        height: penuh ? "11in" : "5.5in",
        padding: "0.3in 0.75in 0.25in 0.75in",
        fontFamily: "Arial, Helvetica, sans-serif",
        fontSize: "10.5pt",
        lineHeight: 1.3,
      }}
    >
      {batal ? (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="rotate-[-15deg] border-4 border-black px-6 py-1 text-5xl font-black tracking-[0.3em]">BATAL</span>
        </div>
      ) : null}

      <div className="flex items-end justify-between border-b-2 border-black pb-1">
        <div className="min-w-0">
          <p className="font-bold uppercase" style={{ fontSize: "11pt" }}>{kop}</p>
          {setting?.kop_3 ? <p className="font-bold">{setting.kop_3}</p> : null}
          {kontak ? <p style={{ fontSize: "9.5pt" }}>{kontak}</p> : null}
        </div>
        <div className="shrink-0 pl-4 text-right">
          <p className="font-black uppercase tracking-widest" style={{ fontSize: "15pt" }}>Kwitansi</p>
          <p className="font-bold">No. {payment.no_kwitansi}</p>
        </div>
      </div>

      <table className="mt-1.5 w-full border-collapse">
        <tbody>
          <tr>
            <td className="w-[34mm] align-top">Telah terima dari</td>
            <td className="w-3 align-top">:</td>
            <td className="font-bold">{payment.nama_pasien}</td>
            <td className="w-[22mm] pl-4 align-top">No. lab</td>
            <td className="w-3 align-top">:</td>
            <td className="w-[40mm] font-bold">{payment.no_lab}</td>
          </tr>
          <tr>
            <td className="align-top">Untuk pembayaran</td>
            <td className="align-top">:</td>
            <td>Pemeriksaan laboratorium{payment.instansi_nama ? ` · Penjamin ${payment.instansi_nama}` : ""}</td>
            <td className="pl-4 align-top">Tanggal</td>
            <td className="align-top">:</td>
            <td>{formatTanggal(payment.waktu_bayar)}</td>
          </tr>
        </tbody>
      </table>

      <table className="mt-1.5 w-full border-collapse">
        <thead>
          <tr className="border-y border-black text-left">
            <th className="py-0.5 font-bold">No</th>
            <th className="py-0.5 font-bold">Pemeriksaan</th>
            <th className="py-0.5 text-right font-bold">Tarif (Rp)</th>
            {duaKolom ? (
              <>
                <th className="py-0.5 pl-4 font-bold">No</th>
                <th className="py-0.5 font-bold">Pemeriksaan</th>
                <th className="py-0.5 text-right font-bold">Tarif (Rp)</th>
              </>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: baris }, (_, i) => (
            <tr key={i} className="align-top">
              {sel(rincian[i], i)}
              {duaKolom ? (
                rincian[i + baris] ? (
                  <>
                    <td className="w-7 pl-4">{i + baris + 1}.</td>
                    <td className="pr-2">{rincian[i + baris].nama}</td>
                    <td className="w-[28mm] text-right">{rupiah(rincian[i + baris].tarif)}</td>
                  </>
                ) : (
                  <td colSpan={3} />
                )
              ) : null}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="border-t border-black">
            <td colSpan={duaKolom ? 4 : 1} />
            <td className="py-0.5 text-right font-bold">TOTAL</td>
            <td className="py-0.5 text-right font-black" style={{ fontSize: "12pt" }}>{rupiah(payment.total)}</td>
          </tr>
          {tunai ? (
            <tr>
              <td colSpan={duaKolom ? 6 : 3} className="whitespace-nowrap text-right">
                Diterima Rp {rupiah(payment.jumlah_diterima)} · Kembalian Rp {rupiah(payment.kembalian)}
              </td>
            </tr>
          ) : null}
        </tfoot>
      </table>

      <p className="mt-1 border-y border-black py-0.5 font-bold italic">Terbilang: {terbilang(payment.total)}</p>

      <div className="mt-auto flex items-end justify-between gap-6 pt-2">
        <div className="min-w-0" style={{ fontSize: "9.5pt" }}>
          <p>
            Cara bayar: {labelJenis(payment.jenis_bayar)}
            {payment.metode ? ` · ${labelMetode(payment.metode)}` : ""}
            {payment.no_referensi ? ` · Ref ${payment.no_referensi}` : ""}
          </p>
          {payment.jenis_bayar === "dibebaskan" ? (
            <p>
              Alasan: {payment.alasan_pembebasan_nama || "—"}
              {payment.pemberi_persetujuan ? ` (disetujui ${payment.pemberi_persetujuan})` : ""}
            </p>
          ) : null}
          {batal ? (
            <p className="font-bold">
              DIBATALKAN: {payment.batal_alasan || "—"}
              {payment.refund ? ` · Refund Rp ${rupiah(payment.refund)}` : ""}
            </p>
          ) : null}
          <p className="mt-1">Lembar 1 (putih): Pasien · Lembar 2: Arsip kasir</p>
        </div>
        <div className="w-[60mm] shrink-0 text-center">
          <p>Purwakarta, {formatTanggal(payment.waktu_bayar)}</p>
          <p>Kasir,</p>
          <div style={{ height: penuh ? "22mm" : "13mm" }} />
          <p className="border-t border-black pt-0.5 font-bold">{payment.kasir_email || "…"}</p>
        </div>
      </div>
    </div>
  );
}
