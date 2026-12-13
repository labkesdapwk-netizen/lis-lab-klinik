import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { Eraser } from "lucide-react";
import { cn } from "@/lib/utils";

/** Panjang goresan & lebar bidang minimum agar coretan dianggap tanda tangan. */
const MIN_PANJANG = 80;
const MIN_LEBAR = 30;

/**
 * Kanvas tanda tangan; hasil diekspor sebagai PNG (Blob / data URL).
 *
 * Catatan penting: JANGAN bungkus komponen ini dengan <label>. Klik (pointerup mouse) di
 * dalam label diteruskan browser ke kontrol pertama label — tombol "Hapus" — sehingga
 * goresan mouse langsung terhapus. Di layar sentuh gejalanya tidak muncul.
 *
 * Props:
 *  - height: tinggi kanvas (px)
 *  - awal: data URL gambar awal (mis. saat pindah ke/dari mode layar penuh)
 *  - terbalik: induk kanvas diputar 180° (layar menghadap pasien) — koordinat ikut dibalik
 *  - onUbah({ cukup, kosong }): dipanggil setiap isi kanvas berubah
 */
export const SignaturePad = forwardRef(function SignaturePad(
  { height = 170, awal = "", terbalik = false, onUbah, labelId },
  ref
) {
  const canvasRef = useRef(null);
  const menggambar = useRef(false);
  const titikAkhir = useRef(null);
  const ukur = useRef({ panjang: 0, minX: Infinity, maxX: -Infinity });
  const onUbahRef = useRef(onUbah);
  onUbahRef.current = onUbah;
  const [kosong, setKosong] = useState(true);
  const [cukup, setCukup] = useState(false);

  function laporkan(k, c) {
    setKosong(k);
    setCukup(c);
    onUbahRef.current?.({ kosong: k, cukup: c });
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = window.devicePixelRatio || 1;
    const lebar = canvas.getBoundingClientRect().width || 320;
    canvas.width = Math.round(lebar * ratio);
    canvas.height = Math.round(height * ratio);
    const ctx = canvas.getContext("2d");
    ctx.scale(ratio, ratio);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, lebar, height);
    ctx.lineWidth = 2.2;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0f172a";
    if (awal) {
      const img = new Image();
      img.onload = () => {
        // Pertahankan proporsi (kanvas bisa berganti lebar saat pindah mode layar penuh).
        const iw = img.width / ratio;
        const ih = img.height / ratio;
        const skala = Math.min(1, lebar / iw, height / ih);
        const w = iw * skala;
        const h = ih * skala;
        ctx.drawImage(img, (lebar - w) / 2, (height - h) / 2, w, h);
        // Gambar awal berasal dari tanda tangan yang sudah lolos pemeriksaan panjang.
        ukur.current = { panjang: MIN_PANJANG, minX: 0, maxX: MIN_LEBAR };
        laporkan(false, true);
      };
      img.src = awal;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [height, awal]);

  function posisi(e) {
    const rect = canvasRef.current.getBoundingClientRect();
    if (terbalik) return { x: rect.right - e.clientX, y: rect.bottom - e.clientY };
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function mulai(e) {
    e.preventDefault();
    canvasRef.current.setPointerCapture?.(e.pointerId);
    const ctx = canvasRef.current.getContext("2d");
    const p = posisi(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    titikAkhir.current = p;
    menggambar.current = true;
  }

  function gerak(e) {
    if (!menggambar.current) return;
    const ctx = canvasRef.current.getContext("2d");
    const p = posisi(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    const a = titikAkhir.current || p;
    const u = ukur.current;
    u.panjang += Math.hypot(p.x - a.x, p.y - a.y);
    u.minX = Math.min(u.minX, p.x);
    u.maxX = Math.max(u.maxX, p.x);
    titikAkhir.current = p;
  }

  function berhenti() {
    if (!menggambar.current) return;
    menggambar.current = false;
    const u = ukur.current;
    const c = u.panjang >= MIN_PANJANG && u.maxX - u.minX >= MIN_LEBAR;
    laporkan(u.panjang === 0, c);
  }

  function bersihkan() {
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
    ukur.current = { panjang: 0, minX: Infinity, maxX: -Infinity };
    laporkan(true, false);
  }

  useImperativeHandle(ref, () => ({
    adaIsi: () => !kosong,
    cukup: () => cukup,
    bersihkan,
    ambilDataUrl: () => (kosong ? "" : canvasRef.current.toDataURL("image/png")),
    ambilBlob: () =>
      new Promise((resolve) => canvasRef.current.toBlob((b) => resolve(b), "image/png")),
  }));

  return (
    <div className="select-none">
      <div className="flex items-center justify-between pb-1">
        <span className="text-[11px] text-muted-foreground">
          {kosong
            ? "Tanda tangan pada kotak di bawah"
            : cukup
              ? "Tanda tangan terekam"
              : "Coretan terlalu pendek — tanda tangani dengan lengkap"}
        </span>
        <button
          type="button"
          onClick={bersihkan}
          className="inline-flex items-center gap-1 rounded border border-border px-2 py-0.5 text-[11px] font-semibold hover:bg-muted"
        >
          <Eraser className="h-3 w-3" />
          Hapus
        </button>
      </div>
      <div className="relative">
        <canvas
          ref={canvasRef}
          aria-labelledby={labelId}
          role="img"
          onPointerDown={mulai}
          onPointerMove={gerak}
          onPointerUp={berhenti}
          onPointerCancel={berhenti}
          onPointerLeave={berhenti}
          style={{ height, width: "100%", touchAction: "none" }}
          className={cn(
            "block rounded border bg-white",
            !kosong && !cukup ? "border-amber-500" : "border-input"
          )}
        />
        {/* Garis bantu & teks samar: pointer-events-none agar tidak mengganggu goresan. */}
        <div className="pointer-events-none absolute inset-x-6 bottom-8 border-b border-dashed border-slate-300" />
        {kosong ? (
          <span className="pointer-events-none absolute inset-x-0 bottom-10 text-center text-[13px] text-slate-300">
            Tanda tangan di sini
          </span>
        ) : null}
      </div>
    </div>
  );
});
