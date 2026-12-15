import { Check, Pencil } from "lucide-react";

/**
 * Kartu bertahap untuk formulir pendaftaran.
 * `ringkas` diisi → kartu menguncup jadi satu baris ringkasan + tombol Ubah. Isi tetap
 * terpasang (hanya disembunyikan) agar keadaan komponen di dalamnya tidak hilang.
 */
export function Panel({ step, title, description, actions, ringkas, onUbah, children, ...rest }) {
  const kuncup = ringkas != null && ringkas !== false;
  return (
    <section className="rounded-xl border border-border bg-card shadow-sm" {...rest}>
      {kuncup ? (
        <div className="flex items-center gap-2 px-3 py-2">
          <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
            <Check className="h-3 w-3" strokeWidth={3} />
          </span>
          <p className="shrink-0 text-[13px] font-bold text-foreground">{title}</p>
          <p className="min-w-0 flex-1 truncate text-[12px] text-muted-foreground">{ringkas}</p>
          {onUbah ? (
            <button
              type="button"
              onClick={onUbah}
              className="flex shrink-0 items-center gap-1 rounded border border-border bg-white px-2 py-0.5 text-[11px] font-semibold text-foreground hover:border-primary/50"
            >
              <Pencil className="h-3 w-3" />
              Ubah
            </button>
          ) : null}
        </div>
      ) : (
        <header className="flex items-start justify-between gap-2 border-b border-border px-3 py-2">
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[13px] font-bold text-foreground">
              {step ? (
                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
                  {step}
                </span>
              ) : null}
              {title}
            </p>
            {description ? (
              <p className="mt-0.5 text-[11px] text-muted-foreground">{description}</p>
            ) : null}
          </div>
          {actions}
        </header>
      )}
      <div className={kuncup ? "hidden" : "p-3"}>{children}</div>
    </section>
  );
}
