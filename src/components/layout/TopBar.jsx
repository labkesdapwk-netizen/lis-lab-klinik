import { useEffect, useState } from "react";
import { KeyRound, LogOut, Menu, ShieldCheck } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useAuth } from "@/lib/AuthContext";
import { labelPeran } from "@/lib/roles";
import { Button } from "@/components/ui/button";
import { PetugasAktifChip } from "@/components/layout/PetugasAktif";
import { keluarPetugas } from "@/lib/petugas";

function jamJakarta() {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone: "Asia/Jakarta",
  });
  const p = Object.fromEntries(fmt.formatToParts(new Date()).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}:${p.second} WIB`;
}

export function TopBar({ user, onOpenMenu }) {
  const { logout } = useAuth();
  const [jam, setJam] = useState("");

  useEffect(() => {
    setJam(jamJakarta());
    const id = setInterval(() => setJam(jamJakarta()), 1000);
    return () => clearInterval(id);
  }, []);

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white/95 px-3 backdrop-blur md:px-6">
      <button
        type="button"
        onClick={onOpenMenu}
        aria-label="Buka menu"
        className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-foreground lg:hidden"
      >
        <Menu className="h-4 w-4" />
      </button>

      <div className="min-w-0 flex-1">
        <p
          className="truncate text-[13px] font-semibold leading-tight text-foreground"
          title="UPTD Laboratorium Kesehatan Kabupaten Purwakarta"
        >
          <span className="xl:hidden">UPTD Labkes Kab. Purwakarta</span>
          <span className="hidden xl:inline">UPTD Laboratorium Kesehatan Kabupaten Purwakarta</span>
        </p>
        <p className="hidden text-[11px] leading-tight text-muted-foreground sm:block">
          Jl. Kapten Halim No.1, Purwakarta · Layanan Laboratorium Klinik
        </p>
      </div>

      <div className="hidden items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-2.5 py-1 md:flex">
        <ShieldCheck className="h-3.5 w-3.5 text-sky-600" />
        <span className="text-[11px] font-bold text-sky-700">{labelPeran(user?.lab_role)}</span>
      </div>

      <div className="hidden rounded-xl border border-slate-200 px-2.5 py-1 text-right lg:block">
        <p className="tnum text-[11px] font-medium leading-tight text-foreground">{jam || "—"}</p>
        <p className="text-[10px] uppercase tracking-wide leading-tight text-muted-foreground">
          Waktu server
        </p>
      </div>

      <PetugasAktifChip user={user} />

      <div className="hidden max-w-[180px] text-right md:block">
        <p className="truncate text-[12px] font-medium leading-tight text-foreground">
          {user?.full_name || user?.email || "—"}
        </p>
        {user?.full_name && user.full_name !== user?.email ? (
          <p className="truncate text-[11px] leading-tight text-muted-foreground">{user?.email}</p>
        ) : null}
      </div>

      <Button
        asChild
        variant="outline"
        size="sm"
        className="h-8 gap-1.5 rounded-xl px-2.5 text-[12px]"
        title="Ganti password"
        aria-label="Ganti password"
      >
        <Link to="/ganti-password">
          <KeyRound className="h-3.5 w-3.5" />
          <span className="hidden xl:inline">Password</span>
        </Link>
      </Button>

      <Button
        variant="outline"
        size="sm"
        className="h-8 gap-1.5 rounded-xl px-2.5 text-[12px]"
        aria-label="Keluar"
        onClick={() => {
          keluarPetugas();
          logout();
        }}
      >
        <LogOut className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Keluar</span>
      </Button>
    </header>
  );
}
