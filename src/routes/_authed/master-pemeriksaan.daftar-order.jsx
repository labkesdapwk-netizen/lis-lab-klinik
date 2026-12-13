import { useCallback, useEffect, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { AlertTriangle, ArrowLeft, Loader2, Lock, Save, Sparkles } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Panel } from "@/components/common/Panel";
import { Input } from "@/components/common/Field";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";
import { canManageMaster } from "@/lib/roles";
import { daftarAktif } from "@/lib/lab-api";
import { simpanData } from "@/lib/server-fns";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/master-pemeriksaan/daftar-order")({
  component: DaftarOrderPage,
  head: () => ({ meta: [{ title: "Rapikan Daftar Order · LIS Labkes Purwakarta" }] }),
});

/** Nama yang lazimnya parameter hasil, bukan tes yang dipesan. */
const POLA_PARAMETER =
  /\b(kesan|saran|kesimpulan|stadium|jumlah parasit|apus(an)? (tebal|tipis)|slide|skor|nugent|lokasi|interpretasi|catatan|morfologi)\b|\(gdt\)/i;

/** Saran: anggota paket yang namanya pola parameter atau turunan nama paketnya. */
export function saranParameter(test, paketAsal) {
  if (!paketAsal.length) return false;
  const nama = String(test.nama || "").toLowerCase();
  if (POLA_PARAMETER.test(nama)) return true;
  return paketAsal.some((p) => {
    const np = String(p.nama || "")
      .toLowerCase()
      .trim();
    return np && nama !== np && nama.startsWith(`${np} `);
  });
}

const FILTER = [
  ["saran", "Disarankan disembunyikan"],
  ["disembunyikan", "Disembunyikan"],
  ["semua", "Semua"],
];

function DaftarOrderPage() {
  const { user, isLoadingAuth } = useAuth();
  const boleh = canManageMaster(user);
  const simpan = useServerFn(simpanData);

  const [tests, setTests] = useState([]);
  const [paket, setPaket] = useState([]);
  const [ubah, setUbah] = useState({});
  const [filter, setFilter] = useState("saran");
  const [q, setQ] = useState("");
  const [memuat, setMemuat] = useState(true);
  const [menyimpan, setMenyimpan] = useState(false);

  const muat = useCallback(async () => {
    setMemuat(true);
    try {
      const [t, p] = await Promise.all([
        daftarAktif("Test", {}, { sort: "urutan", limit: 1000 }),
        daftarAktif("Paket", { aktif: { $ne: false } }, { sort: "nama", limit: 500 }),
      ]);
      setTests(t.filter((x) => x.aktif !== false));
      setPaket(p);
      setUbah({});
    } finally {
      setMemuat(false);
    }
  }, []);

  useEffect(() => {
    muat();
  }, [muat]);

  const paketPerKode = useMemo(() => {
    const map = new Map();
    paket.forEach((p) =>
      (Array.isArray(p.test_kode) ? p.test_kode : []).forEach((k) => {
        if (!map.has(k)) map.set(k, []);
        map.get(k).push(p);
      })
    );
    return map;
  }, [paket]);

  const baris = useMemo(
    () =>
      tests.map((t) => {
        const asal = paketPerKode.get(t.kode) || [];
        const tersimpan = t.dapat_dipesan !== false;
        const dipesan = t.id in ubah ? ubah[t.id] : tersimpan;
        return { t, asal, saran: saranParameter(t, asal), tersimpan, dipesan };
      }),
    [tests, paketPerKode, ubah]
  );

  const tampil = useMemo(() => {
    const kata = q.trim().toLowerCase();
    return baris.filter((b) => {
      if (filter === "saran" && !(b.saran && b.dipesan)) return false;
      if (filter === "disembunyikan" && b.dipesan) return false;
      if (!kata) return true;
      return [b.t.nama, b.t.kode, b.t.bagian].some((v) =>
        String(v || "")
          .toLowerCase()
          .includes(kata)
      );
    });
  }, [baris, filter, q]);

  const jumlahUbah = baris.filter((b) => b.dipesan !== b.tersimpan).length;
  const jumlahSaran = baris.filter((b) => b.saran && b.dipesan).length;
  const jumlahSembunyi = baris.filter((b) => !b.dipesan).length;

  function setDipesan(t, nilai) {
    setUbah((u) => ({ ...u, [t.id]: nilai }));
  }

  function terapkanSaran() {
    setUbah((u) => {
      const baru = { ...u };
      baris.forEach((b) => {
        if (b.saran) baru[b.t.id] = false;
      });
      return baru;
    });
    setFilter("disembunyikan");
  }

  async function simpanSemua() {
    const daftar = baris.filter((b) => b.dipesan !== b.tersimpan);
    if (!daftar.length) return;
    setMenyimpan(true);
    let gagal = 0;
    for (const b of daftar) {
      try {
        await simpan({
          data: {
            tabel: "Test",
            aksi: "update",
            id: b.t.id,
            data: { dapat_dipesan: b.dipesan },
          },
        });
      } catch {
        gagal += 1;
      }
    }
    setMenyimpan(false);
    if (gagal) toast.error(`${gagal} pemeriksaan gagal disimpan`);
    else toast.success(`${daftar.length} pemeriksaan diperbarui`);
    muat();
  }

  if (!isLoadingAuth && !boleh) {
    return (
      <p className="rounded border border-border bg-muted px-3 py-2 text-[12px] text-muted-foreground">
        <Lock className="mr-1 inline h-3.5 w-3.5" />
        Hanya admin master yang dapat merapikan daftar order.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <PageHeader
        title="Rapikan Daftar Order"
        description="Tentukan mana yang bisa dipesan di pendaftaran dan mana yang hanya parameter hasil"
        actions={
          <Button asChild size="sm" variant="outline" className="h-8 gap-1.5 text-[12px]">
            <Link to="/master-pemeriksaan">
              <ArrowLeft className="h-3.5 w-3.5" />
              Master pemeriksaan
            </Link>
          </Button>
        }
      />

      <div className="rounded border border-sky-200 bg-sky-50 px-3 py-2 text-[12px] text-sky-900">
        Parameter hasil (mis. <b>Kesan GDT</b>, <b>Stadium malaria</b>, <b>Skor Nugent</b>) tetap
        ikut ke worklist dan hasil bila paketnya dipesan — hanya tidak tampil sebagai kotak centang
        di form pendaftaran. Saran dibuat dari nama tes yang termasuk dalam paket; periksa dulu
        sebelum disimpan.
      </div>

      <Panel
        title={`Pemeriksaan · ${tests.length}`}
        description={`${jumlahSembunyi} disembunyikan dari pendaftaran · ${jumlahSaran} disarankan disembunyikan`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              className="h-8 gap-1.5 text-[12px]"
              disabled={!jumlahSaran || menyimpan}
              onClick={terapkanSaran}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Terapkan saran ({jumlahSaran})
            </Button>
            <Button
              size="sm"
              className="h-8 gap-1.5 text-[12px]"
              disabled={!jumlahUbah || menyimpan}
              onClick={simpanSemua}
            >
              {menyimpan ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Save className="h-3.5 w-3.5" />
              )}
              Simpan {jumlahUbah ? `(${jumlahUbah})` : ""}
            </Button>
          </div>
        }
      >
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          {FILTER.map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              aria-pressed={filter === k}
              className={cn(
                "rounded border px-2 py-0.5 text-[11px] font-semibold",
                filter === k
                  ? "border-teal-600 bg-teal-600 text-white"
                  : "border-border bg-card hover:bg-muted"
              )}
            >
              {label}
            </button>
          ))}
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Cari nama, kode, bagian"
            className="ml-auto h-8 w-[220px]"
          />
        </div>

        {memuat ? (
          <p className="text-[12px] text-muted-foreground">Memuat…</p>
        ) : !tampil.length ? (
          <p className="text-[12px] text-muted-foreground">Tidak ada pemeriksaan di daftar ini.</p>
        ) : (
          <ul className="divide-y divide-border rounded border border-border">
            {tampil.map(({ t, asal, saran, dipesan, tersimpan }) => (
              <li
                key={t.id}
                className={cn(
                  "flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2",
                  dipesan !== tersimpan && "bg-amber-50"
                )}
              >
                <label className="flex min-w-[220px] flex-1 cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-teal-600"
                    checked={dipesan}
                    onChange={(e) => setDipesan(t, e.target.checked)}
                  />
                  <span className="min-w-0">
                    <span className="block text-[13px] font-medium">{t.nama}</span>
                    <span className="block text-[11px] text-muted-foreground">
                      {t.kode} · {t.bagian || "—"}
                    </span>
                  </span>
                </label>
                <span className="min-w-[180px] text-[11px] text-muted-foreground">
                  {asal.length ? `Paket: ${asal.map((p) => p.nama).join(", ")}` : "Tidak di paket"}
                </span>
                <span className="flex flex-wrap gap-1">
                  {saran && dipesan ? (
                    <span className="rounded border border-amber-300 bg-amber-50 px-1.5 text-[10px] font-semibold text-amber-800">
                      Sepertinya parameter hasil
                    </span>
                  ) : null}
                  {!dipesan && !asal.length ? (
                    <span className="flex items-center gap-1 rounded border border-red-200 bg-red-50 px-1.5 text-[10px] font-semibold text-red-700">
                      <AlertTriangle className="h-3 w-3" />
                      Tidak bisa dipesan sama sekali
                    </span>
                  ) : null}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </div>
  );
}
