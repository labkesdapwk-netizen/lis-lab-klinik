import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { formatTanggal } from "@/lib/format";
import { usiaTeks } from "@/lib/waktu";
import { samarkanNomor } from "@/lib/nik-samar";

function Kotak({ label, nilai, mono, aksi }) {
  return (
    <div className="rounded border border-border bg-white px-2 py-1.5">
      <p className="flex items-center justify-between gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
        {aksi}
      </p>
      <p className={mono ? "tnum text-[14px] font-bold" : "text-[13px] font-semibold"}>
        {nilai || "—"}
      </p>
    </div>
  );
}

/** Identitas pasien besar-besar untuk pencocokan sebelum sampling / penerimaan. */
export function IdentitasPasien({ order, patient }) {
  const [tampilNik, setTampilNik] = useState(false);
  const nik = patient?.nik || "";
  return (
    <div className="rounded border-2 border-primary/30 bg-primary/5 p-3">
      <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-primary">
        Cocokkan langsung dengan pasien
      </p>
      <p className="mt-0.5 text-2xl font-bold leading-tight text-foreground">
        {order?.nama_pasien || "—"}
      </p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <Kotak
          label="Tanggal lahir"
          nilai={`${formatTanggal(order?.tgl_lahir)} · ${order?.usia_teks || usiaTeks(order?.tgl_lahir)}`}
        />
        <Kotak
          label="NIK"
          nilai={tampilNik ? nik : samarkanNomor(nik)}
          mono
          aksi={
            nik ? (
              <button
                type="button"
                onClick={() => setTampilNik((v) => !v)}
                className="inline-flex items-center gap-0.5 normal-case tracking-normal text-sky-700 hover:underline"
                aria-pressed={tampilNik}
              >
                {tampilNik ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                {tampilNik ? "sembunyikan" : "tampilkan"}
              </button>
            ) : null
          }
        />
        <Kotak label="Alamat" nilai={patient?.alamat || patient?.alamat_jalan} />
        <Kotak
          label="No. RM · No. lab"
          nilai={`${order?.no_rm || "—"} · ${order?.no_lab || "—"}`}
          mono
        />
      </div>
    </div>
  );
}
