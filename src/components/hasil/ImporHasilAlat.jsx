import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AlertTriangle, FileUp, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/common/Field";
import { simpanHasilFn } from "@/lib/server-fns";
import { bacaBerkasAlat, itemUntukParameter, noLabDariSampel, satuanSama } from "@/lib/impor-alat";
import { cn } from "@/lib/utils";

const KUNCI_ALAT = "lis.impor.alat";

function alatTersimpan() {
  try {
    return window.localStorage.getItem(KUNCI_ALAT) || "Sysmex XN-330";
  } catch {
    return "Sysmex XN-330";
  }
}

/**
 * Impor hasil hematologi dari berkas ekspor alat. Hanya order yang ada di worklist
 * (spesimen sudah diterima) yang dapat diisi; hasil yang sudah diverifikasi/divalidasi dilewati.
 */
export function ImporHasilAlat({ open, onOpenChange, rows, tes, onSelesai }) {
  const simpanFn = useServerFn(simpanHasilFn);
  const [berkas, setBerkas] = useState(null);
  const [alat, setAlat] = useState(alatTersimpan);
  const [pilih, setPilih] = useState({});
  const [busy, setBusy] = useState(false);

  const perNoLab = useMemo(() => new Map((rows || []).map((r) => [r.no_lab, r])), [rows]);

  const rencana = useMemo(() => {
    if (!berkas?.baris?.length) return [];
    return berkas.baris.map((b, idx) => {
      const noLab = noLabDariSampel(b.sampel);
      const row = perNoLab.get(noLab);
      if (!row) {
        return {
          idx,
          sampel: b.sampel,
          galat:
            "Tidak ada di worklist (no. lab tidak dikenal, spesimen belum diterima, atau di luar rentang tanggal).",
          isi: [],
          lewat: [],
        };
      }
      const hem = row.daftarItem.filter((i) => i.bagian === "Hematologi");
      const terpakai = new Set();
      const isi = [];
      const lewat = [];
      for (const [kode, nilai] of Object.entries(b.nilai)) {
        const item = itemUntukParameter(hem, kode, terpakai);
        if (!item) continue; // parameter alat yang tidak diminta di order
        terpakai.add(item.id);
        const st = row.hasilMap.get(item.id)?.status;
        if (st === "diverifikasi" || st === "divalidasi") {
          lewat.push(`${item.test_nama} (sudah ${st})`);
          continue;
        }
        isi.push({ item, kode, nilai, timpa: st === "diperiksa" });
      }
      return {
        idx,
        sampel: b.sampel,
        row,
        isi,
        lewat,
        galat: isi.length ? "" : "Tidak ada parameter yang cocok/perlu diisi.",
      };
    });
  }, [berkas, perNoLab]);

  // Satuan alat vs satuan master tes — perbedaan ditandai agar analis memeriksa konversi.
  const bedaSatuan = useMemo(() => {
    if (!berkas?.kolom) return [];
    const out = [];
    for (const r of rencana) {
      for (const x of r.isi) {
        const kol = berkas.kolom.find((k) => k.kode === x.kode);
        const master = tes?.[x.item.test_kode]?.satuan || "";
        if (kol?.satuan && master && !satuanSama(kol.satuan, master)) {
          const kunci = `${x.kode}|${x.item.test_nama}`;
          if (!out.some((o) => o.kunci === kunci)) {
            out.push({ kunci, kode: x.kode, alat: kol.satuan, tes: x.item.test_nama, master });
          }
        }
      }
    }
    return out;
  }, [berkas, rencana, tes]);

  const terpilih = rencana.filter((r) => r.isi.length && pilih[r.idx] !== false);

  async function bacaFile(file) {
    if (!file) return;
    const teks = await file.text();
    const hasil = bacaBerkasAlat(teks);
    if (hasil.galat) toast.error(hasil.galat);
    setBerkas({ nama: file.name, ...hasil });
    setPilih({});
  }

  async function simpan() {
    setBusy(true);
    try {
      window.localStorage.setItem(KUNCI_ALAT, alat);
    } catch {
      /* abaikan */
    }
    let ok = 0;
    const gagal = [];
    for (const r of terpilih) {
      try {
        await simpanFn({
          data: {
            order_id: r.row.id,
            hasil: r.isi.map((x) => ({
              order_item_id: x.item.id,
              nilai_angka: x.nilai,
              alat: `${alat.trim() || "Alat"} (impor)`,
            })),
          },
        });
        ok += 1;
      } catch (err) {
        gagal.push(`${r.row.no_lab}: ${err?.message || "gagal"}`);
      }
    }
    setBusy(false);
    if (ok) toast.success(`Hasil ${ok} order diimpor — status "diperiksa", lanjutkan verifikasi.`);
    if (gagal.length) toast.error(gagal.join(" · "), { duration: 10000 });
    onSelesai?.();
    if (!gagal.length) {
      setBerkas(null);
      onOpenChange(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader>
          <DialogTitle>Impor hasil alat hematologi</DialogTitle>
          <DialogDescription>
            Pilih berkas ekspor alat (CSV/TXT) yang memuat kolom nomor sampel (no. lab atau barcode
            tabung) dan parameter (WBC, RBC, HGB, …). Hasil masuk sebagai <b>diperiksa</b>; analis
            tetap memeriksa lalu memverifikasi.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-end gap-3">
          <Field label="Nama alat" className="w-[220px]">
            <Input value={alat} maxLength={80} onChange={(e) => setAlat(e.target.value)} />
          </Field>
          <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded border border-input bg-white px-3 text-[12px] font-semibold hover:bg-accent">
            <FileUp className="h-4 w-4" />
            {berkas?.nama || "Pilih berkas ekspor…"}
            <input
              type="file"
              accept=".csv,.txt,text/csv,text/plain"
              className="hidden"
              onChange={(e) => bacaFile(e.target.files?.[0])}
            />
          </label>
        </div>

        {bedaSatuan.length ? (
          <div className="flex gap-2 rounded border border-amber-300 bg-amber-50 p-2.5 text-[12px] text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold">
                Satuan alat berbeda dengan master tes — periksa sebelum menyimpan:
              </p>
              <ul className="list-disc pl-4">
                {bedaSatuan.map((b) => (
                  <li key={b.kunci}>
                    {b.kode}: alat <b>{b.alat}</b> → {b.tes} di master <b>{b.master}</b>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}

        {rencana.length ? (
          <div className="max-h-[50vh] overflow-auto rounded border border-border">
            <table className="w-full text-[12px]">
              <thead className="sticky top-0 bg-muted text-left text-[11px] uppercase text-muted-foreground">
                <tr>
                  <th className="w-8 px-2 py-1.5" />
                  <th className="px-2 py-1.5">Sampel</th>
                  <th className="px-2 py-1.5">Order</th>
                  <th className="px-2 py-1.5">Parameter yang diisi</th>
                </tr>
              </thead>
              <tbody>
                {rencana.map((r) => (
                  <tr
                    key={r.idx}
                    className={cn(
                      "border-t border-border align-top",
                      !r.isi.length && "opacity-60"
                    )}
                  >
                    <td className="px-2 py-1.5">
                      <input
                        type="checkbox"
                        className="accent-teal-600"
                        disabled={!r.isi.length}
                        checked={r.isi.length > 0 && pilih[r.idx] !== false}
                        onChange={(e) => setPilih((p) => ({ ...p, [r.idx]: e.target.checked }))}
                        aria-label={`Impor ${r.sampel}`}
                      />
                    </td>
                    <td className="tnum px-2 py-1.5">{r.sampel}</td>
                    <td className="px-2 py-1.5">
                      {r.row ? (
                        <>
                          <p className="tnum font-semibold">{r.row.no_lab}</p>
                          <p className="text-[11px] text-muted-foreground">{r.row.nama_pasien}</p>
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-2 py-1.5">
                      {r.isi.length ? (
                        <p className="leading-relaxed">
                          {r.isi.map((x) => (
                            <span key={x.item.id} className="mr-2 inline-block">
                              {x.item.test_nama} <b className="tnum">{x.nilai}</b>
                              {x.timpa ? <span className="text-amber-700"> (menimpa)</span> : null}
                            </span>
                          ))}
                        </p>
                      ) : null}
                      {r.lewat.length ? (
                        <p className="text-[11px] text-muted-foreground">
                          Dilewati: {r.lewat.join(", ")}
                        </p>
                      ) : null}
                      {r.galat ? <p className="text-[11px] text-red-700">{r.galat}</p> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button onClick={simpan} disabled={busy || !terpilih.length}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Simpan hasil {terpilih.length ? `${terpilih.length} order` : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
