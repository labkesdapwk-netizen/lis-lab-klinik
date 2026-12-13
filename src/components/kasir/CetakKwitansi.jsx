import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AlertTriangle, Loader2, Printer } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PrintArea } from "@/components/common/PrintArea";
import { Kwitansi } from "@/components/kasir/Kwitansi";
import { base44 } from "@/api/base44Client";
import { catatCetakKwitansiFn } from "@/lib/server-fns";
import { labelSalinan } from "@/lib/kasir";
import { formatTanggalWaktu } from "@/lib/format";

/** Ukuran kertas terakhir disimpan per komputer (loket thermal tidak perlu memilih ulang). */
const KUNCI_UKURAN = "lis.kwitansi.ukuran";

function ukuranTersimpan() {
  try {
    const v = window.localStorage.getItem(KUNCI_UKURAN);
    return v === "thermal" ? "thermal" : "a5";
  } catch {
    return "a5";
  }
}

/** Pratinjau & cetak kwitansi (A5 atau struk thermal 80mm). Setiap cetak dicatat. */
export function CetakKwitansi({ open, onOpenChange, payment, order, setting, onDicetak }) {
  const catatFn = useServerFn(catatCetakKwitansiFn);
  const [ukuran, setUkuran] = useState("a5");
  const [cetak, setCetak] = useState(null);
  const [busy, setBusy] = useState(false);
  const [logoUrl, setLogoUrl] = useState("");

  useEffect(() => {
    setUkuran(ukuranTersimpan());
  }, []);

  useEffect(() => {
    let alive = true;
    if (!setting?.logo) {
      setLogoUrl("");
      return () => {
        alive = false;
      };
    }
    base44.integrations.Core.CreateFileSignedUrl({ file_uri: setting.logo })
      .then((r) => alive && setLogoUrl(r.signed_url))
      .catch(() => alive && setLogoUrl(""));
    return () => {
      alive = false;
    };
  }, [setting?.logo]);

  if (!payment) return null;

  const berikutnya = (Number(payment.cetak_ke) || 0) + 1;
  const salinan = labelSalinan(berikutnya);
  const riwayat = Array.isArray(payment.riwayat_cetak) ? payment.riwayat_cetak : [];
  const terakhir = riwayat[riwayat.length - 1];
  const kopKurang = [
    !setting?.logo && "logo",
    !setting?.alamat && "alamat",
    !setting?.telepon && "telepon",
  ].filter(Boolean);

  function pilihUkuran(v) {
    setUkuran(v);
    try {
      window.localStorage.setItem(KUNCI_UKURAN, v);
    } catch {
      /* penyimpanan lokal tidak tersedia — abaikan */
    }
  }

  async function mulaiCetak() {
    setBusy(true);
    try {
      const res = await catatFn({ data: { payment_id: payment.id, ukuran } });
      setCetak({ ke: res.cetak_ke, token: res.token_verifikasi });
      onDicetak?.();
    } catch (err) {
      toast.error(err?.message || "Gagal mencatat cetak kwitansi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Kwitansi {payment.no_kwitansi}</DialogTitle>
            <DialogDescription>
              Pratinjau kwitansi. Pilihan ukuran kertas diingat di komputer ini.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex overflow-hidden rounded border border-input">
              {[
                { value: "a5", label: "A5" },
                { value: "thermal", label: "Struk 80mm" },
              ].map((u) => (
                <button
                  key={u.value}
                  type="button"
                  onClick={() => pilihUkuran(u.value)}
                  className={`px-3 py-1.5 text-[12px] font-semibold ${
                    ukuran === u.value ? "bg-primary text-primary-foreground" : "bg-white"
                  }`}
                >
                  {u.label}
                </button>
              ))}
            </div>
            <Button size="sm" onClick={mulaiCetak} disabled={busy}>
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Printer className="h-4 w-4" />
              )}
              {salinan ? `Cetak ${salinan.toLowerCase()}` : "Cetak"}
            </Button>
          </div>

          {salinan ? (
            <p className="rounded border border-yellow-300 bg-yellow-50 px-2.5 py-1.5 text-[12px] text-yellow-900">
              Kwitansi ini sudah pernah dicetak {berikutnya - 1}×
              {terakhir
                ? ` (terakhir ${formatTanggalWaktu(terakhir.waktu)} oleh ${
                    terakhir.oleh_nama || terakhir.oleh_email
                  })`
                : ""}
              . Cetakan berikutnya diberi cap <b>{salinan}</b> dan dicatat atas nama Anda.
            </p>
          ) : null}

          {kopKurang.length ? (
            <p className="flex items-start gap-1.5 rounded border border-border bg-muted/50 px-2.5 py-1.5 text-[12px] text-muted-foreground">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Kop kwitansi belum lengkap ({kopKurang.join(", ")}). Lengkapi di{" "}
                <Link to="/pengaturan" className="font-semibold text-primary underline">
                  Pengaturan
                </Link>
                .
              </span>
            </p>
          ) : null}

          <div className="max-h-[60vh] overflow-auto rounded border border-border bg-slate-100 p-3">
            <div className="mx-auto w-fit bg-white shadow">
              <Kwitansi
                setting={setting}
                payment={payment}
                order={order}
                logoUrl={logoUrl}
                ukuran={ukuran}
                salinanKe={berikutnya}
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <PrintArea
        aktif={Boolean(cetak)}
        onSelesai={() => setCetak(null)}
        page={ukuran === "a5" ? "A5" : "80mm 200mm"}
      >
        {cetak ? (
          <Kwitansi
            setting={setting}
            payment={payment}
            order={order}
            logoUrl={logoUrl}
            ukuran={ukuran}
            salinanKe={cetak.ke}
            token={cetak.token}
          />
        ) : null}
      </PrintArea>
    </>
  );
}
