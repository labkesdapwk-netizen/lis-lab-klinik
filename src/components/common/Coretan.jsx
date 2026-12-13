import { useEffect, useRef } from "react";
import { annotate } from "rough-notation";

/**
 * Coretan tangan (Rough Notation) di sekitar teks: garis bawah, lingkaran, kotak, atau stabilo.
 * Digambar sekali setelah `tunda` ms (beri waktu animasi masuk selesai, karena posisi coretan dihitung
 * saat digambar). `ulangTiap` (ms) menggambar ulang berkala sebagai ajakan. `diam` = tanpa animasi
 * gambar & tanpa pengulangan (untuk prefers-reduced-motion).
 */
export function Coretan({ jenis = "underline", warna = "#5eead4", tebal = 4, padding = 6, tunda = 0, ulangTiap, durasi = 900, diam = false, className = "", children }) {
  const ref = useRef(null);
  // Array padding dibandingkan per isi, bukan per objek: komponen induk yang sering render ulang
  // (mis. hitung mundur) tidak boleh membuat coretan dibuat ulang terus sebelum sempat digambar.
  const pad = JSON.stringify(padding);

  useEffect(() => {
    if (!ref.current) return undefined;
    const coretan = annotate(ref.current, {
      type: jenis,
      color: warna,
      strokeWidth: tebal,
      padding: JSON.parse(pad),
      animate: !diam,
      animationDuration: durasi,
      iterations: 2,
      multiline: true,
    });
    const timer = [];
    timer.push(setTimeout(() => coretan.show(), diam ? 0 : tunda));
    let iv;
    if (ulangTiap && !diam) {
      iv = setInterval(() => {
        coretan.hide();
        timer.push(setTimeout(() => coretan.show(), 60));
      }, ulangTiap);
    }
    return () => {
      timer.forEach(clearTimeout);
      clearInterval(iv);
      coretan.remove();
    };
  }, [jenis, warna, tebal, pad, tunda, ulangTiap, durasi, diam]);

  return (
    <span className={`relative inline-block ${className}`}>
      <span ref={ref}>{children}</span>
    </span>
  );
}
