import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AlertTriangle, ChevronDown, Loader2, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { TabelHasil } from "@/components/hasil/TabelHasil";
import { LaporKritisDialog } from "@/components/hasil/LaporKritisDialog";
import { TombolKirimPcare } from "@/components/pcare/TombolKirimPcare";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/lib/AuthContext";
import { canLihatFasilitas } from "@/lib/roles";
import { formatJamMenit, formatTanggalWaktu } from "@/lib/format";
import { usiaTeks } from "@/lib/waktu";
import { cn } from "@/lib/utils";
import { daftarValidasiFn, validasiHasilFn } from "@/lib/server-fns";

export const Route = createFileRoute("/_authed/validasi")({
  component: ValidasiPage,
  head: () => ({ meta: [{ title: "Validasi Hasil · LIS Labkes Purwakarta" }] }),
});

/** Ringkasan hasil yang akan divalidasi (status diverifikasi) untuk dialog konfirmasi. */
function ringkasValidasi(items) {
  const target = items.filter((i) => i.hasil?.status === "diverifikasi");
  const kritis = target.filter((i) => i.hasil.is_kritis);
  const abnormal = target.filter((i) => !i.hasil.is_kritis && i.hasil.flag && i.hasil.flag !== "N");
  return { target, kritis, abnormal };
}

/** "Diverifikasi oleh Ani · 10.21" dari hasil yang menunggu validasi. */
function teksVerifikator(target) {
  const nama = [
    ...new Set(
      target.map((i) => i.hasil.verifikator_nama || i.hasil.verifikator_email).filter(Boolean)
    ),
  ];
  const waktu = target
    .map((i) => i.hasil.waktu_verifikasi)
    .filter(Boolean)
    .sort()
    .at(-1);
  if (!nama.length && !waktu) return "";
  return `Diverifikasi${nama.length ? ` oleh ${nama.join(", ")}` : ""}${waktu ? ` · ${formatJamMenit(waktu)}` : ""}`;
}

function KartuOrder({ paket, sip, proses, onValidasi, onSelesaiPcare }) {
  const order = paket.order;
  const denganHasil = paket.items.filter((i) => i.hasil);
  const { target, kritis, abnormal } = ringkasValidasi(denganHasil);
  const lainnya = denganHasil.filter((i) => i.hasil.status !== "diverifikasi");
  const [tampilLain, setTampilLain] = useState(false);
  const verifikator = teksVerifikator(target);

  return (
    <div className="rounded border border-border bg-card">
      <header className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <p className="tnum text-[13px] font-bold">{order.no_lab}</p>
        {order.prioritas === "cito" ? <StatusBadge tone="red">Cito</StatusBadge> : null}
        <p className="text-[13px] font-semibold">{order.nama_pasien}</p>
        <span className="text-[11px] text-muted-foreground">
          {order.no_rm} · {order.jenis_kelamin === "P" ? "Perempuan" : "Laki-laki"} ·{" "}
          {usiaTeks(order.tgl_lahir)}
        </span>
        {kritis.length ? <StatusBadge tone="red">{kritis.length} kritis</StatusBadge> : null}
        <span className="ml-auto text-[11px] text-muted-foreground">
          {order.tgl_permintaan ? formatTanggalWaktu(order.tgl_permintaan) : null}
        </span>
        <Button
          size="sm"
          className="h-8 gap-1 px-2.5 text-[12px]"
          disabled={!sip?.ok || proses === order.id || !target.length}
          onClick={() => onValidasi(paket)}
          title={sip?.ok ? `Validasi ${target.length} hasil terverifikasi` : sip?.alasan}
        >
          {proses === order.id ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <ShieldCheck className="h-3.5 w-3.5" />
          )}
          Validasi {target.length} hasil
        </Button>
        {order.penjamin === "bpjs" ? (
          <TombolKirimPcare order={order} onSelesai={onSelesaiPcare} />
        ) : null}
      </header>
      <div className="space-y-2 p-2">
        <p className="px-1 text-[11px] text-muted-foreground">
          <span className="font-semibold text-foreground">{target.length} menunggu validasi</span>
          {verifikator ? ` · ${verifikator}` : ""}
        </p>
        <TabelHasil items={target} showStatus={false} />
        {lainnya.length ? (
          <div>
            <button
              type="button"
              onClick={() => setTampilLain((v) => !v)}
              aria-expanded={tampilLain}
              className="inline-flex min-h-8 items-center gap-1 rounded px-1 text-[12px] font-semibold text-sky-800 hover:underline"
            >
              <ChevronDown
                className={
                  tampilLain
                    ? "h-3.5 w-3.5 rotate-180 transition-transform"
                    : "h-3.5 w-3.5 transition-transform"
                }
              />
              {tampilLain ? "Sembunyikan" : "Tampilkan"} {lainnya.length} hasil lain (sudah
              divalidasi atau belum diverifikasi)
            </button>
            {tampilLain ? (
              <div className="mt-1 opacity-80">
                <TabelHasil items={lainnya} />
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

const SARING = [
  ["semua", "Semua"],
  ["cito", "Cito"],
  ["kritis", "Ada kritis"],
  ["abnormal", "Ada abnormal"],
];

function cocokSaring(paket, saring) {
  if (saring === "semua") return true;
  if (saring === "cito") return paket.order.prioritas === "cito";
  const { kritis, abnormal } = ringkasValidasi(paket.items.filter((i) => i.hasil));
  return saring === "kritis" ? kritis.length > 0 : abnormal.length > 0 || kritis.length > 0;
}

function ValidasiPage() {
  const { user } = useAuth();
  const muat = useServerFn(daftarValidasiFn);
  const validasi = useServerFn(validasiHasilFn);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [proses, setProses] = useState("");
  const [antrian, setAntrian] = useState([]);
  const [aktif, setAktif] = useState(null);
  const [konfirmasi, setKonfirmasi] = useState(null);
  const [saring, setSaring] = useState("semua");

  const isi = useCallback(async () => {
    setLoading(true);
    try {
      setData(await muat());
    } catch (err) {
      toast.error(err?.message || "Gagal memuat daftar validasi");
    } finally {
      setLoading(false);
    }
  }, [muat]);

  useEffect(() => {
    isi();
  }, [isi]);

  function mulaiLapor(daftar, order) {
    const q = (daftar || []).map((k) => ({
      order,
      item: {
        test_nama: k.test_nama,
        hasil: { id: k.result_id, nilai_teks: k.nilai, satuan: "" },
      },
    }));
    setAntrian(q);
    setAktif(q[0] || null);
  }

  function lanjut() {
    const sisa = antrian.slice(1);
    setAntrian(sisa);
    setAktif(sisa[0] || null);
  }

  async function lakukan(order) {
    setProses(order.id);
    try {
      const res = await validasi({ data: { order_id: order.id } });
      toast.success(`${res.jumlah} hasil divalidasi`);
      await isi();
      if (res.kritis?.length) mulaiLapor(res.kritis, order);
    } catch (err) {
      toast.error(err?.message || "Gagal memvalidasi hasil");
    } finally {
      setProses("");
    }
  }

  const sip = data?.sip;
  const orders = useMemo(() => data?.orders || [], [data]);
  const jumlah = useMemo(
    () =>
      Object.fromEntries(SARING.map(([v]) => [v, orders.filter((p) => cocokSaring(p, v)).length])),
    [orders]
  );
  const tampil = orders.filter((p) => cocokSaring(p, saring));
  const totalHasil = orders.reduce(
    (n, p) => n + p.items.filter((i) => i.hasil?.status === "diverifikasi").length,
    0
  );

  return (
    <div>
      <PageHeader
        title="Validasi Hasil"
        description={
          orders.length
            ? `${orders.length} order · ${totalHasil} hasil menunggu validasi. Validator wajib punya SIP berlaku.`
            : "Hasil yang sudah diverifikasi dan menunggu validasi. Validator wajib punya SIP berlaku."
        }
        actions={
          sip?.ok ? <StatusBadge tone="green">{`SIP ${sip.no_sip} berlaku`}</StatusBadge> : null
        }
      />

      {sip && !sip.ok ? (
        <div className="mb-3 flex items-start gap-2 rounded border border-red-300 bg-red-50 px-3 py-2 text-[12px] font-semibold text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Validasi belum bisa dipakai. {sip.alasan}{" "}
            {canLihatFasilitas(user) ? (
              <Link to="/staff" className="underline underline-offset-2">
                Buka Data Pegawai
              </Link>
            ) : null}
          </span>
        </div>
      ) : null}

      {loading ? (
        <p className="text-[13px] text-muted-foreground">Memuat hasil yang menunggu validasi…</p>
      ) : !orders.length ? (
        <p className="rounded border border-dashed border-border px-3 py-8 text-center text-[13px] text-muted-foreground">
          Tidak ada hasil yang menunggu validasi.
        </p>
      ) : (
        <div className="space-y-3">
          <div role="radiogroup" aria-label="Saring order" className="flex flex-wrap gap-1.5">
            {SARING.map(([v, l]) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={saring === v}
                onClick={() => setSaring(v)}
                className={cn(
                  "inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[12px] font-semibold",
                  saring === v
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:bg-muted"
                )}
              >
                {l}
                <span
                  className={cn(
                    "tnum rounded-full px-1.5 text-[11px]",
                    saring === v ? "bg-white/20" : "bg-muted"
                  )}
                >
                  {jumlah[v]}
                </span>
              </button>
            ))}
          </div>
          {!tampil.length ? (
            <p className="rounded border border-dashed border-border px-3 py-6 text-center text-[13px] text-muted-foreground">
              Tidak ada order untuk saringan ini.
            </p>
          ) : null}
          {tampil.map((paket) => (
            <KartuOrder
              key={paket.order.id}
              paket={paket}
              sip={sip}
              proses={proses}
              onValidasi={setKonfirmasi}
              onSelesaiPcare={isi}
            />
          ))}
        </div>
      )}

      <AlertDialog open={!!konfirmasi} onOpenChange={(v) => !v && setKonfirmasi(null)}>
        <AlertDialogContent>
          {konfirmasi
            ? (() => {
                const { target, kritis, abnormal } = ringkasValidasi(
                  konfirmasi.items.filter((i) => i.hasil)
                );
                return (
                  <>
                    <AlertDialogHeader>
                      <AlertDialogTitle>
                        Validasi {target.length} hasil {konfirmasi.order.no_lab}?
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        {konfirmasi.order.nama_pasien}. Setelah divalidasi, hasil bisa dicetak dan
                        diserahkan. Perubahan setelahnya lewat koreksi.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <div className="space-y-1.5 text-[12px]">
                      <p>
                        <b>{kritis.length}</b> kritis · <b>{abnormal.length}</b> di luar rujukan ·{" "}
                        <b>{target.length - kritis.length - abnormal.length}</b> normal
                      </p>
                      {kritis.length || abnormal.length ? (
                        <ul className="max-h-40 space-y-0.5 overflow-y-auto rounded border border-border p-2">
                          {[...kritis, ...abnormal].map((i) => (
                            <li
                              key={i.id}
                              className={i.hasil.is_kritis ? "font-semibold text-red-700" : ""}
                            >
                              {i.test_nama}: {i.hasil.nilai_teks || i.hasil.nilai_angka}{" "}
                              {i.hasil.satuan || ""} ({i.hasil.is_kritis ? "kritis" : i.hasil.flag})
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {kritis.length ? (
                        <p className="text-red-700">
                          Hasil kritis wajib dilaporkan ke klinisi setelah validasi.
                        </p>
                      ) : null}
                    </div>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Batal</AlertDialogCancel>
                      <AlertDialogAction
                        onClick={() => {
                          const order = konfirmasi.order;
                          setKonfirmasi(null);
                          lakukan(order);
                        }}
                      >
                        Validasi {target.length} hasil
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </>
                );
              })()
            : null}
        </AlertDialogContent>
      </AlertDialog>

      <LaporKritisDialog
        open={!!aktif}
        onOpenChange={(v) => {
          if (!v) lanjut();
        }}
        item={aktif?.item}
        order={aktif?.order}
        onSaved={isi}
      />
    </div>
  );
}
