import { useEffect, useState } from "react";
import { List, Type } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Pilihan tampilan layar kerja (rinci / huruf besar), diingat per pengguna & halaman di
 * peramban ini. Dipakai agar petugas bersarung tangan cukup melihat layar tanpa mengeklik.
 */
export function useTampilan(halaman, user, awal = {}) {
  const kunci = `lis.tampilan.${halaman}.${user?.email || "anon"}`;
  const [nilai, setNilai] = useState({ rinci: false, besar: false, ...awal });
  useEffect(() => {
    try {
      const v = JSON.parse(window.localStorage.getItem(kunci) || "null");
      if (v && typeof v === "object") setNilai((n) => ({ ...n, ...v }));
    } catch {
      /* abaikan */
    }
  }, [kunci]);
  function ubah(patch) {
    setNilai((n) => {
      const baru = { ...n, ...patch };
      try {
        window.localStorage.setItem(kunci, JSON.stringify(baru));
      } catch {
        /* abaikan */
      }
      return baru;
    });
  }
  return [nilai, ubah];
}

/** Gaya pembesar untuk elemen pembungkus saat "Huruf besar" aktif (≈ terbaca dari 1 meter). */
export function gayaBesar(besar) {
  return besar ? { zoom: 1.25 } : undefined;
}

function Tombol({ aktif, onClick, icon: Icon, children, title }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={aktif}
      title={title}
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-[12px] font-semibold transition-colors",
        aktif
          ? "border-sky-600 bg-sky-600 text-white"
          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
      )}
    >
      <Icon className="h-3.5 w-3.5" />
      {children}
    </button>
  );
}

export function PilihanTampilan({ nilai, onUbah, rinci = true }) {
  return (
    <div className="flex items-center gap-1.5">
      {rinci ? (
        <Tombol
          aktif={nilai.rinci}
          onClick={() => onUbah({ rinci: !nilai.rinci })}
          icon={List}
          title="Tampilkan semua pemeriksaan tiap order tanpa perlu klik"
        >
          Rinci
        </Tombol>
      ) : null}
      <Tombol
        aktif={nilai.besar}
        onClick={() => onUbah({ besar: !nilai.besar })}
        icon={Type}
        title="Perbesar tulisan agar terbaca dari jarak ±1 meter"
      >
        Huruf besar
      </Tombol>
    </div>
  );
}
