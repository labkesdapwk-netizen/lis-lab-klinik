import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Info, Lock, Search } from "lucide-react";
import { toast } from "sonner";
import { Input } from "@/components/common/Field";
import { ChipPaket } from "@/components/pendaftaran/ChipPaket";
import { kelompokkanPaket, namaDasarPaket } from "@/lib/paket-grup";
import { rupiah } from "@/lib/format";
import { cn } from "@/lib/utils";

const LAINNYA = "Lainnya";
const ID_CARI = "cari-pemeriksaan";

/** Cadangan chip "Sering dipilih" bila riwayat order belum tersedia. */
const CADANGAN_SERING = ["GDS", "GDP", "Kolesterol Total", "Asam Urat", "HbA1c", "Hemoglobin"];

/** Cocokkan kata kunci dengan nama, kode, spesimen, dan kode eksternal (sinonim). */
function cocokKata(t, kata) {
  if (!kata) return true;
  return [t.nama, t.kode, t.jenis_spesimen, t.kode_elabkesda, t.loinc_code, t.loinc_display].some(
    (v) =>
      String(v || "")
        .toLowerCase()
        .includes(kata)
  );
}

/** Checklist cepat pemeriksaan (paket + satuan) seperti formulir permintaan lab kertas. */
export function PilihPemeriksaan({
  tests = [],
  paket = [],
  loading,
  selected = {},
  paketDipilih = {},
  dariPaket,
  peringatan = [],
  penjamin = "umum",
  seringKode = [],
  seringPaketKode = [],
  onToggleTest,
  onTogglePaket,
}) {
  const [q, setQ] = useState("");
  const [hanyaDijamin, setHanyaDijamin] = useState(false);
  const [sorot, setSorot] = useState(0);

  const bpjs = penjamin === "bpjs";

  // Pintasan "/" = fokus ke kolom cari tes (bila tidak sedang mengetik di isian lain).
  useEffect(() => {
    function onKey(e) {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
      const el = document.activeElement;
      const tag = el?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el?.isContentEditable)
        return;
      e.preventDefault();
      const cari = document.getElementById(ID_CARI);
      cari?.focus();
      cari?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Tes nonaktif di master tidak ditampilkan.
  const aktifTes = useMemo(() => tests.filter((t) => t.aktif !== false), [tests]);
  const petaTes = useMemo(() => new Map(aktifTes.map((t) => [t.kode, t])), [aktifTes]);
  // Parameter hasil (dapat_dipesan = false) tidak tampil sebagai pilihan — ikut lewat paket.
  const bisaDipesan = useMemo(() => aktifTes.filter((t) => t.dapat_dipesan !== false), [aktifTes]);

  const petaPeringatan = useMemo(() => {
    const map = new Map();
    peringatan.forEach((p) => {
      if (!map.has(p.kode)) map.set(p.kode, []);
      map.get(p.kode).push(p);
    });
    return map;
  }, [peringatan]);

  /** Paket asal tiap tes — klik tes paket berarti melepas paketnya. */
  const paketPerKode = useMemo(() => {
    const map = new Map();
    Object.values(paketDipilih).forEach((p) => {
      (Array.isArray(p.test_kode) ? p.test_kode : []).forEach((kode) => {
        if (!map.has(kode)) map.set(kode, []);
        map.get(kode).push(p);
      });
    });
    return map;
  }, [paketDipilih]);

  const terpilihSet = useMemo(() => {
    const set = new Set(Object.keys(selected));
    dariPaket?.forEach?.((_, kode) => set.add(kode));
    return set;
  }, [selected, dariPaket]);

  const kategori = useMemo(() => {
    const set = new Set();
    bisaDipesan.forEach((t) => set.add(t.bagian || LAINNYA));
    return [...set].sort((a, b) => a.localeCompare(b, "id"));
  }, [bisaDipesan]);

  const jumlahKategori = useMemo(() => {
    const map = new Map();
    terpilihSet.forEach((kode) => {
      const t = petaTes.get(kode);
      if (!t) return;
      const k = t.bagian || LAINNYA;
      map.set(k, (map.get(k) || 0) + 1);
    });
    return map;
  }, [terpilihSet, petaTes]);

  const kata = q.trim().toLowerCase();

  const petaBagian = useMemo(() => new Map(tests.map((t) => [t.kode, t.bagian])), [tests]);

  /** Chip paket per grup — kolom cari juga menyaring nama paket/varian. */
  const grupPaketTampil = useMemo(() => {
    const semua = kelompokkanPaket(paket, petaBagian);
    if (!kata) return semua;
    return semua
      .map((g) => ({
        grup: g.grup,
        dasar: g.dasar.filter(
          (d) =>
            d.nama.toLowerCase().includes(kata) ||
            d.varian.some((p) =>
              String(p.nama || "")
                .toLowerCase()
                .includes(kata)
            )
        ),
      }))
      .filter((g) => g.dasar.length);
  }, [paket, petaBagian, kata]);

  /** Paket/varian yang paling sering dipakai (90 hari terakhir). */
  const seringPaketTampil = useMemo(() => {
    const petaKode = new Map(paket.map((p) => [p.kode || p.id, p]));
    return (seringPaketKode || [])
      .map((kode) => petaKode.get(kode))
      .filter(Boolean)
      .filter(
        (p) =>
          !kata ||
          String(p.nama || "")
            .toLowerCase()
            .includes(kata)
      );
  }, [seringPaketKode, paket, kata]);

  /** Paket yang sudah tampil di "Paket sering dipakai" tidak diulang di grupnya. */
  const grupPaketSisa = useMemo(() => {
    const sudah = new Set(seringPaketTampil.map((p) => p.kode || p.id));
    if (!sudah.size) return grupPaketTampil;
    return grupPaketTampil
      .map((g) => ({
        grup: g.grup,
        dasar: g.dasar.filter((d) => d.varian.some((p) => !sudah.has(p.kode || p.id))),
      }))
      .filter((g) => g.dasar.length);
  }, [grupPaketTampil, seringPaketTampil]);

  const hasil = useMemo(
    () =>
      bisaDipesan.filter((t) => {
        if (bpjs && hanyaDijamin && !t.dijamin_bpjs) return false;
        return cocokKata(t, kata);
      }),
    [bisaDipesan, bpjs, hanyaDijamin, kata]
  );

  const grup = useMemo(() => {
    const map = new Map(kategori.map((k) => [k, []]));
    hasil.forEach((t) => {
      const k = t.bagian || LAINNYA;
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(t);
    });
    return [...map.entries()].filter(([, daftar]) => daftar.length);
  }, [hasil, kategori]);

  // Urutan sorot keyboard mengikuti urutan tampil (per kategori).
  const urutTampil = useMemo(() => grup.flatMap(([, daftar]) => daftar), [grup]);
  const indeks = useMemo(() => new Map(urutTampil.map((t, i) => [t.kode, i])), [urutTampil]);

  /** Nama paket terpilih yang mengisi tes di tiap kategori — jadi badge di judul grup. */
  const paketPerKategori = useMemo(() => {
    const map = new Map();
    paketPerKode.forEach((daftar, kode) => {
      const k = petaTes.get(kode)?.bagian || LAINNYA;
      if (!map.has(k)) map.set(k, new Set());
      daftar.forEach((p) => map.get(k).add(p.nama));
    });
    return map;
  }, [paketPerKode, petaTes]);

  /** "Pilih Semua" satu kategori: centang semua yang belum, atau lepas semua bila sudah lengkap. */
  function pilihSemua(daftar, centang) {
    daftar.forEach((t) => {
      if (terpilihSet.has(t.kode) !== centang) onToggleTest(t);
    });
  }

  const sering = useMemo(() => {
    const riwayat = (seringKode || [])
      .map((kode) => petaTes.get(kode))
      .filter((t) => t && t.dapat_dipesan !== false);
    if (riwayat.length) return riwayat;
    return CADANGAN_SERING.map((nama) =>
      bisaDipesan.find(
        (t) =>
          t.nama.toLowerCase() === nama.toLowerCase() ||
          String(t.kode || "").toLowerCase() === nama.toLowerCase()
      )
    ).filter(Boolean);
  }, [seringKode, petaTes, bisaDipesan]);

  /** Klik satu tes: tes dari paket melepas paketnya, tes satuan dicentang/lepas. */
  function pilihTes(t) {
    const asal = paketPerKode.get(t.kode);
    if (asal?.length) {
      toast.info(
        `${t.nama} sudah termasuk paket ${asal.map((p) => p.nama).join(", ")} — lepas paketnya untuk mengubah.`
      );
      return;
    }
    onToggleTest(t);
  }

  /** Pilih satu varian paket — varian lain dengan nama dasar sama dilepas. */
  function pilihVarian(p) {
    const dasar = namaDasarPaket(p);
    const kunci = p.kode || p.id;
    Object.values(paketDipilih).forEach((lama) => {
      if ((lama.kode || lama.id) !== kunci && namaDasarPaket(lama) === dasar) {
        onTogglePaket(lama);
      }
    });
    if (!paketDipilih[kunci]) onTogglePaket(p);
  }

  /** Chip paket cepat: lepas bila aktif, selain itu pilih (varian lain dilepas). */
  function pilihPaketCepat(p) {
    if (paketDipilih[p.kode || p.id]) onTogglePaket(p);
    else pilihVarian(p);
  }

  function onKeyDown(e) {
    if (e.key === "Escape") {
      setQ("");
      setSorot(0);
      return;
    }
    if (!urutTampil.length) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSorot((i) => Math.min(i + 1, urutTampil.length - 1));
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setSorot((i) => Math.max(i - 1, 0));
      return;
    }
    if (e.key === "Enter") {
      e.preventDefault();
      const t = urutTampil[sorot] || urutTampil[0];
      if (!t) return;
      pilihTes(t);
      setQ("");
      setSorot(0);
      document.getElementById(ID_CARI)?.focus();
    }
  }

  return (
    <div className="space-y-3">
      {/* 1. Kolom cari = cara utama memilih tes */}
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative block min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            id={ID_CARI}
            className="h-10 pl-7 text-[13px]"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setSorot(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Cari pemeriksaan atau paket… (tekan / untuk ke sini, Enter untuk centang)"
            autoComplete="off"
          />
        </label>
        {bpjs ? (
          <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-semibold text-foreground">
            <input
              type="checkbox"
              checked={hanyaDijamin}
              onChange={(e) => setHanyaDijamin(e.target.checked)}
              className="h-3.5 w-3.5 accent-teal-600"
            />
            Hanya yang dijamin BPJS
          </label>
        ) : null}
      </div>

      {/* 2. Paket & sering dipilih */}
      <div className="space-y-2">
        {paket.length ? (
          <div className="space-y-2">
            {seringPaketTampil.length ? (
              <div>
                <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  Paket sering dipakai
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {seringPaketTampil.map((p) => {
                    const kunci = p.kode || p.id;
                    return (
                      <ChipPaket
                        key={kunci}
                        dasar={namaDasarPaket(p)}
                        varian={[p]}
                        aktifKode={paketDipilih[kunci] ? kunci : ""}
                        onToggle={pilihPaketCepat}
                        onPilihVarian={pilihVarian}
                      />
                    );
                  })}
                </div>
              </div>
            ) : null}

            {grupPaketSisa.map((g) => (
              <div key={g.grup}>
                <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                  {g.grup}
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {g.dasar.map((d) => {
                    const aktif = d.varian.find((p) => paketDipilih[p.kode || p.id]);
                    return (
                      <ChipPaket
                        key={d.nama}
                        dasar={d.nama}
                        varian={d.varian}
                        aktifKode={aktif ? aktif.kode || aktif.id : ""}
                        onToggle={onTogglePaket}
                        onPilihVarian={pilihVarian}
                      />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : null}

        <div>
          <p className="mb-1 text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
            Sering dipilih
          </p>
          <div className="flex flex-wrap gap-1.5">
            {sering.map((t) => {
              const aktif = terpilihSet.has(t.kode);
              return (
                <button
                  key={t.kode}
                  type="button"
                  onClick={() => pilihTes(t)}
                  aria-pressed={aktif}
                  title={`${t.kode} · ${t.jenis_spesimen || "spesimen —"}`}
                  className={cn(
                    "rounded border px-2 py-0.5 text-[11px] font-semibold transition",
                    aktif
                      ? "border-teal-600 bg-teal-600 text-white"
                      : "border-border bg-card hover:bg-muted"
                  )}
                >
                  {t.nama}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {loading ? (
        <p className="text-[12px] text-muted-foreground">Memuat master pemeriksaan…</p>
      ) : !bisaDipesan.length ? (
        <p className="rounded border border-dashed border-border px-2 py-2 text-[12px] text-muted-foreground">
          Master pemeriksaan masih kosong. Isi terlebih dahulu di menu Master Pemeriksaan.
        </p>
      ) : !hasil.length ? (
        <p className="rounded border border-dashed border-border px-2 py-2 text-[12px] text-muted-foreground">
          Tidak ada pemeriksaan yang cocok.
        </p>
      ) : null}

      {/* 3. Semua kategori terbuka berkolom seperti formulir permintaan kertas (e-Labkesda). */}
      {grup.length ? (
        <div
          className="rounded-lg border border-border bg-card px-4 py-3"
          style={{ columnWidth: "230px", columnGap: "2rem" }}
        >
          {grup.map(([nama, daftar]) => {
            const dipilih = jumlahKategori.get(nama) || 0;
            const dariPaketNama = [...(paketPerKategori.get(nama) || [])];
            const bisaUbah = daftar.filter((t) => !(paketPerKode.get(t.kode) || []).length);
            const semua = bisaUbah.length > 0 && bisaUbah.every((t) => terpilihSet.has(t.kode));
            const sebagian = !semua && bisaUbah.some((t) => terpilihSet.has(t.kode));
            return (
              <section key={nama} className="mb-4 break-inside-avoid">
                <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <h4 className="text-[13px] font-bold uppercase tracking-wide text-foreground">
                    {nama}
                  </h4>
                  <label className="inline-flex cursor-pointer items-center gap-1 text-[12px] italic text-muted-foreground hover:text-foreground">
                    <input
                      type="checkbox"
                      checked={semua}
                      ref={(el) => {
                        if (el) el.indeterminate = sebagian;
                      }}
                      disabled={!bisaUbah.length}
                      onChange={() => pilihSemua(bisaUbah, !semua)}
                      className="h-3.5 w-3.5 accent-teal-600"
                    />
                    Pilih Semua
                  </label>
                  {dipilih ? (
                    <span className="tnum rounded bg-teal-600 px-1.5 text-[10px] font-semibold text-white">
                      {dipilih}
                    </span>
                  ) : null}
                </div>
                {dariPaketNama.length ? (
                  <p className="mb-1 flex flex-wrap gap-1">
                    {dariPaketNama.map((n) => (
                      <span
                        key={n}
                        className="rounded bg-sky-100 px-1.5 text-[10px] font-semibold text-sky-800"
                      >
                        Paket: {n}
                      </span>
                    ))}
                  </p>
                ) : null}
                <ul>
                  {daftar.map((t) => {
                    const aktif = terpilihSet.has(t.kode);
                    const asalPaket = paketPerKode.get(t.kode) || [];
                    const terkunci = asalPaket.length > 0;
                    const kritis = (petaPeringatan.get(t.kode) || []).filter(
                      (p) => p.jenis !== "tidak_dijamin"
                    );
                    const tidakDijamin = bpjs && !t.dijamin_bpjs;
                    const disorot = kata && indeks.get(t.kode) === sorot;
                    return (
                      <li key={t.kode}>
                        <label
                          title={
                            terkunci
                              ? `Termasuk paket ${asalPaket.map((p) => p.nama).join(", ")} — lepas paketnya untuk mengubah`
                              : `${t.kode} · ${t.jenis_spesimen || "spesimen —"} · Rp ${rupiah(
                                  bpjs ? t.tarif_bpjs : t.tarif
                                )}`
                          }
                          className={cn(
                            "flex items-start gap-2 rounded px-1 py-[3px] transition",
                            terkunci ? "cursor-not-allowed" : "cursor-pointer hover:bg-muted/70",
                            aktif && "bg-accent",
                            tidakDijamin && !aktif && "opacity-60",
                            disorot && "ring-2 ring-teal-500/60"
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={aktif}
                            disabled={terkunci}
                            onChange={() => pilihTes(t)}
                            className="mt-[3px] h-3.5 w-3.5 shrink-0 accent-teal-600"
                          />
                          <span
                            className={cn(
                              "min-w-0 flex-1 text-[13px] leading-snug text-foreground",
                              aktif && "font-semibold"
                            )}
                          >
                            {t.nama}
                          </span>
                          {terkunci ? (
                            <Lock
                              className="mt-[3px] h-3 w-3 shrink-0 text-sky-700"
                              aria-label="Dari paket"
                            />
                          ) : null}
                          {tidakDijamin ? (
                            <Info
                              title="Tidak dijamin BPJS non kapitasi"
                              className="mt-[3px] h-3 w-3 shrink-0 text-muted-foreground"
                            />
                          ) : null}
                          {kritis.length ? (
                            <AlertTriangle
                              title={kritis.map((p) => p.pesan).join(" · ")}
                              className="mt-[2px] h-3.5 w-3.5 shrink-0 text-yellow-500"
                            />
                          ) : null}
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
