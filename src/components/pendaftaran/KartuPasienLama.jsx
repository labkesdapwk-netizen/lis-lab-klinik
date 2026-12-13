import { useState } from "react";
import { Eye, EyeOff, RotateCcw } from "lucide-react";
import { StatusBadge } from "@/components/common/StatusBadge";
import { formatTanggal } from "@/lib/format";
import { labelJk } from "@/lib/pasien";
import { usiaTeks } from "@/lib/waktu";
import { samarkanNomor } from "@/lib/nik-samar";

/** Ringkasan isi satu kunjungan: nama paket + jumlah tes satuan. */
function ringkasKunjungan(k) {
  const paket = Array.isArray(k.paket) ? k.paket.map((p) => p.nama) : [];
  const satuan = Array.isArray(k.satuan) ? k.satuan : null;
  if (!satuan) return (k.tes || []).join(", ") || "—";
  const bagian = [...paket];
  if (satuan.length) {
    bagian.push(
      satuan.length <= 3 ? satuan.map((t) => t.nama).join(", ") : `${satuan.length} tes satuan`
    );
  }
  return bagian.join(" + ") || "—";
}

/** Ringkasan pasien lama yang ditemukan lewat NIK / no. kartu BPJS. */
export function KartuPasienLama({ patient, kunjungan = [], onUlangi }) {
  const [tampilNik, setTampilNik] = useState(false);
  const usia = usiaTeks(patient.tgl_lahir);
  const adaNomor = patient.nik || patient.no_kartu_bpjs;

  return (
    <div className="rounded border border-sky-200 bg-sky-50/60 p-2.5">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-wide text-sky-700">Pasien lama</p>
          <p className="truncate text-[13px] font-bold text-foreground">{patient.nama}</p>
          <p className="tnum text-[11px] text-muted-foreground">
            {patient.no_rm || "tanpa RM"} · {formatTanggal(patient.tgl_lahir)}
            {usia ? (
              <strong className="font-semibold text-foreground"> ({usia})</strong>
            ) : null} · {labelJk(patient.jenis_kelamin)}
          </p>
          <p className="tnum flex flex-wrap items-center gap-x-1 text-[11px] text-muted-foreground">
            <span>
              NIK {tampilNik ? patient.nik || "—" : samarkanNomor(patient.nik) || "—"} · Kartu{" "}
              {tampilNik
                ? patient.no_kartu_bpjs || "—"
                : samarkanNomor(patient.no_kartu_bpjs, 3, 3) || "—"}{" "}
              · HP {patient.no_hp || "—"}
            </span>
            {adaNomor ? (
              <button
                type="button"
                onClick={() => setTampilNik((v) => !v)}
                className="inline-flex items-center gap-0.5 rounded px-1 text-[10.5px] font-semibold text-sky-700 hover:bg-sky-100"
                aria-pressed={tampilNik}
              >
                {tampilNik ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                {tampilNik ? "sembunyikan" : "tampilkan"}
              </button>
            ) : null}
          </p>
        </div>
        <StatusBadge tone="blue">Terdaftar</StatusBadge>
      </div>

      <div className="mt-1.5 border-t border-sky-200 pt-1.5">
        <p className="text-[10px] font-bold uppercase tracking-wide text-sky-700">
          {kunjungan.length ? `${kunjungan.length} kunjungan terakhir` : "Kunjungan terakhir"}
        </p>
        {kunjungan.length ? (
          <ul className="mt-0.5 space-y-1">
            {kunjungan.map((k) => (
              <li key={k.id} className="flex items-start gap-2 text-[11px]">
                <div className="min-w-0 flex-1">
                  <span className="tnum font-semibold">{formatTanggal(k.tanggal)}</span>
                  <span className="tnum text-muted-foreground"> · {k.no_lab}</span>
                  <span className="block truncate text-muted-foreground" title={k.tes.join(", ")}>
                    {ringkasKunjungan(k)}
                  </span>
                </div>
                {onUlangi && k.kode_tes?.length ? (
                  <button
                    type="button"
                    onClick={() => onUlangi(k)}
                    className="inline-flex shrink-0 items-center gap-1 rounded border border-sky-300 bg-white px-1.5 py-0.5 text-[10.5px] font-semibold text-sky-800 hover:bg-sky-100"
                    title="Centang lagi paket & pemeriksaan kunjungan ini"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Ulangi order
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-[11px] text-muted-foreground">Belum ada kunjungan.</p>
        )}
      </div>
    </div>
  );
}
