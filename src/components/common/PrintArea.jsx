import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

/**
 * Area cetak: hanya isinya yang tampil di dialog cetak.
 * `page` diisi ukuran kertas, misal "50mm 25mm" atau "A4".
 *
 * Isi dipasang langsung di <body> (portal) dan seluruh elemen lain di-`display: none`
 * saat mencetak. Dulu elemen lain hanya `visibility: hidden` sehingga tetap memakan
 * tempat: halaman yang panjang ikut tercetak sebagai belasan halaman/label kosong.
 */
export function PrintArea({ aktif, onSelesai, page = "A4", children }) {
  const selesaiRef = useRef(onSelesai);
  selesaiRef.current = onSelesai;

  useEffect(() => {
    if (!aktif) return;
    const t = setTimeout(() => window.print(), 200);
    const selesai = () => selesaiRef.current?.();
    window.addEventListener("afterprint", selesai);
    return () => {
      clearTimeout(t);
      window.removeEventListener("afterprint", selesai);
    };
  }, [aktif]);

  if (!aktif || typeof document === "undefined") return null;

  return createPortal(
    <div className="print-root">
      <style>{`@media screen { .print-root { display: none; } }
@media print {
  html, body { height: auto !important; min-height: 0 !important; overflow: visible !important; background: #fff !important; }
  body > *:not(.print-root) { display: none !important; }
  .print-root { display: block !important; position: static !important; width: 100%; background: #fff; }
  @page { size: ${page}; margin: ${page === "A4" ? "12mm" : "0"}; }
}`}</style>
      {children}
    </div>,
    document.body
  );
}
