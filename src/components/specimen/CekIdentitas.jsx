import { CheckCircle2 } from "lucide-react";
import { StatusBadge } from "@/components/common/StatusBadge";
import { IDENTITAS_SAMPLING } from "@/lib/spesimen";
import { cn } from "@/lib/utils";

/**
 * Pencocokan identitas sebelum sampling: minimal 2, disebutkan SENDIRI oleh pasien
 * (bukan dibacakan petugas lalu diiyakan). Pasangan bawaan: nama + tanggal lahir.
 */
export function CekIdentitas({ value = [], onChange }) {
  const cukup = value.length >= 2;

  function toggle(v) {
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  }

  const bawaanCocok = value.includes("nama") && value.includes("tgl_lahir");

  return (
    <div className="space-y-2">
      <p className="rounded border border-sky-200 bg-sky-50 px-2.5 py-2 text-[13px] text-sky-950">
        <b>Minta pasien menyebutkan nama lengkap dan tanggal lahirnya</b>, lalu cocokkan dengan
        kartu di atas. Jangan membacakan data lalu meminta pasien mengiyakan.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() =>
            onChange(
              bawaanCocok
                ? value.filter((v) => v !== "nama" && v !== "tgl_lahir")
                : [...new Set([...value, "nama", "tgl_lahir"])]
            )
          }
          className={cn(
            "inline-flex items-center gap-1.5 rounded border px-3 py-2 text-[13px] font-semibold",
            bawaanCocok
              ? "border-emerald-400 bg-emerald-50 text-emerald-800"
              : "border-primary bg-primary text-primary-foreground hover:bg-primary/90"
          )}
        >
          <CheckCircle2 className="h-4 w-4" />
          {bawaanCocok
            ? "Nama & tanggal lahir sudah cocok"
            : "Pasien menyebut nama & tanggal lahir — cocok"}
        </button>
        <StatusBadge tone={cukup ? "green" : "yellow"}>
          {value.length} dicocokkan · minimal 2
        </StatusBadge>
      </div>
      <div className="grid gap-1.5 sm:grid-cols-4">
        {IDENTITAS_SAMPLING.map((i) => {
          const aktif = value.includes(i.value);
          return (
            <label
              key={i.value}
              className={cn(
                "flex cursor-pointer items-center gap-2 rounded border px-2 py-1.5 text-[12px]",
                aktif ? "border-primary bg-accent font-semibold" : "border-border"
              )}
            >
              <input
                type="checkbox"
                checked={aktif}
                onChange={() => toggle(i.value)}
                className="accent-teal-600"
              />
              {i.label}
            </label>
          );
        })}
      </div>
      <p className="text-[11px] text-muted-foreground">
        Boleh lebih dari 2. No. lab tidak dipakai untuk mencocokkan karena nomor itu dibuat lab,
        bukan diketahui pasien.
      </p>
    </div>
  );
}
