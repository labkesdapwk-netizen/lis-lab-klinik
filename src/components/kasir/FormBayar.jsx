import { useMemo, useRef, useState } from "react";
import { Loader2, Paperclip, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/common/Field";
import QuickTextTextarea from "@/components/quicktext/QuickTextTextarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  JENIS_BAYAR,
  METODE_BAYAR,
  labelJenis,
  labelMetode,
  nominalCepat,
  referensiValid,
} from "@/lib/kasir";
import { rupiah } from "@/lib/format";
import { cn } from "@/lib/utils";
import { base44 } from "@/api/base44Client";
import { PilihQrisMasuk } from "@/components/kasir/PanelQrisMasuk";

/** "220.000" → 220000 (hanya angka). */
function keAngka(teks) {
  const n = Number(String(teks || "").replace(/\D/g, ""));
  return Number.isFinite(n) ? n : 0;
}

function Pilihan({ opsi, nilai, onPilih, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap gap-1.5">
      {opsi.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={nilai === o.value}
          onClick={() => onPilih(o.value)}
          className={cn(
            "rounded border px-2.5 py-1.5 text-[12px] font-semibold transition-colors",
            nilai === o.value
              ? "border-primary bg-primary/10 text-primary"
              : "border-border bg-white hover:bg-muted"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Form pembayaran satu tagihan order. */
export function FormBayar({ data, busy, onSimpan, kasirNama = "" }) {
  const [jenis, setJenis] = useState("bayar_langsung");
  const [metode, setMetode] = useState("tunai");
  const [diterimaTeks, setDiterimaTeks] = useState("");
  const [referensi, setReferensi] = useState("");
  const [bukti, setBukti] = useState(null);
  const [unggah, setUnggah] = useState(false);
  const [alasanId, setAlasanId] = useState("");
  const [keterangan, setKeterangan] = useState("");
  const [pemberi, setPemberi] = useState("");
  const [instansiId, setInstansiId] = useState("");
  const [konfirmasi, setKonfirmasi] = useState(false);
  const uangRef = useRef(null);

  const total = Number(data.total) || 0;
  const langsung = jenis === "bayar_langsung";
  const tunai = langsung && metode === "tunai";
  const diterima = keAngka(diterimaTeks);
  const selisih = diterima - total;
  const cepat = useMemo(() => nominalCepat(total), [total]);
  const instansiPilih = (data.instansi || []).find((i) => i.id === instansiId) || null;

  /** Alasan tombol simpan belum aktif (kosong = siap). */
  const kurang = useMemo(() => {
    if (langsung) {
      if (tunai) return diterima < total ? `Kurang Rp ${rupiah(total - diterima)}` : "";
      if (!referensiValid(referensi))
        return metode === "qris"
          ? "Isi nomor referensi (RRN) QRIS"
          : "Isi nomor referensi transfer";
      if (metode === "transfer" && !bukti) return "Unggah bukti transfer";
      return "";
    }
    if (jenis === "dibebaskan") {
      if (!alasanId) return "Pilih alasan pembebasan";
      if (keterangan.trim().length < 3) return "Isi dasar pembebasan";
      if (!pemberi.trim()) return "Isi pemberi persetujuan";
      return "";
    }
    if (jenis === "tagihan_instansi" && !instansiId) return "Pilih instansi";
    return "";
  }, [
    langsung,
    tunai,
    diterima,
    total,
    referensi,
    metode,
    bukti,
    jenis,
    alasanId,
    keterangan,
    pemberi,
    instansiId,
  ]);

  async function pilihBukti(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUnggah(true);
    try {
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      setBukti({ file_uri, nama: file.name });
      toast.success("Bukti pembayaran diunggah (tersimpan privat).");
    } catch (err) {
      toast.error(err?.message || "Gagal mengunggah bukti pembayaran.");
    } finally {
      setUnggah(false);
      e.target.value = "";
    }
  }

  function ubahUang(teks) {
    const n = keAngka(teks);
    setDiterimaTeks(n ? n.toLocaleString("id-ID") : "");
  }

  function minta(e) {
    e?.preventDefault?.();
    if (busy || unggah) return;
    if (kurang) {
      toast.error(kurang);
      if (tunai) uangRef.current?.focus();
      return;
    }
    setKonfirmasi(true);
  }

  function simpan() {
    setKonfirmasi(false);
    onSimpan({
      jenis_bayar: jenis,
      metode: langsung ? metode : undefined,
      jumlah_diterima: tunai ? diterima : total,
      no_referensi: langsung && metode !== "tunai" ? referensi.trim() : "",
      bukti_bayar: bukti?.file_uri || "",
      bukti_bayar_nama: bukti?.nama || "",
      alasan_pembebasan_id: jenis === "dibebaskan" ? alasanId : "",
      keterangan_bebas: jenis === "dibebaskan" ? keterangan.trim() : "",
      pemberi_persetujuan: jenis === "dibebaskan" ? pemberi.trim() : "",
      instansi_id: jenis === "tagihan_instansi" ? instansiId : "",
    });
  }

  const ringkasMetode = langsung ? labelMetode(metode) : labelJenis(jenis);

  return (
    <form className="space-y-3" onSubmit={minta}>
      <div className="flex items-end justify-between gap-3 rounded border border-border bg-muted/40 px-3 py-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            Total tagihan
          </p>
          <p className="tnum text-[26px] font-bold leading-tight">Rp {rupiah(total)}</p>
        </div>
        {kasirNama ? (
          <p className="text-right text-[11px] text-muted-foreground">
            Kasir bertugas
            <span className="block font-semibold text-foreground">{kasirNama}</span>
          </p>
        ) : null}
      </div>

      <Field label="Jenis pembayaran" required>
        <Pilihan opsi={JENIS_BAYAR} nilai={jenis} onPilih={setJenis} label="Jenis pembayaran" />
      </Field>

      {langsung ? (
        <Field label="Metode" required>
          <Pilihan opsi={METODE_BAYAR} nilai={metode} onPilih={setMetode} label="Metode" />
        </Field>
      ) : null}

      {tunai ? (
        <div className="space-y-2">
          <Field label="Uang diterima (Rp)" required>
            <Input
              ref={uangRef}
              autoFocus
              inputMode="numeric"
              className="tnum h-11 text-[18px] font-semibold"
              value={diterimaTeks}
              onChange={(e) => ubahUang(e.target.value)}
              placeholder="0"
              aria-describedby="status-uang"
            />
          </Field>
          <div className="flex flex-wrap gap-1.5">
            {cepat.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => {
                  ubahUang(String(n));
                  uangRef.current?.focus();
                }}
                className="tnum rounded border border-border bg-white px-2.5 py-1.5 text-[12px] font-semibold hover:bg-muted"
              >
                {n === total ? "Uang pas" : rupiah(n)}
              </button>
            ))}
          </div>
          <div
            id="status-uang"
            aria-live="polite"
            className={cn(
              "rounded border px-3 py-2",
              !diterima
                ? "border-border bg-muted/50 text-muted-foreground"
                : selisih < 0
                  ? "border-red-300 bg-red-50 text-red-700"
                  : "border-emerald-300 bg-emerald-50 text-emerald-800"
            )}
          >
            {!diterima ? (
              <p className="text-[13px]">Masukkan uang diterima atau pilih nominal cepat.</p>
            ) : selisih < 0 ? (
              <p className="tnum text-[18px] font-bold">Kurang Rp {rupiah(-selisih)}</p>
            ) : (
              <p className="tnum text-[22px] font-bold">Kembalian Rp {rupiah(selisih)}</p>
            )}
          </div>
        </div>
      ) : null}

      {langsung && !tunai ? (
        <div className="space-y-2">
          <p className="rounded border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-[12px] text-sky-900">
            Nominal {labelMetode(metode)} otomatis sama dengan tagihan: Rp {rupiah(total)}.
          </p>
          <Field
            label={metode === "qris" ? "No. referensi (RRN) QRIS" : "No. referensi transfer"}
            required
            hint={
              metode === "qris"
                ? "12 digit RRN pada struk EDC / notifikasi QRIS — dipakai untuk rekonsiliasi setoran."
                : "Nomor referensi pada bukti transfer (minimal 6 huruf/angka)."
            }
          >
            <Input autoFocus value={referensi} onChange={(e) => setReferensi(e.target.value)} />
          </Field>
          {metode === "qris" ? (
            <PilihQrisMasuk total={total} nilai={referensi} onPilih={setReferensi} />
          ) : null}
        </div>
      ) : null}

      {jenis === "dibebaskan" ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Alasan pembebasan" required>
            <Select value={alasanId} onChange={(e) => setAlasanId(e.target.value)}>
              <option value="">— pilih alasan —</option>
              {(data.alasan || []).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.nama}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Disetujui oleh" required hint="Nama pejabat yang menyetujui">
            <Input value={pemberi} onChange={(e) => setPemberi(e.target.value)} />
          </Field>
          <Field
            label="Dasar pembebasan"
            required
            hint="Mis. nomor SK, surat keterangan tidak mampu, atau memo pimpinan — untuk audit Rekap & Setoran"
            className="sm:col-span-2"
          >
            <QuickTextTextarea
              kunci="kasir.keterangan_bebas"
              rows={2}
              value={keterangan}
              onChange={setKeterangan}
            />
          </Field>
        </div>
      ) : null}

      {jenis === "tagihan_instansi" ? (
        <Field label="Instansi penjamin" required>
          <Select value={instansiId} onChange={(e) => setInstansiId(e.target.value)}>
            <option value="">— pilih instansi —</option>
            {(data.instansi || []).map((i) => (
              <option key={i.id} value={i.id}>
                {i.nama}
                {i.no_pks ? ` · PKS ${i.no_pks}` : ""}
              </option>
            ))}
          </Select>
          {instansiPilih ? (
            <span className="mt-1 block text-[11px] text-muted-foreground">
              No. PKS: {instansiPilih.no_pks || "belum diisi di Pengaturan Kasir"}
            </span>
          ) : null}
        </Field>
      ) : null}

      {langsung && !tunai ? (
        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-input bg-white px-2 py-1.5 text-[12px] font-semibold">
            {unggah ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Paperclip className="h-3.5 w-3.5" />
            )}
            {bukti
              ? "Ganti bukti bayar"
              : metode === "transfer"
                ? "Unggah bukti transfer (wajib)"
                : "Unggah bukti bayar (opsional)"}
            <input
              type="file"
              className="hidden"
              accept="image/*,application/pdf"
              onChange={pilihBukti}
            />
          </label>
          {bukti ? (
            <span className="truncate text-[11px] text-muted-foreground">{bukti.nama}</span>
          ) : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-end gap-2">
        {kurang ? <span className="text-[12px] font-medium text-red-700">{kurang}</span> : null}
        <Button type="submit" disabled={busy || unggah || !!kurang} title="Enter = simpan">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Simpan pembayaran
        </Button>
      </div>

      <Dialog open={konfirmasi} onOpenChange={setKonfirmasi}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Simpan pembayaran?</DialogTitle>
            <DialogDescription>Periksa sekali lagi sebelum disimpan.</DialogDescription>
          </DialogHeader>
          <dl className="tnum grid grid-cols-2 gap-y-1 text-[13px]">
            <dt className="text-muted-foreground">Total</dt>
            <dd className="text-right font-bold">Rp {rupiah(total)}</dd>
            <dt className="text-muted-foreground">Metode</dt>
            <dd className="text-right">{ringkasMetode}</dd>
            {tunai ? (
              <>
                <dt className="text-muted-foreground">Uang diterima</dt>
                <dd className="text-right">Rp {rupiah(diterima)}</dd>
                <dt className="text-muted-foreground">Kembalian</dt>
                <dd className="text-right text-[16px] font-bold text-emerald-700">
                  Rp {rupiah(Math.max(0, selisih))}
                </dd>
              </>
            ) : null}
            {jenis === "tagihan_instansi" && instansiPilih ? (
              <>
                <dt className="text-muted-foreground">Instansi</dt>
                <dd className="text-right">{instansiPilih.nama}</dd>
              </>
            ) : null}
          </dl>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setKonfirmasi(false)}>
              Periksa lagi
            </Button>
            <Button type="button" autoFocus onClick={simpan} disabled={busy}>
              Ya, simpan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}
