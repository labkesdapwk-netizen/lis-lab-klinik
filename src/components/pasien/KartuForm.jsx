import { cn } from "@/lib/utils";

/** Kartu bagian form pasien: pita judul biru muda berikon + isi. */
export function KartuForm({ ikon: Ikon, judul, keterangan, aksi, className, children }) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-xl border border-sky-100 bg-white shadow-sm",
        className
      )}
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-sky-100 bg-gradient-to-r from-sky-50 to-blue-50/40 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          {Ikon ? <Ikon className="h-5 w-5 shrink-0 text-primary" strokeWidth={2} /> : null}
          <div className="min-w-0">
            <h3 className="text-[15px] font-bold leading-tight text-foreground">{judul}</h3>
            {keterangan ? (
              <p className="text-[11px] leading-snug text-muted-foreground">{keterangan}</p>
            ) : null}
          </div>
        </div>
        {aksi}
      </header>
      <div className="space-y-3 p-4">{children}</div>
    </section>
  );
}

/** Input dengan kotak ikon di kiri (gaya formulir pendaftaran). */
export function KotakIkon({ ikon: Ikon, children, className }) {
  return (
    <div
      className={cn(
        "flex h-10 items-stretch overflow-hidden rounded-md border border-input bg-white focus-within:ring-2 focus-within:ring-primary/40",
        className
      )}
    >
      <span className="flex w-10 shrink-0 items-center justify-center border-r border-input bg-slate-50 text-slate-500">
        <Ikon className="h-4 w-4" />
      </span>
      <div className="min-w-0 flex-1 [&_input]:h-full [&_input]:rounded-none [&_input]:border-0 [&_input]:px-3 [&_input]:text-[14px] [&_input]:focus:ring-0">
        {children}
      </div>
    </div>
  );
}
