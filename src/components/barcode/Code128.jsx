import { useMemo } from "react";
import { lebarModul } from "@/lib/code128";
import { DOT_PER_MM } from "@/lib/barcode-label";

/**
 * Barcode Code 128 berukuran fisik: setiap modul = `modulDot` dot printer (8 dot/mm),
 * tinggi dalam mm. Tidak diskalakan CSS; SVG dengan tepi tajam (crispEdges), hitam di atas
 * putih. Zona sepi diatur oleh pembungkus (label), bukan di dalam SVG.
 */
export function Code128({ value, modulDot = 2, tinggiMm = 10, className = "" }) {
  const { bar, total } = useMemo(() => {
    const hasil = [];
    let x = 0;
    lebarModul(value || "").forEach((w, i) => {
      if (i % 2 === 0) hasil.push({ x, w });
      x += w;
    });
    return { bar: hasil, total: x };
  }, [value]);

  const lebarMm = (total * modulDot) / DOT_PER_MM;

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width={`${lebarMm}mm`}
      height={`${tinggiMm}mm`}
      viewBox={`0 0 ${total} 100`}
      preserveAspectRatio="none"
      className={className}
      role="img"
      aria-label={`Barcode ${value}`}
      shapeRendering="crispEdges"
      style={{ display: "block", width: `${lebarMm}mm`, height: `${tinggiMm}mm` }}
    >
      <rect x={0} y={0} width={total} height={100} fill="#ffffff" />
      {bar.map((b, i) => (
        <rect key={i} x={b.x} y={0} width={b.w} height={100} fill="#000000" />
      ))}
    </svg>
  );
}
