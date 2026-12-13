import { useEffect, useState } from "react";
import { Printer } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { PrintArea } from "@/components/common/PrintArea";
import { Kwitansi, KwitansiContinuous } from "@/components/kasir/Kwitansi";
import { base44 } from "@/api/base44Client";

// Pilihan kertas kwitansi. Continuous form 2 ply = printer dot matrix, lebar 9,5 in.
const UKURAN = [
  { value: "cf-half", label: "Continuous ½ (9,5×5,5 in)", page: "9.5in 5.5in" },
  { value: "cf-full", label: "Continuous penuh (9,5×11 in)", page: "9.5in 11in" },
  { value: "a5", label: "A5", page: "A5" },
  { value: "thermal", label: "Struk 80mm", page: "80mm 200mm" },
];
const UKURAN_STORAGE = "lis-kwitansi-ukuran"; // diingat per komputer kasir

function ukuranAwal() {
  try {
    const v = window.localStorage.getItem(UKURAN_STORAGE);
    if (UKURAN.some((u) => u.value === v)) return v;
  } catch {
    /* abaikan */
  }
  return "cf-half";
}

/** Pratinjau & cetak kwitansi (continuous form 2 ply, A5, atau struk thermal 80mm). */
export function CetakKwitansi({ open, onOpenChange, payment, setting }) {
  const [ukuran, setUkuranState] = useState(ukuranAwal);
  const setUkuran = (v) => {
    setUkuranState(v);
    try {
      window.localStorage.setItem(UKURAN_STORAGE, v);
    } catch {
      /* abaikan */
    }
  };
  const continuous = ukuran.startsWith("cf-");
  const page = UKURAN.find((u) => u.value === ukuran)?.page || "A5";

  const [cetak, setCetak] = useState(false);
  // Continuous form: isi yang lebih tinggi dari lembar akan terpotong; ukur di pratinjau.
  // Callback ref (bukan useRef): isi dialog baru terpasang setelah render ini.
  const [pratinjau, setPratinjau] = useState(null);
  const [meluap, setMeluap] = useState(false);
  useEffect(() => {
    const el = pratinjau?.firstElementChild;
    if (!el || !continuous) {
      setMeluap(false);
      return undefined;
    }
    const ukur = () => setMeluap(el.scrollHeight > el.clientHeight + 1);
    ukur();
    const ro = new ResizeObserver(ukur);
    for (const anak of el.children) ro.observe(anak);
    ro.observe(el);
    return () => ro.disconnect();
  }, [pratinjau, continuous, ukuran, payment]);
  const [logoUrl, setLogoUrl] = useState("");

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

  const dokumen = continuous ? (
    <KwitansiContinuous setting={setting} payment={payment} penuh={ukuran === "cf-full"} />
  ) : (
    <Kwitansi setting={setting} payment={payment} logoUrl={logoUrl} ukuran={ukuran} />
  );

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-5xl">
          <DialogHeader>
            <DialogTitle>Kwitansi {payment.no_kwitansi}</DialogTitle>
            <DialogDescription>
              Pratinjau kwitansi. Pilih ukuran kertas lalu cetak atau simpan sebagai PDF.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex overflow-hidden rounded border border-input">
              {UKURAN.map((u) => (
                <button
                  key={u.value}
                  type="button"
                  onClick={() => setUkuran(u.value)}
                  className={`px-3 py-1.5 text-[12px] font-semibold ${
                    ukuran === u.value ? "bg-primary text-primary-foreground" : "bg-white"
                  }`}
                >
                  {u.label}
                </button>
              ))}
            </div>
            <Button size="sm" onClick={() => setCetak(true)}>
              <Printer className="h-4 w-4" /> Cetak
            </Button>
          </div>

          {meluap ? (
            <p className="rounded border border-red-300 bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-800">
              Isi kwitansi tidak muat di lembar ini dan bagian bawahnya akan terpotong.
              {ukuran === "cf-half" ? " Pilih \"Continuous penuh\"." : ""}
            </p>
          ) : null}
          {continuous ? (
            <p className="rounded border border-amber-300 bg-amber-50 px-3 py-2 text-[12px] leading-snug text-amber-900">
              Printer dot matrix: di dialog cetak pilih printer continuous form, ukuran kertas{" "}
              <b>{ukuran === "cf-full" ? "9,5 × 11 in" : "9,5 × 5,5 in"}</b>, margin <b>None</b>, skala <b>100%</b>,
              dan matikan <b>Headers and footers</b>. Ukuran kertas itu perlu dibuat sekali di Windows
              (Print Server Properties → Forms). Posisikan kertas tepat di garis sobekan sebelum mencetak.
            </p>
          ) : null}

          <div className="max-h-[60vh] overflow-auto rounded border border-border bg-slate-100 p-3">
            <div ref={setPratinjau} className="mx-auto w-fit bg-white shadow">
              {dokumen}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <PrintArea
        aktif={cetak}
        onSelesai={() => setCetak(false)}
        page={page}
      >
        {dokumen}
      </PrintArea>
    </>
  );
}