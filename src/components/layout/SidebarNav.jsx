import { Fragment } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { FlaskConical, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { navUntuk } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { useModePenerimaan } from "@/lib/useModePenerimaan";

/**
 * Sidebar terang bergaya AILS. `ciut` = hanya ikon (nama menu muncul sebagai tooltip);
 * `onCiut` menampilkan tombol ciutkan/lebarkan (tidak dipakai di menu ponsel).
 */
export function SidebarNav({ user, onNavigate, ciut = false, onCiut }) {
  const { pathname } = useLocation();
  const mode = useModePenerimaan();
  const items = navUntuk(user, { terimaOtomatis: !!mode?.terima_otomatis });

  return (
    <div className="flex h-full flex-col bg-white">
      <div
        className={cn(
          "flex items-center gap-2.5 border-b border-slate-200",
          ciut ? "justify-center px-2 py-3.5" : "px-4 py-3.5",
          !onCiut && "pr-12"
        )}
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-sky-200 bg-sky-50 text-sky-600">
          <FlaskConical className="h-[18px] w-[18px]" />
        </span>
        {ciut ? null : (
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[13px] font-extrabold leading-tight text-slate-900">
              LIS Labkes
              <span className="rounded-full border border-sky-200 bg-sky-50 px-1.5 text-[9.5px] font-bold uppercase tracking-wider text-sky-700">
                PWK
              </span>
            </p>
            <p className="truncate text-[11px] leading-snug text-slate-500">
              UPTD Labkes Kab. Purwakarta
            </p>
          </div>
        )}
      </div>

      <nav className={cn("flex-1 space-y-0.5 overflow-y-auto", ciut ? "px-2 py-2" : "p-2.5")}>
        {items.map((item, idx) => {
          const Icon = item.icon;
          const active = item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
          const judulGrup = item.grup && items[idx - 1]?.grup !== item.grup;
          return (
            <Fragment key={item.to}>
              {judulGrup ? (
                ciut ? (
                  <div className="mx-2 my-2 h-px bg-slate-200" />
                ) : (
                  <p className="px-2.5 pb-1 pt-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {item.grup}
                  </p>
                )
              ) : null}
              <Link
                to={item.to}
                onClick={onNavigate}
                title={ciut ? item.label : undefined}
                aria-label={ciut ? item.label : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl text-[13px] font-semibold transition-colors",
                  ciut ? "justify-center p-2" : "px-2.5 py-1.5",
                  active
                    ? "bg-sky-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                <Icon
                  className={cn("h-4 w-4 shrink-0", active ? "text-white" : "text-slate-400")}
                />
                {ciut ? null : <span className="truncate">{item.label}</span>}
              </Link>
            </Fragment>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-2">
        {onCiut ? (
          <button
            type="button"
            onClick={onCiut}
            title={ciut ? "Lebarkan menu" : "Ciutkan menu"}
            className={cn(
              "flex w-full items-center gap-2 rounded-xl px-2.5 py-1.5 text-[12px] font-semibold text-slate-500 hover:bg-slate-100 hover:text-slate-800",
              ciut && "justify-center px-2"
            )}
          >
            {ciut ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4" />
                Ciutkan menu
              </>
            )}
          </button>
        ) : null}
        {ciut ? null : (
          <p
            className="px-2.5 pt-1 text-[10.5px] leading-relaxed text-slate-400"
            title={
              "Dasar hukum:\nKMK HK.01.07/MENKES/2011/2022\nSK Kadinkes 400.7.1/389-Dinkes/X/2023"
            }
          >
            Dasar hukum: KMK 2011/2022 · SK Kadinkes 389/2023
          </p>
        )}
      </div>
    </div>
  );
}
