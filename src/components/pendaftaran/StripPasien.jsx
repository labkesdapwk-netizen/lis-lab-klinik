import { CalendarDays, Pencil, Phone, User } from "lucide-react";
import { formatTanggal } from "@/lib/format";
import { labelJk } from "@/lib/pasien";
import { usiaTeks } from "@/lib/waktu";
import { LABEL_PENJAMIN } from "@/lib/fktp-mitra";

/** Kartu pasien ringkas di atas daftar pemeriksaan: siapa yang sedang didaftarkan. */
export function StripPasien({ patient, penjamin, onUbah }) {
  if (!patient) return null;
  const usia = usiaTeks(patient.tgl_lahir);
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-border bg-card px-4 py-3 shadow-sm">
      <div className="flex min-w-[220px] flex-1 items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-sky-100 text-primary">
          <User className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[15px] font-bold uppercase text-foreground">{patient.nama}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-2 text-[12px]">
            <span className="tnum text-muted-foreground">{patient.no_rm || "RM baru"}</span>
            <span className="rounded-md bg-sky-100 px-2 py-0.5 font-semibold text-sky-800">
              Pasien {LABEL_PENJAMIN[penjamin] || "Umum"}
            </span>
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <CalendarDays className="h-4 w-4 text-muted-foreground" />
        <div className="leading-tight">
          <p className="text-[11px] text-muted-foreground">Tgl Lahir</p>
          <p className="tnum text-[13px] font-medium">
            {patient.tgl_lahir ? formatTanggal(patient.tgl_lahir) : "—"}
            {usia ? ` (${usia})` : ""}
          </p>
        </div>
      </div>
      <p className="text-[13px] font-medium">{labelJk(patient.jenis_kelamin) || "—"}</p>
      <p className="tnum flex items-center gap-1.5 text-[13px] font-medium">
        <Phone className="h-4 w-4 text-muted-foreground" />
        {patient.no_hp || "—"}
      </p>
      {onUbah && patient.id ? (
        <button
          type="button"
          onClick={onUbah}
          className="ml-auto inline-flex h-9 items-center gap-1.5 rounded-lg border border-primary/40 px-3 text-[12px] font-semibold text-primary hover:bg-sky-50"
        >
          <Pencil className="h-3.5 w-3.5" /> Ubah Data
        </button>
      ) : null}
    </div>
  );
}
