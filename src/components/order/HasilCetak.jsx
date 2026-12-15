import { Fragment, useMemo } from "react";
import { alamatTinggal } from "@/lib/domisili";
import "./hasil-cetak.css";
import { QrVerifikasi } from "@/components/common/QrVerifikasi";
import { formatTanggal, formatTanggalWaktu } from "@/lib/format";
import { MEDIA_LAPOR } from "@/lib/hasil";
import { namaBersapaan } from "@/lib/pasien";
import { CATATAN_APS } from "@/lib/konsul";
import {
  bagianEn,
  gabungDua,
  mediaEn,
  metodeEn,
  pasangan,
  namaTesEn,
  nilaiBahasa,
  spesimenEn,
  teks,
  usiaEn,
} from "@/lib/bahasa-hasil";

function Baris({ label, value, span }) {
  return (
    <>
      <td className="hc-label">{label}</td>
      <td className="hc-titik">:</td>
      <td colSpan={span || 1}>{value || "—"}</td>
    </>
  );
}

function labelMedia(v) {
  return MEDIA_LAPOR.find((m) => m.value === v)?.label || v || "—";
}

function unik(list) {
  return [...new Set(list.filter((v) => v && v !== "—"))];
}

/** Lembar hasil laboratorium A4 siap cetak/unduh. `bahasa`: id | en | dua. */
export function HasilCetak({ data, job, bahasa = "id" }) {
  const T = (k) => teks(k, bahasa);
  // Label kolom sempit: dua bahasa ditumpuk (Indonesia di atas, English miring di bawah).
  const L = (k) => {
    if (bahasa !== "dua") return T(k);
    const [id, en] = pasangan(k);
    return (
      <>
        {id}
        {en && en !== id ? <span className="hc-en">{en}</span> : null}
      </>
    );
  };
  const items = data?.items;

  const bagian = useMemo(() => {
    const map = new Map();
    (items || []).forEach((it) => {
      const k = it.bagian || "Lain-lain";
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(it);
    });
    return [...map.entries()];
  }, [items]);

  if (!data) return null;

  const { order, patient, setting, specimens, laporan, revisi } = data;

  const validasiTerakhir = items
    .map((i) => i.hasil?.waktu_validasi)
    .filter(Boolean)
    .sort()
    .pop();

  const pemeriksa = unik(items.map((i) => i.hasil?.pemeriksa));
  const verifikator = unik(items.map((i) => i.hasil?.verifikator));
  const validator = unik(items.map((i) => i.hasil?.validator));
  const validatorNama = unik(items.map((i) => i.hasil?.validator_nama));

  const labRujukan = unik(items.map((i) => i.lab_rujukan));

  const tautan =
    job?.token && typeof window !== "undefined"
      ? `${window.location.origin}/verifikasi/${job.token}`
      : "";

  const spesimenUtama = specimens.find((s) => s.waktu_ambil) || specimens[0] || null;

  return (
    <div className="hc-sheet">
      <header className="hc-kop">
        {data.logoUrl ? (
          <img
            className="hc-logo"
            src={data.logoUrl}
            alt="Logo laboratorium"
            crossOrigin="anonymous"
          />
        ) : null}
        <div className="hc-kop-teks">
          <p className="hc-kop-1">{setting?.kop_1 || "PEMERINTAH KABUPATEN PURWAKARTA"}</p>
          <p className="hc-kop-2">{setting?.kop_2 || "DINAS KESEHATAN"}</p>
          <p className="hc-kop-3">
            {setting?.kop_3 || "UPTD LABORATORIUM KESEHATAN KABUPATEN PURWAKARTA"}
          </p>
          {setting?.alamat ? <p className="hc-kop-4">{setting.alamat}</p> : null}
          {setting?.telepon ? <p className="hc-kop-4">{setting.telepon}</p> : null}
          {bahasa !== "id" && setting?.kop_en ? (
            <p className="hc-kop-4" style={{ fontStyle: "italic" }}>
              {setting.kop_en}
            </p>
          ) : null}
        </div>
      </header>
      <div className="hc-garis" />

      <h1 className="hc-judul">{T(data.sementara ? "judul_sementara" : "judul")}</h1>
      {bahasa === "en" ? (
        <p style={{ margin: "-4px 0 6px", textAlign: "center", fontSize: 10, fontStyle: "italic" }}>
          {T("versi_en")}
        </p>
      ) : null}

      {data.sementara ? (
        <div className="hc-kotak hc-sementara">
          <p>
            <b>{T("banner_sementara")}</b>
          </p>
        </div>
      ) : data.sementaraTerakhir ? (
        <div className="hc-kotak">
          <p>
            {T("menggantikan")} {formatTanggalWaktu(data.sementaraTerakhir.waktu_cetak)} (
            {T("cetak_ke")}
            {data.sementaraTerakhir.versi_cetak}).
          </p>
        </div>
      ) : null}

      <div className="hc-nolab">
        <span>
          {T("no_laboratorium")}: <b>{order.no_lab}</b>
        </span>
        <span>
          {T("cetak_ke")}
          {job?.versi_cetak ?? 1} · {formatTanggalWaktu(job?.waktu_cetak || new Date())}
        </span>
      </div>

      <table className="hc-identitas">
        <tbody>
          <tr>
            <Baris
              label={L("nama_pasien")}
              value={namaBersapaan({
                ...order,
                status_perkawinan: patient?.status_perkawinan || order.status_perkawinan,
              })}
            />
            <Baris label={L("no_lab")} value={order.no_lab} />
          </tr>
          <tr>
            <Baris label={L("no_rm")} value={order.no_rm} />
            <Baris
              label={L("tgl_lahir")}
              value={`${formatTanggal(order.tgl_lahir)} · ${
                bahasa === "en" ? usiaEn(order.usia_teks) || "—" : order.usia_teks || "—"
              }`}
            />
          </tr>
          <tr>
            <Baris label={L("nik")} value={patient?.nik} />
            <Baris
              label={L("jenis_kelamin")}
              value={T(order.jenis_kelamin === "L" ? "laki" : "perempuan")}
            />
          </tr>
          <tr>
            <Baris label={L("alamat")} value={alamatTinggal(patient)} span={4} />
          </tr>
          <tr>
            <Baris
              label={L(order.sumber_permintaan === "aps" ? "permintaan" : "dokter_pengirim")}
              value={order.pengirim_nama}
            />
            <Baris label={L("asal_instansi")} value={order.asal_ruang} />
          </tr>
        </tbody>
      </table>

      <table className="hc-hasil">
        <thead>
          <tr>
            <th style={{ width: "30%" }}>{L("pemeriksaan")}</th>
            <th style={{ width: "15%" }}>{L("hasil")}</th>
            <th style={{ width: "10%" }}>{L("satuan")}</th>
            <th style={{ width: "8%" }}>{L("flag")}</th>
            <th style={{ width: "22%" }}>{L("rujukan")}</th>
            <th style={{ width: "15%" }}>{L("metode")}</th>
          </tr>
        </thead>
        <tbody>
          {bagian.map(([namaBagian, daftar]) => (
            <Fragment key={namaBagian}>
              <tr className="hc-bagian">
                <td colSpan={6}>
                  {gabungDua(namaBagian, bagianEn(namaBagian), bahasa).toUpperCase()}
                </td>
              </tr>
              {daftar.map((it) => {
                const h = it.hasil;
                const rev = revisi.find(
                  (r) => r.test_kode === it.test_kode && (r.versi_baru || 0) === (h?.versi || 1)
                );
                const flag = h?.flag || "";
                const tebal = flag === "L" || flag === "H" || flag === "LL" || flag === "HH";
                return (
                  <tr key={it.id}>
                    <td>
                      {bahasa === "en" ? namaTesEn(it) : it.test_nama}
                      {bahasa === "dua" && namaTesEn(it) !== it.test_nama ? (
                        <span className="hc-en">{namaTesEn(it)}</span>
                      ) : null}
                      {h && h.versi > 1 ? (
                        <span className="hc-revisi">
                          {T("revisi")}
                          {h.versi - 1}
                          {rev?.alasan ? ` — ${rev.alasan}` : ""}
                        </span>
                      ) : null}
                    </td>
                    <td className="hc-angka">
                      {it.dalam_proses ? (
                        <i className="hc-proses">{T("dalam_proses")}</i>
                      ) : (
                        <span className={h?.is_kritis ? "hc-kritis" : undefined}>
                          {nilaiBahasa(h?.nilai, bahasa) || "—"}
                        </span>
                      )}
                    </td>
                    <td>{h?.satuan || "—"}</td>
                    <td>
                      <span className={tebal ? "hc-flag-tinggi" : "hc-flag"}>
                        {flag || "—"}
                        {h?.is_kritis ? "*" : ""}
                      </span>
                    </td>
                    <td>{nilaiBahasa(h?.rujukan, bahasa) || "—"}</td>
                    <td>{(bahasa === "id" ? it.metode : metodeEn(it.metode)) || "—"}</td>
                  </tr>
                );
              })}
            </Fragment>
          ))}
        </tbody>
      </table>

      <div className="hc-info">
        <div>
          <p>
            <b>{T("spesimen")}:</b>{" "}
            {gabungDua(
              spesimenUtama?.jenis_spesimen || "—",
              spesimenEn(spesimenUtama?.jenis_spesimen || "—"),
              bahasa
            )}
          </p>
          <p>
            {T("diambil")}: {formatTanggalWaktu(spesimenUtama?.waktu_ambil)}
          </p>
          <p>
            {T("kondisi")}: {T(spesimenUtama?.kondisi === "tidak_baik" ? "tidak_baik" : "baik")}
          </p>
        </div>
        <div>
          <p>
            <b>{T("divalidasi")}:</b> {formatTanggalWaktu(validasiTerakhir)}
          </p>
          <p>
            <b>{T("lab_pemeriksa")}:</b>{" "}
            {setting?.kop_3 || "UPTD Laboratorium Kesehatan Kabupaten Purwakarta"}
          </p>
          <p>
            <b>{T("lab_rujukan")}:</b> {labRujukan.length ? labRujukan.join(", ") : "—"}
          </p>
        </div>
      </div>

      {order.sumber_permintaan === "aps" ? (
        <div className="hc-kotak">
          <p>
            <b>{T("catatan")}:</b> {gabungDua(CATATAN_APS, T("catatan_aps"), bahasa)}
          </p>
        </div>
      ) : null}

      {laporan.length || items.some((i) => i.hasil?.catatan) ? (
        <div className="hc-kotak">
          {items
            .filter((i) => i.hasil?.catatan)
            .map((i) => (
              <p key={`c-${i.id}`}>
                {T("catatan")} {bahasa === "en" ? namaTesEn(i) : i.test_nama}: {i.hasil.catatan}
              </p>
            ))}
          {laporan.map((l) =>
            bahasa === "en" ? (
              <p key={l.id}>
                *) {l.test_nama} ({l.nilai}) = critical value, reported to {l.penerima_nama}
                {l.penerima_jabatan ? ` (${l.penerima_jabatan})` : ""} on{" "}
                {formatTanggalWaktu(l.waktu_lapor)} via {mediaEn(l.media)}
              </p>
            ) : (
              <p key={l.id}>
                *) {l.test_nama} ({l.nilai}) = nilai kritis, sudah dilaporkan kepada{" "}
                {l.penerima_nama}
                {l.penerima_jabatan ? ` (${l.penerima_jabatan})` : ""} pada{" "}
                {formatTanggalWaktu(l.waktu_lapor)} via {labelMedia(l.media)}
              </p>
            )
          )}
        </div>
      ) : null}

      <div className="hc-ttd">
        <div>
          <p>{L("pemeriksa")}</p>
          <p className="hc-ttd-nama">{pemeriksa.join(", ") || "—"}</p>
        </div>
        <div>
          <p>{L("verifikator")}</p>
          <p className="hc-ttd-nama">{verifikator.join(", ") || "—"}</p>
        </div>
        <div>
          <p>{L("validator")}</p>
          <p className="hc-ttd-nama">{validator.join(", ") || validatorNama.join(", ") || "—"}</p>
        </div>
      </div>

      <footer className="hc-foot">
        <div>
          <p style={{ margin: 0, fontWeight: 700 }}>{T("sah")}</p>
          <p style={{ margin: 0 }}>
            {T("pindai")} <b>/verifikasi/{job?.token || "—"}</b>
          </p>
          <p className="hc-token" style={{ margin: "2px 0 0" }}>
            {T("kode")}: {job?.token || "—"}
          </p>
          <p style={{ margin: 0, color: "#555" }}>
            {T("dicetak_oleh")} {job?.oleh || data.printTerakhir?.dicetak_oleh_email || "—"}
          </p>
        </div>
        {tautan ? (
          <QrVerifikasi className="hc-qr" teks={tautan} alt="QR verifikasi dokumen" />
        ) : (
          <div className="hc-qr-kosong">{T("qr")}</div>
        )}
      </footer>
    </div>
  );
}
