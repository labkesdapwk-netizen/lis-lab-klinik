import { useCallback, useEffect, useState } from "react";
import { KeyRound, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { Panel } from "@/components/common/Panel";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { aturPinFn, hapusPinFn, statusPinFn } from "@/lib/server-fns";
import { pinLemah } from "@/lib/petugas";
import { formatTanggalWaktu } from "@/lib/format";

/** PIN petugas untuk akun bersama — diketik sendiri oleh staf di depan admin/mutu. */
export function PanelPinPetugas({ staff }) {
  const statusFn = useServerFn(statusPinFn);
  const aturFn = useServerFn(aturPinFn);
  const hapusFn = useServerFn(hapusPinFn);
  const [status, setStatus] = useState(null);
  const [pin, setPin] = useState("");
  const [ulang, setUlang] = useState("");
  const [sibuk, setSibuk] = useState(false);

  const muat = useCallback(() => {
    statusFn({ data: { staff_id: staff.id } })
      .then(setStatus)
      .catch(() => setStatus({ ada: false }));
  }, [staff.id, statusFn]);
  useEffect(muat, [muat]);

  const kurang = !/^\d{4,6}$/.test(pin)
    ? "PIN 4–6 angka"
    : pinLemah(pin)
      ? "PIN terlalu mudah ditebak"
      : pin !== ulang
        ? "Ulangi PIN belum sama"
        : "";

  async function simpan(e) {
    e.preventDefault();
    if (kurang) return toast.error(kurang);
    setSibuk(true);
    try {
      await aturFn({ data: { staff_id: staff.id, pin } });
      toast.success(`PIN ${staff.nama} tersimpan`);
      setPin("");
      setUlang("");
      muat();
    } catch (err) {
      toast.error(err?.message || "Gagal menyimpan PIN");
    } finally {
      setSibuk(false);
    }
  }

  async function hapus() {
    if (!window.confirm(`Hapus PIN ${staff.nama}? Ia tidak bisa lagi dipilih di akun bersama.`)) {
      return;
    }
    try {
      await hapusFn({ data: { staff_id: staff.id } });
      toast.success("PIN dihapus");
      muat();
    } catch (err) {
      toast.error(err?.message || "Gagal menghapus PIN");
    }
  }

  return (
    <Panel
      title="PIN petugas (akun bersama)"
      description="Dipakai untuk memilih petugas aktif di komputer yang memakai satu akun bersama. Minta staf mengetik PIN-nya sendiri."
    >
      <div className="space-y-3">
        <p className="flex flex-wrap items-center gap-2 text-[12px]">
          {status === null ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : status.ada ? (
            <>
              <StatusBadge tone="green">PIN sudah diatur</StatusBadge>
              <span className="text-muted-foreground">
                {status.diatur_waktu ? formatTanggalWaktu(status.diatur_waktu) : ""}
              </span>
              {status.terkunci ? <StatusBadge tone="red">Terkunci sementara</StatusBadge> : null}
            </>
          ) : (
            <StatusBadge tone="gray">Belum punya PIN</StatusBadge>
          )}
        </p>
        <form onSubmit={simpan} className="flex flex-wrap items-end gap-2">
          <label className="text-[12px]">
            <span className="mb-1 block font-semibold">{status?.ada ? "PIN baru" : "PIN"}</span>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              maxLength={6}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              className="tnum h-9 w-32 rounded-lg border border-border px-2 text-[16px] tracking-widest"
            />
          </label>
          <label className="text-[12px]">
            <span className="mb-1 block font-semibold">Ulangi PIN</span>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              maxLength={6}
              value={ulang}
              onChange={(e) => setUlang(e.target.value.replace(/\D/g, ""))}
              className="tnum h-9 w-32 rounded-lg border border-border px-2 text-[16px] tracking-widest"
            />
          </label>
          <Button type="submit" size="sm" disabled={sibuk || !!kurang}>
            {sibuk ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <KeyRound className="h-4 w-4" />
            )}
            {status?.ada ? "Ganti PIN" : "Simpan PIN"}
          </Button>
          {status?.ada ? (
            <Button type="button" size="sm" variant="outline" onClick={hapus}>
              <Trash2 className="h-4 w-4" /> Hapus PIN
            </Button>
          ) : null}
        </form>
        {pin && kurang ? <p className="text-[12px] text-amber-700">{kurang}</p> : null}
      </div>
    </Panel>
  );
}
