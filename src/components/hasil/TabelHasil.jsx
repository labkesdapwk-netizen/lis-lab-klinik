import { formatNilai, metaHasilStatus } from "@/lib/hasil";
import { FlagBadge } from "@/components/hasil/FlagBadge";
import { DeltaCell } from "@/components/hasil/BarisInput";
import { StatusBadge } from "@/components/common/StatusBadge";
import { cn } from "@/lib/utils";

/** Tabel hasil pemeriksaan (hanya baca) dengan flag, rujukan, dan delta. */
export function TabelHasil({ items = [], aksi, showStatus = true, showDelta = true }) {
  if (!items.length) {
    return (
      <p className="rounded border border-dashed border-border px-3 py-4 text-center text-[12px] text-muted-foreground">
        Belum ada hasil yang diisi.
      </p>
    );
  }

  return (
    // tabIndex: bisa digeser dengan keyboard bila tabel lebih lebar dari layar.
    <div
      className="overflow-x-auto rounded border border-border"
      tabIndex={0}
      role="region"
      aria-label="Tabel hasil pemeriksaan"
    >
      <table className="w-full text-[12px]">
        <thead>
          <tr className="border-b border-border bg-muted/60 text-left text-[11px] uppercase tracking-wide text-muted-foreground">
            <th className="px-2.5 py-1.5 font-semibold">Pemeriksaan</th>
            <th className="px-2.5 py-1.5 font-semibold">Hasil</th>
            <th className="px-2.5 py-1.5 font-semibold">Rujukan</th>
            {showDelta ? <th className="px-2.5 py-1.5 font-semibold">Sebelumnya</th> : null}
            <th className="hidden px-2.5 py-1.5 font-semibold sm:table-cell">Flag</th>
            {showStatus ? (
              <th className="hidden px-2.5 py-1.5 font-semibold sm:table-cell">Status</th>
            ) : null}
            {aksi ? <th className="px-2.5 py-1.5 font-semibold" /> : null}
          </tr>
        </thead>
        <tbody>
          {items.map((it) => {
            const h = it.hasil;
            const m = metaHasilStatus(h?.status);
            const flag = h?.flag || "N";
            const abnormal = !h?.is_kritis && flag !== "N";
            return (
              <tr
                key={it.id}
                className={cn(
                  "border-b border-border align-top last:border-0",
                  h?.is_kritis ? "bg-red-50" : abnormal && "bg-amber-50"
                )}
              >
                <td className="px-2.5 py-1.5">
                  <p className="font-semibold text-foreground">{it.test_nama}</p>
                  <p className="tnum text-[11px] text-muted-foreground">
                    {it.test_kode}
                    {it.bagian ? ` · ${it.bagian}` : ""}
                  </p>
                </td>
                <td className="px-2.5 py-1.5">
                  {h ? (
                    <p
                      className={cn(
                        "tnum text-[13px] font-semibold",
                        h.is_kritis && "text-[14px] font-bold text-red-700"
                      )}
                    >
                      {it.test?.tipe_hasil === "kualitatif"
                        ? h.nilai_teks || "—"
                        : formatNilai(h.nilai_angka, it.test?.desimal) || "—"}
                      {it.test?.tipe_hasil !== "kualitatif" && h.satuan ? (
                        <span className="ml-1 text-[11px] font-normal text-muted-foreground">
                          {h.satuan}
                        </span>
                      ) : null}
                    </p>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                  {/* Di HP kolom Flag/Status disembunyikan: tampilkan di bawah nilai. */}
                  <div className="mt-0.5 flex flex-wrap gap-1 sm:hidden">
                    {flag !== "N" || h?.is_kritis ? <FlagBadge flag={flag} /> : null}
                    {showStatus && h ? <StatusBadge tone={m.tone}>{m.label}</StatusBadge> : null}
                  </div>
                  {h?.catatan ? (
                    <p className="text-[10px] text-muted-foreground">{h.catatan}</p>
                  ) : null}
                </td>
                <td className="px-2.5 py-1.5">
                  <p className="tnum text-[11px]">
                    {it.rujukanTeks || h?.teks_rujukan_dipakai || it.test?.nilai_normal_teks || "—"}
                  </p>
                </td>
                {showDelta ? (
                  <td className="px-2.5 py-1.5">
                    <DeltaCell item={it} angkaBaru={h?.nilai_angka} />
                  </td>
                ) : null}
                <td className="hidden px-2.5 py-1.5 sm:table-cell">
                  {flag === "N" && !h?.is_kritis ? (
                    <span className="text-[11px] text-muted-foreground">Normal</span>
                  ) : (
                    <FlagBadge flag={flag} />
                  )}
                </td>
                {showStatus ? (
                  <td className="hidden px-2.5 py-1.5 sm:table-cell">
                    <StatusBadge tone={m.tone}>{m.label}</StatusBadge>
                    {h?.versi > 1 ? (
                      <p className="mt-0.5 text-[10px] text-muted-foreground">versi {h.versi}</p>
                    ) : null}
                  </td>
                ) : null}
                {aksi ? <td className="px-2.5 py-1.5">{aksi(it)}</td> : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
