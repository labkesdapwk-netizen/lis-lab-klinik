// ==UserScript==
// @name         e-Labkesda → LIS Labkes Purwakarta (daftar otomatis)
// @namespace    https://lis.labkespurwakarta.com/
// @version      1.0.0
// @description  Setiap pasien laboratorium baru di e-Labkesda otomatis didaftarkan sebagai order di LIS (sudah lunas, langsung sampling).
// @match        https://elabkesda-purwakarta.epuskesmas.id/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @connect      lis.labkespurwakarta.com
// @run-at       document-idle
// ==/UserScript==

/*
 * Cara kerja: selama ada tab e-Labkesda terbuka (halaman apa pun, sudah login), script ini tiap
 * 60 detik membaca daftar Laboratorium hari ini, membuka detail tiap pasien yang belum terkirim,
 * lalu mengirimnya ke https://lis.labkespurwakarta.com/api/impor-elabkesda.
 * LIS sendiri yang membuat No. Lab, mencegah order ganda (per ID e-Labkesda), dan mencatat log audit.
 * Kunci impor (IMPOR_ELABKESDA_KEY di .env server) diisi sekali lewat menu Tampermonkey.
 */
(function () {
  "use strict";

  const LIS = "https://lis.labkespurwakarta.com";
  const INTERVAL_MS = 60 * 1000;
  const ULANG_GAGAL_MS = 10 * 60 * 1000; // kirim ulang yang gagal tiap 10 menit
  const KUNCI_KUNCIAN = "elk_lock"; // mencegah dua tab mengirim bersamaan

  // ── Penyimpanan ──────────────────────────────────────────────────────────
  const hariIni = () => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return `${p(d.getDate())}-${p(d.getMonth() + 1)}-${d.getFullYear()}`;
  };
  const muat = (k, def) => {
    try {
      return JSON.parse(GM_getValue(k, JSON.stringify(def)));
    } catch {
      return def;
    }
  };
  const simpan = (k, v) => GM_setValue(k, JSON.stringify(v));

  // Status per ID e-Labkesda: { s: "ok"|"gagal"|"tunggu", no_lab, pesan, t }
  function statusHari() {
    const st = muat("elk_status", { tanggal: "", data: {} });
    if (st.tanggal !== hariIni()) return { tanggal: hariIni(), data: {} };
    return st;
  }

  // Hanya pasien yang terdaftar SETELAH script dipasang (kecuali dipilih "impor semua hari ini").
  if (!GM_getValue("elk_mulai")) GM_setValue("elk_mulai", Date.now());

  GM_registerMenuCommand("Atur kunci impor LIS", () => {
    const k = prompt("Tempel IMPOR_ELABKESDA_KEY dari server LIS:", GM_getValue("elk_key", ""));
    if (k !== null) {
      GM_setValue("elk_key", k.trim());
      siklus(true);
    }
  });
  GM_registerMenuCommand("Impor juga pasien yang sudah terdaftar hari ini", () => {
    if (confirm("Kirim SEMUA pasien laboratorium hari ini ke LIS (yang sudah ada di LIS tidak akan dobel)?")) {
      GM_setValue("elk_mulai", 1);
      siklus(true);
    }
  });
  GM_registerMenuCommand("Kirim ulang yang gagal sekarang", () => {
    const st = statusHari();
    Object.values(st.data).forEach((x) => x.s === "gagal" && (x.t = 0));
    simpan("elk_status", st);
    siklus(true);
  });

  // ── Lencana status di pojok kanan bawah ─────────────────────────────────
  const badge = document.createElement("div");
  badge.style.cssText =
    "position:fixed;right:12px;bottom:12px;z-index:99999;font:12px/1.4 system-ui,sans-serif;" +
    "background:#0f766e;color:#fff;padding:6px 10px;border-radius:8px;box-shadow:0 2px 8px rgba(0,0,0,.25);" +
    "max-width:340px;cursor:pointer;opacity:.92";
  badge.title = "Sinkron e-Labkesda → LIS (klik untuk sinkron sekarang)";
  badge.onclick = () => siklus(true);
  document.body.appendChild(badge);

  function tampil(pesanTambahan) {
    const st = statusHari();
    const v = Object.values(st.data);
    const ok = v.filter((x) => x.s === "ok").length;
    const gagal = v.filter((x) => x.s === "gagal");
    badge.style.background = !GM_getValue("elk_key") ? "#b45309" : gagal.length ? "#b91c1c" : "#0f766e";
    badge.innerHTML =
      `<b>LIS</b> · ${ok} terkirim hari ini` +
      (gagal.length ? ` · <b>${gagal.length} gagal</b>` : "") +
      (pesanTambahan ? `<br>${pesanTambahan}` : "") +
      (gagal.length ? `<br><small>${gagal.slice(0, 3).map((g) => g.nama + ": " + g.pesan).join("<br>")}</small>` : "");
  }

  // ── Baca data e-Labkesda (memakai sesi login yang sedang aktif) ─────────
  async function ambilDaftar() {
    const hasil = [];
    for (let page = 1; page <= 20; page++) {
      const q = new URLSearchParams({
        searchKey: "", page, limit: 50, ruangan_id: "", status_periksa: "",
        status_antrian: "", status_kritis: "", asuransi_id: "", tanggal: hariIni(),
      });
      const r = await fetch(`/laboratorium?${q}`, {
        headers: { "X-Requested-With": "XMLHttpRequest", Accept: "application/json" },
        credentials: "same-origin",
      });
      if (!r.ok) throw new Error(`daftar e-Labkesda ${r.status} (sudah login?)`);
      const j = await r.json();
      const rec = j?.data?.records || [];
      hasil.push(...rec);
      if (hasil.length >= Number(j?.data?.totalRecords || 0) || !rec.length) break;
    }
    return hasil;
  }

  const teks = (html) => {
    const d = document.createElement("div");
    d.innerHTML = String(html || "");
    return d.textContent.replace(/\s+/g, " ").trim();
  };
  const bersih = (v) => {
    const s = String(v || "").replace(/\s+/g, " ").trim();
    return s === "-" ? "" : s;
  };

  async function ambilDetail(rec) {
    const r = await fetch(`/laboratorium/show/${rec.id}`, { credentials: "same-origin" });
    if (!r.ok) throw new Error(`detail e-Labkesda ${r.status}`);
    const doc = new DOMParser().parseFromString(await r.text(), "text/html");
    const f = {};
    doc.querySelectorAll("li.list-group-item label").forEach((l) => {
      const k = l.textContent.replace(/\s+/g, " ").trim().toLowerCase();
      if (!(k in f)) f[k] = bersih(l.nextElementSibling?.textContent);
    });
    const ttl = (f["tempat/tgl lahir"] || "").split("/");
    // Baris induk "BAGIAN / NAMA", sub-parameter "↳ ...", dan judul paket (<strong> tanpa bagian).
    const pemeriksaan = [];
    const paket = [];
    for (const tb of doc.querySelectorAll("table")) {
      const kepala = (tb.querySelector("tr")?.textContent || "").toLowerCase();
      if (!kepala.includes("pemeriksaan")) continue;
      let induk = null;
      tb.querySelectorAll("tbody tr").forEach((tr) => {
        const td = tr.children[0];
        const sel = bersih(td?.textContent);
        if (!sel || /tidak ada data/i.test(sel)) return;
        if (/^↳/.test(sel)) {
          if (induk) induk.sub.push(sel.replace(/^↳\s*/, ""));
          return;
        }
        if (td.querySelector("strong") && !td.querySelector("b")) {
          paket.push(sel);
          induk = null;
          return;
        }
        const i = sel.indexOf(" / ");
        induk = i > 0
          ? { bagian: sel.slice(0, i).trim(), nama: sel.slice(i + 3).trim(), sub: [] }
          : { bagian: "", nama: sel, sub: [] };
        pemeriksaan.push(induk);
      });
    }
    const rujukan = teks(rec.informasiRujukan);
    const ambil = (re) => bersih((re.exec(rujukan) || [])[1]).replace(/,\s*-$/, "");
    return {
      elabkesda_id: String(rec.id),
      tanggal: rec.tanggal,
      no_antrean: rec.antrean,
      status_antrian: rec.status_antrian,
      ruangan_asal: teks(rec.ruanganAsal),
      puskesmas_asal: ambil(/Puskesmas Asal\s*(.*?)\s*Dokter Perujuk/i),
      dokter_perujuk: ambil(/Dokter Perujuk\s*(.*)$/i),
      pasien: {
        nama: f["nama pasien"],
        nik: f["nik"],
        no_erm: f["no. erm"],
        tgl_lahir: bersih(ttl[ttl.length - 1]),
        jenis_kelamin: f["jenis kelamin"],
        alamat: f["alamat"],
      },
      pemeriksaan,
      paket,
    };
  }

  // ── Kirim ke LIS ─────────────────────────────────────────────────────────
  function kirim(data) {
    return new Promise((resolve) => {
      GM_xmlhttpRequest({
        method: "POST",
        url: `${LIS}/api/impor-elabkesda`,
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${GM_getValue("elk_key", "")}` },
        data: JSON.stringify(data),
        timeout: 30000,
        onload: (r) => {
          let j = {};
          try {
            j = JSON.parse(r.responseText);
          } catch { /* bukan JSON */ }
          resolve({ status: r.status, j });
        },
        onerror: () => resolve({ status: 0, j: { detail: "LIS tidak bisa dihubungi" } }),
        ontimeout: () => resolve({ status: 0, j: { detail: "LIS tidak menjawab (timeout)" } }),
      });
    });
  }

  // ── Satu putaran sinkron ─────────────────────────────────────────────────
  let jalan = false;
  async function siklus(paksa = false) {
    if (jalan) return;
    if (!GM_getValue("elk_key")) return tampil("Kunci belum diatur: menu Tampermonkey → <i>Atur kunci impor LIS</i>");
    const lock = Number(GM_getValue(KUNCI_KUNCIAN, 0));
    if (!paksa && Date.now() - lock < 50 * 1000) return tampil(); // tab lain sedang/barusan sinkron
    GM_setValue(KUNCI_KUNCIAN, Date.now());
    jalan = true;
    try {
      const mulai = Number(GM_getValue("elk_mulai", Date.now()));
      const st = statusHari();
      const daftar = await ambilDaftar();
      for (const rec of daftar) {
        const id = String(rec.id);
        const x = st.data[id];
        if (x?.s === "ok") continue;
        if (x && Date.now() - (x.t || 0) < (x.s === "gagal" ? ULANG_GAGAL_MS : INTERVAL_MS)) continue;
        const m = /(\d{2})-(\d{2})-(\d{4}) (\d{2}):(\d{2})/.exec(rec.tanggal || "");
        const waktu = m ? new Date(`${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:00+07:00`).getTime() : Date.now();
        if (waktu < mulai - 60 * 1000) continue;

        const data = await ambilDetail(rec);
        const nama = data.pasien.nama || `ID ${id}`;
        if (!data.pemeriksaan.length) {
          st.data[id] = { s: "tunggu", nama, pesan: "pemeriksaan belum diisi", t: Date.now() };
          continue;
        }
        const { status, j } = await kirim(data);
        if (status === 200 || status === 201) {
          const kurang = j.tak_terpetakan?.length ? ` (tidak cocok: ${j.tak_terpetakan.join(", ")})` : "";
          st.data[id] = { s: "ok", nama, no_lab: j.no_lab, pesan: kurang, t: Date.now() };
          if (kurang) console.warn("[e-Labkesda→LIS]", nama, j.no_lab, kurang);
        } else {
          st.data[id] = { s: "gagal", nama, pesan: j.detail || `HTTP ${status}`, t: Date.now() };
          if (status === 401 || status === 404) break; // kunci salah / fitur mati: jangan teruskan
        }
        simpan("elk_status", st);
      }
      simpan("elk_status", st);
      tampil(`Sinkron ${new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}`);
    } catch (e) {
      tampil(`<b>Galat:</b> ${e.message}`);
    } finally {
      jalan = false;
    }
  }

  tampil();
  setTimeout(siklus, 3000);
  setInterval(siklus, INTERVAL_MS);
})();
