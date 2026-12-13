import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AnimatePresence, motion, useAnimationControls, useReducedMotion } from "framer-motion";
import { Ticket } from "lucide-react";
import { PrintArea } from "@/components/common/PrintArea";
import { LottieAnim } from "@/components/common/LottieAnim";
import { Coretan } from "@/components/common/Coretan";
import { Latar3D } from "@/components/kiosk/Latar3D";
import { ambilNomorAntreanFn } from "@/lib/server-fns";
import { kunciPerangkat } from "@/lib/antrean";
import { formatTanggal, formatJam } from "@/lib/format";
import animTangan from "@/assets/lottie/tangan-ketuk.json";
import animTiket from "@/assets/lottie/tiket-cetak.json";
import animCentang from "@/assets/lottie/centang.json";

// Kiosk ambil nomor antrean pendaftaran (layar sentuh di depan). Tanpa login: perangkat dibuka sekali
// dengan alamat /kiosk-antrean?kunci=<ANTREAN_KUNCI_PERANGKAT>. Lebar kertas thermal: ?kertas=58 atau 80.
// Tampilan: diam → (sentuh) mencetak → hasil → kembali otomatis. Animasi ringan (CSS, framer-motion,
// Lottie lokal di src/assets/lottie); semua gerakan berulang mati bila prefers-reduced-motion.
// Latar 3D (CSS) bisa dimatikan untuk PC tanpa akselerasi grafis: buka sekali dengan ?latar3d=0 (nyalakan: ?latar3d=1).
export const Route = createFileRoute("/kiosk-antrean")({
  ssr: false,
  component: KioskAntrean,
  head: () => ({ meta: [{ title: "Ambil Nomor Antrean · Labkes Purwakarta" }] }),
});

const KERTAS_STORAGE = "lis-antrean-kertas";
const LAMA_HASIL_DETIK = 5; // layar hasil tampil sekian detik lalu kembali ke layar diam
const MIN_LAYAR_CETAK_MS = 1600; // layar "Mencetak..." minimal tampil selama ini agar terbaca
const AJAKAN_SETELAH_MS = 30000; // tanpa sentuhan selama ini → kartu memantul sekali

function lebarKertas() {
  const url = new URL(window.location.href);
  const k = url.searchParams.get("kertas");
  if (k === "58" || k === "80") window.localStorage.setItem(KERTAS_STORAGE, k);
  return window.localStorage.getItem(KERTAS_STORAGE) === "58" ? 58 : 80;
}

const LATAR3D_STORAGE = "lis-antrean-latar3d";

function pakaiLatar3D() {
  const v = new URL(window.location.href).searchParams.get("latar3d");
  if (v === "0" || v === "1") window.localStorage.setItem(LATAR3D_STORAGE, v);
  return window.localStorage.getItem(LATAR3D_STORAGE) !== "0";
}

const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));

function KioskAntrean() {
  const [kunci] = useState(() => kunciPerangkat());
  const [kertas] = useState(() => lebarKertas());
  const [tiket, setTiket] = useState(null);
  const [cetak, setCetak] = useState(false);
  const [busy, setBusy] = useState(false);
  const [pesan, setPesan] = useState("");
  const [fase, setFase] = useState("diam"); // "diam" | "cetak" | "hasil"
  const kunciSentuh = useRef(false); // cegah sentuhan ganda sebelum state sempat diperbarui
  const reduce = useReducedMotion();

  async function ambil() {
    if (busy || kunciSentuh.current) return;
    kunciSentuh.current = true;
    setBusy(true);
    setPesan("");
    setFase("cetak");
    const mulai = Date.now();
    try {
      const t = await ambilNomorAntreanFn({ data: { kunci } });
      setTiket(t);
      setCetak(true);
      await tunggu(Math.max(0, MIN_LAYAR_CETAK_MS - (Date.now() - mulai)));
      setFase("hasil");
    } catch (e) {
      setPesan(e?.message || "Gagal mengambil nomor. Silakan hubungi petugas.");
      setFase("diam");
      kunciSentuh.current = false;
    } finally {
      setBusy(false);
    }
  }

  function kembali() {
    setFase("diam");
    setTiket(null);
    kunciSentuh.current = false;
  }

  if (!kunci) {
    return (
      <Layar>
        <div className="max-w-xl rounded-xl bg-white/10 p-8 text-center">
          <p className="text-2xl font-bold">Kiosk belum diatur</p>
          <p className="mt-3 text-lg text-white/80">
            Buka halaman ini sekali dengan alamat yang berisi kunci perangkat:
            <br />
            <code className="text-base">/kiosk-antrean?kunci=…</code>
          </p>
        </div>
      </Layar>
    );
  }

  const pudar = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.35 } };

  return (
    <>
      <Layar kop={tiket?.kop}>
        <AnimatePresence mode="wait" initial={false}>
          {fase === "diam" ? (
            <motion.div key="diam" {...pudar} className="flex flex-col items-center text-center">
              <LayarDiam onAmbil={ambil} busy={busy} reduce={reduce} pesan={pesan} />
            </motion.div>
          ) : fase === "cetak" ? (
            <motion.div key="cetak" {...pudar} className="flex flex-col items-center text-center" role="status" aria-live="polite">
              <LottieAnim data={animTiket} diam={reduce} frameDiam={40} className="h-[32vh] w-[32vh]" />
              <p className="mt-4 text-5xl font-bold">Mencetak nomor antrean...</p>
              <p className="mt-3 text-3xl text-white/90">Mohon tunggu sebentar</p>
            </motion.div>
          ) : (
            <motion.div key="hasil" {...pudar} className="flex flex-col items-center text-center" role="status" aria-live="polite">
              <LayarHasil tiket={tiket} reduce={reduce} onSelesai={kembali} />
            </motion.div>
          )}
        </AnimatePresence>
      </Layar>
      <PrintArea
        aktif={cetak && !!tiket}
        onSelesai={() => setCetak(false)}
        page={kertas === 58 ? "58mm 60mm" : "80mm 70mm"}
      >
        {tiket ? (
          <div className="hidden print:block">
            <TiketCetak tiket={tiket} kertas={kertas} />
          </div>
        ) : null}
      </PrintArea>
    </>
  );
}

/** Satu-satunya tombol di layar: kartu "AMBIL NOMOR" (berdenyut, melayang, memantul bila lama tak disentuh). */
function LayarDiam({ onAmbil, busy, reduce, pesan }) {
  const kontrol = useAnimationControls();

  useEffect(() => {
    if (reduce) return undefined;
    let timer;
    const pasang = () => {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        await kontrol.start({ y: [0, -30, 0, -12, 0], transition: { duration: 1.1, ease: "easeOut" } });
        pasang();
      }, AJAKAN_SETELAH_MS);
    };
    pasang();
    window.addEventListener("pointerdown", pasang);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", pasang);
    };
  }, [kontrol, reduce]);

  return (
    <>
      <p className="text-5xl font-bold">Selamat datang</p>
      <p className="mt-3 text-3xl text-white/90">Sentuh tombol di bawah untuk mengambil nomor antrean.</p>
      <div className="kiosk-melayang relative mt-10">
        <div aria-hidden="true" className="kiosk-cincin pointer-events-none absolute inset-0 rounded-[2rem] border-[6px] border-teal-200" />
        <motion.button
          type="button"
          onClick={onAmbil}
          disabled={busy}
          animate={kontrol}
          whileTap={{ scale: 0.95 }}
          transition={{ type: "spring", stiffness: 600, damping: 30 }}
          className="relative flex min-w-[30rem] touch-manipulation flex-col items-center gap-3 rounded-[2rem] bg-white px-16 py-10 text-teal-900 shadow-2xl outline-none focus-visible:ring-8 focus-visible:ring-teal-200 disabled:opacity-70"
        >
          <Ticket className="h-20 w-20" aria-hidden="true" />
          <span className="text-6xl font-black tracking-tight">AMBIL NOMOR</span>
          <span className="text-3xl font-semibold text-teal-800">Pendaftaran Laboratorium</span>
        </motion.button>
      </div>
      {pesan ? (
        <p role="alert" className="mt-8 max-w-2xl rounded-xl bg-red-700 px-6 py-4 text-2xl font-semibold">
          {pesan}
        </p>
      ) : (
        <div aria-hidden="true" className="pointer-events-none mt-4 flex flex-col items-center">
          <LottieAnim data={animTangan} diam={reduce} frameDiam={0} className="h-[15vh] w-[13vh]" />
          <p className="text-3xl font-bold text-teal-100">
            <Coretan jenis="underline" warna="#5eead4" tebal={5} padding={4} tunda={600} ulangTiap={6000} diam={reduce}>
              Sentuh di sini
            </Coretan>
          </p>
        </div>
      )}
    </>
  );
}

/** Nomor antrean + hitung mundur; kembali ke layar diam setelah LAMA_HASIL_DETIK. */
function LayarHasil({ tiket, reduce, onSelesai }) {
  const [sisa, setSisa] = useState(LAMA_HASIL_DETIK);
  const selesaiRef = useRef(onSelesai);
  selesaiRef.current = onSelesai;

  useEffect(() => {
    const iv = setInterval(() => setSisa((s) => Math.max(0, s - 1)), 1000);
    const t = setTimeout(() => selesaiRef.current(), LAMA_HASIL_DETIK * 1000);
    return () => {
      clearInterval(iv);
      clearTimeout(t);
    };
  }, []);

  if (!tiket) return null;
  return (
    <>
      <LottieAnim data={animCentang} loop={false} diam={reduce} className="h-[15vh] w-[15vh]" label="Berhasil" />
      <p className="mt-2 text-3xl font-semibold text-white/90">Nomor Antrean Anda</p>
      <motion.p
        className="my-[3vh] font-mono text-[min(11rem,22vh)] font-black leading-none tracking-tight"
        initial={reduce ? { opacity: 0 } : { scale: 0.6, opacity: 0 }}
        animate={reduce ? { opacity: 1 } : { scale: 1, opacity: 1 }}
        transition={reduce ? { duration: 0.2 } : { type: "spring", stiffness: 260, damping: 14, delay: 0.15 }}
      >
        <Coretan jenis="circle" warna="#5eead4" tebal={6} padding={[2, 40]} tunda={1100} durasi={1000} diam={reduce}>
          {tiket.nomor}
        </Coretan>
      </motion.p>
      <p className="mt-2 text-2xl text-white/90">
        {tiket.menunggu_di_depan > 0 ? `${tiket.menunggu_di_depan} antrean di depan Anda` : "Anda antrean berikutnya"}
      </p>
      <p className="mt-5 text-4xl font-bold">
        Silakan ambil tiket dan{" "}
        <Coretan jenis="underline" warna="#ccfbf1" tebal={4} padding={3} tunda={2000} durasi={700} diam={reduce}>
          tunggu panggilan
        </Coretan>
      </p>
      <p className="mt-3 text-2xl text-white/90">
        Diambil {formatTanggal(tiket.waktu_ambil)} · pukul {formatJam(tiket.waktu_ambil)}
      </p>
      <div className="mt-8 flex flex-col items-center gap-2">
        <p className="text-xl text-white/80">Kembali dalam {sisa} detik</p>
        <div className="h-2 w-64 overflow-hidden rounded-full bg-white/20">
          <div className="kiosk-hitung-mundur h-full w-full bg-teal-200" />
        </div>
      </div>
    </>
  );
}

function Layar({ kop, children }) {
  const [latar3d] = useState(() => pakaiLatar3D());
  return (
    <main className="relative flex min-h-screen select-none flex-col overflow-hidden bg-gradient-to-br from-teal-800 to-teal-950 text-white print:hidden">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="kiosk-gumpal kiosk-gumpal-a absolute -left-[10vw] -top-[10vh] h-[55vh] w-[55vh] rounded-full bg-teal-400/20 blur-[90px]" />
        <div className="kiosk-gumpal kiosk-gumpal-b absolute -bottom-[15vh] -right-[5vw] h-[65vh] w-[65vh] rounded-full bg-teal-300/15 blur-[100px]" />
        <div className="kiosk-gumpal kiosk-gumpal-c absolute bottom-[5vh] left-[20vw] h-[40vh] w-[40vh] rounded-full bg-emerald-400/10 blur-[80px]" />
      </div>
      {latar3d ? <Latar3D /> : null}
      <header className="relative px-10 py-6 text-center">
        <p className="text-base font-semibold uppercase tracking-[0.2em] text-white/80">
          {kop?.kop_1 || "Pemerintah Kabupaten Purwakarta"}
        </p>
        <p className="text-3xl font-bold">
          {kop?.kop_3 || "UPTD Laboratorium Kesehatan Kabupaten Purwakarta"}
        </p>
      </header>
      <section className="relative flex flex-1 items-center justify-center px-6 pb-12">{children}</section>
    </main>
  );
}

function TiketCetak({ tiket, kertas }) {
  const lebar = kertas === 58 ? "54mm" : "72mm";
  return (
    <div
      style={{
        width: lebar,
        fontFamily: "Arial, sans-serif",
        color: "#000",
        padding: "2mm 0",
        textAlign: "center",
      }}
    >
      <div style={{ fontSize: kertas === 58 ? "9pt" : "10pt", fontWeight: 700, lineHeight: 1.2 }}>
        {tiket.kop?.kop_3 || "UPTD Laboratorium Kesehatan Kabupaten Purwakarta"}
      </div>
      {tiket.kop?.alamat ? <div style={{ fontSize: "7pt", lineHeight: 1.2 }}>{tiket.kop.alamat}</div> : null}
      <div style={{ borderTop: "1px dashed #000", margin: "2mm 0" }} />
      <div style={{ fontSize: "9pt" }}>NOMOR ANTREAN PENDAFTARAN</div>
      <div style={{ fontSize: kertas === 58 ? "32pt" : "40pt", fontWeight: 900, lineHeight: 1.1 }}>
        {tiket.nomor}
      </div>
      <div style={{ fontSize: "8pt", marginTop: "1mm" }}>
        {tiket.menunggu_di_depan > 0
          ? `${tiket.menunggu_di_depan} antrean di depan Anda`
          : "Antrean berikutnya"}
      </div>
      <div style={{ borderTop: "1px dashed #000", margin: "2mm 0" }} />
      <div style={{ fontSize: "8pt" }}>
        {formatTanggal(tiket.waktu_ambil)} · {formatJam(tiket.waktu_ambil)}
      </div>
      <div style={{ fontSize: "8pt", marginTop: "1mm" }}>Mohon menunggu nomor Anda dipanggil.</div>
    </div>
  );
}
