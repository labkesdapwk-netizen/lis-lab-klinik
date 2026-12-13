import { useEffect, useRef } from "react";

/**
 * Animasi Lottie ringan (pemutar `lottie_light`: SVG, tanpa expressions, dimuat hanya di browser).
 * Data animasi di-import dari berkas JSON di proyek, jadi tidak ada unduhan dari internet.
 * `diam` = tampilkan satu frame saja (untuk prefers-reduced-motion); `frameDiam` memilih frame itu
 * (bawaan: frame terakhir).
 */
export function LottieAnim({ data, loop = true, diam = false, frameDiam, className, label }) {
  const ref = useRef(null);

  useEffect(() => {
    let anim;
    let batal = false;
    import("lottie-web/build/player/lottie_light").then(({ default: lottie }) => {
      if (batal || !ref.current) return;
      anim = lottie.loadAnimation({
        container: ref.current,
        renderer: "svg",
        loop: diam ? false : loop,
        autoplay: !diam,
        animationData: data,
        rendererSettings: { preserveAspectRatio: "xMidYMid meet" },
      });
      if (diam) anim.goToAndStop(frameDiam ?? Math.max(0, data.op - 1), true);
    });
    return () => {
      batal = true;
      anim?.destroy();
    };
  }, [data, loop, diam, frameDiam]);

  return <div ref={ref} className={className} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} />;
}
