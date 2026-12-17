import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AlertTriangle, Handshake, Loader2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/common/Field";
import QuickTextTextarea from "@/components/quicktext/QuickTextTextarea";
import { serahkanHasilFn } from "@/lib/server-fns";
import { HUBUNGAN_SERAH, IDENTITAS_SERAH, LABEL_IDENTITAS, MEDIA_SERAH } from "@/lib/serah";
import { samarkanNomor } from "@/lib/nik-samar";
import { formatTanggal } from "@/lib/format";
import { metaBayar } from "@/lib/kasir";

const PETUNJUK_MEDIA = {
  cetak_langsung: "Lembar hasil dicetak dan diberikan langsung.",
  whatsapp: "Kirim file hasil lewat WhatsApp secara manual, lalu catat nomornya di Catatan.",
  email: "Kirim file hasil lewat email secara manual, lalu catat alamatnya di Catatan.",
  kurir: "Catat nama kurir di Catatan.",
};

/** Data pembanding tiap identitas; kosong = tidak bisa dicocokkan. */
function nilaiIdentitas(order, nik) {
  return {
    nama: order?.nama_pasien || "",
    tgl_lahir: order?.tgl_lahir ? formatTanggal(order.tgl_lahir) : "",
    no_registrasi: [order?.no_lab, order?.no_rm].filter(Boolean).join(" / "),
    nik: nik ? samarkanNomor(nik) : "",
  };
}

/** Form serah hasil — wajib mencocokkan tepat 2 identitas. */
export function SerahDialog({ open, onOpenChange, order, onSaved }) {
  const [nama, setNama] = useState("");
  const [hubungan, setHubungan] = useState("pasien_sendiri");
  const [dicek, setDicek] = useState([]);
  const [media, setMedia] = useState("cetak_langsung");
  const [catatan, setCatatan] = useState("");
  const [idPenerima, setIdPenerima] = useState("");
  const [busy, setBusy] = useState(false);
  const [nik, setNik] = useState("");
  const simpan = useServerFn(serahkanHasilFn);
  const bukanPasien = hubungan !== "pasien_sendiri";

  useEffect(() => {
    if (!open) return;
    setNama("");
    setHubungan("pasien_sendiri");
    setDicek([]);
    setMedia("cetak_langsung");
    setCatatan("");
    setIdPenerima("");
    setNik("");
    if (!order?.patient_id) return;
    let batal = false;
    base44.entities.Patient.get(order.patient_id)
      .then((p) => {
        if (!batal) setNik(p?.nik || "");
      })
      .catch(() => {});
    return () => {
      batal = true;
    };
  }, [open, order?.patient_id]);

  const nilai = nilaiIdentitas(order, nik);
  const belumBayar = (order?.status_bayar || "belum_bayar") === "belum_bayar";

  function toggle(nilai) {
    setDicek((prev) => {
      if (prev.includes(nilai)) return prev.filter((v) => v !== nilai);
      if (prev.length >= 2) return prev;
      return [...prev, nilai];
    });
  }

  async function kirim() {
    setBusy(true);
    try {
      await simpan({
        data: {
          order_id: order.id,
          diserahkan_ke: nama.trim(),
          hubungan,
          identitas_dicek: dicek,
          media,
          identitas_penerima: bukanPasien ? idPenerima.trim() : "",
          catatan: catatan.trim(),
        },
      });
      toast.success("Hasil diserahkan dan tercatat");
      onSaved?.();
      onOpenChange(false);
    } catch (err) {
      toast.error(err?.message || "Gagal menyimpan serah hasil");
    } finally {
      setBusy(false);
    }
  }

  const valid =
    nama.trim().length > 0 &&
    dicek.length === 2 &&
    (hubungan !== "keluarga" || idPenerima.trim().length > 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[520px]">
        <DialogHeader>
          <DialogTitle>Serahkan hasil</DialogTitle>
          <DialogDescription>
            {order?.no_lab} · {order?.nama_pasien}. Minta penerima menyebutkan identitas pasien,
            lalu cocokkan dengan data di bawah.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2.5">
          {belumBayar ? (
            <div
              role="alert"
              className="flex items-start gap-2 rounded border border-amber-300 bg-amber-50 px-2.5 py-2 text-[12px] text-amber-900"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Status bayar order ini: <b>{metaBayar(order?.status_bayar).label}</b>. Pastikan
                pembayaran sudah beres sebelum hasil diserahkan.
              </span>
            </div>
          ) : null}
          <Field label="Diserahkan kepada" required>
            <Input
              value={nama}
              maxLength={160}
              placeholder="Nama penerima hasil"
              onChange={(e) => setNama(e.target.value)}
            />
          </Field>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <Field label="Hubungan" required>
              <Select value={hubungan} onChange={(e) => setHubungan(e.target.value)}>
                {HUBUNGAN_SERAH.map((h) => (
                  <option key={h.value} value={h.value}>
                    {h.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Media penyerahan" required hint={PETUNJUK_MEDIA[media]}>
              <Select value={media} onChange={(e) => setMedia(e.target.value)}>
                {MEDIA_SERAH.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>

          {bukanPasien ? (
            <Field
              label="No. identitas penerima"
              required={hubungan === "keluarga"}
              hint="KTP, SIM, atau kartu pegawai orang yang mengambil hasil."
            >
              <Input
                value={idPenerima}
                maxLength={60}
                placeholder="Nomor kartu identitas penerima"
                onChange={(e) => setIdPenerima(e.target.value)}
              />
            </Field>
          ) : null}

          <div>
            <p className="mb-1 text-[12px] font-semibold text-foreground">
              Identitas yang dicocokkan<span className="ml-0.5 text-red-600">*</span>
            </p>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {IDENTITAS_SERAH.map((v) => {
                const aktif = dicek.includes(v);
                const kosong = !nilai[v];
                const penuh = (dicek.length >= 2 && !aktif) || kosong;
                return (
                  <label
                    key={v}
                    className={
                      "flex items-start gap-2 rounded border px-2 py-1.5 text-[12px] " +
                      (aktif
                        ? "border-primary bg-accent"
                        : penuh
                          ? "border-border bg-muted/50 text-muted-foreground"
                          : "border-border bg-white")
                    }
                  >
                    <input
                      type="checkbox"
                      className="mt-0.5"
                      checked={aktif}
                      disabled={penuh}
                      onChange={() => toggle(v)}
                    />
                    <span className="min-w-0">
                      <span className={"block " + (aktif ? "font-semibold" : "")}>
                        {LABEL_IDENTITAS[v]}
                      </span>
                      <span className="tnum block break-words font-semibold text-foreground">
                        {kosong ? (
                          <span className="font-normal text-muted-foreground">Tidak tercatat</span>
                        ) : (
                          nilai[v]
                        )}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Centang hanya yang disebutkan penerima dan sama persis dengan data di atas (
              {dicek.length}/2 dipilih). Tombol Serahkan hasil aktif setelah tepat 2.
            </p>
          </div>

          <Field label="Catatan">
            <QuickTextTextarea
              kunci="serah.catatan"
              rows={2}
              maxLength={500}
              value={catatan}
              placeholder="Opsional, misalnya nama kurir atau nomor WhatsApp tujuan"
              onChange={setCatatan}
            />
          </Field>
        </div>

        <DialogFooter>
          <Button variant="outline" size="sm" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button size="sm" className="gap-1.5" disabled={!valid || busy} onClick={kirim}>
            {busy ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Handshake className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Serahkan hasil
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
