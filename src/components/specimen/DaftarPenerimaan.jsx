import { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, RefreshCw, Search } from "lucide-react";
import { Panel } from "@/components/common/Panel";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Input } from "@/components/common/Field";
import { Button } from "@/components/ui/button";
import { daftarAktif } from "@/lib/lab-api";
import { cn } from "@/lib/utils";

const SEGARKAN_MS = 30_000;

function jamMenit(iso) {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });
}

function lamaSejak(iso, sekarang) {
  if (!iso) return "";
  const menit = Math.max(0, Math.round((sekarang - new Date(iso).getTime()) / 60000));
  if (menit < 60) return `${menit} mnt lalu`;
  const jam = Math.floor(menit / 60);
  if (jam < 24) return `${jam} j ${menit % 60} mnt lalu`;
  return `${Math.floor(jam / 24)} hr lalu`;
}

/** Awal hari ini (WIB) sebagai ISO UTC, untuk filter "diproses hari ini". */
function awalHariIniWib() {
  const tgl = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
  return new Date(`${tgl}T00:00:00+07:00`).toISOString();
}

/** Waktu paling awal / paling akhir dari field tanggal ISO di daftar spesimen. */
const urutWaktu = (list, f) => list.map(f).filter(Boolean).sort();
const tertua = (list, f) => urutWaktu(list, f)[0] || "";
const terbaru = (list, f) => urutWaktu(list, f).at(-1) || "";
const waktuProses = (s) => s.waktu_terima || s.waktu_tolak;

/** Kelompokkan spesimen per order lalu gabungkan dengan data order. */
async function kelompokPerOrder(spesimen) {
  const per = new Map();
  for (const s of spesimen) {
    if (!per.has(s.order_id)) per.set(s.order_id, []);
    per.get(s.order_id).push(s);
  }
  const ids = [...per.keys()];
  const orders = ids.length ? await daftarAktif("Order", { id: { $in: ids } }, { sort: "-created_date", limit: ids.length }) : [];
  return orders.map((o) => ({ order: o, spesimen: per.get(o.id) }));
}

/**
 * Daftar di halaman Penerimaan Spesimen: spesimen yang sudah diambil dan menunggu diterima
 * (CITO di atas, lalu yang paling lama diambil), dan yang sudah diproses hari ini.
 * Klik baris = buka order (sama seperti memindai barcode). Disegarkan otomatis tiap 30 detik.
 */
export function DaftarPenerimaan({ onPilih, segarkanKunci }) {
  const [tab, setTab] = useState("menunggu");
  const [menunggu, setMenunggu] = useState([]);
  const [selesai, setSelesai] = useState([]);
  const [memuat, setMemuat] = useState(true);
  const [cari, setCari] = useState("");
  const [sekarang, setSekarang] = useState(() => Date.now());

  const muat = useCallback(async () => {
    setMemuat(true);
    try {
      const awal = awalHariIniWib();
      const [siap, diterima, ditolak] = await Promise.all([
        daftarAktif("Specimen", { status: "sudah_diambil" }, { sort: "waktu_ambil", limit: 1000 }),
        daftarAktif("Specimen", { status: "diterima", waktu_terima: { $gte: awal } }, { sort: "-waktu_terima", limit: 1000 }),
        daftarAktif("Specimen", { status: "ditolak", waktu_tolak: { $gte: awal } }, { sort: "-waktu_tolak", limit: 1000 }),
      ]);
      const [grupSiap, grupSelesai] = await Promise.all([kelompokPerOrder(siap), kelompokPerOrder([...diterima, ...ditolak])]);
      const ambilAwal = (g) => tertua(g.spesimen, (s) => s.waktu_ambil) || g.order.created_date || "";
      setMenunggu(
        grupSiap.sort((a, b) => {
          const ca = a.order.prioritas === "cito" ? 0 : 1;
          const cb = b.order.prioritas === "cito" ? 0 : 1;
          if (ca !== cb) return ca - cb;
          return String(ambilAwal(a)).localeCompare(String(ambilAwal(b)));
        })
      );
      const proses = (g) => terbaru(g.spesimen, waktuProses);
      setSelesai(grupSelesai.sort((a, b) => proses(b).localeCompare(proses(a))));
      setSekarang(Date.now());
    } catch {
      // Gagal memuat daftar tidak menghalangi pindai barcode.
    } finally {
      setMemuat(false);
    }
  }, []);

  useEffect(() => {
    muat();
    const t = setInterval(muat, SEGARKAN_MS);
    return () => clearInterval(t);
  }, [muat, segarkanKunci]);

  const baris = tab === "menunggu" ? menunggu : selesai;
  const tampil = useMemo(() => {
    const q = cari.trim().toLowerCase();
    if (!q) return baris;
    return baris.filter(({ order: o, spesimen }) =>
      [o.nama_pasien, o.no_rm, o.no_lab, ...spesimen.map((s) => s.barcode)].some((v) =>
        String(v || "")
          .toLowerCase()
          .includes(q)
      )
    );
  }, [baris, cari]);

  const jumlahTabung = menunggu.reduce((n, g) => n + g.spesimen.length, 0);

  return (
    <Panel
      title="Daftar spesimen"
      description={
        tab === "menunggu"
          ? menunggu.length
            ? `${menunggu.length} pasien · ${jumlahTabung} tabung menunggu diterima — klik nama untuk membuka`
            : "Tidak ada spesimen yang menunggu diterima"
          : selesai.length
            ? `${selesai.length} pasien sudah diproses hari ini`
            : "Belum ada spesimen yang diproses hari ini"
      }
      actions={
        <Button variant="outline" size="sm" className="h-8 gap-1.5" onClick={muat}>
          {memuat ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <RefreshCw className="h-3.5 w-3.5" />}
          Segarkan
        </Button>
      }
    >
      <div className="mb-2 flex flex-wrap items-center gap-2">
        <div className="inline-flex overflow-hidden rounded border border-input" role="tablist">
          {[
            { value: "menunggu", label: `Menunggu diterima (${menunggu.length})` },
            { value: "selesai", label: `Diproses hari ini (${selesai.length})` },
          ].map((t) => (
            <button
              key={t.value}
              type="button"
              role="tab"
              aria-selected={tab === t.value}
              onClick={() => setTab(t.value)}
              className={cn(
                "px-3 py-1.5 text-[12px] font-semibold",
                tab === t.value ? "bg-primary text-primary-foreground" : "bg-white hover:bg-muted/60"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        {baris.length > 5 ? (
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              placeholder="Cari nama, no. RM, no. lab, atau barcode"
              className="h-9 pl-8"
            />
          </div>
        ) : null}
      </div>

      {!baris.length && memuat ? <p className="text-[12px] text-muted-foreground">Memuat…</p> : null}
      {baris.length && !tampil.length ? <p className="text-[12px] text-muted-foreground">Tidak ada yang cocok.</p> : null}

      {tampil.length ? (
        <ul className="divide-y divide-border rounded border border-border">
          {tampil.map(({ order: o, spesimen }) => {
            const terima = spesimen.filter((s) => s.status === "diterima").length;
            const tolak = spesimen.filter((s) => s.status === "ditolak").length;
            const waktu =
              tab === "menunggu" ? tertua(spesimen, (s) => s.waktu_ambil) : terbaru(spesimen, waktuProses);
            const lokasi = [...new Set(spesimen.map((s) => s.lokasi_ambil).filter(Boolean))].join(", ");
            return (
              <li key={o.id}>
                <button
                  type="button"
                  onClick={() => onPilih(o)}
                  className="grid w-full grid-cols-2 items-center gap-x-3 gap-y-1 px-3 py-2 text-left hover:bg-muted/60 sm:grid-cols-[minmax(0,1fr)_minmax(0,220px)_110px_130px]"
                >
                  <span className="col-span-2 min-w-0 sm:col-span-1">
                    <span className="block text-[13px] font-semibold">{o.nama_pasien || "—"}</span>
                    <span className="tnum block text-[11px] text-muted-foreground">
                      {o.no_rm || "—"} · {o.no_lab || "—"}
                    </span>
                  </span>
                  <span className="min-w-0 text-[12px]">
                    {spesimen.length} tabung
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {[...new Set(spesimen.map((s) => s.jenis_spesimen))].join(", ")}
                      {lokasi ? ` · ${lokasi}` : ""}
                    </span>
                  </span>
                  <span className="tnum text-[12px]">
                    {tab === "menunggu" ? "Diambil " : ""}
                    {jamMenit(waktu)}
                    <span className="block text-[11px] text-muted-foreground">{lamaSejak(waktu, sekarang)}</span>
                  </span>
                  <span className="col-span-2 flex flex-wrap gap-1 sm:col-span-1 sm:justify-end">
                    {o.prioritas === "cito" ? <StatusBadge tone="red">CITO</StatusBadge> : null}
                    {terima ? <StatusBadge tone="green">{terima} diterima</StatusBadge> : null}
                    {tolak ? <StatusBadge tone="red">{tolak} ditolak</StatusBadge> : null}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
    </Panel>
  );
}
