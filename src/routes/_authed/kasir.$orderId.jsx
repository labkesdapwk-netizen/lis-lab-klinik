import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import {
  ArrowLeft,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Loader2,
  Printer,
  Undo2,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/common/Field";
import QuickTextTextarea from "@/components/quicktext/QuickTextTextarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FormBayar } from "@/components/kasir/FormBayar";
import { CetakKwitansi } from "@/components/kasir/CetakKwitansi";
import { useAuth } from "@/lib/AuthContext";
import { canKasir, canLihatKasir } from "@/lib/roles";
import { ajukanPembatalanFn, muatKasirFn, simpanPembayaranFn } from "@/lib/server-fns";
import { formatTanggalWaktu, rupiah } from "@/lib/format";
import { metaOrder } from "@/lib/order-meta";
import { labelJenis, labelMetode, metaBayar } from "@/lib/kasir";
import { LABEL_PENJAMIN } from "@/lib/fktp-mitra";

export const Route = createFileRoute("/_authed/kasir/$orderId")({
  component: KasirDetailPage,
  head: () => ({ meta: [{ title: "Tagihan Order · LIS Labkes Purwakarta" }] }),
});

function KasirDetailPage() {
  const { orderId } = Route.useParams();
  const { user } = useAuth();
  const boleh = canLihatKasir(user);
  const transaksi = canKasir(user);

  const muatFn = useServerFn(muatKasirFn);
  const simpanFn = useServerFn(simpanPembayaranFn);
  const batalFn = useServerFn(ajukanPembatalanFn);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [cetakId, setCetakId] = useState("");
  const [batal, setBatal] = useState(null);
  const [alasan, setAlasan] = useState("");
  const [refund, setRefund] = useState("");
  /** Hasil simpan terakhir: tampilkan kuitansi & langkah berikutnya. */
  const [selesai, setSelesai] = useState(null);
  const [bukaPaket, setBukaPaket] = useState(() => new Set());

  const muat = useCallback(async () => {
    try {
      const res = await muatFn({ data: { order_id: orderId } });
      setData(res);
    } catch (err) {
      toast.error(err?.message || "Gagal memuat tagihan.");
    } finally {
      setLoading(false);
    }
  }, [muatFn, orderId]);

  useEffect(() => {
    if (boleh) muat();
  }, [boleh, muat]);

  const kwitansi = useMemo(
    () => (data?.pembayaran || []).find((p) => p.id === cetakId) || null,
    [data, cetakId]
  );

  async function simpan(payload) {
    setBusy(true);
    try {
      const res = await simpanFn({ data: { order_id: orderId, ...payload } });
      toast.success(`Pembayaran tersimpan · ${res.no_kwitansi}`);
      setSelesai(res);
      await muat();
    } catch (err) {
      toast.error(err?.message || "Gagal menyimpan pembayaran.");
    } finally {
      setBusy(false);
    }
  }

  async function kirimBatal() {
    if (!batal) return;
    setBusy(true);
    try {
      await batalFn({
        data: { payment_id: batal.id, alasan, refund: Number(refund) || 0 },
      });
      toast.success("Pengajuan pembatalan dikirim untuk persetujuan admin/pimpinan.");
      setBatal(null);
      setAlasan("");
      setRefund("");
      await muat();
    } catch (err) {
      toast.error(err?.message || "Gagal mengajukan pembatalan.");
    } finally {
      setBusy(false);
    }
  }

  if (!boleh) {
    return (
      <div className="mx-auto max-w-xl rounded-lg border border-border bg-card p-6 text-center">
        <p className="font-semibold">Modul kasir tidak tersedia untuk peran Anda.</p>
      </div>
    );
  }

  if (loading || !data) {
    return (
      <div className="flex items-center gap-2 p-6 text-[13px] text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Memuat tagihan…
      </div>
    );
  }

  const {
    order,
    rincian,
    total,
    jumlahItemBaru,
    pembayaran,
    alasan: masterAlasan,
    instansi,
    setting,
  } = data;
  const fktp = data.fktp || null;
  const kodeFktp = new Set((fktp?.rincian || []).map((r) => r.kode));
  const totalPasien = fktp ? Number(data.totalPasien) || 0 : total;
  const st = metaOrder(order.status);
  const bayar = metaBayar(order.status_bayar);
  const kembalianSelesai =
    Number((pembayaran || []).find((p) => p.id === selesai?.id)?.kembalian) || 0;
  const bisaBayar = transaksi && jumlahItemBaru > 0 && order.status !== "batal";
  // Setelah lunas: tampilkan rincian dari pembayaran aktif (bukan tabel "belum ditagihkan" kosong).
  const pembayaranAktif = (pembayaran || []).filter((p) => p.status !== "dibatalkan");
  const sudahDitagih = jumlahItemBaru === 0 && pembayaranAktif.length > 0;
  const rincianTagihan = sudahDitagih
    ? pembayaranAktif.flatMap((p) =>
        (Array.isArray(p.rincian) ? p.rincian : []).map((r) => ({ ...r, kwitansi: p.no_kwitansi }))
      )
    : [];
  const totalTagihan = rincianTagihan.reduce((n, r) => n + (Number(r.tarif) || 0), 0);
  // Status tagihan dibaca dari kwitansi aktif (sumber kebenaran pembayaran).
  const metaTagihan = metaBayar(pembayaranAktif[0]?.status || order.status_bayar);

  return (
    <div className="space-y-4">
      <PageHeader
        title={`Tagihan ${order.no_lab}`}
        description={`${order.nama_pasien} · ${
          /^RM/i.test(String(order.no_rm || "")) ? order.no_rm : `RM ${order.no_rm || "—"}`
        }`}
        actions={
          <Button asChild variant="outline" size="sm">
            <Link to="/kasir">
              <ArrowLeft className="h-4 w-4" /> Kembali ke antrean
            </Link>
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
          Tahap alur:
          <StatusBadge tone={st.tone}>{st.label}</StatusBadge>
        </span>
        {/* "Belum bayar" sama artinya dengan status order "Menunggu bayar" — cukup satu. */}
        {order.status_bayar && order.status_bayar !== "belum_bayar" ? (
          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
            Pembayaran:
            <StatusBadge tone={bayar.tone}>{bayar.label}</StatusBadge>
          </span>
        ) : null}
        {order.prioritas === "cito" ? <StatusBadge tone="red">Cito</StatusBadge> : null}
        <span className="text-[12px] text-muted-foreground">
          Permintaan {formatTanggalWaktu(order.tgl_permintaan)}
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="rounded-lg border border-border bg-card p-4">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
              {sudahDitagih ? "Rincian tagihan" : "Rincian pemeriksaan belum ditagihkan"}
            </p>
            {sudahDitagih ? (
              <StatusBadge tone={metaTagihan.tone}>{metaTagihan.label}</StatusBadge>
            ) : null}
          </div>
          {sudahDitagih ? (
            <table className="w-full text-[12px]">
              <thead className="text-left text-[11px] uppercase text-muted-foreground">
                <tr>
                  <th className="py-1">Pemeriksaan</th>
                  <th className="py-1">Kwitansi</th>
                  <th className="py-1 text-right">Tarif (Rp)</th>
                </tr>
              </thead>
              <tbody>
                {rincianTagihan.map((r, i) => (
                  <tr key={`${r.kode}-${i}`} className="border-t border-border align-top">
                    <td className="py-1.5 pr-2">{r.nama}</td>
                    <td className="tnum py-1.5 pr-2 text-[11px] text-muted-foreground">
                      {r.kwitansi}
                    </td>
                    <td className="tnum py-1.5 text-right">{rupiah(r.tarif)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-border font-semibold">
                  <td className="py-1.5" colSpan={2}>
                    Total
                  </td>
                  <td className="tnum py-1.5 text-right">{rupiah(totalTagihan)}</td>
                </tr>
              </tfoot>
            </table>
          ) : jumlahItemBaru === 0 ? (
            <p className="text-[13px] text-muted-foreground">
              {order.status === "batal"
                ? "Order dibatalkan — tidak ada tagihan."
                : "Belum ada pemeriksaan pada order ini."}
            </p>
          ) : (
            <table className="w-full text-[12px]">
              <thead className="text-left text-[11px] uppercase text-muted-foreground">
                <tr>
                  <th className="py-1">Pemeriksaan</th>
                  <th className="py-1 text-right">Tarif (Rp)</th>
                </tr>
              </thead>
              <tbody>
                {rincian.map((r, i) => {
                  const adaIsi = Array.isArray(r.isi) && r.isi.length > 0;
                  const terbuka = bukaPaket.has(r.kode);
                  return (
                    <tr key={`${r.kode}-${i}`} className="border-t border-border align-top">
                      <td className="py-1.5 pr-2">
                        {adaIsi ? (
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 text-left font-medium hover:text-primary"
                            aria-expanded={terbuka}
                            onClick={() =>
                              setBukaPaket((prev) => {
                                const next = new Set(prev);
                                if (next.has(r.kode)) next.delete(r.kode);
                                else next.add(r.kode);
                                return next;
                              })
                            }
                          >
                            {terbuka ? (
                              <ChevronDown className="h-3.5 w-3.5" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5" />
                            )}
                            {r.nama}
                            <span className="text-[10.5px] font-normal text-muted-foreground">
                              ({r.isi.length} tes)
                            </span>
                          </button>
                        ) : (
                          r.nama
                        )}
                        {adaIsi && terbuka ? (
                          <ul className="mt-0.5 list-disc pl-8 text-[11px] text-muted-foreground">
                            {r.isi.map((n, j) => (
                              <li key={`${n}-${j}`}>{n}</li>
                            ))}
                          </ul>
                        ) : null}
                        {fktp && kodeFktp.has(r.kode) ? (
                          <span className="ml-1.5 rounded bg-orange-100 px-1 py-0.5 text-[10px] font-semibold text-orange-900">
                            FKTP
                          </span>
                        ) : null}
                      </td>
                      <td className="tnum py-1.5 text-right">{rupiah(r.tarif)}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-border font-semibold">
                  <td className="py-1.5">Total</td>
                  <td className="tnum py-1.5 text-right">{rupiah(total)}</td>
                </tr>
                {fktp ? (
                  <>
                    <tr className="text-muted-foreground">
                      <td className="py-0.5">Ditagihkan ke {fktp.nama}</td>
                      <td className="tnum py-0.5 text-right">{rupiah(fktp.total)}</td>
                    </tr>
                    <tr className="font-semibold">
                      <td className="py-0.5">Dibayar pasien</td>
                      <td className="tnum py-0.5 text-right">{rupiah(totalPasien)}</td>
                    </tr>
                  </>
                ) : null}
              </tfoot>
            </table>
          )}

          <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
            <dt className="text-muted-foreground">Dokter/pengirim</dt>
            <dd>{order.pengirim_nama || "—"}</dd>
            <dt className="text-muted-foreground">Penjamin</dt>
            <dd>{LABEL_PENJAMIN[order.penjamin] || "Umum"}</dd>
            <dt className="text-muted-foreground">Prioritas</dt>
            <dd className={order.prioritas === "cito" ? "font-bold text-red-700" : ""}>
              {order.prioritas === "cito" ? "CITO" : "Rutin"}
            </dd>
            <dt className="text-muted-foreground">Faskes perujuk</dt>
            <dd>{order.nama_faskes_perujuk || "—"}</dd>
          </dl>
        </div>

        <div className="rounded-lg border border-border bg-card p-4">
          <p className="mb-3 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
            Pembayaran
          </p>
          {selesai ? (
            <div className="space-y-3 rounded border border-emerald-300 bg-emerald-50 p-3">
              <p className="flex items-center gap-1.5 text-[14px] font-bold text-emerald-800">
                <CheckCircle2 className="h-5 w-5" /> Pembayaran tersimpan
              </p>
              <dl className="tnum grid grid-cols-2 gap-y-0.5 text-[13px]">
                <dt className="text-muted-foreground">No. kuitansi</dt>
                <dd className="text-right font-semibold">{selesai.no_kwitansi}</dd>
                <dt className="text-muted-foreground">Total</dt>
                <dd className="text-right">Rp {rupiah(selesai.total)}</dd>
                {kembalianSelesai > 0 ? (
                  <>
                    <dt className="text-muted-foreground">Kembalian</dt>
                    <dd className="text-right text-[16px] font-bold text-emerald-700">
                      Rp {rupiah(kembalianSelesai)}
                    </dd>
                  </>
                ) : null}
              </dl>
              <div className="flex flex-wrap gap-2">
                <Button autoFocus onClick={() => setCetakId(selesai.id)}>
                  <Printer className="h-4 w-4" /> Cetak kuitansi
                </Button>
                <Button asChild variant="outline">
                  <Link to="/kasir">Pasien berikutnya →</Link>
                </Button>
              </div>
            </div>
          ) : !transaksi ? (
            <p className="text-[13px] text-muted-foreground">
              Anda hanya dapat melihat data pembayaran.
            </p>
          ) : bisaBayar ? (
            <div className="space-y-3">
              {fktp && fktp.rincian.length ? (
                <p className="rounded border border-orange-300 bg-orange-50 px-2.5 py-2 text-[12px] text-orange-900">
                  Rp {rupiah(fktp.total)} otomatis ditagihkan ke <strong>{fktp.nama}</strong> (masuk
                  tagihan instansi bulanan).
                  {order.no_rujukan ? ` No. rujukan ${order.no_rujukan}.` : ""}
                </p>
              ) : null}
              {fktp && !fktp.rincian.length ? (
                <p className="rounded border border-border bg-muted/50 px-2.5 py-2 text-[12px] text-muted-foreground">
                  Tidak ada tes yang ditanggung {fktp.nama} — seluruhnya dibayar pasien.
                </p>
              ) : null}
              {totalPasien > 0 || !fktp ? (
                <FormBayar
                  data={{ total: totalPasien, alasan: masterAlasan, instansi }}
                  kasirNama={user?.full_name || user?.email || ""}
                  busy={busy}
                  onSimpan={simpan}
                />
              ) : (
                <Button onClick={() => simpan({ jenis_bayar: "tagihan_instansi" })} disabled={busy}>
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  Catat tagihan ke FKTP
                </Button>
              )}
            </div>
          ) : (
            <p className="text-[13px] text-muted-foreground">
              {order.status === "batal"
                ? "Order dibatalkan — tidak ada tagihan."
                : sudahDitagih
                  ? `Tagihan order ini sudah ${metaTagihan.label.toLowerCase()}. Cetak ulang kwitansi lewat tombol Kwitansi di Riwayat pembayaran.`
                  : "Tidak ada pemeriksaan yang perlu dibayar."}
            </p>
          )}
        </div>
      </div>

      <div className="rounded-lg border border-border bg-card">
        <p className="border-b border-border px-4 py-2 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
          Riwayat pembayaran
        </p>
        {pembayaran.length === 0 ? (
          <p className="px-4 py-4 text-[13px] text-muted-foreground">Belum ada pembayaran.</p>
        ) : (
          <div className="divide-y divide-border">
            {pembayaran.map((p) => {
              const mb = metaBayar(p.status);
              return (
                <div
                  key={p.id}
                  className="flex flex-wrap items-start justify-between gap-3 px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="tnum font-semibold">{p.no_kwitansi}</p>
                      <StatusBadge tone={mb.tone}>{mb.label}</StatusBadge>
                      {p.batal_status === "diajukan" ? (
                        <StatusBadge tone="yellow">Menunggu persetujuan batal</StatusBadge>
                      ) : null}
                      {p.batal_status === "ditolak" ? (
                        <StatusBadge tone="gray">Pengajuan batal ditolak</StatusBadge>
                      ) : null}
                      {Number(p.cetak_ke) > 0 ? (
                        <span className="text-[11px] text-muted-foreground">
                          Dicetak {p.cetak_ke}×
                        </span>
                      ) : null}
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {formatTanggalWaktu(p.waktu_bayar)} · {labelJenis(p.jenis_bayar)}
                      {p.metode ? ` · ${labelMetode(p.metode)}` : ""} · Rp {rupiah(p.total)}
                    </p>
                    {p.batal_alasan ? (
                      <p className="text-[11px] text-red-700">
                        Alasan batal: {p.batal_alasan}
                        {p.batal_diajukan_oleh
                          ? ` · diajukan ${p.batal_diajukan_oleh}, ${formatTanggalWaktu(
                              p.batal_diajukan_waktu
                            )}`
                          : ""}
                        {p.batal_disetujui_oleh && p.batal_status !== "diajukan"
                          ? ` · ${p.batal_status === "ditolak" ? "ditolak" : "disetujui"} ${
                              p.batal_disetujui_oleh
                            }`
                          : ""}
                      </p>
                    ) : null}
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => setCetakId(p.id)}>
                      <Printer className="h-3.5 w-3.5" /> Kwitansi
                    </Button>
                    {transaksi && p.status !== "dibatalkan" && p.batal_status !== "diajukan" ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setBatal(p);
                          setRefund(String(p.total || 0));
                        }}
                      >
                        <Undo2 className="h-3.5 w-3.5" /> Ajukan batal
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <CetakKwitansi
        open={!!kwitansi}
        onOpenChange={(v) => !v && setCetakId("")}
        payment={kwitansi}
        order={order}
        setting={setting}
        onDicetak={muat}
      />

      <Dialog open={!!batal} onOpenChange={(v) => !v && setBatal(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Ajukan pembatalan {batal?.no_kwitansi}</DialogTitle>
            <DialogDescription>
              Pembatalan baru berlaku setelah disetujui admin atau pimpinan (bila sampel sudah
              diambil: hanya admin). Selama menunggu, status di riwayat tertulis “Menunggu
              persetujuan batal”. Setelah disetujui, kwitansi ditandai BATAL.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <Field
              label="Alasan pembatalan"
              required
              hint="Minimal 10 karakter, mis. salah input pemeriksaan, pasien batal periksa."
            >
              <QuickTextTextarea
                kunci="kasir.alasan_batal"
                rows={3}
                value={alasan}
                onChange={setAlasan}
              />
            </Field>
            <Field label="Jumlah refund (Rp)">
              <Input
                type="number"
                min="0"
                value={refund}
                onChange={(e) => setRefund(e.target.value)}
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBatal(null)}>
              Batal
            </Button>
            <Button onClick={kirimBatal} disabled={busy || alasan.trim().length < 10}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Ajukan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
