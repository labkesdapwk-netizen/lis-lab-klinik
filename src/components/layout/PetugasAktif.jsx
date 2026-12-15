import { useEffect, useMemo, useRef, useState } from "react";
import { Delete, Loader2, LogOut, Search, UserRound } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { daftarPetugasFn, masukPetugasFn } from "@/lib/server-fns";
import {
  BATAS_DIAM_MENIT,
  keluarPetugas,
  periksaPetugas,
  sentuhPetugas,
  simpanPetugas,
  usePetugasAktif,
} from "@/lib/petugas";

const TOMBOL = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "hapus"];

function DialogPetugas({ open, onOpenChange, user, aktif }) {
  const muatFn = useServerFn(daftarPetugasFn);
  const masukFn = useServerFn(masukPetugasFn);
  const [daftar, setDaftar] = useState(null);
  const [q, setQ] = useState("");
  const [pilih, setPilih] = useState(null);
  const [pin, setPin] = useState("");
  const [sibuk, setSibuk] = useState(false);
  const pinRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setPilih(null);
    setPin("");
    setQ("");
    muatFn()
      .then(setDaftar)
      .catch((e) => {
        setDaftar([]);
        toast.error(e?.message || "Gagal memuat daftar petugas");
      });
  }, [open, muatFn]);

  useEffect(() => {
    if (pilih) setTimeout(() => pinRef.current?.focus(), 50);
  }, [pilih]);

  const tampil = useMemo(() => {
    const k = q.trim().toLowerCase();
    return (daftar || []).filter((s) => !k || s.nama.toLowerCase().includes(k));
  }, [daftar, q]);

  async function masuk(e) {
    e?.preventDefault?.();
    if (!pilih || pin.length < 4 || sibuk) return;
    setSibuk(true);
    try {
      const r = await masukFn({ data: { staff_id: pilih.id, pin } });
      simpanPetugas({ token: r.token, akun_id: user.id, staff: r.staff });
      toast.success(`Petugas aktif: ${r.staff.nama}`);
      onOpenChange(false);
    } catch (err) {
      setPin("");
      toast.error(err?.message || "PIN salah");
      pinRef.current?.focus();
    } finally {
      setSibuk(false);
    }
  }

  function tekan(t) {
    if (t === "hapus") setPin((p) => p.slice(0, -1));
    else if (t) setPin((p) => (p.length < 6 ? p + t : p));
    pinRef.current?.focus();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{pilih ? `PIN ${pilih.nama}` : "Pilih petugas"}</DialogTitle>
          <DialogDescription>
            Komputer ini memakai akun bersama ({user?.email}). Semua tindakan tercatat atas nama
            petugas yang dipilih. Otomatis keluar bila tidak dipakai {BATAS_DIAM_MENIT} menit.
          </DialogDescription>
        </DialogHeader>

        {!pilih ? (
          <div className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari nama…"
                className="h-9 w-full rounded-lg border border-border pl-8 pr-2 text-[14px]"
              />
            </div>
            {daftar === null ? (
              <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Memuat…
              </p>
            ) : !tampil.length ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[13px] text-amber-900">
                {daftar.length
                  ? "Nama tidak ditemukan."
                  : "Belum ada staf yang punya PIN. Admin/mutu mengatur PIN di menu Data Pegawai."}
              </p>
            ) : (
              <div className="grid max-h-[50vh] grid-cols-2 gap-2 overflow-y-auto">
                {tampil.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setPilih(s)}
                    className={cn(
                      "rounded-xl border px-3 py-3 text-left transition-colors hover:border-sky-400 hover:bg-sky-50",
                      aktif?.staff_id === s.id ? "border-sky-500 bg-sky-50" : "border-border"
                    )}
                  >
                    <span className="block text-[14px] font-semibold leading-tight">{s.nama}</span>
                    <span className="block text-[11px] text-muted-foreground">
                      {s.profesi || s.nip || " "}
                    </span>
                  </button>
                ))}
              </div>
            )}
            {aktif ? (
              <Button
                type="button"
                variant="outline"
                className="w-full"
                onClick={() => {
                  keluarPetugas();
                  onOpenChange(false);
                }}
              >
                <LogOut className="h-4 w-4" /> Keluarkan {aktif.nama}
              </Button>
            ) : null}
          </div>
        ) : (
          <form onSubmit={masuk} className="space-y-3">
            <input
              ref={pinRef}
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
              aria-label="PIN"
              className="tnum h-14 w-full rounded-xl border border-border text-center text-[28px] tracking-[0.5em]"
            />
            <div className="grid grid-cols-3 gap-2">
              {TOMBOL.map((t, i) =>
                t ? (
                  <button
                    key={i}
                    type="button"
                    onClick={() => tekan(t)}
                    aria-label={t === "hapus" ? "Hapus angka" : t}
                    className="flex h-14 items-center justify-center rounded-xl border border-border text-[22px] font-semibold hover:bg-muted"
                  >
                    {t === "hapus" ? <Delete className="h-6 w-6" /> : t}
                  </button>
                ) : (
                  <span key={i} />
                )
              )}
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" onClick={() => setPilih(null)}>
                Ganti nama
              </Button>
              <Button type="submit" className="flex-1" disabled={pin.length < 4 || sibuk}>
                {sibuk ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                Masuk
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Tombol petugas aktif di bar atas — hanya untuk akun bersama. */
export function PetugasAktifChip({ user }) {
  const bersama = !!user?.akun_bersama;
  const aktif = usePetugasAktif(user?.id);
  const [buka, setBuka] = useState(false);
  const sudahBuka = useRef(false);

  // Catat aktivitas & periksa batas diam.
  useEffect(() => {
    if (!bersama) return undefined;
    const sentuh = () => sentuhPetugas();
    window.addEventListener("pointerdown", sentuh);
    window.addEventListener("keydown", sentuh);
    const id = setInterval(periksaPetugas, 30000);
    return () => {
      window.removeEventListener("pointerdown", sentuh);
      window.removeEventListener("keydown", sentuh);
      clearInterval(id);
    };
  }, [bersama]);

  // Belum ada petugas → minta pilih sekali saat halaman dibuka.
  useEffect(() => {
    if (bersama && !aktif && !sudahBuka.current) {
      sudahBuka.current = true;
      setBuka(true);
    }
    if (aktif) sudahBuka.current = false;
  }, [bersama, aktif]);

  if (!bersama) return null;
  return (
    <>
      <button
        type="button"
        onClick={() => setBuka(true)}
        title={aktif ? "Ganti / keluarkan petugas" : "Pilih petugas aktif"}
        className={cn(
          "flex h-8 max-w-[200px] items-center gap-1.5 rounded-xl border px-2.5 text-[12px] font-semibold",
          aktif
            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
            : "animate-pulse border-red-300 bg-red-50 text-red-700"
        )}
      >
        <UserRound className="h-3.5 w-3.5 shrink-0" />
        <span className="truncate">{aktif ? aktif.nama : "Pilih petugas"}</span>
      </button>
      <DialogPetugas open={buka} onOpenChange={setBuka} user={user} aktif={aktif} />
    </>
  );
}
